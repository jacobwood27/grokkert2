#!/bin/zsh
# render_scene.sh <film> <duration_s> : lossless 60 fps segments of <=372 frames, then a lossless concat -> renders/v2/final/<film>_ll.mp4
#   env: SCALE=0.5 OUTDIR=renders/v3/half (a half-resolution set in its own folder), QS='&hands=4&hold=12' (extra page params)
cd /Users/voyager/proj/grokkert2
film=$1; dur=$2; fps=60
total=$(python3 -c "print(round($dur*$fps))")
out=${OUTDIR:-renders/v2/final}; mkdir -p $out
list=$out/${film}_list.txt; : > $list
k=0; a=0
while (( a < total )); do
  b=$(( a + 372 )); (( b > total )) && b=$total
  seg=$out/${film}_seg$k.mp4
  if [[ ! -s $seg ]]; then
    node tools/run.mjs render "engine/index.html?film=$film${QS}" $seg $a $b $fps ${SCALE:-1} 0 > $out/${film}_seg$k.log 2>&1 || { echo "FAIL $film seg$k"; }
  fi
  echo "file '$(basename $seg)'" >> $list
  k=$((k+1)); a=$b
done
ffmpeg -v error -y -f concat -safe 0 -i $list -c copy $out/${film}_ll.mp4 && echo "done $film $(ffprobe -v error -show_entries stream=nb_frames -of csv=p=0 $out/${film}_ll.mp4) frames"
