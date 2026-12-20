#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
🌟 add_activity_photo.py — 특별한 날(학교 행사·가족 추억) 등록 빌더
-----------------------------------------------------------
공식 입구는 관제탑 scripts/sync_quick_upload.py --cat "특별한 날" 이다 (노션 카드·큐 정리·Git 푸시까지).
이 빌더는 입구가 불러 쓰는 파일 작업 본체이며, 단독 실행은 미리보기(--dry-run)나 노션 없이 파일만 맞출 때 쓴다.

사람이 나온 사진·글은 공개 저장소(kids-school·kids-archive)에 두지 않는다 (2026-12-20).
모두 비공개 저장소 family-data/kids_media(가족 사진함 원본)에 쓴다. 그 폴더가 없으면 공개 쪽에 대신 쓰지 않고 멈춘다.

  1. 사진 EXIF 회전 보정 → 긴 변 1200px JPEG(quality 88) → family-data/kids_media/media/{아이}/activities/
  2. 동영상: 로컬 파일은 같은 activities 폴더에 복사, http(s) 주소는 그대로 연결
  3. family-data/kids_media/special-days.json에 id로 upsert
     (같은 id 재실행 = 덮어쓰기, 중복 없음, 기존 likes·stickers·comments 보존)
  4. (단독 실행 때만) family-data 커밋·푸시 (--no-git, --no-push)
화면에 보이려면 서버에도 올려야 한다: 관제탑 scripts/family_media.py --push (공식 입구는 자동으로 부른다)

id: evt_{minseo|minsu|together}_{slug}_{YYYYMMDD}. 공동·아빠·엄마는 together 폴더를 쓴다.
작성자 "공통·가족·온가족·함께"는 "공동"으로 바꿔 저장한다 (normalize_author).
slug는 --slug(영문 소문자·숫자·_)가 우선이고, 없으면 첫 사진 파일 이름에서 만든다.

사용법 (공부방 루트에서):
  python -X utf8 scripts/add_activity_photo.py --dry-run \\
    --author 민서 --date 2026-10-22 --slug pet_trainer --category "학교행사/운동회" --icon "🐕" \\
    --title "🐕 진로체험: 반려동물 훈련사와의 따뜻한 만남!" --desc "알림장 내용..." \\
    --file "E:/Downloads/a.jpg" --sub-files "E:/Downloads/b.jpg,E:/Downloads/c.jpg" \\
    --video "https://photos.app.goo.gl/..." --video-btn "🎬 영상 보기"
