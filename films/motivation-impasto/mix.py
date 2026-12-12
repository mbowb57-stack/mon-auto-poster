"""« Recommence » (Impasto) — mix: score + voice + palette-knife foley + mountain wind → out/mix.wav (run events.mjs first).
Every repaint is heard as a knife scrape; the climber's boots on gravel; the slip and the fall."""
import os, sys, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'motivation-voix'))
import common as C                                                          # noqa: E402
import soundfile as sf                                                      # noqa: E402
from core.audio import sfx                                                  # noqa: E402
from core.audio.sfx import SR, t_, env_exp, bp, lp, hp, noise, norm, add    # noqa: E402

rng = np.random.default_rng(5)
ev = json.load(open(os.path.join(HERE, 'events.json')))['ev']

def scrape(d=.45, v=1.0):
    """Palette knife dragged through thick paint: band noise with a slow roughness, a wet tail"""
    tt = t_(d); sh = np.sin(np.pi * np.minimum(1, tt / d)) ** .7
    rough = 1 + .6 * np.sin(2 * np.pi * rng.uniform(18, 30) * tt + rng.uniform(0, 6))
    x = bp(noise(d), 900, 5200) * sh * rough + lp(noise(d), 500) * sh * .5
    return norm(x) * v
def dab(v=1.0):
    d = .18; return norm(lp(noise(d), 900) * env_exp(d, .03) + np.sin(2 * np.pi * 110 * t_(d)) * env_exp(d, .02) * .5) * v
def gravel(d=.16, v=1.0):
    tt = t_(d); x = np.zeros_like(tt)
    for _ in range(14):
        s = int(rng.uniform(0, d * .6) * SR); g = t_(.02)
        x[s:s + len(g)] += bp(noise(.02), 1500, 6000)[:len(x) - s] * env_exp(.02, .004)[:len(x) - s] * rng.uniform(.3, 1)
    return norm(x + lp(noise(d), 300) * env_exp(d, .03) * .6) * v
def slide(v=1.0):
    d = .5; tt = t_(d); return norm(bp(noise(d), 600, 4000) * np.sin(np.pi * tt / d) ** 2 + gravel(d) * .5) * v

fol = C.buf()
for e in ev:
    ty, g = e['type'], e.get('g', 1)
    if ty == 'scrape': add(fol, scrape(rng.uniform(.35, .55)), e['t'], .2 * g, float(rng.uniform(-.4, .4)))
    elif ty == 'scrapeBig': add(fol, scrape(1.2), e['t'], .32, 0)
    elif ty == 'dab': add(fol, dab(), e['t'], .3)
    elif ty == 'step': add(fol, gravel(), e['t'], .14 * g, float(rng.uniform(-.2, .2)))
    elif ty == 'slip': add(fol, slide(), e['t'], .3)
    elif ty == 'thud': add(fol, norm(sfx.thump(1.0, 60)), e['t'], .5); add(fol, gravel(.3), e['t'], .3)
    elif ty == 'gravel': add(fol, gravel(.3), e['t'], .2)

# wind bed: mountain wind from 0.5 (once the mountain is painted), gone in the silences
n = C.N; tt = np.arange(n) / SR
wind = lp(sfx.brown(n / SR), 900) * (.6 + .4 * np.sin(2 * np.pi * tt / 6.1) ** 2)
hiss = hp(noise(n / SR), 4000) * (.5 + .5 * np.sin(2 * np.pi * tt / 3.7) ** 2)
bed = np.stack([norm(wind) * .05 + norm(hiss) * .008, norm(np.roll(wind, 6000)) * .05 + norm(np.roll(hiss, 3000)) * .008], 1)
bed *= np.clip((tt - .5) / 1.5, 0, 1)[:, None]
bed = C.gate(bed, [C.CUE['silence1'], C.CUE['silence2']])
fol = C.gate(fol, [(C.CUE['silence1'][0] + .05, C.CUE['silence1'][1]), C.CUE['silence2']])

vo, vad = C.voice(.72)
mus, msr = sf.read(os.path.join(HERE, 'out', 'score.wav')); assert msr == SR
mus = mus[:n] if len(mus) >= n else np.pad(mus, ((0, n - len(mus)), (0, 0)))
mus = mus * C.duck(vad)[:, None] * .8
mix = mus + vo + fol + bed
C.master(mix, os.path.join(HERE, 'out', 'mix.wav'))
C.report({'voice': vo, 'music': mus, 'foley': fol + bed})
