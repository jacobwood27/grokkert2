"""Masks for the dissolves between scenes: the next painting soaks into the paper through soft, uneven blooms instead of the whole
frame cross-fading (a uniform cross-fade left both paintings half see-through: ghost rocks over a ghost lake).

  python3 tools/dissolve_masks.py <out_dir> <n_dissolves> [fps=60] [dur=1.0] [w=1920] [h=1080]

Writes <out_dir>/mask_<k>.mkv (gray, lossless FFV1), one per dissolve, each with its own field. A pixel turns over when the rising
level passes its value in the field; the field is low-frequency value noise (big soft blooms) with a little fine noise on top, so the
front between the two paintings is feathered and ragged like a wet edge on paper, never a straight wipe.
"""
import os, subprocess, sys
import numpy as np


def value_noise(h, w, cell, rng):
    gh, gw = h // cell + 3, w // cell + 3
    g = rng.random((gh, gw))
    y = np.arange(h) / cell + 1.0; x = np.arange(w) / cell + 1.0
    y0, x0 = np.floor(y).astype(int), np.floor(x).astype(int)
    fy, fx = y - y0, x - x0
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)                  # smooth interpolation (no grid creases)
    a = g[y0][:, x0]; b = g[y0][:, x0 + 1]; c = g[y0 + 1][:, x0]; d = g[y0 + 1][:, x0 + 1]
    top = a + (b - a) * fx[None, :]; bot = c + (d - c) * fx[None, :]
    return top + (bot - top) * fy[:, None]


def field(h, w, seed):
    rng = np.random.default_rng(seed)
    f = sum(amp * value_noise(h, w, cell, rng) for cell, amp in ((420, 1.0), (210, 0.55), (105, 0.3), (48, 0.14), (14, 0.05)))
    f = (f - f.min()) / (f.max() - f.min())
    # even out the histogram so the level sweeps the area at a steady rate
    order = np.argsort(f, axis=None); r = np.empty(f.size); r[order] = np.linspace(0, 1, f.size)
    return r.reshape(f.shape)


def main():
    out, n = sys.argv[1], int(sys.argv[2])
    fps = int(sys.argv[3]) if len(sys.argv) > 3 else 60
    dur = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
    w = int(sys.argv[5]) if len(sys.argv) > 5 else 1920
    h = int(sys.argv[6]) if len(sys.argv) > 6 else 1080
    os.makedirs(out, exist_ok=True)
    frames, soft = round(fps * dur), 0.16
    for k in range(n):
        F = field(h, w, 9100 + k)
        ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-',
                               '-c:v', 'ffv1', '-pix_fmt', 'gray', os.path.join(out, f'mask_{k}.mkv')], stdin=subprocess.PIPE)
        for i in range(frames):
            p = (i + 0.5) / frames
            p = p * p * (3 - 2 * p)                                               # eased: it starts and settles gently
            m = np.clip((p * (1 + soft) - F) / soft, 0, 1)
            m = m * m * (3 - 2 * m)
            ff.stdin.write((m * 255 + 0.5).astype(np.uint8).tobytes())
        ff.stdin.close(); ff.wait()
        print('mask', k)


if __name__ == '__main__':
    main()
