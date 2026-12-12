#!/bin/sh
# « Recommence » (Silhouette Rhythm) — one-command build. Needs the Lemo-Opuscar library (LIB) with deps installed.
set -e
LIB=${LIB:-/root/lemo-opuscar}; export LIB
HERE=$(cd "$(dirname "$0")" && pwd); V="$HERE/../motivation-voix"; PY="$LIB/.venv/bin/python"
cd "$LIB"
$PY core/tts/tts.py "$V/lines.json" "$V/out"                       # 1. voice-over (Kokoro ff_siwis, offline)
$PY core/tts/asr_check.py "$V/lines.json" "$V/out" --lang fr       # 2. every line transcribes back
$PY "$V/make_timeline.py" && cp "$V/timeline.json" "$HERE/"        # 3. shared timeline
node core/render/events.mjs "$HERE" --size 1080x1920               # 4. footfalls and splashes → events.json
$PY "$HERE/score.py"                                               # 5. original score (log drum on every footfall) → out/score.wav
$PY "$HERE/mix.py"                                                 # 6. water foley + voice + ducked score → out/mix.wav
$PY "$V/subs.py" "$HERE/subtitles_fr.srt"                          # 7. subtitles (.srt; burned in the picture)
node core/render/video.mjs "$HERE" --fps 30 --size 1080x1920 --workers 3 --out "$HERE/out/video.mp4"   # 8. picture (slow without a GPU)
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/recommence-silhouette.mp4" 30 1   # 9. −14 LUFS, light grain
ffmpeg -v error -y -ss 17.8 -i "$HERE/recommence-silhouette.mp4" -frames:v 1 -q:v 2 "$HERE/poster.jpg"
