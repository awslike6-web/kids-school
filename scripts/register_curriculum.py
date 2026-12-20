#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
교재·사료 마스터 DB(CURRICULUM_DB) 문항 등록기 (scripts/register_curriculum.py)

자료 JSON 1개(scripts/data/curriculum/{과목영문}_{학년}_{단원키}.json)를 노션 CURRICULUM_DB에 맞춘다.
사회 사료·지도·도표 문제, 과학 실험·관찰 자료를 단원마다 일회성 스크립트로 넣던 방식을 대신한다
(관제탑 GEMINI.md §9-5, 옛 스크립트는 관제탑 scripts/archive/2026-11/).

- 같은 행: 과목·학년·단원이 같고 제목이 같은 행.
- 기본은 미리보기. --apply는 없는 행만 새로 만든다. 기존 행은 바뀔 칸만 보여 주고 고치지 않는다
  (부모가 폰 노션에서 고친 글자나 퀵체인지로 바꾼 사진을 옛 자료로 덮지 않기 위해, 관제탑 GEMINI.md §7-4).
- --update는 기존 행의 바뀐 칸도 자료대로 덮어쓴다 (--apply 포함).
- 자료에 적은 칸만 쓴다. media_url을 아예 적지 않으면 노션 사진 칸은 건드리지 않고,
  ""로 적으면 공란으로 맞춘다 (사진이 없으면 공란, GEMINI.md §5-1).
- 노션에 없는 칸 이름은 멈추고, 선택지에 없는 값(과목·학년·구역)은 미리 경고한다.
- 사회는 화면이 읽는 구역(역사사료·지도탐방·자료분석)이 아니면 경고하고,
  구역별 행이 100개를 넘으면 경고한다 (사회방 fetchCurriculumFromNotion이 100행까지만 읽음).
- 노션에만 있고 자료에 없는 행은 알려 주기만 하고 지우지 않는다.

자료 형식:
  {"_설명": "...", "subject": "사회", "grade": "5-2", "unit": "3-1. {소단원 원문}",
   "items": [{"title": "[독립운동] 3·1 운동", "zone": "역사사료",
              "question": "...", "choices": ["...", "...", "...", "..."], "answer": 2,
              "explanation": "...", "usage": "교과서 OO쪽 · 한 줄 설명",
              "media_url": "", "interactive_url": "..."}]}
  title·zone은 필수. question·choices·answer는 셋 다 쓰거나 셋 다 비운다
  (choices 2~4개, 줄바꿈 금지, answer는 1부터 센 번호). 나머지 칸은 적은 것만 쓴다.
  hint(선택) = 노션 '힌트' 칸: 2단계 힌트 화면의 첫 힌트. 정답 글자가 들어 있으면 멈춘다 (docs/interactive_phase2_spec.md §4).
  셋을 "question": "", "choices": [], "answer": null 처럼 빈 값으로 적으면 노션의 질문·보기·정답 칸을 비운다
  (서술형·순서·별점 문항 행에 남은 엉뚱한 보기를 지울 때). 셋 다 빼면 그 칸들은 건드리지 않는다.

사용 예:
  python -X utf8 scripts/register_curriculum.py --file scripts/data/curriculum/society_5-2_3-1.json            # 미리보기
  python -X utf8 scripts/register_curriculum.py --file scripts/data/curriculum/society_5-2_3-1.json --apply    # 새 행만
  python -X utf8 scripts/register_curriculum.py --file scripts/data/curriculum/society_5-2_3-1.json --update   # 기존 행도 덮어씀

노션 통신 함수(call·query_all·rich·plain_title)와 칸 비교(value_of·short)는 register_voca.py에서 불러 쓴다.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path
from urllib.parse import parse_qs, parse_qsl, urlencode, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
import register_voca as rv  # noqa: E402  노션 통신·칸 비교 공용 함수

CURRICULUM_DB_ID = "3e8a27115b68806d94bfc81e9b3435fa"
OPTION_PROPS = ("과목", "학년", "구역")
# 과목방 화면이 실제로 읽는 구역. 여기에 없는 구역으로 넣으면 화면에 안 나온다.
SCREEN_ZONES = {"사회": ("역사사료", "지도탐방", "자료분석")}
# 사회방 fetchCurriculumFromNotion은 구역별 page_size 100 한 번만 읽는다 (다음 쪽 안 읽음).
SCREEN_ROW_LIMIT = {"사회": 100}

