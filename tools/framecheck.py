# python3 framecheck.py final.mp4 [fps]
import subprocess, sys
import numpy as np
path, fps = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 30.0
w, h = 160, 90
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vf', f'scale={w}:{h},format=gray',
                      '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
f = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32)
d = np.abs(np.diff(f, axis=0)).mean(axis=(1, 2))          # change from frame i to i+1
for k in range(1, len(f) - 1):
    a, b = d[k - 1], d[k]
    c = np.abs(f[k + 1] - f[k - 1]).mean()                # change if frame k were skipped
    if a > 8 and b > 8 and c < 0.5 * min(a, b):           # k differs from both neighbours, which match
        print(f'POP  frame {k}  t={k / fps:.3f}s')
    elif a > 25 and c > 0.8 * a:
        print(f'CUT  frame {k}  t={k / fps:.3f}s')
run = 0
for i, v in enumerate(d):
    run = run + 1 if v < 0.3 else 0
    if run == int(3 * fps): print(f'DEAD from t={(i - run + 1) / fps:.2f}s (3 s with almost no change)')
