"""Brush paths for the painted title from a brush-calligraphy font (Yuji Syuku, OFL; see CREDITS.md).

  python3 tools/title_font_strokes.py "The Happy Rock" gen/title_strokes.json --cap 100 --cx 690 --baseline 222

The text is rasterized large, thinned to its center lines, and each center line becomes one brush stroke that carries the
letter's local thickness (from a distance transform) as its radius. Strokes are ordered the way a hand writes: letter by
letter, top to bottom, each starting from its upper or left end. Coordinates are world pixels, y down.
"""
import argparse, json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(ROOT, 'assets', 'fonts', 'brushtitle', 'YujiSyuku-Regular.ttf')
SS = 4          # supersampling for the raster


def thin(img):
    """Zhang–Suen thinning of a boolean image."""
    im = img.copy().astype(np.uint8)
    while True:
        changed = False
        for step in (0, 1):
            P = np.pad(im, 1)
            p2, p3, p4, p5 = P[:-2, 1:-1], P[:-2, 2:], P[1:-1, 2:], P[2:, 2:]
            p6, p7, p8, p9 = P[2:, 1:-1], P[2:, :-2], P[1:-1, :-2], P[:-2, :-2]
            nb = [p2, p3, p4, p5, p6, p7, p8, p9]
            B = sum(n.astype(np.int32) for n in nb)
            A = sum(((nb[i] == 0) & (nb[(i + 1) % 8] == 1)).astype(np.int32) for i in range(8))
            c1 = (p2 * p4 * p6) if step == 0 else (p2 * p4 * p8)
            c2 = (p4 * p6 * p8) if step == 0 else (p2 * p6 * p8)
            m = (im == 1) & (B >= 2) & (B <= 6) & (A == 1) & (c1 == 0) & (c2 == 0)
            if m.any():
                im[m] = 0; changed = True
        if not changed:
            return im.astype(bool)


def trace(sk):
    """Split a skeleton into polylines between endpoints and true junctions (by crossing number), plus closed loops."""
    pts = set(zip(*map(int, a)) for a in [])
    pts = set(map(tuple, np.argwhere(sk)))
    RING = [(-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1), (-1, -1)]
    def cn(p):
        v = [((p[0] + dy, p[1] + dx) in pts) for dy, dx in RING]
        return sum(1 for i in range(8) if not v[i] and v[(i + 1) % 8])
    def nb(p):
        o = [(p[0] + dy, p[1] + dx) for dy, dx in ((-1, 0), (0, 1), (1, 0), (0, -1)) if (p[0] + dy, p[1] + dx) in pts]
        d = [(p[0] + dy, p[1] + dx) for dy, dx in ((-1, 1), (1, 1), (1, -1), (-1, -1)) if (p[0] + dy, p[1] + dx) in pts]
        return o + d
    C = {p: cn(p) for p in pts}
    nodes = {p for p in pts if C[p] != 2}
    visited, paths = set(), []
    for s in sorted(nodes):
        for q in nb(s):
            if q in visited: continue
            path, prev, cur = [s, q], s, q
            if cur not in nodes: visited.add(cur)
            while cur not in nodes:
                nxt = [r for r in nb(cur) if r != prev and r not in visited and r not in path[-4:]] or \
                      [r for r in nb(cur) if r in nodes and r != prev and r not in path[-4:]]
                if not nxt: break
                r = nxt[0]; path.append(r); prev, cur = cur, r
                if r not in nodes: visited.add(r)
            paths.append(path)
    rest = [p for p in pts if p not in visited and p not in nodes]
    rest = set(rest)
    while rest:                                                  # closed loops (o, the bowl of a, ...)
        s = min(rest); path = [s]; rest.discard(s); cur = s
        while True:
            nxt = [r for r in nb(cur) if r in rest]
            if not nxt: break
            cur = nxt[0]; path.append(cur); rest.discard(cur)
        path.append(s)
        if len(path) > 6: paths.append(path)
    return paths


def prune(paths, spur=7 * SS):
    """Drop the skeleton's short whiskers (a free end joined to a junction), then rejoin paths that meet two at a node."""
    paths = [list(p) for p in paths]
    for _ in range(3):
        cnt = {}
        for p in paths:
            if p[0] != p[-1]: cnt[p[0]] = cnt.get(p[0], 0) + 1; cnt[p[-1]] = cnt.get(p[-1], 0) + 1
        keep = []
        for p in paths:
            free = cnt.get(p[0], 0) == 1 or cnt.get(p[-1], 0) == 1
            junct = cnt.get(p[0], 0) >= 3 or cnt.get(p[-1], 0) >= 3
            if free and junct and len(p) < spur: continue
            keep.append(p)
        paths = keep
        # nodes with exactly two paths are no longer junctions: join through them
        changed = True
        while changed:
            changed = False
            ends = {}
            for i, p in enumerate(paths):
                if p[0] == p[-1]: continue
                ends.setdefault(p[0], []).append((i, False)); ends.setdefault(p[-1], []).append((i, True))
            for node, lst in ends.items():
                if len(lst) == 2 and lst[0][0] != lst[1][0]:
                    (i, ei), (j, ej) = lst
                    a = paths[i] if ei else paths[i][::-1]; b = paths[j] if not ej else paths[j][::-1]
                    paths[i] = a + b[1:]; paths.pop(j); changed = True; break
    return paths


