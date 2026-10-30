#!/bin/zsh
# Mux picture + mix + captions and make the deliverables.
#   tools/deliver.sh PICTURE.mp4 OUT.mp4 [final|review]
set -euo pipefail
cd "$(dirname "$0")/.."
PIC=$1; OUT=$2; KIND=${3:-final}
DUR=$(python3 -c "import json;print(json.load(open('gen/timeline.json'))['dur'])")
SRT=deliver/the_happy_rock.en.srt
mkdir -p "$(dirname "$OUT")" deliver
# master: copy the picture, AAC audio, soft English subtitles; explicit duration (never -shortest)
ffmpeg -y -v error -i "$PIC" -i gen/audio/mix.wav -i "$SRT" -map 0:v -map 1:a -map 2 \
  -c:v copy -c:a aac -b:a 256k -ar 48000 -c:s mov_text -metadata:s:s:0 language=eng -metadata:s:s:0 title=English \
  -metadata title="The Happy Rock" -metadata artist="story by David Vasko" -t "$DUR" -movflags +faststart "$OUT"
if [ "$KIND" = "final" ]; then
  # phone copy: 720p, small, subtitles kept
  ffmpeg -y -v error -i "$OUT" -map 0 -vf "scale=-2:720:flags=lanczos,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv" \
    -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -c:a aac -b:a 128k -c:s mov_text -movflags +faststart deliver/the_happy_rock_phone.mp4
  # poster frame: Grokkert on his carved stand
  PT=$(python3 -c "import json;T=json.load(open('gen/timeline.json'));s={x['id']:x for x in T['scenes']};print(s['s03_special']['cues']['wonderful']+0.6)")
  ffmpeg -y -v error -ss "$PT" -i "$OUT" -frames:v 1 deliver/poster.png
  # contact sheet: one frame every 5 s
  ffmpeg -y -v error -i "$OUT" -vf "fps=1/5,scale=384:-2,tile=6x15" -frames:v 1 deliver/contact_sheet.png
fi
echo "delivered $OUT"
