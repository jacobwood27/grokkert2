"""Minimal fal.ai queue client with a spend ledger.

  python3 tools/fal.py <endpoint> <out_prefix> '<json input>' [est_cost_usd]

Saves the queue receipt before polling (resume, never resubmit), downloads outputs, and appends to docs/SPEND.csv.
The key is read from FAL_KEY and sent only in the Authorization header.
"""
import json, os, sys, time, urllib.request, csv, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEDGER = os.path.join(ROOT, 'docs', 'SPEND.csv')
RECEIPTS = os.path.join(ROOT, 'gen', 'receipts')


def req(url, data=None, method=None):
    h = {'Authorization': 'Key ' + os.environ['FAL_KEY'], 'Content-Type': 'application/json'}
    r = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None, headers=h,
                               method=method or ('POST' if data is not None else 'GET'))
    with urllib.request.urlopen(r, timeout=120) as f:
        return json.loads(f.read())


def ledger(service, what, est, note):
    new = not os.path.exists(LEDGER)
    with open(LEDGER, 'a', newline='') as f:
        w = csv.writer(f)
        if new:
            w.writerow(['time', 'service', 'what', 'est_usd', 'note'])
        w.writerow([datetime.datetime.now().isoformat(timespec='seconds'), service, what, est, note])


def run(endpoint, inp, out_prefix, est):
    os.makedirs(RECEIPTS, exist_ok=True)
    rec_path = os.path.join(RECEIPTS, os.path.basename(out_prefix) + '.json')
    if os.path.exists(rec_path):
        rec = json.load(open(rec_path))
        print('resuming', rec['request_id'])
    else:
        rec = req(f'https://queue.fal.run/{endpoint}', inp)
        rec['endpoint'] = endpoint
        rec['input'] = inp
        json.dump(rec, open(rec_path, 'w'), indent=1)
        ledger('fal', endpoint, est, os.path.basename(out_prefix) + ' ' + rec['request_id'])
    status_url = rec.get('status_url') or f"https://queue.fal.run/{endpoint}/requests/{rec['request_id']}/status"
    resp_url = rec.get('response_url') or f"https://queue.fal.run/{endpoint}/requests/{rec['request_id']}"
    for _ in range(400):
        st = req(status_url)
        if st.get('status') == 'COMPLETED':
            break
        time.sleep(3)
    res = req(resp_url)
    outs = []
    items = res.get('images') or ([res['image']] if 'image' in res else []) or ([res['audio']] if 'audio' in res else [])
    for i, im in enumerate(items):
        url = im['url']
        ext = os.path.splitext(url.split('?')[0])[1] or '.png'
        path = f'{out_prefix}_{i}{ext}'
        os.makedirs(os.path.dirname(path), exist_ok=True)
        urllib.request.urlretrieve(url, path)
        outs.append(path)
    json.dump({'result': res, 'files': outs}, open(rec_path.replace('.json', '.result.json'), 'w'), indent=1)
    return outs


if __name__ == '__main__':
    endpoint, out_prefix, inp = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
    est = sys.argv[4] if len(sys.argv) > 4 else ''
    print('\n'.join(run(endpoint, inp, out_prefix, est)))
