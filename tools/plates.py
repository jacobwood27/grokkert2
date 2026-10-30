"""Generate background plates with Seedream 5 Pro (edit mode, the canonical creek painting as style reference).

  python3 tools/plates.py [ids...]

Every prompt = scene content + the fixed STYLE paragraph (verbatim), so plates stay one world.
"""
import base64, io, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fal import run
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(ROOT, 'gen', 'plates', 'creek_A.png')

STYLE = ('A hand-painted Japanese sumi-e ink and transparent watercolor painting on white paper, in exactly the same style, '
         'palette and brushwork as the reference painting: loose confident brush strokes, pale grey ink washed wet-in-wet for '
         'mist and distance, pale indigo water with white paper left as glare, pale ochre ground fading to bare paper, a few '
         'dark expressive ink accents, lots of empty white paper, soft bleeding edges and a few crisp dried edges, visible '
         'pigment granulation. No text, no letters, no signature, no seal, no people, no animals, no border.')

PLATES = {
  'riverbank_dusk': ('A wide calm river at dusk seen from a low sandy bank. A soft wash of pale gamboge near the horizon fading up '
                     'into empty paper, the far bank a band of misty grey ink hills, one old pine branch reaching in from the top-right '
                     'corner. The foreground is an open, flat, pale sandy bank; the whole lower center of the picture is left open and '
                     'empty, with nothing painted there.', None),
  'garden_moss': ('A quiet corner of a moss garden seen at ground level: soft green moss mounds painted wet-in-wet at the far left and '
                  'far right edges, a few ferns in ink, raked gravel lines in the foreground drawn with dry brush, a misty bamboo grove far '
                  'behind in pale ink. The center foreground is open, empty raked gravel with nothing on it.', None),
  'village_field': ('An open field of pale gravel and moss seen from ground level, sparse tufts of grass in ink, a few distant low hills '
                    'in pale ink wash, a wide empty sky of bare paper. The whole foreground is open and empty.', None),
  'creek_summer': ('Repaint the reference painting in high summer: the reeds taller and a deeper green, lush green grass tufts along the '
                   'bank, the water a slightly deeper blue. Keep the composition identical to the reference, and keep the sandy bank at '
                   'the lower left open and empty.', 'ref'),
  'creek_autumn': ('Repaint the reference painting in autumn: the reeds turned pale ochre and rust, a few small red maple leaves floating '
                   'on the water, a thin ochre wash in the far mist. Keep the composition identical to the reference, and keep the sandy '
                   'bank at the lower left open and empty.', 'ref'),
  'riverbank_night': ('Repaint the reference painting at night under a full moon: the sky a soft graded indigo-grey wash, the moon left as '
                      'a circle of bare white paper high in the upper left, its reflection a broken white path on the dark water, the far '
                      'hills dark and misty. Keep the composition identical to the reference, including the pine branch, and keep the '
                      'sandy bank in the lower center open and empty.', 'ref:riverbank_dusk'),
  'riverbank_dawn': ('Repaint the reference painting at dawn: pale warm light, a thin wash of pale gamboge and faint rose along the '
                     'horizon, soft mist lifting off the water, everything lighter and fresher. Keep the composition identical to the '
                     'reference, including the pine branch, and keep the sandy bank in the lower center open and empty.', 'ref:riverbank_dusk'),
  'montage_scroll': ('A very long horizontal handscroll painting seen from low ground level, flowing from left to right through one '
                     'year: a raked gravel garden with moss and a blossoming plum branch, a quiet lane beside a low bamboo fence, a small '
                     'wooden schoolhouse veranda, a stream crossed by flat stepping stones, a field of summer grasses, maples in autumn '
                     'color, a quiet snowy path with bare branches. Wide open empty ground along the whole bottom third.', 'scroll'),
  'creek_spring': ('Repaint the reference painting in early spring: the reeds fresh pale green with young shoots, a few pale green '
                   'grass tufts along the bank, the water pale and bright, a thin flowering plum branch with a few pale pink blossoms '
                   'reaching in from the top left corner. Keep the composition identical to the reference, and keep the sandy bank at the '
                   'lower left open and empty.', 'ref:creek_autumn'),
  'creek_summer2': ('Repaint the reference painting in high summer: the reeds tall and a clear green, lush green grass tufts along the '
                    'bank, the water a clear light blue with white paper glare. Keep the composition identical to the reference, and keep '
                    'the sandy bank at the lower left open and empty.', 'ref:creek_autumn'),
  'creek_late': ('Repaint the reference painting in late autumn turning to winter: the reeds bare, broken and pale grey, the far bank '
                 'almost gone in mist, most of the picture pale and empty paper. Keep the composition identical to the reference, and '
                 'keep the sandy bank at the lower left open and empty.', 'ref'),
}


def data_uri(path, max_w=1600):
    im = Image.open(path).convert('RGB')
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, 'JPEG', quality=90)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()


def main(ids):
    ref = data_uri(REF)
    for pid in ids or PLATES:
        content, mode = PLATES[pid]
        prompt = content + ' ' + STYLE
        if mode == 'ref':
            inp = {'prompt': prompt, 'image_urls': [ref], 'image_size': {'width': 2560, 'height': 1440}, 'num_images': 1, 'output_format': 'png'}
        elif mode and mode.startswith('ref:'):
            r2 = data_uri(os.path.join(ROOT, 'gen', 'plates', mode[4:] + '_0.png'))
            inp = {'prompt': prompt, 'image_urls': [r2], 'image_size': {'width': 2560, 'height': 1440}, 'num_images': 1, 'output_format': 'png'}
        elif mode == 'scroll':
            inp = {'prompt': 'Paint a new scene. ' + prompt + ' Match the reference painting\'s style exactly, but not its composition.',
                   'image_urls': [ref], 'image_size': {'width': 4096, 'height': 1024}, 'num_images': 1, 'output_format': 'png'}
        else:
            inp = {'prompt': 'Paint a new scene. ' + prompt + ' Match the reference painting\'s style exactly, but not its composition.',
                   'image_urls': [ref], 'image_size': {'width': 2560, 'height': 1440}, 'num_images': 1, 'output_format': 'png'}
        outs = run('bytedance/seedream/v5/pro/edit', inp, os.path.join(ROOT, 'gen', 'plates', pid), '0.0675')
        print(pid, outs, flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])
