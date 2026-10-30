#!/bin/zsh
# The Happy Rock (v2) — one-command rebuild of the whole film from source.
#   ./build_v2.sh            render every scene (skipping segments already rendered), mix the sound, assemble, deliver
#   FRESH=1 ./build_v2.sh    throw away old scene renders first
# Needs: node + playwright-core (headless Chromium), ffmpeg, python3 with numpy/scipy/soundfile/numba, and the voice takes in gen/voices.
# One render at a time: this machine has 8 GB, and two headless GPU sessions at once can crash.
set -e
cd "$(dirname "$0")"
[[ -n "$FRESH" ]] && rm -f renders/v2/final/*_seg*.mp4 renders/v2/final/*_ll.mp4
python3 tools/title_font_strokes.py "The Happy Rock" gen/title_strokes.json --cap 104 --cx 690 --baseline 240
./tools/render_scene.sh v2d 31.5
for s in "s02_special 29.0" "s03_gift 16.8" "s04_lucky 14.2" "s05_racing 15.5" "s06_belike 11.2" "s07_spring 23.8" "s09_summer 25.5" \
         "s10_autumn 29.0" "s11_fading 15.6" "s12_rain 28.0" "s14_white 127.0"; do
  ./tools/render_scene.sh ${=s}
done
python3 tools/sound_v2c.py
python3 tools/sound_full.py
python3 tools/test_audio.py renders/v2/final/full_audio.json renders/v2/final/full_audio.wav
python3 tools/assemble_v2.py
echo "delivered to deliver/v2/"