QUIZ_KEYS = ("question", "choices", "answer")
# 단원 영상 부품(kids/core/video-unit.js, docs/video_unit_spec.md): 화면 ↔ 영상 연결 열쇠는 인터랙티브 URL(배포 주소).
VIDEO_ZONE, VIDEO_QUIZ_ZONE = "단원영상", "영상확인"
SITE_PREFIX = "https://awslike6-web.github.io/kids-school/"
REPO = Path(__file__).resolve().parent.parent
YOUTUBE_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtube-nocookie.com",
                 "youtube-nocookie.com"}
YOUTUBE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
# 한 화면이 여러 단원을 보여 주는 곳(용어사전방)은 화면 주소 뒤에 ?subject=…&unit=…를 붙인 단원별 열쇠를 쓴다
# (docs/other_subjects_spec.md §6). 쿼리는 urlencode 표준형만 받는다 — 화면(URLSearchParams)이 같은 글자로 만든다.
QUERY_SCREENS = {"kids/common_space/voca.html": ("subject", "unit")}


def unit_screen_url(path: str, subject: str, unit: str) -> str:
    """단원별 화면 열쇠의 배포 주소 (용어사전방 단원 영상)."""
    return SITE_PREFIX + path + "?" + urlencode([("subject", subject), ("unit", unit)])


def youtube_id(url: str) -> str | None:
    """유튜브 주소(watch?v=·youtu.be/·embed/·shorts/·nocookie) → 11자 영상 ID. 아니면 None."""
    try:
        u = urlparse((url or "").strip())
    except ValueError:
        return None
    if u.scheme not in ("http", "https") or u.hostname not in YOUTUBE_HOSTS:
        return None
    parts = [p for p in u.path.split("/") if p]
    if u.hostname == "youtu.be":
        cand = parts[0] if parts else ""
    elif parts[:1] == ["watch"]:
        cand = (parse_qs(u.query).get("v") or [""])[0]
    elif len(parts) >= 2 and parts[0] in ("embed", "shorts"):
        cand = parts[1]
    else:
        return None
    return cand if YOUTUBE_ID_RE.match(cand) else None


def screen_problem(url: str) -> str | None:
    """영상이 나올 화면 주소(인터랙티브 URL)가 계약에 맞는지. 맞으면 None, 아니면 이유."""
    if not url:
        return "비어 있음"
    if url != url.strip():
        return "앞뒤 공백"
    if not url.startswith(SITE_PREFIX):
        return f"{SITE_PREFIX}로 시작해야 함"
    rest = url[len(SITE_PREFIX):]
    if "?" in rest and "#" not in rest:
        rest, query = rest.split("?", 1)
        keys = QUERY_SCREENS.get(rest)
        if not keys:
            return f"'?'는 단원별 화면({', '.join(QUERY_SCREENS)})에만 붙일 수 있음"
        pairs = parse_qsl(query, keep_blank_values=True)
        if tuple(k for k, _ in pairs) != keys or not all(v.strip() for _, v in pairs) or urlencode(pairs) != query:
            return f"쿼리는 {'·'.join(keys)} 순서의 표준형(urlencode)이어야 함"
    if not rest or rest.endswith("/") or "?" in rest or "#" in rest:
        return "끝 '/'·'?'·'#' 없이 파일 경로까지"
    if not (REPO / rest).is_file():
        return f"저장소에 {rest} 파일이 없음"
    return None
# 화면이 보기를 섞으므로(QuizChoices, GEMINI.md §4-5) 해설에 「1번은…」처럼 보기 번호를 쓰면 틀린 말이 된다.
OPTION_NUMBER_RE = re.compile(r"(?<!\d)[1-5]\s*번(?:은|는|이|가|을|를|과|와|의|\s|,|\.|$)|[①②③④⑤]|보기\s*[1-5](?!\d)")
# 쓰임새 칸은 실험 그림 위치(①→②)·교과서 문제 번호(「얼마나 알고 있나요 ①」)를 흔히 써서 동그라미 숫자는 보지 않는다 (2026-11-14 노션 점검).
USAGE_NUMBER_RE = re.compile(r"(?<!\d)[1-5]\s*번(?:은|는|이|가|을|를|과|와|의|\s|,|\.|$)|보기\s*[1-5](?!\d)")


