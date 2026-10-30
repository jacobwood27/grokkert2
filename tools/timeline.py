"""Build the single source of truth: gen/timeline.json from docs/scenes.json + gen/voices/selected.json.

Picture (engine), captions (.srt) and the sound mix all read gen/timeline.json.
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def norm(w):
    return re.sub(r"[^a-z0-9']", '', w.lower())


def main():
    SC = json.load(open(os.path.join(ROOT, 'docs', 'scenes.json')))['scenes']
    V = json.load(open(os.path.join(ROOT, 'gen', 'voices', 'selected.json')))
    t = 0.0
    scenes, lines = [], []
    for s in SC:
        t0 = t
        cues = {}
        for it in s['items']:
            if 'cue' in it and 'line' not in it:
                cues[it['cue']] = round(t, 3)
            if 'hold' in it:
                t += it['hold']
            if 'line' in it:
                v = V[it['line']]
                start = t                                   # speech starts here
                file_t = start - v['lead']                   # the wav starts slightly earlier
                for name, word in (it.get('cues') or {}).items():
                    hit = next((w for w in v['words'] if norm(w[0]) == norm(word)), None)
                    if hit is None:
                        hit = next((w for w in v['words'] if norm(word) in norm(w[0])), None)
                    if hit is None:
                        raise SystemExit(f"cue word '{word}' not found in {it['line']}: {[w[0] for w in v['words']]}")
                    # whisper word starts run a little late; nudge 40 ms earlier
                    cues[name] = round(file_t + max(0.0, hit[1] - 0.04), 3)
                lines.append({'id': it['line'], 'who': v['who'], 'file': v['file'], 't_file': round(file_t, 3), 't0': round(start, 3),
                              't1': round(start + v['speech'], 3), 'text': v['text'], 'scene': s['id'],
                              'words': [[w[0], round(file_t + w[1], 3), round(file_t + w[2], 3)] for w in v['words']]})
                cues['line:' + it['line']] = round(start, 3)
                cues['end:' + it['line']] = round(start + v['speech'], 3)
                t += v['speech'] + it.get('gap', 0.35)
        scenes.append({'id': s['id'], 'plate': s.get('plate'), 'beat': s.get('beat', ''), 't0': round(t0, 3), 't1': round(t, 3), 'cues': cues})
    out = {'fps': 24, 'dur': round(t, 3), 'scenes': scenes, 'lines': lines}
    os.makedirs(os.path.join(ROOT, 'gen'), exist_ok=True)
    json.dump(out, open(os.path.join(ROOT, 'gen', 'timeline.json'), 'w'), indent=1)
    print(f"film {t:.1f} s ({int(t // 60)}:{t % 60:04.1f}), {len(scenes)} scenes, {len(lines)} lines")
    for s in scenes:
        print(f"  {s['id']:12s} {s['t0']:7.2f} -> {s['t1']:7.2f}  ({s['t1'] - s['t0']:5.1f} s)  {s['beat'][:70]}")


if __name__ == '__main__':
    main()
