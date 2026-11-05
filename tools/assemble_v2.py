"""Assemble the v2 film: every scene's lossless render, joined by short dissolves (the old painting fading off the paper as the
new one begins), encoded once, with the full soundtrack. Also the phone copy, captions, poster and contact sheet.

  python3 tools/assemble_v2.py

Inputs:  renders/v2/final/<scene>_ll.mp4 (tools/render_scene.sh), renders/v2/final/full_audio.wav (tools/sound_full.py + test_audio.py)
Outputs: deliver/v2/the_happy_rock.mp4, the_happy_rock_phone.mp4, the_happy_rock.srt, poster.png, contact_sheet.png
"""
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from sound_full import SCENES, LINES, X, overlap      # noqa: E402

FIN = os.path.join(ROOT, os.environ.get('FIN', 'renders/v2/final'))          # the scenes' lossless renders (FIN=renders/v3/half for the half-res set)
OUT = os.path.join(ROOT, os.environ.get('OUT', 'deliver/v2'))
AUDIO = os.path.join(ROOT, os.environ.get('AUDIO', 'renders/v2/final/full_audio.wav'))


def run(cmd):
    print(' '.join(cmd[:6]), '...')
    subprocess.run(cmd, check=True)


def srt(path):
    """Captions from the voice timeline: one cue per line, split at sentence ends when long."""
    sel = json.load(open(os.path.join(ROOT, 'gen/voices/selected.json')))
    script = {l['id']: l for l in json.load(open(os.path.join(ROOT, 'docs/script.json')))['lines']}
    spec = json.load(open(AUDIO.replace('.wav', '.json')))
    offs = spec['offsets']
    cues = []
    for sid, lines in LINES.items():
        for lid, lt in lines.items():
            v = sel[lid]; t0 = offs[sid] + lt; t1 = t0 - v['lead'] + v['dur']
            text = script[lid]['text']
            import re
            text = re.sub(r'\[[^\]]*\]\s*', '', text).strip()
            who = script[lid]['who']
            if who not in ('NARRATOR', 'VOICE'): pass
            words = v['words']
            # split long lines at sentence boundaries using word timings
            parts, cur, start = [], [], t0
            for w in words:
                cur.append(w)
                if w[0].endswith(('.', '?', '!')) and len(cur) > 3 and w is not words[-1]:
                    parts.append((start, t0 - v['lead'] + w[2] if len(w) > 2 else t0 - v['lead'] + w[1] + 0.3, cur)); cur = []; start = None
            if cur: parts.append((start, t1, cur))
            if len(text) > 84 and len(text.split()) == len(words):
                # a long line the voice's word list doesn't punctuate: cut the script's own text at sentence ends, ellipses and
                # commas into cues of at most two subtitle lines, each timed from its first spoken word
                pieces = []
                for sn in re.split(r'(?<=[.?!])\s+', text):
                    pieces += re.split(r'(?<=,)\s+', sn) if len(sn) > 80 else [sn]
                chunks = []
                for pc in pieces:
                    if chunks and len(chunks[-1]) + 1 + len(pc) <= 80: chunks[-1] += ' ' + pc
                    else: chunks.append(pc)
                wi = 0
                for k, c in enumerate(chunks):
                    a = t0 - v['lead'] + words[wi][1] if k else t0
                    wi += len(c.split())
                    b = t0 - v['lead'] + words[wi][1] - 0.05 if wi < len(words) else t1
                    cues.append((a, b, c))
            elif len(parts) == 1: cues.append((t0, t1, text))
            else:
                # re-split the script text by sentence to keep its punctuation and spelling
                sents = re.split(r'(?<=[.?!])\s+', text)
                if len(sents) == len(parts):
                    prev_end = t0
                    for (a, b, _), s in zip(parts, sents):
                        a = prev_end if a is None else a
                        cues.append((a, b, s)); prev_end = b
                else: cues.append((t0, t1, text))
    cues.sort()
    fmt = lambda t: f'{int(t // 3600):02d}:{int(t % 3600 // 60):02d}:{int(t % 60):02d},{int(round((t % 1) * 1000)) % 1000:03d}'
    def wrap(s, n=42):                                  # at most about 42 characters a line, the break near the middle
        if len(s) <= n: return s
        ws = s.split(); best = None
        for i in range(1, len(ws)):
            l1, l2 = ' '.join(ws[:i]), ' '.join(ws[i:])
            sc = max(len(l1), len(l2))
            if best is None or sc < best[0]: best = (sc, l1 + '\n' + l2)
        return best[1]
    with open(path, 'w') as f:
        for i, (a, b, s) in enumerate(cues, 1):
            f.write(f'{i}\n{fmt(a)} --> {fmt(max(b, a + 0.8))}\n{wrap(s)}\n\n')
    print('captions', len(cues))


