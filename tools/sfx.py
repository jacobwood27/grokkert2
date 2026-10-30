"""Generate the sound-effects library with ElevenLabs (sound-generation API).

  python3 tools/sfx.py [ids...]      # skips files that exist

Writes gen/sfx/<id>.mp3 and .wav (48 kHz). Every call is logged to docs/SPEND.csv.
The key is read from ELEVENLABS_API_KEY and sent only in the xi-api-key header.
"""
import json, os, sys, subprocess, urllib.request, urllib.error, csv, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'gen', 'sfx')
LEDGER = os.path.join(ROOT, 'docs', 'SPEND.csv')

SFX = {
  # ambiences (per place and season)
  'amb_river_dusk': ('gentle river water lapping on a sandy shore at dusk, a few distant birds settling, calm and quiet', 20),
  'amb_night': ('quiet riverside at night, soft crickets and gentle water, peaceful, no wind noise', 20),
  'amb_dawn': ('early morning beside a calm river, soft birdsong waking up, gentle water, peaceful', 20),
  'amb_garden': ('quiet Japanese moss garden, light breeze in bamboo leaves, distant small birds, calm', 20),
  'amb_field': ('open grassy field, soft wind over grass, faint distant birds, calm afternoon', 20),
  'amb_creek_spring': ('small clear creek babbling over pebbles in early spring, a Japanese bush warbler singing in the distance', 22),
  'amb_creek_summer': ('small creek babbling over pebbles, cicadas singing in summer heat, gentle breeze', 22),
  'amb_creek_autumn': ('small creek babbling, dry autumn wind rustling reeds and fallen leaves, one crow far away', 22),
  'amb_creek_winter': ('small creek in late autumn, cold quiet wind, sparse and lonely, very calm', 22),
  'amb_rain_light': ('light rain beginning, first drops pattering softly on paper and leaves, no thunder', 12),
  'amb_rain_heavy': ('steady soft rain falling on paper and into a small creek, heavy but gentle, no thunder, no wind', 16),
  'amb_drip': ('rain stopping, the last drops dripping slowly into water, then quiet', 8),
  # foley and spot effects
  'sfx_drop_paper': ('a single drop of water falling onto thick handmade paper, very close, soft tap', 1.5),
  'sfx_bloom_wet': ('wet watercolor paint spreading into damp paper, a soft liquid swish, very close and delicate', 3),
  'sfx_brush_stroke': ('a sumi ink brush stroke on rice paper, soft bristle drag, close', 1.6),
  'sfx_stone_knock': ('two smooth stones bumping together gently, a small soft knock', 1.0),
  'sfx_rope': ('a thick straw rope being pulled taut and tied, creaking and rustling', 2.5),
  'sfx_paper_flutter': ('paper streamers fluttering softly in a light breeze', 2.0),
  'sfx_wood_creak': ('a small carved wooden stand creaking under a heavy stone', 1.5),
  'sfx_gold_flow': ('a delicate shimmering trickle of liquid gold with tiny metallic tinkles, subtle and magical', 3.0),
  'sfx_iron_flow': ('a low grainy metallic trickle like iron filings sliding over stone, subtle', 3.0),
  'sfx_turq_flow': ('a glassy liquid trickle with a soft crystalline shimmer, subtle', 3.0),
  'sfx_rake_gravel': ('raking fine gravel in a Japanese garden, three slow strokes', 3.0),
  'sfx_brush_circle': ('a brush quickly drawing a spiral circle on paper', 1.5),
  'sfx_cloth': ('a light cotton coat being draped over something, soft cloth rustle', 1.2),
  'sfx_splash_small': ('a flat stone set down into a shallow stream, small gentle splash', 1.5),
  'sfx_wood_crack': ('a small wooden spinning top cracking, a dry little wood snap', 1.0),
  'sfx_tin_phone': ('a string tin-can telephone, a faint tinny hollow murmur of a kind voice', 2.0),
  'sfx_kids_giggle': ('tiny cute creatures giggling happily, small, high and soft, no words', 2.0),
  'sfx_footsteps_child': ('a small child walking slowly barefoot on sand and pebbles', 4.0),
  'sfx_sniffles': ('a small child sniffling and quietly sobbing, close, no words', 4.0),
  'sfx_run_child': ('a small child running away happily on sand and pebbles', 2.5),
  'sfx_compass': ('a small brass compass needle ticking and settling', 1.5),
  'sfx_footsteps_teen': ('a teenager walking casually on pebbles and grass', 3.0),
  'sfx_sit_cloth': ('someone sitting down on a large rock, cloth rustle and a soft thump', 1.5),
  'sfx_murmur': ('a teenage boy talking softly and happily, words unintelligible, muffled and distant', 4.0),
  'sfx_glass_chime': ('a single small glass bead chime, clear and delicate', 2.0),
  'sfx_footsteps_man': ('a tired adult walking slowly on dry leaves and pebbles', 4.0),
  'sfx_kneel': ('an adult kneeling down on pebbles, cloth rustle', 1.5),
  'sfx_metal_ingots': ('two small metal bars clinking together softly', 1.5),
  'sfx_stone_settle': ('a heavy stone settling into sand, a soft low grind', 1.2),
  'sfx_page_turn': ('a large sheet of thick paper being lifted and settling, soft', 1.5),
}


def ledger(what, note):
    new = not os.path.exists(LEDGER)
    with open(LEDGER, 'a', newline='') as f:
        w = csv.writer(f)
        if new:
            w.writerow(['time', 'service', 'what', 'est_usd', 'note'])
        w.writerow([datetime.datetime.now().isoformat(timespec='seconds'), 'elevenlabs', what, '', note])


def gen(sid, text, dur):
    mp3 = os.path.join(OUT, sid + '.mp3')
    body = {'text': text, 'duration_seconds': dur, 'prompt_influence': 0.5}
    r = urllib.request.Request('https://api.elevenlabs.io/v1/sound-generation', data=json.dumps(body).encode(), method='POST',
                               headers={'xi-api-key': os.environ['ELEVENLABS_API_KEY'], 'Content-Type': 'application/json'})
    with urllib.request.urlopen(r, timeout=180) as f:
        open(mp3, 'wb').write(f.read())
    ledger('sound-generation', f'{sid} {dur}s')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp3, '-ar', '48000', '-ac', '2', mp3[:-4] + '.wav'], check=True)


def main(ids):
    os.makedirs(OUT, exist_ok=True)
    for sid in ids or SFX:
        if os.path.exists(os.path.join(OUT, sid + '.wav')):
            continue
        text, dur = SFX[sid]
        try:
            gen(sid, text, dur)
            print('ok', sid, flush=True)
        except urllib.error.HTTPError as e:
            print('FAIL', sid, e.code, e.read().decode()[:300], flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])
