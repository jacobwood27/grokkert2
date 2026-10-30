"""Captions from gen/timeline.json word timings -> deliver/the_happy_rock.en.srt

Narrative style: sentence case, up to 2 lines of <= 42 characters, broken at punctuation and pauses,
each cue on screen for at least 1.8 s (and never overlapping the next).
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def ts(t):
    t = max(0.0, t)
    h, m = int(t // 3600), int(t % 3600 // 60)
    s = t % 60
    return f'{h:02d}:{m:02d}:{int(s):02d},{int(round((s - int(s)) * 1000)) % 1000:03d}'


def wrap(text, width=42):
    if len(text) <= width:
        return text
    words, best = text.split(), None
    for i in range(1, len(words)):
        a, b = ' '.join(words[:i]), ' '.join(words[i:])
        if len(a) <= width and len(b) <= width:
            score = abs(len(a) - len(b))
            if best is None or score < best[0]:
                best = (score, a + '\n' + b)
    return best[1] if best else text


def chunks(line):
    """split a line's script text into caption chunks aligned to word times"""
    text = line['text']
    words = line['words']
    # sentence pieces from the script (keeps punctuation and spelling), then align by word count
    pieces = [p.strip() for p in re.split(r'(?<=[.!?])\s+', text) if p.strip()]
    out, wi = [], 0
    for p in pieces:
        n = len(p.split())
        seg = words[wi:wi + n] if wi < len(words) else []
        wi += n
        if not seg:
            continue
        # long sentences split at a comma nearest the middle
        if len(p) > 84 and ',' in p:
            parts = p.split(',')
            k = min(range(1, len(parts)), key=lambda j: abs(len(','.join(parts[:j])) - len(p) / 2))
            a, b = ','.join(parts[:k]) + ',', ','.join(parts[k:]).strip()
            na = len(a.split())
            out.append((seg[0][1], seg[min(na, len(seg)) - 1][2], a))
            if na < len(seg):
                out.append((seg[na][1], seg[-1][2], b))
        else:
            out.append((seg[0][1], seg[-1][2], p))
    # merge fragments too short to read into the next piece of the same line
    merged = []
    for c in out:
        if merged and (merged[-1][1] - merged[-1][0] < 1.2) and len(merged[-1][2]) + len(c[2]) < 84:
            a = merged.pop()
            merged.append((a[0], c[1], a[2] + ' ' + c[2]))
        else:
            merged.append(c)
    return merged


def main():
    TL = json.load(open(os.path.join(ROOT, 'gen', 'timeline.json')))
    cues = []
    for L in TL['lines']:
        for t0, t1, txt in chunks(L):
            cues.append([t0 - 0.05, max(t1 + 0.6, t0 + 1.8), txt])
    cues.sort()
    for i in range(len(cues) - 1):                      # no overlaps
        cues[i][1] = min(cues[i][1], cues[i + 1][0] - 0.04)
    os.makedirs(os.path.join(ROOT, 'deliver'), exist_ok=True)
    out = os.path.join(ROOT, sys.argv[1] if len(sys.argv) > 1 else 'deliver/the_happy_rock.en.srt')
    with open(out, 'w') as f:
        for i, (a, b, t) in enumerate(cues, 1):
            f.write(f'{i}\n{ts(a)} --> {ts(b)}\n{wrap(t)}\n\n')
    short = [c for c in cues if c[1] - c[0] < 1.2]
    print(f'{len(cues)} cues -> {out}; shortest {min(c[1] - c[0] for c in cues):.2f}s; {len(short)} under 1.2 s')


if __name__ == '__main__':
    main()