"""

import argparse
import json
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

if sys.platform == 'win32':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

KST = timezone(timedelta(hours=9))
SCHOOL_ROOT = Path(__file__).resolve().parents[1]
FAMILY_ROOT = SCHOOL_ROOT.parent / 'family-data'  # 비공개 저장소
MEDIA_HOME = 'kids_media'                        # 가족 사진함 원본 폴더 (관제탑 docs/family_media_spec.md)
SPECIAL_DAYS_REL = f'{MEDIA_HOME}/special-days.json'

# 작성자 → (사진함 아이 폴더, 하루아카이브 받은편지함 폴더)
AUTHORS = {
    "민서": ("minseo", "민서"),
    "민수": ("minsu", "민수"),
    "공동": ("together", "공통"),
    "아빠": ("together", "공통"),
    "엄마": ("together", "공통"),
}
# 온 가족 행사의 저장값은 "공동" 하나다 (노션 주인공·갤러리 '온 가족' 탭·아카이브 이름표가 모두 "공동"을 쓴다).
# 2026-11-06 경동시장을 "공통"으로 저장해 갤러리 '온 가족 추억' 탭에서 빠진 사고 재발 방지.
AUTHOR_ALIASES = {"공통": "공동", "가족": "공동", "온가족": "공동", "온 가족": "공동", "함께": "공동"}


def normalize_author(author):
    """작성자 별칭을 저장값으로 바꾼다 ("공통"·"온 가족" → "공동"). 모르는 이름은 그대로 돌려준다."""
    name = str(author or '').strip()
    return AUTHOR_ALIASES.get(name, name)
# 갤러리 특별한 날 분류 (kids/common_space/gallery-data-sync.js SPECIAL_CATEGORIES와 같은 키)
CATEGORY_ICONS = {
    "가족/생일파티": "🎂",
    "생태/텃밭/체험": "🌱",
    "소풍/현장학습": "🍁",
    "학교행사/운동회": "🎒",
    "사계절 자연관찰": "🌿",
    "소중한 하루": "⭐",
}
DEFAULT_CATEGORY = "소중한 하루"
IMAGE_EXTS = ('.jpg', '.jpeg', '.png', '.webp')
VIDEO_EXTS = ('.mp4', '.mov', '.webm')
ID_RE = re.compile(r'^evt_[a-z0-9]+(?:_[a-z0-9]+)*$')


def kst_today():
    return datetime.now(KST).strftime('%Y-%m-%d')


def check_date(value):
    try:
        datetime.strptime(value, '%Y-%m-%d')
    except (TypeError, ValueError):
        raise ValueError(f'날짜는 YYYY-MM-DD 형식이어야 합니다: {value!r}')
    return value


def ascii_slug(text):
    return re.sub(r'[^a-z0-9]+', '_', str(text).lower()).strip('_')[:32].strip('_')


def slug_from_file(path, date_compact):
    """폰 사진 이름(20261030_143012.jpg)처럼 날짜뿐인 이름은 photo_143012가 된다."""
    slug = ascii_slug(Path(path).stem.replace(date_compact, ''))
    if not slug or slug[0].isdigit():
        slug = f'photo_{slug}'.strip('_')
    return slug


@dataclass
class Plan:
    event_id: str
    author: str
    child: str
    entry: dict
    image_jobs: list = field(default_factory=list)   # [(원본 Path, 사진함 상대경로)]
    video_job: tuple | None = None                   # (원본 Path, 사진함 상대경로)
    action: str = ''                                 # '신규' | '갱신' (apply/print에서 채움)


def build_plan(author, title, desc, date, files, category=None, icon=None, slug=None,
               event_id=None, video=None, video_btn=None, videos=None):
    """입력을 검증하고 할 일을 만든다. 파일·Git·노션은 건드리지 않는다."""
    author = normalize_author(author)
    if author not in AUTHORS:
        raise ValueError(f'--author는 {"/".join(AUTHORS)} 중 하나여야 합니다: {author!r}')
    child = AUTHORS[author][0]
    title = (title or '').strip()
    if not title:
        raise ValueError('제목(--title)이 필요합니다')
    date = check_date(date or kst_today())
    category = category or DEFAULT_CATEGORY
    if category not in CATEGORY_ICONS:
        raise ValueError(f'분류는 {", ".join(CATEGORY_ICONS)} 중 하나여야 합니다: {category!r}')
    sources = [Path(f) for f in files if str(f).strip()]
    if not sources:
        raise ValueError('사진(--file)이 한 장 이상 필요합니다')
    for src in sources:
        if not src.is_file():
            raise ValueError(f'사진 파일이 없습니다: {src}')
        if src.suffix.lower() not in IMAGE_EXTS:
            raise ValueError(f'사진은 {"/".join(IMAGE_EXTS)}만 받습니다: {src.name}')

    date_compact = date.replace('-', '')
    if event_id:
        if not ID_RE.match(event_id) or event_id.startswith('evt_custom_'):
            raise ValueError(f'id는 evt_ 로 시작하는 영문 소문자·숫자·_ 형식이어야 합니다: {event_id!r}')
        stem = event_id[len('evt_'):]
    else:
        slug = ascii_slug(slug) if slug else slug_from_file(sources[0], date_compact)
        if not slug:
            raise ValueError('--slug는 영문 소문자·숫자·_로 지어 주세요')
        event_id = f'evt_{child}_{slug}_{date_compact}'
        stem = f'{child}_{date_compact}_{slug}'

    media_dir = f'media/{child}/activities'
    image_jobs = [(src, f'{media_dir}/{stem}_{idx:02d}.jpg') for idx, src in enumerate(sources, 1)]
    urls = [rel for _, rel in image_jobs]  # 서버가 화면에 줄 때 서명 주소로 바꾼다

    entry = {
        "id": event_id,
        "author": author,
        "category": category,
        "categoryIcon": icon or CATEGORY_ICONS[category],
        "title": title,
        "date": date,
        "desc": (desc or '').strip(),
        "imageUrl": urls[0],
        "galleryImages": urls,
    }
    video_job = None
    if video:
        if str(video).startswith(('http://', 'https://')):
            entry["videoUrl"] = video
        else:
            v_src = Path(video)
            if not v_src.is_file() or v_src.suffix.lower() not in VIDEO_EXTS:
                raise ValueError(f'동영상은 {"/".join(VIDEO_EXTS)} 파일 또는 http(s) 주소여야 합니다: {video}')
            video_job = (v_src, f'{media_dir}/{stem}_video{v_src.suffix.lower()}')
            entry["videoUrl"] = video_job[1]
        entry["videoBtnText"] = video_btn or "🎬 그날의 영상 보기"
    if videos:
        videos = check_videos(videos)
        entry["videos"] = videos
        if not entry.get("videoUrl"):
            entry["videoUrl"] = videos[0]["url"]
            entry["videoBtnText"] = videos[0].get("text") or "🎬 그날의 영상 보기"
    return Plan(event_id, author, child, entry, image_jobs, video_job)


def check_videos(videos):
    """--videos-json 값(JSON 문자열 또는 목록)을 검사해 [{url, text?, icon?}] 목록으로 돌려준다.
    틀리면 ValueError — 경고만 하고 영상 없이 등록되는 일을 막는다."""
    if isinstance(videos, str):
        try:
            videos = json.loads(videos)
        except json.JSONDecodeError as error:
            raise ValueError(f'--videos-json을 JSON으로 읽지 못했습니다: {error}') from None
    if not isinstance(videos, list) or not videos:
        raise ValueError('--videos-json은 [{"url": "https://...", "text": "버튼 문구"}] 모양의 목록이어야 합니다')
    cleaned = []
    for idx, v in enumerate(videos, 1):
        url = v.get('url') if isinstance(v, dict) else None
        if not isinstance(url, str) or not url.startswith(('http://', 'https://')):
            raise ValueError(f'--videos-json {idx}번째 항목에 http(s) "url"이 없습니다: {v!r}')
        item = {"url": url}
        for key in ('text', 'icon'):
            if v.get(key) is not None:
                if not isinstance(v[key], str):
                    raise ValueError(f'--videos-json {idx}번째 항목의 "{key}"는 글자여야 합니다: {v[key]!r}')
                item[key] = v[key].strip()
        cleaned.append(item)
    return cleaned


# ---------------------------------------------------------------- 데이터 파일 읽기·쓰기
def load_items(family_root=FAMILY_ROOT):
    """특별한 날 목록. 비공개 저장소가 없으면 ValueError (공개 쪽에 대신 쓰지 않는다)."""
    path = Path(family_root) / SPECIAL_DAYS_REL
    if not path.is_file():
        raise ValueError(f'가족 사진함 원본이 없습니다: {path} (비공개 저장소 family-data를 먼저 받으세요)')
    return json.loads(path.read_text(encoding='utf-8'))['items']


def save_items(items, family_root=FAMILY_ROOT):
    body = json.dumps({'items': items}, ensure_ascii=False, indent=2) + '\n'
    (Path(family_root) / SPECIAL_DAYS_REL).write_text(body, encoding='utf-8', newline='\n')


def upsert_event(items, entry):
    """같은 id면 덮어쓰고(반응·댓글 보존) 없으면 날짜 순서 자리에 끼워 넣는다 → (목록, '신규'|'갱신')."""
    for idx, old in enumerate(items):
        if old.get('id') == entry['id']:
            merged = {**old, **entry}
            for keep in ('likes', 'stickers', 'comments'):
                if keep in old:
                    merged[keep] = old[keep]
            return items[:idx] + [merged] + items[idx + 1:], '갱신'
    new = {"videoUrl": "", **entry, "likes": 0,
           "stickers": {"heart": 0, "thumb": 0, "star": 0, "trophy": 0}, "comments": []}
    pos = next((i for i, it in enumerate(items) if str(it.get('date', '')) < entry['date']), len(items))
    return items[:pos] + [new] + items[pos:], '신규'


def optimize_and_save_image(source_path, target_path, max_dim=1200, quality=88):
    from PIL import Image, ImageOps  # 미리보기(--dry-run)는 Pillow 없이도 돈다
    with Image.open(source_path) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode in ('RGBA', 'P', 'LA'):
            img = img.convert('RGBA')
            bg = Image.new('RGB', img.size, (255, 255, 255))
            bg.paste(img, mask=img.split()[3])
            img = bg
        elif img.mode != 'RGB':
            img = img.convert('RGB')
        w, h = img.size
        if max(w, h) > max_dim:
            scale = max_dim / max(w, h)
            img = img.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.Resampling.LANCZOS)
        img.save(target_path, 'JPEG', quality=quality, optimize=True)


# ---------------------------------------------------------------- 실행
def apply_plan(plan, family_root=FAMILY_ROOT, dry_run=False):
    """할 일을 실행한다 (dry_run이면 바뀔 파일만 계산). → 바뀐 파일 목록(family-data 기준 상대경로)."""
    family_root = Path(family_root)
    items, plan.action = upsert_event(load_items(family_root), plan.entry)
    jobs = [*plan.image_jobs, *([plan.video_job] if plan.video_job else [])]
    changed = [SPECIAL_DAYS_REL] + [f'{MEDIA_HOME}/{rel}' for _, rel in jobs]
    if dry_run:
        return changed
    for src, rel in jobs:
        dest = family_root / MEDIA_HOME / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        if (src, rel) == plan.video_job:
            if src.resolve() != dest.resolve():
                shutil.copy2(src, dest)
        else:
            optimize_and_save_image(src, dest)
        print(f'  🔒 {src.name} → {rel} ({dest.stat().st_size:,} bytes)')
    save_items(items, family_root)
    print(f'  ✅ 가족 사진함 {plan.action}: {plan.event_id}')
    return changed


def print_plan(plan, changed):
    print(f"\n🔎 [미리보기] {plan.event_id} ({plan.action}) — 파일·Git·노션을 바꾸지 않았습니다.")
    for src, rel in plan.image_jobs:
        print(f"  🖼️ {src} → family-data/{MEDIA_HOME}/{rel} (비공개, EXIF 회전 보정, 긴 변 1200px JPEG)")
    if plan.video_job:
        print(f"  🎬 {plan.video_job[0]} → family-data/{MEDIA_HOME}/{plan.video_job[1]} (비공개)")
    print("  📝 special-days.json에 넣을 항목:")
    print('\n'.join('     ' + line for line in json.dumps(plan.entry, ensure_ascii=False, indent=2).splitlines()))
    print(f"  📂 바뀔 family-data 파일: {', '.join(changed)}")


def group_queue_items(items):
    """폰 퀵업로드 큐의 특별한 날 사진을 행사 하나씩 묶는다 (같은 작성자·날짜·메모 = 같은 행사).
    items: [{'path', 'author', 'date', 'memo', ...}] → [[item, ...], ...] (올린 순서 유지)"""
    groups = {}
    for it in items:
        memo = (it.get('memo') or '').strip()
        key = (it['author'], it['date'], memo) if memo else (it['author'], it['date'], it['path'])
        groups.setdefault(key, []).append(it)
    return list(groups.values())


def queue_group_plan(group):
    """큐 묶음 → Plan. 제목은 메모 첫 줄, 분류는 기본값(갤러리 화면에서 고칠 수 있음)."""
    first = group[0]
    memo = (first.get('memo') or '').strip()
    title = (memo.splitlines()[0][:40] if memo else '') or f"{first['author']}의 특별한 날"
    return build_plan(first['author'], f"⭐ {title}", memo, first['date'], [it['path'] for it in group])


def git_commit(repo, paths, message, push=True):
    if not Path(repo, '.git').exists():
        print(f'  ⚠️ git 저장소가 아닙니다: {repo}')
        return False
    subprocess.run(['git', 'add', '--', *paths], cwd=repo, check=True)
    if subprocess.run(['git', 'diff', '--cached', '--quiet', '--', *paths], cwd=repo).returncode == 0:
        print(f'  ℹ️ {Path(repo).name}: 커밋할 변경이 없습니다.')
        return True
    subprocess.run(['git', 'commit', '-m', message, '--', *paths], cwd=repo, check=True)
    print(f'  📦 {Path(repo).name} 커밋: {message}')
    if push:
        subprocess.run(['git', 'push', 'origin', 'main'], cwd=repo, check=True)
        print(f'  🚀 {Path(repo).name} 푸시 완료')
    return True


def main(argv=None):
    p = argparse.ArgumentParser(description='특별한 날 등록 빌더 (공식 입구: 관제탑 scripts/sync_quick_upload.py --cat "특별한 날")')
    p.add_argument('--author', required=True, choices=list(AUTHORS) + list(AUTHOR_ALIASES),
                   help='작성자: 민서/민수/공동/아빠/엄마 (공통·가족·온가족·함께는 공동으로 저장)')
    p.add_argument('--title', required=True, help='제목 (앞에 이모지를 붙여 쓰는 것이 기존 형식)')
    p.add_argument('--desc', default='', help='알림장·소감 본문')
    p.add_argument('--date', help='행사 날짜 YYYY-MM-DD (기본: 오늘 KST)')
    p.add_argument('--category', default=DEFAULT_CATEGORY, choices=list(CATEGORY_ICONS), help='갤러리 특별한 날 분류')
    p.add_argument('--icon', help='분류 칩 아이콘 (기본: 분류 아이콘)')
    p.add_argument('--slug', help='id에 들어갈 영문 이름 (예: pet_trainer). 없으면 첫 사진 파일 이름')
    p.add_argument('--id', dest='event_id', help='기존 행사를 고칠 때 evt_... id 직접 지정')
    p.add_argument('--file', required=True, help='대표 사진 경로')
    p.add_argument('--sub-files', default='', help='추가 사진 경로 (쉼표 구분)')
    p.add_argument('--video', help='로컬 동영상 파일 또는 http(s) 주소')
    p.add_argument('--video-btn', help='동영상 버튼 문구')
    p.add_argument('--videos-json', help='특별한 날 다중 영상/링크 JSON 배열 문자열')
    p.add_argument('--dry-run', action='store_true', help='파일·Git·노션을 건드리지 않고 할 일만 출력')
    p.add_argument('--no-git', action='store_true', help='Git 커밋 생략')
    p.add_argument('--no-push', action='store_true', help='Git 푸시 생략 (커밋은 함)')
    args = p.parse_args(argv)

    files = [args.file] + [s.strip() for s in args.sub_files.split(',') if s.strip()]
    try:
        plan = build_plan(args.author, args.title, args.desc, args.date, files, args.category,
                          args.icon, args.slug, args.event_id, args.video, args.video_btn,
                          videos=args.videos_json)
        changed = apply_plan(plan, dry_run=args.dry_run)
    except (ValueError, OSError) as error:
        print(f'❌ [특별한 날 입력 오류] {error}')
        return 1
    if args.dry_run:
        print_plan(plan, changed)
        print("\n  ℹ️ 노션 카드는 입구(sync_quick_upload.py --cat \"특별한 날\")가 만듭니다.")
        return 0
    if not args.no_git:
        msg = f'feat(special-days): {plan.author} 특별한 날 등록 {plan.event_id}'
        git_commit(FAMILY_ROOT, changed, msg, push=not args.no_push)
    print(f'\n🎉 특별한 날 {plan.action} 완료: {plan.event_id} (노션 카드는 입구 도구가 맞춥니다)')
    print('  ℹ️ 화면에 보이려면 관제탑에서 python -X utf8 scripts/family_media.py --push 를 실행하세요.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
