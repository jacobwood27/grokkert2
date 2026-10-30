#!/bin/zsh
# v5: the whole film at half resolution, painted once (no per-drawing repaint, no held drawings: everything moves at 60 fps; the drawn
# people keep their 12-a-second line), two render queues at once, then assembled with renders/v5/full_audio.wav into deliver/v5
cd /Users/voyager/proj/grokkert2
export SCALE=0.5 OUTDIR=renders/v5/half QS='&simdensity=0.5'
q() { for s in "$@"; do parts=(${=s}); echo "== ${parts[1]} $(date +%H:%M:%S)"; tools/render_scene.sh ${parts[1]} ${parts[2]}; done; }
q "s14_white 123.2" "s06_belike 11.2" "s05_racing 15.5" "s04_lucky 14.2" "s03_gift 16.8" > renders/v5/q1.log 2>&1 &
q "v2d 31.5" "s02_special 29.0" "s07_spring 23.8" "s09_summer 25.5" "s10_autumn 29.0" "s11_fading 15.6" "s12_rain 31.0" > renders/v5/q2.log 2>&1 &
wait
while pgrep -f "test_audio.py renders/v5/full_audio.json" > /dev/null; do sleep 5; done
FIN=renders/v5/half OUT=deliver/v5 AUDIO=renders/v5/full_audio.wav python3 tools/assemble_v2.py
echo "== all done $(date +%H:%M:%S)"