def merge(paths, look=6 * SS, max_turn=0.7):
    """Join paths that meet at a junction and carry straight on through it, so a stem or a bowl is one stroke."""
    paths = [list(p) for p in paths]
    def dir_out(p, at_end):
        q = p if at_end else p[::-1]
        a, b = np.array(q[-1], float), np.array(q[max(0, len(q) - 1 - look)], float)
        v = a - b; n = np.hypot(*v)
        return v / n if n > 0 else v
    changed = True
    while changed:
        changed = False
        ends = {}
        for i, p in enumerate(paths):
            if p[0] == p[-1]: continue
            ends.setdefault(p[0], []).append((i, False)); ends.setdefault(p[-1], []).append((i, True))
        best = None
        for node, lst in ends.items():
            for x in range(len(lst)):
                for y in range(x + 1, len(lst)):
                    (i, ei), (j, ej) = lst[x], lst[y]
                    if i == j: continue
                    di, dj = dir_out(paths[i], ei), dir_out(paths[j], ej)
                    turn = np.arccos(np.clip(-(di @ dj), -1, 1))        # 0 = goes straight on
                    if turn < max_turn and (best is None or turn < best[0]): best = (turn, i, ei, j, ej)
        if best:
            _, i, ei, j, ej = best
            a = paths[i] if ei else paths[i][::-1]
            b = paths[j] if not ej else paths[j][::-1]
            paths[i] = a + b[1:]; paths.pop(j); changed = True
    return paths


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('text'); ap.add_argument('out')
    ap.add_argument('--cap', type=float, default=100); ap.add_argument('--cx', type=float, default=690); ap.add_argument('--baseline', type=float, default=222)
    a = ap.parse_args()
    size = int(a.cap * SS * 1.42)
    F = ImageFont.truetype(FONT, size)
    l, t, r, b = F.getbbox(a.text)
    Wd, Hd = r - l + 40 * SS, b - t + 40 * SS
    img = Image.new('L', (Wd, Hd), 0); d = ImageDraw.Draw(img)
    ox, oy = 20 * SS - l, 20 * SS - t
    d.text((ox, oy), a.text, font=F, fill=255)
    mask = np.array(img) > 127
    dist = ndimage.distance_transform_edt(mask)
    sk = thin(mask)
    paths = merge(prune(trace(sk)))
    # glyph extents for ordering: which letter each stroke belongs to
    letters = []
    x = 0
    for i, ch in enumerate(a.text):
        w = F.getlength(a.text[:i + 1]) - F.getlength(a.text[:i])
        if ch != ' ': letters.append((ox + F.getlength(a.text[:i]), ox + F.getlength(a.text[:i + 1]), ch, a.text[:i].count(' ')))
    asc = F.getmetrics()[0]
    base_px = oy + asc                                       # baseline row in the raster
    cap_px = a.cap * SS
    s = a.cap / cap_px                                        # raster px -> world px
    total_w = (max(p[1] for P in paths for p in P) - min(p[1] for P in paths for p in P)) * s
    x_min = min(p[1] for P in paths for p in P)
    x0 = a.cx - total_w / 2
    strokes = []
    for P in paths:
        if len(P) < 14 * SS: continue                          # whiskers and specks the thinning leaves behind
        P = np.array(P, float)
        # orient: start at the upper end (or the left end for flat strokes)
        if (P[-1, 0] < P[0, 0] - 2 * SS) or (abs(P[-1, 0] - P[0, 0]) <= 2 * SS and P[-1, 1] < P[0, 1]): P = P[::-1]
        rad = np.array([dist[int(y), int(x)] for y, x in P])
        k = 5; Ps = np.array([ndimage.uniform_filter1d(P[:, i], k, mode='nearest') for i in (0, 1)]).T
        rad = ndimage.uniform_filter1d(rad, k, mode='nearest')
        idx = list(range(0, len(Ps), 3)) + ([len(Ps) - 1] if (len(Ps) - 1) % 3 else [])
        pts = [[round(x0 + (Ps[i, 1] - x_min) * s, 2), round(a.baseline - (base_px - Ps[i, 0]) * s, 2)] for i in idx]
        rs = [round(max(0.8, rad[i] * s * 1.05), 2) for i in idx]
        cxs = P[:, 1].mean()
        li = next((j for j, L in enumerate(letters) if L[0] - 4 * SS <= cxs <= L[1] + 4 * SS), 0)
        strokes.append({'letter': li, 'word': letters[li][3], 'top': float(P[:, 0].min()), 'left': float(P[:, 1].min()), 'pts': pts, 'rs': rs})
    strokes.sort(key=lambda st: (st['letter'], round(st['top'] / (12 * SS)), st['left']))
    for st in strokes: del st['top'], st['left']
    xs = [p[0] for st in strokes for p in st['pts']]
    json.dump({'text': a.text, 'font': 'Yuji Syuku', 'x0': min(xs), 'x1': max(xs), 'baseline': a.baseline, 'cap': a.cap, 'strokes': strokes}, open(a.out, 'w'))
    print(f'{len(strokes)} strokes, x {min(xs):.0f}..{max(xs):.0f}')


if __name__ == '__main__':
    main()
