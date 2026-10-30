#!/bin/zsh
# scene_sheet.sh <film> <t1,...,t6> <out.png> [scale]: six stills of a scene, tiled 3 x 2
cd /Users/voyager/proj/grokkert2
film=$1; times=$2; out=$3; scale=${4:-0.4}
tmp=renders/v2/tmp_sheets/$film
mkdir -p $tmp && rm -f $tmp/*.png(N)
node tools/run.mjs still "engine/index.html?film=$film" $times "$tmp/f_%t.png" $scale 2>&1 | grep -i "error\|fail\|done in" | tail -3
files=($tmp/f_*.png(n))
python3 - "$out" $files <<'PY'
import sys
from PIL import Image
out, files = sys.argv[1], sys.argv[2:]
ims = [Image.open(f) for f in files]
w, h = ims[0].size
cols = 3; rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (w * cols, h * rows), 'white')
for i, im in enumerate(ims): S.paste(im, ((i % cols) * w, (i // cols) * h))
S.save(out); print('sheet', out, len(ims))
PY
