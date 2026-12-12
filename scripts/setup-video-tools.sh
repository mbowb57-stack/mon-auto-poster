#!/usr/bin/env bash
# Réinstalle les outils vidéo dans une session cloud neuve (idempotent).
# Usage : bash scripts/setup-video-tools.sh   (depuis la racine du dépôt)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export DEBIAN_FRONTEND=noninteractive

# Blender, dépendances Manim, polices, voix de test
if ! command -v blender >/dev/null || ! fc-list | grep -q Montserrat; then
  apt-get update -qq
  apt-get install -y -qq --no-install-recommends blender libcairo2-dev libpango1.0-dev pkg-config \
    fonts-noto-core fonts-noto-color-emoji fonts-roboto fonts-open-sans fonts-lato \
    fonts-montserrat fonts-inter fonts-firacode fonts-dejavu espeak-ng cmake build-essential
fi

# FFmpeg 7+ (lemo-opuscar l'exige ; Ubuntu fournit la 6.x)
if ! /usr/local/bin/ffmpeg -version 2>/dev/null | head -1 | grep -qE 'version n?([7-9]|[1-9][0-9])\.'; then
  T=$(mktemp -d) && curl -fsSL -o "$T/ff.tar.xz" https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz
  tar xf "$T/ff.tar.xz" -C "$T" && install -m755 "$T"/ffmpeg-*-static/ffmpeg "$T"/ffmpeg-*-static/ffprobe /usr/local/bin/ && rm -rf "$T"
fi

# Manim et yt-dlp (environnements Python isolés)
[ -x /opt/manim/bin/manim ] || { python3 -m venv /opt/manim && /opt/manim/bin/pip install -q -U pip setuptools wheel manim; }
ln -sf /opt/manim/bin/manim /usr/local/bin/manim
[ -x /opt/yt-dlp/bin/yt-dlp ] || { python3 -m venv /opt/yt-dlp && /opt/yt-dlp/bin/pip install -q -U "yt-dlp[default]"; }
ln -sf /opt/yt-dlp/bin/yt-dlp /usr/local/bin/yt-dlp

# whisper.cpp (sous-titres)
if [ ! -x /opt/whisper.cpp/build/bin/whisper-cli ]; then
  [ -d /opt/whisper.cpp ] || git clone -q --depth 1 https://github.com/ggml-org/whisper.cpp /opt/whisper.cpp
  cmake -S /opt/whisper.cpp -B /opt/whisper.cpp/build -DCMAKE_BUILD_TYPE=Release -DWHISPER_BUILD_TESTS=OFF >/dev/null
  cmake --build /opt/whisper.cpp/build -j"$(nproc)" --config Release >/dev/null
fi
ln -sf /opt/whisper.cpp/build/bin/whisper-cli /usr/local/bin/whisper-cli

# Remotion
(cd "$ROOT/video" && npm install --no-audit --no-fund --silent)

# Moteur des skills de montage (modèle whisper, musiques, icônes)
export CHROME_PATH="${CHROME_PATH:-$(ls -d /opt/pw-browsers/chromium-*/chrome-linux64/chrome 2>/dev/null | head -1)}"
S="$ROOT/.claude/skills/short-editing/engine"
node "$S/setup.mjs" --check >/dev/null || node "$S/setup.mjs"

# Lemo-Opuscar (99 styles de films en code) : bibliothèque dans ~/lemo-opuscar + paquets
sh "$ROOT/.claude/skills/lemo-opuscar/scripts/setup.sh" deps voice music
echo "Outils vidéo prêts."
