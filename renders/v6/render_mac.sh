#!/bin/zsh
# v6 on the Mac: the whole film at full resolution (1920x1080, 60 fps, full sim density, painted once), then the assembly with the
# soundtrack, the way renders/v6/render_all.sh and assemble.sh do it on the render box, but one render at a time (8 GB of RAM):
#   caffeinate -is renders/v6/render_mac.sh > renders/v6/render_mac.log 2>&1
# Every scene is cut into lossless segments of <= 372 frames (headless Chrome dies near 500). A segment that comes back short is
# rendered again, up to 3 times. Once a scene is joined into renders/v6/final/<scene>_ll.mp4 its segments are deleted, so the disk holds
# one copy of the film (about 10 GB). It stops before a segment if the disk has under 2 GB free. Run it again to resume: finished scenes and
# segments are skipped.
cd "$(dirname "$0")/../.."
OUT=renders/v6/final; mkdir -p $OUT
SCENES=(v2d:31.5 s02_special:29.0 s03_gift:16.8 s04_lucky:14.2 s05_racing:15.5 s06_belike:11.2 s07_spring:23.8 s09_summer:25.5 s10_autumn:29.0
  s11_fading:15.6 s12_rain:31.0 s14_white:123.2)
frames() { ffprobe -v error -count_packets -select_streams v:0 -show_entries stream=nb_read_packets -of csv=p=0 $1 2>/dev/null; }
freegb() { df -g . | awk 'NR == 2 { print $4 }'; }
echo "== start $(date +%H:%M:%S), $(freegb) GB free"
for sd in $SCENES; do s=${sd%%:*}; d=${sd##*:}; total=$(python3 -c "print(round($d * 60))")
  if [[ -s $OUT/${s}_ll.mp4 && $(frames $OUT/${s}_ll.mp4) == $total ]]; then echo "have $s"; continue; fi
  k=0; a=0; : > $OUT/${s}_list.txt
  while (( a < total )); do b=$(( a + 372 )); (( b > total )) && b=$total; seg=$OUT/${s}_seg$k.mp4
    for try in 1 2 3; do
      [[ -f $seg.ok ]] && break
      (( $(freegb) < 2 )) && { echo "STOP: under 2 GB free before $s seg$k"; exit 2; }
      t0=$(date +%s)
      node tools/run.mjs render "engine/index.html?film=$s" $seg $a $b 60 1 0 > $OUT/${s}_seg$k.log 2>&1
      rc=$? nf=$(frames $seg)
      if [[ $rc == 0 && $nf == $((b - a)) ]]; then touch $seg.ok; echo "ok   $s seg$k ($a-$b) try$try $(( $(date +%s) - t0 )) s $(date +%H:%M:%S)"; break; fi
      echo "FAIL $s seg$k try$try rc=$rc frames=$nf/$((b - a))"; rm -f $seg
    done
    [[ -f $seg.ok ]] || { echo "GAVE UP on $s seg$k"; exit 1; }
    echo "file '${s}_seg$k.mp4'" >> $OUT/${s}_list.txt; k=$((k + 1)); a=$b
  done
  ffmpeg -v error -y -f concat -safe 0 -i $OUT/${s}_list.txt -c copy $OUT/${s}_ll.mp4 || { echo "JOIN FAILED $s"; exit 1; }
  n=$(frames $OUT/${s}_ll.mp4); [[ $n == $total ]] || { echo "JOIN SHORT $s $n/$total"; exit 1; }
  rm -f $OUT/${s}_seg*.mp4 $OUT/${s}_seg*.mp4.ok
  echo "joined $s ($n frames) $(date +%H:%M:%S), $(freegb) GB free"
done
mkdir -p deliver/v6
FIN=$OUT OUT=deliver/v6 AUDIO=renders/v6/full_audio.wav python3 tools/assemble_v2.py || { echo "ASSEMBLY FAILED"; exit 1; }
python3 tools/framecheck.py deliver/v6/the_happy_rock.mp4 60 > deliver/v6/framecheck.txt
ffmpeg -hide_banner -i deliver/v6/the_happy_rock.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:|LRA:" | tail -3 > deliver/v6/loudness.txt
echo "== all done $(date +%H:%M:%S)"