# ── 자료 검사 ───────────────────────────
SHORT_ANSWER = 2  # 공백을 뺀 정답이 이 글자 수 이하(「8」「7일」)면 우연히 겹칠 수 있어 멈추지 않고 경고만


def squeeze(text) -> str:
    return re.sub(r"\s", "", str(text or "")).lower()


def hint_shows_answer(item: dict) -> bool:
    return squeeze(item["choices"][item["answer"] - 1]) in squeeze(item.get("hint"))


def validate_seed(seed: dict) -> None:
    for key in ("subject", "grade", "unit", "items"):
        if not seed.get(key):
            raise ValueError(f"자료에 '{key}'가 없습니다")
    seen = set()
    for i, item in enumerate(seed["items"], 1):
        title = (item.get("title") or "").strip()
        if not title or not (item.get("zone") or "").strip():
            raise ValueError(f"{i}번째 문항에 title·zone이 없습니다: {item}")
        if title in seen:
            raise ValueError(f"자료 안에 같은 제목이 두 번 있습니다: {title}")
        seen.add(title)
        has = [k for k in QUIZ_KEYS if item.get(k) not in (None, "", [])]
        zone = item["zone"].strip()
        if zone in (VIDEO_ZONE, VIDEO_QUIZ_ZONE):
            problem = screen_problem(item.get("interactive_url") or "")
            if problem:
                raise ValueError(f"[{title}] {zone} 행의 interactive_url(화면 주소)이 틀립니다: {problem}")
        if zone == VIDEO_ZONE:
            if has:
                raise ValueError(f"[{title}] {VIDEO_ZONE} 행에는 문제를 쓰지 않습니다 (확인 문제는 {VIDEO_QUIZ_ZONE} 행으로)")
            if not youtube_id(item.get("media_url") or ""):
                raise ValueError(f"[{title}] media_url에서 유튜브 영상 ID(11자)를 찾을 수 없습니다: {item.get('media_url')!r}")
        if zone == VIDEO_QUIZ_ZONE and len(has) != len(QUIZ_KEYS):
            raise ValueError(f"[{title}] {VIDEO_QUIZ_ZONE} 행은 question·choices·answer가 모두 있어야 합니다")
        if not has:
            continue
        if len(has) != len(QUIZ_KEYS):
            raise ValueError(f"[{title}] question·choices·answer는 셋 다 쓰거나 셋 다 비웁니다 (지금: {', '.join(has)})")
        choices = item["choices"]
        if not isinstance(choices, list) or not 2 <= len(choices) <= 4:
            raise ValueError(f"[{title}] choices는 2~4개 배열이어야 합니다")
        for c in choices:
            if not isinstance(c, str) or not c.strip() or "\n" in c:
                raise ValueError(f"[{title}] 보기는 빈칸·줄바꿈 없는 글자여야 합니다 (화면이 줄바꿈으로 보기를 나눔): {c!r}")
        if len({c.strip() for c in choices}) != len(choices):
            raise ValueError(f"[{title}] 같은 보기가 두 번 있습니다")
        answer = item["answer"]
        if isinstance(answer, bool) or not isinstance(answer, int) or not 1 <= answer <= len(choices):
            raise ValueError(f"[{title}] answer는 1~{len(choices)} 사이 번호여야 합니다 (1부터 셈): {answer!r}")
        if hint_shows_answer(item) and len(squeeze(choices[answer - 1])) > SHORT_ANSWER:
            raise ValueError(f"[{title}] hint에 정답 '{choices[answer - 1].strip()}'이 그대로 들어 있습니다 — 첫 힌트는 답을 말하지 않게 쓰세요")


# ── 자료 → 노션 칸 ───────────────────────────
def url_prop(value: str) -> dict:
    return {"url": (value or "").strip() or None}


