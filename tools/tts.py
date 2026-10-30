"""Generate voice lines with ElevenLabs from docs/script.json, then check each take with local Whisper.

  python3 tools/tts.py [--ids N01,G08] [--takes 2] [--force] [--check-only]

Outputs gen/voices/lines/<id>_t<k>.wav (48 kHz mono) and gen/voices/lines/report.json.
The key is read from ELEVENLABS_API_KEY and sent only in the xi-api-key header.
"""
import argparse, json, os, re, subprocess, sys, urllib.request, urllib.error, csv, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'gen', 'voices', 'lines')
LEDGER = os.path.join(ROOT, 'docs', 'SPEND.csv')


def ledger(what, chars, note):
    new = not os.path.exists(LEDGER)
    with open(LEDGER, 'a', newline='') as f:
        w = csv.writer(f)
        if new:
            w.writerow(['time', 'service', 'what', 'est_usd', 'note'])
        w.writerow([datetime.datetime.now().isoformat(timespec='seconds'), 'elevenlabs', what, f'{chars} credits', note])


def tts(voice, model, text, settings, path_mp3, seed=None):
    body = {'text': text, 'model_id': model, 'voice_settings': settings}
    if seed is not None:
        body['seed'] = seed
    url = f'https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_192'
    r = urllib.request.Request(url, data=json.dumps(body).encode(), method='POST',
                               headers={'xi-api-key': os.environ['ELEVENLABS_API_KEY'], 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(r, timeout=180) as f:
            open(path_mp3, 'wb').write(f.read())
    except urllib.error.HTTPError as e:
        msg = e.read().decode()[:400]
        if 'output_format' in msg or e.code == 403:
            url = url.replace('mp3_44100_192', 'mp3_44100_128')
            r = urllib.request.Request(url, data=json.dumps(body).encode(), method='POST',
                                       headers={'xi-api-key': os.environ['ELEVENLABS_API_KEY'], 'Content-Type': 'application/json'})
            with urllib.request.urlopen(r, timeout=180) as f:
                open(path_mp3, 'wb').write(f.read())
        else:
            raise RuntimeError(f'TTS failed {e.code}: {msg}')


def spoken(text):
    t = re.sub(r'\[[^\]]*\]', ' ', text)
    return re.sub(r'\s+', ' ', t).strip()


def norm_words(t):
    t = t.lower().replace('grokkert', 'grokkert')
    t = re.sub(r"[^a-z0-9' ]", ' ', t)
    return [w for w in t.split() if w]


def wer(ref, hyp):
    r, h = norm_words(ref), norm_words(hyp)
    d = [[0] * (len(h) + 1) for _ in range(len(r) + 1)]
    for i in range(len(r) + 1): d[i][0] = i
    for j in range(len(h) + 1): d[0][j] = j
    for i in range(1, len(r) + 1):
        for j in range(1, len(h) + 1):
            # the name is hard for ASR: accept close spellings
            same = r[i - 1] == h[j - 1] or (r[i - 1] == 'grokkert' and h[j - 1].startswith(('grok', 'grak', 'crok', 'grock', 'grog', 'rock')))
            d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (0 if same else 1))
    return d[len(r)][len(h)] / max(1, len(r))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ids', default='')
    ap.add_argument('--takes', type=int, default=2)
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--check-only', action='store_true')
    a = ap.parse_args()
    S = json.load(open(os.path.join(ROOT, 'docs', 'script.json')))
    os.makedirs(OUT, exist_ok=True)
    ids = set(a.ids.split(',')) if a.ids else None
    lines = [l for l in S['lines'] if not ids or l['id'] in ids]
    if not a.check_only:
        for l in lines:
            v = S['voices'][l['who']]
            for k in range(1, a.takes + 1):
                wav = os.path.join(OUT, f"{l['id']}_t{k}.wav")
                if os.path.exists(wav) and not a.force:
                    continue
                mp3 = wav[:-4] + '.mp3'
                tts(v['id'], l.get('model', S['model']), l['text'], v['settings'], mp3, seed=1000 * k + len(l['text']))
                ledger(f"tts {S['model']} {v['name']}", len(l['text']), f"{l['id']} take {k}")
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp3, '-ar', '48000', '-ac', '1', wav], check=True)
                print('generated', os.path.basename(wav), flush=True)
    # check with whisper
    import whisper, soundfile as sf, numpy as np
    model = whisper.load_model('small.en')
    rep_path = os.path.join(OUT, 'report.json')
    report = json.load(open(rep_path)) if os.path.exists(rep_path) else {}
    for l in lines:
        for k in range(1, a.takes + 1):
            wav = os.path.join(OUT, f"{l['id']}_t{k}.wav")
            if not os.path.exists(wav):
                continue
            y, sr = sf.read(wav)
            env = np.abs(y)
            thr = env.max() * 0.02
            idx = np.where(env > thr)[0]
            lead = idx[0] / sr if len(idx) else 0
            tail = (len(y) - idx[-1]) / sr if len(idx) else 0
            res = model.transcribe(wav, language='en', word_timestamps=True, fp16=False,
                                   initial_prompt='Grokkert, a rock named Grokkert.')
            heard = res['text'].strip()
            words = [(w['word'].strip(), round(w['start'], 3), round(w['end'], 3)) for s in res['segments'] for w in s.get('words', [])]
            e = wer(spoken(l['text']), heard)
            report[f"{l['id']}_t{k}"] = {'id': l['id'], 'take': k, 'who': l['who'], 'dur': round(len(y) / sr, 3), 'lead': round(lead, 3),
                                         'tail': round(tail, 3), 'peak': round(float(env.max()), 3), 'wer': round(e, 3),
                                         'heard': heard, 'expected': spoken(l['text']), 'words': words}
            print(f"{l['id']}_t{k} dur {len(y)/sr:5.2f}s wer {e:.2f} | {heard}", flush=True)
    json.dump(report, open(rep_path, 'w'), indent=1)


if __name__ == '__main__':
    main()
