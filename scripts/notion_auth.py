# -*- coding: utf-8 -*-
"""
kids-school-main/scripts/notion_auth.py — 공부방 전용 minmin-notion 가족 인증(X-Family-Key) 헬퍼

- 별도 저장소인 kids-school-main의 독립성을 유지하기 위해 master-tower 모듈에 의존하지 않는다.
- 환경변수 FAMILY_ACCESS_KEY → kids-school-main/.env → 상위 작업 폴더 .env 순으로 조회한다.
"""
from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Mapping

_SCHOOL_ROOT = Path(__file__).resolve().parent.parent
_INLINE_COMMENT_RE = re.compile(r"\s+#.*$")


def _parse_env_value(raw: str) -> str:
    val = raw.strip()
    if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"'):
        return val[1:-1].strip()
    return _INLINE_COMMENT_RE.sub("", val).strip()


def _read_key_from_env_file(path: Path, key_name: str = "FAMILY_ACCESS_KEY") -> str:
    if not path.is_file():
        return ""
    try:
        for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
            s = line.strip()
            if not s or s.startswith("#"):
                continue
            if s.startswith("export "):
                s = s[7:].strip()
            if "=" not in s:
                continue
            k, v = s.split("=", 1)
            if k.strip() == key_name:
                return _parse_env_value(v)
    except OSError:
        return ""
    return ""


def load_family_access_key() -> str:
    val = os.environ.get("FAMILY_ACCESS_KEY", "").strip()
    if val:
        return val
    candidates = [_SCHOOL_ROOT / ".env", _SCHOOL_ROOT.parent / ".env", Path.cwd() / ".env"]
    seen: set[Path] = set()
    for path in candidates:
        rp = path.resolve()
        if rp in seen:
            continue
        seen.add(rp)
        found = _read_key_from_env_file(rp)
        if found:
            return found
    return ""


def with_family_key(headers: Mapping[str, str] | None = None, *, family_key: str | None = None) -> dict[str, str]:
    merged: dict[str, str] = dict(headers) if headers else {}
    existing_fk = next((k for k in list(merged.keys()) if k.lower() == "x-family-key"), None)
    if existing_fk is not None:
        if not str(merged[existing_fk]).strip():
            del merged[existing_fk]
        return merged
    key = (family_key if family_key is not None else load_family_access_key()).strip()
    if key:
        merged["X-Family-Key"] = key
    return merged