def desired_props(seed: dict, item: dict) -> dict:
    """한 문항의 노션 칸 (제목 제외). 자료에 적은 선택 칸만 넣는다."""
    props = {
        "과목": {"select": {"name": seed["subject"]}},
        "학년": {"select": {"name": seed["grade"]}},
        "단원": rv.rich(seed["unit"]),
        "구역": {"select": {"name": item["zone"].strip()}},
    }
    if item.get("question"):
        props["퀴즈 질문"] = rv.rich(item["question"].strip())
        props["보기 1~4"] = rv.rich("\n".join(c.strip() for c in item["choices"]))
        props["정답"] = {"number": item["answer"]}
    elif all(k in item for k in QUIZ_KEYS):  # 셋 다 빈 값으로 적음 = 문제 칸 비우기
        props["퀴즈 질문"] = rv.rich("")
        props["보기 1~4"] = rv.rich("")
        props["정답"] = {"number": None}
    if "explanation" in item:
        props["해설"] = rv.rich(item["explanation"])
    if "hint" in item:
        props["힌트"] = rv.rich(item["hint"])
    if "usage" in item:
        props["핵심 쓰임새/설명"] = rv.rich(item["usage"])
    if "media_url" in item:
        vid = youtube_id(item["media_url"]) if item["zone"].strip() == VIDEO_ZONE else None
        props["미디어 URL"] = url_prop(f"https://www.youtube.com/watch?v={vid}" if vid else item["media_url"])
    if "interactive_url" in item:
        props["인터랙티브 URL"] = url_prop(item["interactive_url"])
    return props


def value_of(prop: dict):
    """노션 칸 하나를 비교용 값으로. url·number는 여기서, 나머지는 register_voca.value_of."""
    if "url" in prop:
        return prop["url"] or ""
    if "number" in prop:
        return prop["number"]
    return rv.value_of(prop)


def diff_props(page: dict, props: dict) -> list[tuple[str, object, object]]:
    """기존 행과 자료가 다른 칸: [(칸, 노션 값, 자료 값)]"""
    now = page.get("properties", {})
    return [(name, value_of(now.get(name, {})), value_of(want))
            for name, want in props.items() if value_of(now.get(name, {})) != value_of(want)]


def check_schema(seed: dict) -> list[str]:
    """노션 DB 칸·선택지를 읽어 자료와 대 본다. 없는 칸이면 ValueError, 새 선택지·화면 밖 구역은 경고 목록으로."""
    schema = rv.call(f"/v1/databases/{CURRICULUM_DB_ID}", method="GET").get("properties", {})
    used: dict[str, set] = {}
    for item in seed["items"]:
        props = desired_props(seed, item)
        missing = [name for name in props if name not in schema]
        if missing:
            raise ValueError(f"CURRICULUM_DB에 없는 칸: {', '.join(missing)} (docs/notion_schemas_school.md 확인)")
        for name in OPTION_PROPS:
            v = value_of(props[name])
            if v:
                used.setdefault(name, set()).add(v)
    warnings = []
    for name, values in used.items():
        kind = schema[name].get("type")
        options = {o["name"] for o in schema[name].get(kind, {}).get("options", [])}
        for v in sorted(values - options):
            warnings.append(f"'{name}' 선택지에 없는 값 '{v}' — 쓰면 노션이 새 선택지를 만듭니다")
    screen = SCREEN_ZONES.get(seed["subject"])
    if screen:
        for z in sorted(used.get("구역", set()) - set(screen)):
            warnings.append(f"구역 '{z}'는 {seed['subject']}방 화면이 읽지 않습니다 (읽는 구역: {', '.join(screen)})")
    return warnings


