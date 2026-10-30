#!/bin/bash
# v6: join the full-resolution scenes (renders/v6/render_all.sh) with the soaking dissolves and the soundtrack, encode once, check it.
# Runs on the render box; the soundtrack (renders/v6/full_audio.wav + .json, mixed on the Mac) is copied there first.
cd "$(dirname "$0")/../.."
export PATH=$HOME/opt/ffmpeg-n8.1-latest-linux64-gpl-8.1/bin:$PATH
FIN=renders/v6/final OUT=deliver/v6 AUDIO=renders/v6/full_audio.wav python3 tools/assemble_v2.py && \
python3 tools/framecheck.py deliver/v6/the_happy_rock.mp4 60 > deliver/v6/framecheck.txt && \
ffmpeg -hide_banner -i deliver/v6/the_happy_rock.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:|LRA:" | tail -3 > deliver/v6/loudness.txt
echo "== assembled $(date +%H:%M:%S)"