def main():
    os.makedirs(OUT, exist_ok=True)
    inputs, durs = [], []
    for sid, dur in SCENES:
        p = os.path.join(FIN, f'{sid}_ll.mp4')
        assert os.path.exists(p), p
        inputs += ['-i', p]; durs.append(dur)
    # the dissolves: the next painting soaks in through soft uneven blooms (tools/dissolve_masks.py), each scene's body is joined to them
    # in order (or a cut, where a scene ends on the frame the next begins on). Masks merge in 4:4:4 so the colour changes with the light.
    xs = [overlap(i) for i in range(len(durs) - 1)]
    MASKS = os.path.join(FIN, 'masks'); nd = sum(1 for x in xs if x > 0)
    if not all(os.path.exists(os.path.join(MASKS, f'mask_{k}.mkv')) for k in range(nd)):
        subprocess.run([sys.executable, os.path.join(ROOT, 'tools/dissolve_masks.py'), MASKS, str(nd), '60', str(max(xs))], check=True)
    mi = len(durs) + 1                                    # (input index of the first mask: after the scenes and the audio)
    fc, segs, k = [], [], 0
    for i, d in enumerate(durs):
        hx = xs[i - 1] if i > 0 else 0.0; tx = xs[i] if i < len(xs) else 0.0
        fc.append(f'[{i}:v]split=3[s{i}a][s{i}b][s{i}c]')
        fc.append(f'[s{i}a]trim=start={hx}:end={d - tx:.4f},setpts=PTS-STARTPTS[b{i}]')
        fc.append(f'[s{i}b]trim=start={d - tx:.4f}:end={d},setpts=PTS-STARTPTS,format=yuv444p[t{i}]' if tx > 0 else f'[s{i}b]nullsink')
        fc.append(f'[s{i}c]trim=start=0:end={hx},setpts=PTS-STARTPTS,format=yuv444p[h{i}]' if hx > 0 else f'[s{i}c]nullsink')
        if i > 0 and hx > 0:
            # (the masks are retimed onto exact 1/60 s frames: their millisecond timestamps fall between the scenes' and made maskedmerge
            # emit 100 frames a dissolve, which the encoder then thinned unevenly)
            fc.append(f'[{mi + k}:v]settb=1/60,setpts=N,format=gray,split=3[m{k}a][m{k}b][m{k}c];[m{k}a][m{k}b][m{k}c]mergeplanes=0x001020:yuv444p[m{k}]')
            fc.append(f'[t{i - 1}][h{i}][m{k}]maskedmerge,format=yuv420p[x{i}]'); segs.append(f'[x{i}]'); k += 1
        segs.append(f'[b{i}]')
    fc.append(''.join(segs) + f'concat=n={len(segs)}:v=1:a=0[vout]')
    acc = sum(durs[:-1]) - sum(xs)
    total = acc + durs[-1]
    audio = AUDIO
    master = os.path.join(OUT, 'the_happy_rock.mp4')
    masks = [a for kk in range(nd) for a in ('-i', os.path.join(MASKS, f'mask_{kk}.mkv'))]
    run(['ffmpeg', '-v', 'error', '-y', *inputs, '-i', audio, *masks, '-filter_complex', ';'.join(fc) + ';[vout]setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv[vf]',
         '-map', '[vf]', '-map', f'{len(durs)}:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-tune', 'grain', '-x264-params', 'keyint=900:min-keyint=300:scenecut=0',
         '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
         '-c:a', 'aac', '-b:a', '256k', '-t', f'{total:.3f}', '-movflags', '+faststart', master])
    w = int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'csv=p=0', master], capture_output=True, text=True).stdout)
    run(['ffmpeg', '-v', 'error', '-y', '-i', master, '-vf', f'scale={min(1280, w)}:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22',
         '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
         '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', os.path.join(OUT, 'the_happy_rock_phone.mp4')])
    srt(os.path.join(OUT, 'the_happy_rock.srt'))
    # poster: the family under the blossoming arch with the title
    run(['ffmpeg', '-v', 'error', '-y', '-ss', '28.8', '-i', master, '-frames:v', '1', os.path.join(OUT, 'poster.png')])
    run(['ffmpeg', '-v', 'error', '-y', '-i', master, '-vf', f"select='not(mod(n\\,{int(60 * total / 30)}))',scale=384:-1,tile=6x5", '-frames:v', '1', '-fps_mode', 'passthrough',
         os.path.join(OUT, 'contact_sheet.png')])
    print('done', master, f'{total:.2f}s')


if __name__ == '__main__':
    main()