def option_number_warnings(seed: dict) -> list[str]:
    """해설·쓰임새에 보기 번호 표현이 있으면 경고 (멈추지 않음). 화면이 보기를 섞으니 내용으로 설명해야 한다."""
    warnings = []
    for i, item in enumerate(seed.get("items") or [], 1):
        title = (item.get("title") or "").strip() or f"{i}번째 문항"
        for key, label, pattern in (("explanation", "해설", OPTION_NUMBER_RE), ("hint", "힌트", OPTION_NUMBER_RE), ("usage", "핵심 쓰임새/설명", USAGE_NUMBER_RE)):
            m = pattern.search(item.get(key) or "")
            if m:
                warnings.append(f"[{title}] {label}에 보기 번호 표현 '{m.group(0).strip()}' — "
                                f"화면이 보기를 섞으므로 내용으로 설명하세요")
        if item.get("question") and hint_shows_answer(item):  # 긴 정답은 validate_seed가 이미 멈춘다
            warnings.append(f"[{title}] 힌트에 정답 글자가 들어 있습니다 — 답을 말하는 힌트인지 눈으로 확인하세요")
    return warnings


def video_warnings(seed: dict) -> list[str]:
    """단원 영상 행 경고 (멈추지 않음): 한 화면에 영상 4개 이상, 같은 자료에 짝 영상이 없는 확인 문제."""
    videos: dict[str, int] = {}
    for item in seed.get("items") or []:
        if item["zone"].strip() == VIDEO_ZONE:
            videos[item["interactive_url"]] = videos.get(item["interactive_url"], 0) + 1
    warnings = [f"화면 {url[len(SITE_PREFIX):]}에 단원영상이 {n}개 — 권장 1개, 최대 3개"
                for url, n in videos.items() if n > 3]
    for item in seed.get("items") or []:
        if item["zone"].strip() == VIDEO_QUIZ_ZONE and item["interactive_url"] not in videos:
            warnings.append(f"[{item['title'].strip()}] 같은 자료에 이 화면의 단원영상 행이 없습니다 — "
                            f"노션에 있는지 확인하세요 (화면 주소는 글자까지 같아야 함)")
    return warnings


def check_screen_limit(seed: dict, new_by_zone: dict[str, int]) -> list[str]:
    """화면이 한 번에 읽는 행 수를 넘는지. 지금 행 수 + 이번에 새로 생길 행 수로 센다."""
    limit = SCREEN_ROW_LIMIT.get(seed["subject"])
    if not limit:
        return []
    warnings = []
    for zone in sorted({i["zone"].strip() for i in seed["items"]}):
        rows = rv.query_all(CURRICULUM_DB_ID, {"and": [
            {"property": "과목", "select": {"equals": seed["subject"]}},
            {"property": "구역", "select": {"equals": zone}},
        ]})
        total = len(rows) + new_by_zone.get(zone, 0)
        if total > limit:
            warnings.append(f"{seed['subject']} '{zone}' 행이 {total}개가 됩니다 — 화면은 {limit}행까지만 읽어 "
                            f"일부가 안 보입니다 (kids/js/society_common.js fetchCurriculumFromNotion 여러 쪽 읽기 필요)")
    return warnings


