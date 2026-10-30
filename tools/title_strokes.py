"""Brush paths for the painted title, from the Hershey Script single-stroke font (see CREDITS.md).

  python3 tools/title_strokes.py "The Happy Rock" out.json --cap 118 --cx 700 --baseline 250

Each glyph is a set of pen strokes (centerlines). Strokes that continue where the previous one ended are joined, so the
brush keeps moving through connected letters the way a hand would. Coordinates are world pixels, y down.
"""
import argparse, json, re, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(ROOT, 'assets', 'fonts', 'stroke', 'HersheyScript1.svg')


def glyphs():
    svg = open(FONT).read()
    out = {}
    for m in re.finditer(r'<glyph unicode="([^"]+)"[^>]*?horiz-adv-x="([\d.]+)"(?:[^>]*?d="([^"]*)")?', svg):
        ch, adv, d = m.group(1), float(m.group(2)), m.group(3) or ''
        strokes, cur = [], None
        for cmd, x, y in re.findall(r'([ML])\s*(-?[\d.]+)\s+(-?[\d.]+)', d):
            if cmd == 'M':
                cur = []; strokes.append(cur)
            cur.append((float(x), float(y)))
        out[ch] = (adv, strokes)
    return out


def chaikin(p, n=2):
    for _ in range(n):
        q = [p[0]]
        for a, b in zip(p[:-1], p[1:]):
            q += [(0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1])]
        q.append(p[-1]); p = q
    return p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('text'); ap.add_argument('out')
    ap.add_argument('--cap', type=float, default=118); ap.add_argument('--cx', type=float, default=700); ap.add_argument('--baseline', type=float, default=250)
    ap.add_argument('--space', type=float, default=260); ap.add_argument('--join', type=float, default=14)
    a = ap.parse_args()
    G = glyphs(); s = a.cap / 662.0
    x, words, cur_word = 0.0, [], []
    for ch in a.text:
        if ch == ' ':
            words.append(cur_word); cur_word = []; x += a.space; continue
        adv, strokes = G[ch]
        for st in strokes:
            pts = [(x + px, py) for px, py in st]
            if cur_word and cur_word[-1] and abs(cur_word[-1][-1][0] - pts[0][0]) + abs(cur_word[-1][-1][1] - pts[0][1]) < a.join:
                cur_word[-1] += pts[1:]
            else:
                cur_word.append(pts)
        x += adv
    words.append(cur_word)
    width = x * s
    x0 = a.cx - width / 2
    res = []
    for wi, w in enumerate(words):
        for st in w:
            pts = chaikin([(x0 + px * s, a.baseline - py * s) for px, py in st], 2)
            res.append({'word': wi, 'pts': [[round(px, 2), round(py, 2)] for px, py in pts]})
    json.dump({'text': a.text, 'width': width, 'x0': x0, 'x1': x0 + width, 'baseline': a.baseline, 'cap': a.cap, 'strokes': res}, open(a.out, 'w'))
    print(f'{len(res)} strokes, width {width:.0f}px, x {x0:.0f}..{x0 + width:.0f}')


if __name__ == '__main__':
    main()
