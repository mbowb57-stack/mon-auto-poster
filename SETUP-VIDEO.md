# Outils vidéo (environnement cloud)

L'environnement cloud est temporaire : au début d'une nouvelle session, lancer `bash scripts/setup-video-tools.sh` (environ 10 min la première fois).

| Outil | Rôle | Installation |
|---|---|---|
| FFmpeg 7 | couper, convertir | build statique dans `/usr/local/bin` (Ubuntu fournit la 6.x) |
| Chromium | rendu des animations | déjà présent (`/opt/pw-browsers/...`) |
| Remotion | animations en React | `cd video && npm install` |
| Manim | animations explicatives | venv `/opt/manim` (`pip install manim`) + `libcairo2-dev libpango1.0-dev` |
| Blender | 3D (piloté par script) | `apt-get install blender` |
| whisper.cpp | sous-titres depuis la voix | compilé dans `/opt/whisper.cpp`, `whisper-cli` sur le PATH |
| yt-dlp | télécharger des vidéos | venv `/opt/yt-dlp` |
| Skills de montage | `/short-editing`, `/studio-setup`… | `.claude/skills/`, puis `node .claude/skills/short-editing/engine/setup.mjs` |
| Lemo-Opuscar | 99 styles de films faits en code (`/lemo-opuscar`) | `.claude/skills/lemo-opuscar/`, bibliothèque dans `~/lemo-opuscar` (MIT + CC BY-NC 4.0 : guides et démos non commerciaux) |

Rendu Remotion de test : `cd video && npx remotion render src/index.ts Demo out/demo.mp4`
