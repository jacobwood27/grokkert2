"""Render the film in resumable segments (one browser session each), then join them losslessly.

  python3 tools/render_film.py OUT.mp4 [--scale 1] [--crf 16] [--seg 1200] [--fps 24] [--from F] [--to F]

Each segment is a separate headless browser session, so a crash only costs that segment; rerun to resume.
Frames are a pure function of time, so segments are independent.
"""
import argparse, json, os, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--scale', default='1')
    ap.add_argument('--crf', default='16')
    ap.add_argument('--seg', type=int, default=1200)
    ap.add_argument('--fps', type=int, default=24)
    ap.add_argument('--film', default='happyrock')
    ap.add_argument('--from', dest='f0', type=int, default=0)
    ap.add_argument('--to', dest='f1', type=int, default=None)
    ap.add_argument('--tag', default=None)
    a = ap.parse_args()
    TL = json.load(open(os.path.join(ROOT, 'gen', 'timeline.json')))
    total = round(TL['dur'] * a.fps)
    f1 = min(a.f1 or total, total)
    tag = a.tag or os.path.splitext(os.path.basename(a.out))[0]
    segdir = os.path.join(ROOT, 'renders', 'segments', tag)
    os.makedirs(segdir, exist_ok=True)
    segs = []
    t0 = time.time()
    for s in range(a.f0, f1, a.seg):
        e = min(s + a.seg, f1)
        path = os.path.join(segdir, f'seg_{s:06d}_{e:06d}.mp4')
        segs.append(path)
        if os.path.exists(path) and os.path.getsize(path) > 1000:
            probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=nb_read_frames',
                                    '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip()
            if probe.isdigit() and int(probe) == e - s:
                continue
        for attempt in range(3):
            rel = os.path.relpath(path, ROOT)
            r = subprocess.run(['node', 'tools/run.mjs', 'render', f'engine/index.html?film={a.film}', rel, str(s), str(e), str(a.fps), a.scale, a.crf],
                               cwd=ROOT, capture_output=True, text=True)
            ok = r.returncode == 0 and 'ffmpeg exit 0' in r.stdout
            n = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=nb_read_frames',
                                '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip() if os.path.exists(path) else '0'
            if ok and n.isdigit() and int(n) == e - s:
                break
            print(f'segment {s}-{e} failed (attempt {attempt + 1}): rc {r.returncode}, frames {n}\n{r.stdout[-600:]}\n{r.stderr[-600:]}', flush=True)
        else:
            sys.exit(f'segment {s}-{e} failed 3 times')
        el = time.time() - t0
        print(f'segment {s}-{e} done ({e - a.f0}/{f1 - a.f0} frames, {el / 60:.1f} min elapsed)', flush=True)
    lst = os.path.join(segdir, 'list.txt')
    with open(lst, 'w') as f:
        for p in segs:
            f.write(f"file '{p}'\n")
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', '-movflags', '+faststart',
                    os.path.join(ROOT, a.out)], check=True)
    print('joined', a.out, f'{(time.time() - t0) / 60:.1f} min', flush=True)


if __name__ == '__main__':
    main()