# ── 노션 맞추기 ───────────────────────────
def sync_curriculum(seed: dict, apply: bool = False, update: bool = False) -> dict:
    """자료를 CURRICULUM_DB에 맞춘다 → 건수 요약. apply=새 행 만들기, update=기존 행 덮어쓰기(apply 포함)."""
    validate_seed(seed)
    apply = apply or update
    try:
        existing = rv.query_all(CURRICULUM_DB_ID, {"and": [
            {"property": "과목", "select": {"equals": seed["subject"]}},
            {"property": "학년", "select": {"equals": seed["grade"]}},
            {"property": "단원", "rich_text": {"equals": seed["unit"]}},
        ]})
    except RuntimeError as e:
        # 새 과목 첫 등록: 노션은 아직 없는 선택지로 거르면 400을 낸다 → 기존 행 0개 (register_voca와 같은 처리)
        if "HTTP 400" in str(e) and "not found for property" in str(e):
            existing = []
        else:
            raise
    by_title: dict[str, list[dict]] = {}
    for page in existing:
        by_title.setdefault(rv.plain_title(page, "제목").strip(), []).append(page)
    stat = {"new": 0, "created": 0, "same": 0, "changed": 0, "updated": 0, "dup": 0, "notion_only": 0,
            "new_by_zone": {}}
    for item in seed["items"]:
        title = item["title"].strip()
        props = desired_props(seed, item)
        pages = by_title.get(title, [])
        if len(pages) > 1:
            stat["dup"] += 1
            print(f"   ⚠️ 중복 행 {len(pages)}개 [{title}] — 첫 행만 봅니다. 노션에서 하나만 남기세요")
        if not pages:
            stat["new"] += 1
            zone = item["zone"].strip()
            stat["new_by_zone"][zone] = stat["new_by_zone"].get(zone, 0) + 1
            pic = " 📷" if (item.get("media_url") or "").strip() else ""
            print(f"   ✨ 신규 [{title}] {zone}{pic}")
            if apply:
                rv.call("/v1/pages", {"parent": {"database_id": CURRICULUM_DB_ID},
                                      "properties": {"제목": {"title": [{"text": {"content": title}}]}, **props}})
                stat["created"] += 1
                time.sleep(0.35)  # 노션 초당 3회 제한
            continue
        diffs = diff_props(pages[0], props)
        if not diffs:
            stat["same"] += 1
            continue
        stat["changed"] += 1
        print(f"   ✏️ 바뀔 칸 [{title}] " + " / ".join(f"{n}: '{rv.short(a)}' → '{rv.short(b)}'" for n, a, b in diffs))
        if update:
            rv.call(f"/v1/pages/{pages[0]['id']}", {"properties": {n: props[n] for n, _, _ in diffs}}, method="PATCH")
            stat["updated"] += 1
            time.sleep(0.35)
    seed_titles = {i["title"].strip() for i in seed["items"]}
    for title in sorted(set(by_title) - seed_titles):
        stat["notion_only"] += 1
        print(f"   ℹ️ 노션에만 있음 [{title}] (지우지 않습니다)")
    return stat


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="교재·사료 마스터 DB(CURRICULUM_DB) 문항 등록 (자료 JSON → 노션)")
    ap.add_argument("--file", "-f", required=True, help="자료 JSON (scripts/data/curriculum/*.json)")
    ap.add_argument("--apply", action="store_true", help="없는 행을 새로 만든다 (기존 행은 그대로)")
    ap.add_argument("--update", action="store_true", help="기존 행의 바뀐 칸도 자료대로 덮어쓴다 (--apply 포함)")
    args = ap.parse_args()
    try:
        seed = json.loads(Path(args.file).read_text(encoding="utf-8"))
        validate_seed(seed)
        mode = "새 행 만들기 + 기존 행 덮어쓰기" if args.update else "새 행만 만들기" if args.apply else "미리보기 — 쓰려면 --apply"
        zones = {}
        for i in seed["items"]:
            zones[i["zone"].strip()] = zones.get(i["zone"].strip(), 0) + 1
        pics = sum(1 for i in seed["items"] if (i.get("media_url") or "").strip())
        print(f"🏛️ {seed['subject']} {seed['grade']} {seed['unit']} 문항 {len(seed['items'])}개 "
              f"({' · '.join(f'{z} {n}' for z, n in zones.items())}, 사진 {pics}) · {mode}")
        for w in check_schema(seed):
            print(f"   ⚠️ {w}")
        for w in option_number_warnings(seed) + video_warnings(seed):
            print(f"   ⚠️ {w}")
        s = sync_curriculum(seed, apply=args.apply, update=args.update)
        for w in check_screen_limit(seed, {} if s["created"] else s["new_by_zone"]):
            print(f"   ⚠️ {w}")
    except (OSError, ValueError, RuntimeError) as e:
        print(f"❌ {e}", file=sys.stderr)
        return 1
    print(f"\n결과: 신규 {s['new']}(만듦 {s['created']}) · 그대로 {s['same']} · 바뀔 칸 있음 {s['changed']}(고침 {s['updated']})"
          f" · 중복 {s['dup']} · 노션에만 있음 {s['notion_only']}")
    if s["changed"] and not args.update:
        print("   바뀔 칸은 노션에서 고친 내용일 수 있어 그대로 두었습니다. 자료대로 덮으려면 --update.")
    if s["created"] or s["updated"]:
        print("   화면 반영: 노션 Worker가 같은 조회를 5분간 캐시합니다. 바로 안 보이면 5분 뒤나 "
              "설정 → 노션 동기화(캐시 초기화) 후 확인하세요.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
