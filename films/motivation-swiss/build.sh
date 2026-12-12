#!/bin/sh
# « Recommence » (Swiss Motion Graphics) — one-command build. Needs the Lemo-Opuscar library (LIB) with deps installed.
set -e
LIB=${LIB:-/root/lemo-opuscar}; export LIB
HERE=$(cd "$(dirname "$0")" && pwd); V="$HERE/../motivation-voix"; PY="$LIB/.venv/bin/python"
cd "$LIB"
$PY core/tts/tts.py "$V/lines.json" "$V/out"                       # 1. voice-over (Kokoro ff_siwis, offline)
$PY core/tts/asr_check.py "$V/lines.json" "$V/out" --lang fr       # 2. every line transcribes back (mismatches: 0)
$PY "$V/make_timeline.py" && cp "$V/timeline.json" "$HERE/"        # 3. shared timeline: voice placement, word times, cues
$PY "$HERE/score.py"                                               # 4. original score → out/score.wav
node core/render/events.mjs "$HERE" --size 1080x1920               # 5. sound events → events.json
$PY "$HERE/mix.py"                                                 # 6. foley + voice + ducked score → out/mix.wav
$PY "$V/subs.py" "$HERE/subtitles_fr.srt"                          # 7. subtitles (.srt; burned in the picture)
node core/render/video.mjs "$HERE" --fps 30 --size 1080x1920 --workers 4 --out "$HERE/out/video.mp4"   # 8. picture
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/recommence-swiss.mp4" 30 0     # 9. −14 LUFS, no grain
node core/render/still.mjs "$HERE" 23.5 --size 1080x1920 --out "$HERE/out/still" --prefix po_ && cp "$HERE/out/still/po_23.5.jpg" "$HERE/poster.jpg"
