#!/bin/bash
# v6: the whole film at full resolution (1920x1080, 60 fps, full sim density, painted once), on the render box (render@voyager):
#   tools/remote.sh sync && tools/remote.sh run 'nohup renders/v6/render_all.sh > renders/v6/render_all.log 2>&1 &'
# Every scene is cut into lossless segments of <= 372 frames (headless Chrome dies near 500); the segments go on one queue, longest first,
# served by two workers per GPU (the Quadro P4000 and the M5000, picked through Mesa's Vulkan device-select layer). A segment that
# fails (a lost WebGL context, a crash) is deleted and tried again, up to 3 times. Then each scene is joined losslessly into
# renders/v6/final/<scene>_ll.mp4. (Assembly with the sound: renders/v6/assemble.sh.)
cd "$(dirname "$0")/../.."
export PATH=$HOME/opt/node-v22.11.0-linux-x64/bin:$HOME/opt/ffmpeg-n8.1-latest-linux64-gpl-8.1/bin:$PATH
export CHROME_ARGS='--ignore-gpu-blocklist --enable-gpu-rasterization --disable-gpu-watchdog --disable-renderer-backgrounding --disable-background-timer-throttling --use-angle=vulkan --enable-features=Vulkan'
OUT=renders/v6/final; Q=renders/v6/queue; mkdir -p $OUT $Q
SCENES="v2d:31.5 s02_special:29.0 s03_gift:16.8 s04_lucky:14.2 s05_racing:15.5 s06_belike:11.2 s07_spring:23.8 s09_summer:25.5 s10_autumn:29.0 s11_fading:15.6 s12_rain:31.0 s14_white:123.2"
# tasks: "<cost> <scene> <k> <a> <b>", the cost roughly the frames simulated plus rendered (s12 runs at twice the density)
: > $Q/tasks
for sd in $SCENES; do s=${sd%%:*}; d=${sd##*:}; total=$(python3 -c "print(round($d*60))"); k=0; a=0
  while (( a < total )); do b=$(( a + 372 )); (( b > total )) && b=$total
    w=1; [[ $s == s12_rain ]] && w=4
    echo "$(( (a / 3 + (b - a)) * w )) $s $k $a $b" >> $Q/tasks; k=$((k+1)); a=$b; done; done
sort -rn $Q/tasks -o $Q/tasks; : > $Q/taken
worker() {
  local gpu=$1 id=$2 dev; [[ $gpu == 1 ]] && dev=10de:13f0 || dev=10de:1bb1
  while :; do
    local line; line=$( (flock 9; n=$(wc -l < $Q/taken); sed -n "$((n+1))p" $Q/tasks | tee -a $Q/taken) 9> $Q/lock )
    [[ -z $line ]] && break
    read -r _ s k a b <<< "$line"; local seg=$OUT/${s}_seg$k.mp4
    [[ -s $seg && -f $seg.ok ]] && continue
    for try in 1 2 3; do
      local t0=$(date +%s)
      MESA_VK_DEVICE_SELECT=$dev MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE=1 node tools/run.mjs render "engine/index.html?film=$s" $seg $a $b 60 1 0 > $OUT/${s}_seg$k.log 2>&1
      local rc=$? nf=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 $seg 2>/dev/null)
      if [[ $rc == 0 && $nf == $((b - a)) ]]; then touch $seg.ok; echo "ok   $s seg$k ($a-$b) gpu$gpu.$id try$try $(( $(date +%s) - t0 )) s $(date +%H:%M:%S)"; break; fi
      echo "FAIL $s seg$k gpu$gpu.$id try$try rc=$rc frames=$nf/$((b - a))"; rm -f $seg
    done
  done
}
worker 1 a & sleep 20; worker 1 b & sleep 20; worker 0 a & sleep 20; worker 0 b &
wait
for sd in $SCENES; do s=${sd%%:*}; ls $OUT/${s}_seg*.mp4 | sort -V | sed "s|.*/|file '|; s|$|'|" > $OUT/${s}_list.txt
  ffmpeg -v error -y -f concat -safe 0 -i $OUT/${s}_list.txt -c copy $OUT/${s}_ll.mp4 && echo "joined $s $(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 $OUT/${s}_ll.mp4) frames"; done
echo "== all done $(date +%H:%M:%S)"
