#!/bin/sh
# « Recommence » (Impasto Oil Painting) — one-command build. Needs the Lemo-Opuscar library (LIB) with deps installed.
set -e
LIB=${LIB:-/root/lemo-opuscar}; export LIB
HERE=$(cd "$(dirname "$0")" && pwd); V="$HERE/../motivation-voix"; PY="$LIB/.venv/bin/python"
cd "$LIB"; mkdir -p "$HERE/out"
$PY core/tts/tts.py "$V/lines.json" "$V/out"                       # 1. voice-over (Kokoro ff_siwis, offline)
$PY core/tts/asr_check.py "$V/lines.json" "$V/out" --lang fr       # 2. every line transcribes back
$PY "$V/make_timeline.py" && cp "$V/timeline.json" "$HERE/"        # 3. shared timeline
node core/render/events.mjs "$HERE" --size 1080x1920               # 4. knife scrapes, steps, fall → events.json
$PY "$HERE/score.py"                                               # 5. original score → out/score.wav
$PY "$HERE/mix.py"                                                 # 6. knife foley + wind + voice + ducked score → out/mix.wav
$PY "$V/subs.py" "$HERE/subtitles_fr.srt"                          # 7. subtitles (.srt; burned in the picture)
node core/render/video.mjs "$HERE" --fps 30 --size 1080x1920 --workers 3 --out "$HERE/out/video.mp4"   # 8. picture
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/recommence-impasto.mp4" 30 0     # 9. −14 LUFS, no grain (style rule)
ffmpeg -v error -y -ss 20.5 -i "$HERE/recommence-impasto.mp4" -frames:v 1 -q:v 2 "$HERE/poster.jpg"
