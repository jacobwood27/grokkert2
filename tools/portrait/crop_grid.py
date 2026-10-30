# Crop the portrait photo to a square and draw a labelled grid in local 1080 coords, for tracing strokes.
#   python3 tools/portrait/crop_grid.py ref/portrait/photo.webp x0 y0 size out.png [step] [zoom box x0,y0,x1,y1 in local coords]
import sys
from PIL import Image, ImageDraw
src, x0, y0, size, out = sys.argv[1], *map(int, sys.argv[2:5]), sys.argv[5]
step = int(sys.argv[6]) if len(sys.argv) > 6 else 60
im = Image.open(src).convert('RGB').crop((x0, y0, x0 + size, y0 + size)).resize((1080, 1080), Image.LANCZOS)
im.save(out.replace('.png', '_clean.png'))
box = list(map(int, sys.argv[7].split(','))) if len(sys.argv) > 7 else [0, 0, 1080, 1080]
im = im.crop(box); s = 1080 / max(box[2] - box[0], box[3] - box[1]); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
d = ImageDraw.Draw(im)
for v in range(0, 1081, step):
    for axis in (0, 1):
        if box[axis] <= v <= box[axis + 2]:
            p = (v - box[axis]) * s
            line = [(p, 0), (p, im.height)] if axis == 0 else [(0, p), (im.width, p)]
            d.line(line, fill=(0, 255, 255) if v % (step * 5) else (255, 255, 0), width=1)
            d.text((p + 2, 2) if axis == 0 else (2, p + 2), str(v), fill=(255, 255, 0))
im.save(out)
