# -*- coding: utf-8 -*-
"""고정 시간표 DB 등록 도구 (학기 수업·방학 수업 공용)

자료 파일(JSON) 하나를 읽어 노션 「고정 시간표 DB」에 행을 더한다. 있는 행은 고치거나 지우지 않는다.
방학 수업은 「기간」을 적는다. 화면 규칙: docs/timetable_diary_spec.md §1-3

사용법 (--run이 없으면 미리보기만):
    python -X utf8 scripts/register_timetable.py G:/master-tower/scratch/timetable/2026-겨울방학.json
    python -X utf8 scripts/register_timetable.py G:/master-tower/scratch/timetable/2026-겨울방학.json --run

자료 파일은 아이들의 요일별 일정이라 공개 저장소에 커밋하지 않는다(관제탑 scratch/에 둔다).
    [
      {"수업": "겨울방학", "아이": "민수", "기간": ["2026-12-24", "2027-01-26"]},      # 표시행: 이름과 기간만
      {"수업": "영어캠프", "아이": "민수", "과목": "영어", "교시": ["1교시", "2교시"],   # 목록이면 칸마다 한 행
       "메모": "09:00~10:30", "기간": ["2027-01-04", "2027-01-19"]},                    # 요일이 없으면 월~금 매일
      {"수업": "월요 1교시 도덕", "아이": "민수", "과목": "도덕", "요일": "월요일", "교시": "1교시"}   # 기간이 없으면 학기 수업
    ]
같은 아이·수업·요일·교시·기간의 행이 이미 있으면 건너뛰므로 다시 실행해도 겹쳐 쌓이지 않는다.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from notion_auth import with_family_key  # noqa: E402

PROXY_URL = "https://minmin-notion.awslike6.workers.dev"
DB_ID = "32ba27115b68828bbda201a1bdce12fc"
SELECTS = ("아이", "과목", "요일", "교시")
FIELDS = {"수업", "메모", "기간", *SELECTS}


def notion_request(path: str, payload: dict | None = None) -> dict:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = with_family_key({"Content-Type": "application/json", "User-Agent": "Mozilla/5.0"})
    req = urllib.request.Request(f"{PROXY_URL}{path}", data=data, headers=headers, method="POST" if data else "GET")
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def parse_period(value) -> tuple[str, str] | None:
    """[시작, 끝]이 올바른 날짜이고 순서가 맞으면 그대로, 아니면 None"""
    try:
        start, end = value
        days = [date.fromisoformat(start), date.fromisoformat(end)]
        ok = isinstance(value, list) and [d.isoformat() for d in days] == value and days[0] <= days[1]
        return (start, end) if ok else None
    except (TypeError, ValueError):
        return None


def expand(entries: list[dict], options: dict[str, list[str]]) -> list[dict]:
    """요일·교시 목록을 한 행씩 펴고 검사한다. 하나라도 틀리면 멈춘다. options: 노션에 지금 있는 선택지(새로 만들지 않음)"""
    rows, errors = [], []
    for i, entry in enumerate(entries, 1):
        tag = f"{i}번({entry.get('수업', '?')})"
        if unknown := set(entry) - FIELDS:
            errors.append(f"{tag}: 모르는 칸 {sorted(unknown)}")
        if not all(isinstance(v, str) for k, v in entry.items() if k not in ("요일", "교시", "기간")):
            errors.append(f"{tag}: 수업·아이·과목·메모는 글자여야 합니다.")
        if not str(entry.get("수업") or "").strip():
            errors.append(f"{tag}: 수업 이름이 없습니다.")
        if not entry.get("아이"):
            errors.append(f"{tag}: 아이가 없습니다.")
        period = parse_period(entry["기간"]) if "기간" in entry else None
        if "기간" in entry and not period:
            errors.append(f"{tag}: 기간은 [시작, 끝] YYYY-MM-DD이고 끝이 시작보다 앞설 수 없습니다: {entry['기간']!r}")
        if "기간" not in entry and not (entry.get("요일") and entry.get("교시")):
            errors.append(f"{tag}: 학기 수업은 요일과 교시가 필요합니다.")
        days, slots = (v if isinstance(v, list) else [v or ""] for v in (entry.get("요일"), entry.get("교시")))
        if any(isinstance(entry.get(k), list) and not (entry[k] and all(v and isinstance(v, str) for v in entry[k])) for k in ("요일", "교시")):
            errors.append(f"{tag}: 요일·교시 목록에 빈 값이 있습니다. 매일이면 요일 칸을 빼세요.")
            continue
        for day in days:
            for slot in slots:
                row = {"수업": entry.get("수업"), "아이": entry.get("아이") or "", "과목": entry.get("과목") or "",
                       "요일": day, "교시": slot, "메모": entry.get("메모") or "", "기간": period}
                errors += [f"{tag}: 노션 「{name}」에 없는 선택지 {row[name]!r}" for name in SELECTS
                           if row[name] and row[name] not in options.get(name, [])]
                rows.append(row)
    if not rows:
        errors.append("자료가 비어 있습니다.")
    if errors:
        raise SystemExit("❌ 자료 파일 오류 (아무것도 등록하지 않았습니다):\n  - " + "\n  - ".join(dict.fromkeys(errors)))
    return rows


def row_key(row: dict) -> tuple:
    return (row["아이"], row["수업"], row["요일"], row["교시"], row["기간"])


def page_key(page: dict) -> tuple:
    p = page["properties"]
    select = {name: ((p.get(name) or {}).get("select") or {}).get("name", "") for name in SELECTS}
    when = (p.get("적용 기간") or {}).get("date")
    period = (when["start"][:10], (when.get("end") or when["start"])[:10]) if when else None
    title = "".join(t["plain_text"] for t in p["수업"]["title"])
    return (select["아이"], title, select["요일"], select["교시"], period)


def existing_keys() -> set[tuple]:
    keys, cursor = set(), None
    while True:
        body = {"page_size": 100, "sorts": [{"timestamp": "created_time", "direction": "ascending"}]}
        if cursor:
            body["start_cursor"] = cursor
        res = notion_request(f"/v1/databases/{DB_ID}/query?force=true", body)
        keys.update(page_key(page) for page in res["results"])
        if not res.get("has_more"):
            return keys
        cursor = res["next_cursor"]


def build_properties(row: dict) -> dict:
    props = {"수업": {"title": [{"text": {"content": row["수업"]}}]}}
    props.update({name: {"select": {"name": row[name]}} for name in SELECTS if row[name]})
    if row["메모"]:
        props["메모"] = {"rich_text": [{"text": {"content": row["메모"]}}]}
    if row["기간"]:
        props["적용 기간"] = {"date": {"start": row["기간"][0], "end": row["기간"][1]}}
    return props


def main() -> None:
    parser = argparse.ArgumentParser(description="고정 시간표 DB에 수업 등록 (학기·방학)")
    parser.add_argument("data_file", type=Path, help="자료 JSON")
    parser.add_argument("--run", action="store_true", help="실제로 등록 (없으면 미리보기)")
    args = parser.parse_args()

    schema = notion_request(f"/v1/databases/{DB_ID}?_t={int(time.time() * 1000)}")["properties"]
    if "적용 기간" not in schema:
        raise SystemExit("❌ 노션 DB에 「적용 기간」 칸이 없습니다. 등록하지 않습니다.")
    options = {name: [o["name"] for o in schema[name]["select"]["options"]] for name in SELECTS}
    rows = expand(json.loads(args.data_file.read_text(encoding="utf-8")), options)

    done, created, skipped = existing_keys(), 0, 0
    for row in rows:
        period = f"{row['기간'][0]}~{row['기간'][1]}" if row["기간"] else "학기"
        label = " · ".join(filter(None, [row["아이"], period, row["요일"] or "매일", row["교시"], row["수업"], row["과목"], row["메모"]]))
        if row_key(row) in done:
            skipped += 1
            print(f"⏭️  이미 있음: {label}")
            continue
        done.add(row_key(row))
        created += 1
        if args.run:
            page = notion_request("/v1/pages", {"parent": {"database_id": DB_ID}, "properties": build_properties(row)})
            print(f"✅ 등록: {label} (ID: {page['id']})")
            time.sleep(0.35)
        else:
            print(f"📝 등록 예정: {label}")
    print(f"=== {'등록' if args.run else '등록 예정'} {created}건 · 이미 있음 {skipped}건 ===")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
