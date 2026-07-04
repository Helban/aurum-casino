"""Download latin woff2 subsets for AURUM from Google Fonts (stdlib only)."""
from __future__ import annotations

import re
import urllib.request
from pathlib import Path

FONTS_CSS_URL = (
    "https://fonts.googleapis.com/css2"
    "?family=Cinzel:wght@700&family=Manrope:wght@400;600;800&display=swap"
)
# Chrome UA so Google Fonts serves woff2 instead of legacy ttf
WOFF2_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0 Safari/537.36"
)
FONTS_DIR = Path(__file__).resolve().parent.parent / "assets" / "fonts"
# Cinzel 700 + Manrope 400/600/800 (Manrope may collapse into one variable file)
EXPECTED_FACE_COUNT = 4

FACE_BLOCK_RE = re.compile(r"/\* ([a-z-]+) \*/\s*@font-face\s*\{([^}]+)\}")
FAMILY_RE = re.compile(r"font-family:\s*'([^']+)'")
WEIGHT_RE = re.compile(r"font-weight:\s*(\d+)")
WOFF2_URL_RE = re.compile(r"url\((https://[^)]+\.woff2)\)")


def fetch_text(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": WOFF2_USER_AGENT})
    with urllib.request.urlopen(request, timeout=30) as reply:
        return reply.read().decode("utf-8")


def fetch_binary(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": WOFF2_USER_AGENT})
    with urllib.request.urlopen(request, timeout=30) as reply:
        return reply.read()


def download_latin_subsets() -> None:
    FONTS_DIR.mkdir(parents=True, exist_ok=True)
    stylesheet = fetch_text(FONTS_CSS_URL)
    saved_count = 0
    for subset_name, face_body in FACE_BLOCK_RE.findall(stylesheet):
        if subset_name != "latin":
            continue
        family_match = FAMILY_RE.search(face_body)
        weight_match = WEIGHT_RE.search(face_body)
        woff2_match = WOFF2_URL_RE.search(face_body)
        if not (family_match and weight_match and woff2_match):
            continue
        family_slug = family_match.group(1).lower().replace(" ", "-")
        target_path = FONTS_DIR / f"{family_slug}-{weight_match.group(1)}.woff2"
        target_path.write_bytes(fetch_binary(woff2_match.group(1)))
        print(f"saved {target_path.name} ({target_path.stat().st_size} B)")
        saved_count += 1
    if saved_count != EXPECTED_FACE_COUNT:
        raise RuntimeError(f"expected {EXPECTED_FACE_COUNT} latin faces, saved {saved_count}")


if __name__ == "__main__":
    download_latin_subsets()
