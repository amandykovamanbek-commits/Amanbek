#!/usr/bin/env bash
# init.sh <project_dir> [source_video...]  -> папка проекта с шаблоном, шрифтами, src/ assets/ work/ out/
set -euo pipefail
SK="$(cd "$(dirname "$0")/.." && pwd)"
P="$1"; shift || true
mkdir -p "$P"/{src,assets,work,out}
cp "$SK/assets/template/index.html" "$P/index.html"
mkdir -p "$P/fonts" && cp "$SK"/assets/fonts/*.ttf "$P/fonts/"
for f in "$@"; do cp "$f" "$P/src/"; done
python3 -c "import faster_whisper" 2>/dev/null || pip install -q faster-whisper 2>&1 | tail -1
echo "project: $P"; ls "$P/src"
for f in "$P"/src/*; do
  [ -f "$f" ] || continue
  echo "== $(basename "$f")"
  ffprobe -v error -show_entries format=duration:stream=codec_type,width,height,r_frame_rate -of compact "$f" || true
done
