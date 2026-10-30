#!/bin/zsh
# One-command rebuild of "The Happy Rock" from source.
#   ./build.sh            full 1920x1080 master + deliverables in deliver/
#   ./build.sh animatic   960x540 review cut
# Paid generations (voices, plates, sound effects) are cached in gen/ and are NOT re-run here.
# To regenerate them deliberately: python3 tools/tts.py | tools/plates.py | tools/sfx.py (each logs to docs/SPEND.csv).
set -euo pipefail
cd "$(dirname "$0")"
MODE=${1:-final}
export CHROMIUM_PATH=${CHROMIUM_PATH:-$HOME/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell}
[ -d tools/node_modules/playwright-core ] || (cd tools && npm i playwright-core --silent)

python3 tools/timeline.py                       # voice takes + storyboard -> gen/timeline.json
python3 audio/instruments.py --demos >/dev/null # the instrument kit (deterministic)
python3 tools/score_mix.py                      # score bus
python3 tools/sfx_mix.py                        # ambience + foley buses
python3 tools/mix.py                            # master mix -> gen/audio/mix.wav (-14 LUFS, <= -1 dBTP)
python3 tools/captions.py                       # deliver/the_happy_rock.en.srt

if [ "$MODE" = "animatic" ]; then
  python3 tools/render_film.py renders/animatic/animatic_video.mp4 --scale 0.5 --crf 20 --seg 1500 --tag animatic
  ./tools/deliver.sh renders/animatic/animatic_video.mp4 renders/animatic/animatic.mp4 review
else
  python3 tools/render_film.py renders/final/picture.mp4 --scale 1 --crf 16 --seg 1200 --tag final
  ./tools/deliver.sh renders/final/picture.mp4 deliver/the_happy_rock.mp4 final
fi
