#!/bin/bash
# Render a film in 360-frame lossless segments (the headless browser tires on long runs), then encode once, so there are no seams.
#   tools/render_clip.sh <film> <seconds> <out.mp4> [audio.wav] [fps=60]
#   env: SCALE=0.5 (half resolution), QS='&simdensity=0.5' (extra page params), FROM=seconds (start later)
set -e
film=$1; dur=$2; out=$3; audio=$4; fps=${5:-60}
cd "$(dirname "$0")/.."
n=$(python3 -c "print(round($dur*$fps))")
tmp=renders/tmp_$film; mkdir -p $tmp; rm -f $tmp/seg*.mp4 $tmp/list.txt
i=0; a=$(python3 -c "print(round(${FROM:-0}*$fps))"); n=$((n + a))
while [ $a -lt $n ]; do
  b=$((a+360)); [ $b -gt $n ] && b=$n
  node tools/run.mjs render "engine/index.html?film=$film${QS}" $tmp/seg$i.mp4 $a $b $fps ${SCALE:-1} 0 > $tmp/seg$i.log 2>&1 || { echo "segment $i failed"; tail -3 $tmp/seg$i.log; exit 1; }
  echo "file 'seg$i.mp4'" >> $tmp/list.txt; i=$((i+1)); a=$b
done
vf='setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv'
if [ -n "$audio" ]; then
  ffmpeg -v error -y -f concat -safe 0 -i $tmp/list.txt -i $audio -map 0:v -map 1:a -vf $vf -c:v libx264 -preset slow -crf 16 -tune grain -pix_fmt yuv420p \
    -c:a aac -b:a 192k -shortest -movflags +faststart $out
else
  ffmpeg -v error -y -f concat -safe 0 -i $tmp/list.txt -vf $vf -c:v libx264 -preset slow -crf 16 -tune grain -pix_fmt yuv420p -movflags +faststart $out
fi
rm -f $tmp/seg*.mp4
echo "wrote $out ($n frames)"
