#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
🎨 kids-school-main/scripts/build_gallery.py
-----------------------------------------------------------
[꿈나무 갤러리 원클릭 자동 동기화 빌더 (kids-archive 연동형)]
- uploads/ex/갤러리/ (민수, 민서, 공동) 폴더를 스캔하여
- 웹 최적화(1200px 리사이즈, 압축) 후 kids-archive/assets/media/에 배포
- kids-archive/data/archive-master-data.js 와 kids-school/kids/data/gallery-data.js를 동시 갱신합니다.
- kids-school 레포지토리에 대용량 이미지를 저장하지 않아 용량을 0MB로 유지합니다.
"""

import os
import sys
import json
import re
import shutil
import math
from datetime import datetime
from pathlib import Path
from PIL import Image, ImageOps

# Windows 콘솔 한글 인코딩 안전장치
if sys.platform == 'win32':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

CDN_BASE = "https://raw.githubusercontent.com/awslike6-web/kids-archive/main"

def validate_diff_spots(spots):
    """프런트와 등록 도구의 좌표 계약을 검증한다."""
    if not isinstance(spots, list) or not 3 <= len(spots) <= 5:
        raise ValueError('spots는 3~5개여야 합니다')
    for i, spot in enumerate(spots, 1):
        if not isinstance(spot, dict):
            raise ValueError(f'{i}번 좌표는 객체여야 합니다')
        for key, low, high in [('x', 0, 1), ('y', 0, 1), ('r', .03, .15)]:
            value = spot.get(key)
            if type(value) not in (int, float) or not low <= value <= high or not math.isfinite(value):
                raise ValueError(f'{i}번 {key}는 {low}~{high} 범위의 숫자여야 합니다')
        hint = spot.get('hint')
        if not isinstance(hint, str) or not hint.strip() or len(hint) > 30:
            raise ValueError(f'{i}번 hint는 1~30자 문자열이어야 합니다')
    return [{**{k: round(s[k], 3) for k in ('x', 'y', 'r')}, 'hint': s['hint']} for s in spots]


def build_spot_diff(data, art_id, has_cutout, folder_full, original, target_dir, sub_dir, sub_path):
    """오류는 놀이 데이터만 제외하며 작품 카드 생성을 막지 않는다."""
    try:
        if not isinstance(data, dict):
            raise ValueError('spotDiff는 객체여야 합니다')
        spots = validate_diff_spots(data.get('spots'))
        filename = data.get('modifiedImage')
        if not isinstance(filename, str) or not filename or '/' in filename or '\\' in filename:
            raise ValueError('modifiedImage는 파일명이어야 합니다')
        target_ext = '.png' if has_cutout else '.jpg'
        target = Path(target_dir) / f'{sub_dir}_{Path(filename).stem}{target_ext}'
        source = Path(folder_full) / filename
        if not source.is_file():
            source = target
        if not source.is_file():
            raise ValueError('바뀐 그림 파일이 없습니다')
        with Image.open(original) as orig_img:
            size = orig_img.size
            orig_alpha = orig_img.convert('RGBA').getchannel('A') if has_cutout else None
        with Image.open(source) as image:
            image = ImageOps.exif_transpose(image)
            if abs((image.width / image.height) / (size[0] / size[1]) - 1) > .01:
                raise ValueError('원본과 바뀐 그림의 비율이 1% 넘게 다릅니다')
            need_convert = not target.exists() or source.stat().st_mtime > target.stat().st_mtime
            if not need_convert:
                with Image.open(target) as current:
                    need_convert = current.size != size
            if need_convert:
                image = image.convert('RGB').resize(size, Image.Resampling.LANCZOS)
                if has_cutout:
                    image.putalpha(orig_alpha)
                    image.save(target, format='PNG', optimize=True)
                else:
                    image.save(target, format='JPEG', quality=85, optimize=True)
        return {'modifiedImageUrl': f'{CDN_BASE}/assets/media/{sub_dir}/{sub_path}/{target.name}', 'spots': spots}
    except (ValueError, TypeError, OSError, KeyError) as error:
        print(f'⚠️ [spotDiff 제외] {art_id}: {error}')
        return None


def validate_character_name(name):
    """앞뒤 공백을 뺀 1~12자 이름. 등록 입구도 같은 계약을 사용한다."""
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 12:
        raise ValueError('캐릭터 이름은 공백을 뺀 1~12자 문자열이어야 합니다')
    return name.strip()


def load_character_sprite(source):
    """PNG 원본의 알파를 검증한 뒤 회전 보정한 RGBA 사본을 돌려준다."""
    source = Path(source)
    if source.suffix.lower() != '.png':
        raise ValueError('캐릭터 그림은 PNG여야 합니다')
    with Image.open(source) as image:
        if image.format != 'PNG' or ('A' not in image.getbands() and 'transparency' not in image.info):
            raise ValueError('알파 채널이 있는 PNG여야 합니다')
        image = ImageOps.exif_transpose(image).convert('RGBA')
        alpha = image.getchannel('A')
        if alpha.histogram()[0] / (image.width * image.height) < .10:
            raise ValueError('배경이 지워지지 않은 그림입니다 (완전 투명 픽셀 10% 미만)')
        if alpha.getbbox() is None:
            raise ValueError('캐릭터가 없는 완전 투명 그림입니다')
        return image.copy()


def build_character(data, art_id, folder_full, target_dir, sub_dir, sub_path):
    """캐릭터 오류는 선택 필드만 제외하며 작품·포트폴리오에는 영향을 주지 않는다."""
    try:
        if not isinstance(data, dict):
            raise ValueError('character는 객체여야 합니다')
        name = validate_character_name(data.get('name'))
        filename = data.get('sprite')
        if not isinstance(filename, str) or not filename or filename in ('.', '..') or '/' in filename or '\\' in filename:
            raise ValueError('sprite는 PNG 파일명이어야 합니다')
        target = Path(target_dir) / f'{sub_dir}_{Path(filename).stem}.png'
        source = Path(folder_full) / filename
        if not source.is_file():
            source = target
        image = load_character_sprite(source)
        left, top, right, bottom = image.getchannel('A').getbbox()
        pad_x = max(1, math.ceil((right - left) * .04))
        pad_y = max(1, math.ceil((bottom - top) * .04))
        image = image.crop((left - pad_x, top - pad_y, right + pad_x, bottom + pad_y))
        image.thumbnail((512, 512), Image.Resampling.LANCZOS)
        if source != target or not target.is_file():
            image.save(target, format='PNG', optimize=True)
        return {'spriteUrl': f'{CDN_BASE}/assets/media/{sub_dir}/{sub_path}/{target.name}', 'name': name}
    except (ValueError, TypeError, OSError, KeyError) as error:
        print(f'⚠️ [character 제외] {art_id}: {error}')
        return None


def character_entries(meta):
    """배열이 있으면 우선하고 단일 입력은 main으로 정규화한다."""
    if 'characters' in meta:
        return meta['characters']
    old = meta.get('character')
    return [{**old, 'key': 'main'}] if isinstance(old, dict) else []


def validate_character_key(key):
    if not isinstance(key, str) or not re.fullmatch(r'[a-z0-9_-]{1,32}', key):
        raise ValueError('캐릭터 key는 영문 소문자·숫자·밑줄·하이픈 1~32자여야 합니다')
    return key


def build_characters(meta, art_id, *args):
    if 'characters' in meta and 'character' in meta:
        print(f'⚠️ [character 제외] {art_id}: characters를 우선하고 단일 character는 무시합니다')
    entries = character_entries(meta)
    if not isinstance(entries, list):
        print(f'⚠️ [character 제외] {art_id}: characters는 배열이어야 합니다')
        return []
    result, seen = [], set()
    for index, entry in enumerate(entries):
        key = entry.get('key') if isinstance(entry, dict) else None
        try:
            validate_character_key(key)
            if index >= 6 or key in seen:
                raise ValueError('7번째 이후 캐릭터 또는 중복 key입니다')
            seen.add(key)
            character = build_character(entry, f'{art_id}#{key}', *args)
            if character:
                result.append({'key': key, **character})
        except (ValueError, TypeError) as error:
            print(f'⚠️ [character 제외] {art_id}#{key}: {error}')
    return result


def normalize_category(raw_cat):
    """메타 분류 글자를 표준 분류와 아이콘으로 맞춘다. 「캐릭터」·「무기」는 내 친구 월드용(docs/world_module_spec.md §3-1·§18)."""
    raw_cat = raw_cat if isinstance(raw_cat, str) else ''
    if "캐릭터" in raw_cat:
        return "캐릭터", "🧸"
    if "무기" in raw_cat:  # 아레나에서 쓰는 아이가 그린 무기(docs/world_module_spec.md §18)
        return "무기", "🗡️"
    if "종이접기" in raw_cat or "디자인" in raw_cat:
        return "종이접기/디자인", "📐"
    if "만들기" in raw_cat or "공예" in raw_cat:
        return "만들기/공예", "✂️"
    if "상장" in raw_cat or "기념" in raw_cat or "수상" in raw_cat:
        return "상장/기념", "🏆"
    if "탐구" in raw_cat or "프로젝트" in raw_cat or "연구" in raw_cat:
        return "탐구/프로젝트", "🔬"
    return "그림/미술", "🎨"


def school_start_years(config_path=None):
    """초등 1학년이 된 해. 화면과 같은 값을 쓰도록 kids/config.js의 schoolStartYear를 읽는다."""
    path = Path(config_path) if config_path else Path(__file__).resolve().parent.parent / 'kids' / 'config.js'
    found = re.findall(r"id:\s*'(son|daughter)'.*?schoolStartYear:\s*(\d{4})", path.read_text(encoding='utf-8'), re.S)
    years = {{'son': 'minsu', 'daughter': 'minseo'}[key]: int(year) for key, year in found}
    if set(years) != {'minsu', 'minseo'}:
        raise ValueError(f'kids/config.js에서 두 아이의 schoolStartYear를 찾지 못했습니다: {years}')
    return years


def school_info(sub_dir, date_ymd, start_years=None):
    """작품 날짜(YYYY-MM-DD) → 그때의 학년·학기·보관 폴더. 학년은 3월 1일에 바뀐다 (kids/config.js ChildGrade와 같은 규칙)."""
    year, month = int(date_ymd[:4]), int(date_ymd[5:7])
    school_year = year if month >= 3 else year - 1
    semester = '1학기' if 3 <= month <= 8 else '2학기'
    if sub_dir == 'together':
        return {'grade': '민수 & 민서 합작', 'stage': '초등', 'stage_name': '민수 & 민서 합작',
                'semester': semester, 'sub_path': f'{school_year}_elem'}
    grade = school_year - (start_years or school_start_years())[sub_dir] + 1
    if grade > 9:
        stage, school, code, n = '고등', '고등학교', 'high', grade - 9
    elif grade > 6:
        stage, school, code, n = '중등', '중학교', 'mid', grade - 6
    else:
        stage, school, code, n = '초등', '초등학교', 'elem', max(1, grade)
    return {'grade': f'{n}학년', 'stage': stage, 'stage_name': f'{school} {n}학년',
            'semester': semester, 'sub_path': f'{school_year}_{code}_{n}'}


def registered_sub_path(item, sub_dir):
    """이미 갤러리에 있는 작품의 보관 폴더 이름. 새 작품이면 None."""
    m = re.search(rf"/assets/media/{sub_dir}/([^/]+)/", str((item or {}).get('imageUrl') or ''))
    return m.group(1) if m else None


def run():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    project_root = os.path.dirname(script_dir)
    parent_dir = os.path.dirname(project_root)
    
    upload_base = os.path.join(project_root, 'uploads', 'ex', '갤러리')
    sf_dir = os.path.join(upload_base, '새 폴더')
    
    archive_root = os.path.join(parent_dir, 'kids-archive')
    archive_media_base = os.path.join(archive_root, 'assets', 'media')
    archive_master_js = os.path.join(archive_root, 'data', 'archive-master-data.js')
    
    output_js = os.path.join(project_root, 'kids', 'data', 'gallery-data.js')
    meta_json_path = os.path.join(project_root, 'kids', 'data', 'gallery-meta.json')
    
    if not os.path.exists(upload_base):
        print(f"❌ 업로드 경로가 존재하지 않습니다: {upload_base}")
        return

    # 🧹 아카이브 내 오등록된 일기/비작품 파일 자동 정화
    for wrong_file in ['minsu_20260908_민수일기_보건수업.jpg', 'minsu_20260909_민수일기_반려동물체험.jpg']:
        wf_path = os.path.join(archive_media_base, 'minsu', '2026_elem_5', wrong_file)
        if os.path.exists(wf_path):
            try:
                os.remove(wf_path)
                print(f"🧹 아카이브 내 비작품 파일 삭제 정화: {wrong_file}")
            except Exception:
                pass

    sf_files = os.listdir(sf_dir) if os.path.exists(sf_dir) else []
    
    # 커스텀 메타데이터 불러오기
    meta_dict = {}
    if os.path.exists(meta_json_path):
        try:
            with open(meta_json_path, 'r', encoding='utf-8') as f:
                meta_dict = json.load(f)
        except Exception as e:
            print(f"⚠️ gallery-meta.json 읽기 오류 (무시됨): {e}")

    # 다른 작품의 서브 이미지(subImages)로 등록된 파일 매핑
    sub_image_to_parent = {}
    diff_images = set()
    character_images = set()
    for pid, m in meta_dict.items():
        for sf in m.get('subImages', []):
            sub_image_to_parent[sf] = pid
        diff = m.get('spotDiff')
        if isinstance(diff, dict) and isinstance(diff.get('modifiedImage'), str):
            diff_images.add(Path(diff['modifiedImage']).stem)
        entries = m.get('characters', [])
        entries = entries if isinstance(entries, list) else []
        for character in entries + [m.get('character')]:
            if isinstance(character, dict) and isinstance(character.get('sprite'), str):
                character_images.add(Path(character['sprite']).stem)

    # 기존 gallery-data.js 및 archive-master-data.js 로드하여 보존
    existing_items_map = {}
    if os.path.exists(output_js):
        try:
            with open(output_js, 'r', encoding='utf-8') as f:
                m = re.search(r'const DEFAULT_GALLERY_DATA = (\[.*?\]);', f.read(), re.S)
            if m:
                for it in json.loads(m.group(1)):
                    if isinstance(it, dict) and it.get('id'):
                        existing_items_map[it['id']] = it
        except Exception as e:
            print(f"⚠️ 기존 gallery-data.js 읽기 오류 (무시됨): {e}")

    existing_archive_map = {}
    if os.path.exists(archive_master_js):
        try:
            with open(archive_master_js, 'r', encoding='utf-8') as f:
                m = re.search(r'const ARCHIVE_MASTER_DATA = (\[.*?\]);', f.read(), re.S)
            if m:
                for it in json.loads(m.group(1)):
                    if isinstance(it, dict) and it.get('id'):
                        existing_archive_map[it['id']] = it
        except Exception as e:
            print(f"⚠️ 기존 archive-master-data.js 읽기 오류 (무시됨): {e}")

    items = []
    archive_entries = []
    
    start_years = school_start_years()
    # 폴더 스캔: (폴더 상대경로, 작가명, 작가키, 서브폴더명). 학년·보관 폴더는 작품마다 날짜로 정한다 (school_info)
    scan_configs = [
        ('민수', '민수', 'son', 'minsu'),
        ('민서', '민서', 'daughter', 'minseo'),
        ('.', '공동', 'together', 'together')
    ]
    
    for folder_rel, author_name, author_key, sub_dir in scan_configs:
        folder_full = os.path.normpath(os.path.join(upload_base, folder_rel))
        if not os.path.exists(folder_full):
            continue
            
        files = [f for f in sorted(os.listdir(folder_full)) if os.path.isfile(os.path.join(folder_full, f))]
        
        for f in files:
            base_name, ext = os.path.splitext(f)
            ext_lower = ext.lower()
            if ext_lower not in ('.jpg', '.jpeg', '.png', '.webp'):
                continue
                
            full_source = os.path.join(folder_full, f)
            
            # 🛡️ 갤러리 비작품 파일(일기/생활기록 등) 자동 격리 및 스캔 제외
            if '일기' in f or 'diary' in f.lower() or f.startswith('.'):
                diary_dir = os.path.join(project_root, 'uploads', 'ex', '일기', author_name)
                os.makedirs(diary_dir, exist_ok=True)
                dest_diary_path = os.path.join(diary_dir, f)
                try:
                    if not os.path.exists(dest_diary_path):
                        shutil.move(full_source, dest_diary_path)
                        print(f"📦 일기 사진 전용 폴더로 자동 격리 이동: {f} -> uploads/ex/일기/{author_name}/")
                    else:
                        os.remove(full_source)
                        print(f"📦 일기 사진 정리 완료: {f}")
                except Exception as me:
                    print(f"⚠️ 일기 파일 격리 오류: {me}")
                continue

            # 다른 작품의 서브 이미지로 묶인 파일인 경우 단독 카드 생성 스킵 (부모 작품에서 변환 및 묶음 처리)
            is_sprite = (base_name in character_images or (ext_lower == '.png' and re.fullmatch(r'.+_sprite(?:_[a-z0-9_-]{1,32})?', base_name))) and f'art_{sub_dir}_{base_name}' not in meta_dict
            if f in sub_image_to_parent or base_name in diff_images or is_sprite:
                continue
            
            # 새 폴더에 누끼 png가 존재하는지 확인
            candidate_png = [x for x in sf_files if os.path.splitext(x)[0] == base_name and x.lower().endswith('.png')]
            
            has_cutout = False
            chosen_source = full_source
            if ext_lower == '.png':
                has_cutout = True
            elif candidate_png:
                chosen_source = os.path.join(sf_dir, candidate_png[0])
                has_cutout = True
                
            # 파일 식별 및 대상 경로
            if f == '20260902_003203.jpg' and author_name == '민수':
                art_id = 'art_ms_real_01'
                dest_filename = 'minsu_cubism_art_20260902.jpg'
            elif f == '20260902_013104.jpg' and author_name == '민서':
                art_id = 'art_ms_real_02'
                dest_filename = 'minseo_mini_garden_20260902.jpg'
            else:
                art_id = f'art_{sub_dir}_{base_name}'
                target_ext = '.png' if has_cutout else '.jpg'
                dest_filename = f'{sub_dir}_{base_name}{target_ext}'
                
            # 작품 날짜: 메타데이터 → 파일 이름 앞 8자리 → (이미 등록된 작품) 등록된 날짜 → 파일을 고친 날
            meta = meta_dict.get(art_id, {})
            registered = existing_items_map.get(art_id) or {}
            if len(base_name) >= 8 and base_name[:8].isdigit():
                date_str = f"{base_name[:4]}-{base_name[4:6]}-{base_name[6:8]}"
            else:
                date_str = registered.get('date') or f"{datetime.fromtimestamp(os.path.getmtime(full_source)):%Y-%m-%d}"
            art_date = meta.get("date") or date_str
            info = school_info(sub_dir, art_date, start_years)
            # 이미 등록된 작품은 날짜를 고쳐도 사진 주소(폴더)를 옮기지 않는다
            sub_path = registered_sub_path(registered, sub_dir) or info['sub_path']
            target_dir = os.path.join(archive_media_base, sub_dir, sub_path)
            os.makedirs(target_dir, exist_ok=True)

            rel_archive_media = f"assets/media/{sub_dir}/{sub_path}/{dest_filename}"
            dest_full = os.path.join(target_dir, dest_filename)
            cdn_url = f"{CDN_BASE}/{rel_archive_media}"
            
            # 대상 파일이 없거나 소스가 더 최신인 경우 리사이즈 및 변환 후 kids-archive에 저장
            need_convert = not os.path.exists(dest_full) or os.path.getmtime(chosen_source) > os.path.getmtime(dest_full)
            if need_convert:
                try:
                    with Image.open(chosen_source) as img:
                        if not has_cutout:
                            img = ImageOps.exif_transpose(img)
                        w, h = img.size
                        max_dim = 1200
                        if max(w, h) > max_dim:
                            scale = max_dim / max(w, h)
                            img = img.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
                            
                        if has_cutout:
                            img.save(dest_full, format='PNG', optimize=True)
                        else:
                            if img.mode in ('RGBA', 'P'):
                                img = img.convert('RGB')
                            img.save(dest_full, format='JPEG', quality=85, optimize=True)
                    print(f"✨ 아카이브 최적화 변환: {dest_filename}")
                except Exception as e:
                    print(f"⚠️ 변환 실패 ({chosen_source}): {e}")
                    continue
                    
            # 메타데이터 매핑
            num_str = base_name[-4:] if len(base_name) >= 4 else base_name
            default_title = f"{author_name}의 창의 예술 작품 ({num_str})"
            default_cat = "만들기/공예" if has_cutout else "그림/미술"
            default_icon = "✂️" if has_cutout else "🎨"
            title = meta.get("title", default_title)
            
            # 표준 분야 정규화 (5대 분류 + 캐릭터)
            raw_cat = meta.get("category", default_cat)
            raw_icon = meta.get("categoryIcon", default_icon)
            category, category_icon = normalize_category(raw_cat)

            artist_note = meta.get("artistNote", f"{author_name}가 정성을 듬뿍 담아 완성한 소중하고 멋진 작품입니다.")
            likes = meta.get("likes", 0)
            stickers = meta.get("stickers", { "heart": 0, "thumb": 0, "star": 0, "trophy": 0 })
            comments = meta.get("comments", [])
            grade_str = meta.get("grade", info['grade'])

            # 🖼️ 다중 이미지(galleryImages) 묶음 구성
            gallery_images = [cdn_url]
            archive_gallery_images = [rel_archive_media]
            for sub_f in meta.get("subImages", []):
                sub_base, sub_ext = os.path.splitext(sub_f)
                sub_target_ext = '.png' if sub_ext.lower() == '.png' else '.jpg'
                sub_dest_filename = f'{sub_dir}_{sub_base}{sub_target_ext}'
                sub_rel_archive = f"assets/media/{sub_dir}/{sub_path}/{sub_dest_filename}"
                sub_cdn = f"{CDN_BASE}/{sub_rel_archive}"
                
                sub_full_source = os.path.join(folder_full, sub_f)
                sub_dest_full = os.path.join(target_dir, sub_dest_filename)
                if os.path.exists(sub_full_source):
                    if not os.path.exists(sub_dest_full) or os.path.getmtime(sub_full_source) > os.path.getmtime(sub_dest_full):
                        try:
                            with Image.open(sub_full_source) as simg:
                                simg = ImageOps.exif_transpose(simg)
                                sw, sh = simg.size
                                max_dim = 1200
                                if max(sw, sh) > max_dim:
                                    scale = max_dim / max(sw, sh)
                                    simg = simg.resize((int(sw * scale), int(sh * scale)), Image.Resampling.LANCZOS)
                                if sub_target_ext == '.png':
                                    simg.save(sub_dest_full, format='PNG', optimize=True)
                                else:
                                    if simg.mode in ('RGBA', 'P'):
                                        simg = simg.convert('RGB')
                                    simg.save(sub_dest_full, format='JPEG', quality=85, optimize=True)
                            print(f"✨ 서브 이미지 아카이브 최적화 변환: {sub_dest_filename}")
                        except Exception as se:
                            print(f"⚠️ 서브 이미지 변환 실패 ({sub_full_source}): {se}")
                
                gallery_images.append(sub_cdn)
                archive_gallery_images.append(sub_rel_archive)

            item_obj = {
                "id": art_id,
                "author": author_name,
                "authorKey": author_key,
                "title": title,
                "category": category,
                "categoryIcon": category_icon,
                "date": art_date,
                "grade": grade_str,
                "imageUrl": cdn_url,
                "galleryImages": gallery_images,
                "hasCutout": has_cutout,
                "artistNote": artist_note,
                "likes": likes,
                "stickers": stickers,
                "comments": comments
            }
            if meta.get("videoUrl"):
                item_obj["videoUrl"] = meta["videoUrl"]
            if meta.get("videoBtnText"):
                item_obj["videoBtnText"] = meta["videoBtnText"]
            if 'spotDiff' in meta:
                diff = build_spot_diff(meta['spotDiff'], art_id, has_cutout, folder_full,
                                       dest_full, target_dir, sub_dir, sub_path)
                if diff:
                    item_obj['spotDiff'] = diff
            characters = build_characters(meta, art_id, folder_full, target_dir, sub_dir, sub_path)
            if characters:
                item_obj['characters'] = characters
            items.append(item_obj)
            existing_items_map[art_id] = item_obj

            # archive entry
            learning_pts = []
            if "입체" in title or "큐비즘" in title or "액자" in title or "온실" in title or "트리" in title or "테라리움" in title:
                learning_pts.append("공간 감각 및 입체 조형 구조화 능력 발휘")
            if category == "만들기/공예" or category == "만들기/입체공예":
                learning_pts.append("다양한 자연물 및 복합 재료를 활용한 소근육 응용력")
            elif category == "캐릭터":
                learning_pts.append("나만의 캐릭터를 상상하고 모습·성격을 설계하는 창작력")
            elif category == "무기":
                learning_pts.append("상상한 도구의 모양과 쓰임새를 디자인하는 창작력")
            else:
                learning_pts.append("선과 색채의 조화를 통한 시각적 감정 표현력")
            learning_pts.append(f"{author_name}만의 독창적인 예술적 상상력과 미적 탐구")

            arch_entry = {
                "id": art_id,
                "student": author_name,
                "studentKey": 'minsu' if author_name == '민수' else ('minseo' if author_name == '민서' else 'together'),
                "stage": info['stage'],
                "stageName": info['stage_name'],
                "year": int(art_date[:4]),
                "semester": info['semester'],
                "date": art_date,
                "category": category,
                "categoryIcon": category_icon,
                "title": title,
                "coverImage": rel_archive_media,
                "galleryImages": archive_gallery_images,
                "description": artist_note,
                "learningPoints": learning_pts,
                "awards": "가족 갤러리 명예의 전당 등록",
                "likes": likes,
                "reactions": stickers,
                "comments": comments
            }
            archive_entries.append(arch_entry)
            existing_archive_map[art_id] = arch_entry
            
    # gallery-meta.json 변경사항이 기존 작품에도 반영되도록 업데이트
    for art_id, item_obj in existing_items_map.items():
        if art_id in meta_dict:
            m = meta_dict[art_id]
            if m.get('title'):
                item_obj['title'] = m['title']
            if m.get('category'):
                item_obj['category'] = m['category']
            if m.get('categoryIcon'):
                item_obj['categoryIcon'] = m['categoryIcon']
            if m.get('date'):
                item_obj['date'] = m['date']
            if m.get('artistNote'):
                item_obj['artistNote'] = m['artistNote']
            if m.get('grade'):
                item_obj['grade'] = m['grade']
            if m.get('videoUrl'):
                item_obj['videoUrl'] = m['videoUrl']
            if m.get('videoBtnText'):
                item_obj['videoBtnText'] = m['videoBtnText']

    for art_id, arch_obj in existing_archive_map.items():
        if art_id in meta_dict:
            m = meta_dict[art_id]
            if m.get('title'):
                arch_obj['title'] = m['title']
            if m.get('category'):
                arch_obj['category'] = m['category']
            if m.get('categoryIcon'):
                arch_obj['categoryIcon'] = m['categoryIcon']
            if m.get('date'):
                arch_obj['date'] = m['date']
            if m.get('artistNote'):
                arch_obj['description'] = m['artistNote']

    # 정렬: 공동 작품 최우선 -> 날짜 최신순
    combined_items = list(existing_items_map.values())
    together_list = [x for x in combined_items if x.get('author') == '공동']
    other_list = [x for x in combined_items if x.get('author') != '공동']
    other_list.sort(key=lambda x: str(x.get('date', '')), reverse=True)
    final_list = together_list + other_list
    
    # kids-school gallery-data.js 출력
    js_content = "// 🎨 kids/data/gallery-data.js (공부방 꿈나무 갤러리 마스터 데이터)\n"
    js_content += "// ※ 미디어 원본은 kids-archive (Single Source of Truth)의 CDN URL을 참조합니다.\n\n"
    js_content += "const DEFAULT_GALLERY_DATA = " + json.dumps(final_list, ensure_ascii=False, indent=2) + ";\n\n"
    js_content += """if (typeof window !== 'undefined') {
  window.DEFAULT_GALLERY_DATA = DEFAULT_GALLERY_DATA;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DEFAULT_GALLERY_DATA };
}
"""
    with open(output_js, 'w', encoding='utf-8') as f:
        f.write(js_content)

    # kids-archive/data/archive-master-data.js 출력
    if os.path.exists(archive_root):
        combined_archive = list(existing_archive_map.values())
        archive_together = [x for x in combined_archive if x.get('student') == '공동']
        archive_other = [x for x in combined_archive if x.get('student') != '공동']
        archive_other.sort(key=lambda x: str(x.get('date', '')), reverse=True)
        final_archive = archive_together + archive_other

        archive_js_content = """// 🏛️ kids-archive/data/archive-master-data.js
// 김s 디지털 성장 아카이브 & 평생 포트폴리오 마스터 데이터베이스
// ※ 단일 원천(Single Source of Truth)으로 관리되며 초·중·고 12년 성장 기록을 영구 보존합니다.

const ARCHIVE_MASTER_DATA = """ + json.dumps(final_archive, ensure_ascii=False, indent=2) + """;

if (typeof window !== 'undefined') {
  window.ARCHIVE_MASTER_DATA = ARCHIVE_MASTER_DATA;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ARCHIVE_MASTER_DATA };
}
"""
        with open(archive_master_js, 'w', encoding='utf-8') as f:
            f.write(archive_js_content)
        print(f"🏛️ kids-archive 마스터 데이터 동기화 완료: {archive_master_js}")
        
    print(f"\n🎉 갤러리 동기화 완료! 총 {len(final_list)}개 작품이 등록되었습니다.")
    print(f"📁 결과 파일: {output_js}")

if __name__ == '__main__':
    run()
