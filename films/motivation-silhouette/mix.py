"""« Recommence » (Silhouette) — mix: score + voice + water foley + wind bed → out/mix.wav (run events.mjs first).
Water in all sizes: footfalls in shallow water (panned with the runner), the fall's splash, wading, takeoff and landing.
During the freezes the beds drop away: only the held chord and its tail."""
import os, sys, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'motivation-voix'))
import common as C                                                          # noqa: E402
import soundfile as sf                                                      # noqa: E402
from core.audio import sfx                                                  # noqa: E402
from core.audio.sfx import SR, t_, env_exp, bp, lp, hp, noise, norm, add    # noqa: E402

rng = np.random.default_rng(3)
ev = json.load(open(os.path.join(HERE, 'events.json')))['ev']
FZ1 = (C.CUE['fall'] + .45, C.CUE['fall'] + 1.95); FZ2 = (17.5, 18.5)

def step(v=1.0):
    """Foot in shallow water: a low slap + a short bright spray"""
    d = .22; tt = t_(d); p = .9 + rng.random() * .2
    x = np.sin(2 * np.pi * 90 * p * tt) * env_exp(d, .025) * .6 + bp(noise(d), 600, 2500) * env_exp(d, .02) * .8 + hp(noise(d), 3000) * env_exp(d, .05) * .5
    return norm(x) * v
def splash(v=1.0, d=1.3):
    tt = t_(d)
    body = bp(noise(d), 300, 4000) * (np.minimum(1, tt / .01) * np.exp(-tt / .25))
    spray = hp(noise(d), 2500) * np.exp(-tt / .45) * .6
    thud = np.sin(2 * np.pi * 60 * tt) * env_exp(d, .08)
    drops = np.zeros_like(tt)
    for _ in range(40):
        a = rng.uniform(.15, d - .05); s = int(a * SR); dd = t_(.03)
        drops[s:s + len(dd)] += np.sin(2 * np.pi * rng.uniform(900, 2600) * dd) * env_exp(.03, .006) * rng.uniform(.1, .35)
    return norm(body + spray + thud * .7 + drops) * v
def trip(v=1.0):
    return norm(sfx.whoosh(.3)) * v
def wade(v=1.0):
    d = .6; tt = t_(d); return norm(lp(noise(d), 1800) * np.sin(np.pi * tt / d) ** 2 + bp(noise(d), 2000, 6000) * np.sin(np.pi * tt / d) ** 4 * .3) * v
def plop(v=1.0):
    d = .25; tt = t_(d); return norm(np.sin(2 * np.pi * (700 + 900 * tt / d) * tt) * env_exp(d, .04)) * v

fol = C.buf()
for e in ev:
    ty = e['type']; g = e.get('g', 1)
    if ty == 'step': add(fol, step(), e['t'], .16 * g, float(rng.uniform(-.3, .3)))
    elif ty == 'splash': add(fol, splash(d=1.3 if g >= .9 else .8), e['t'] - .02, .42 * g, 0)
    elif ty == 'trip': add(fol, trip(), e['t'], .12)
    elif ty == 'wade': add(fol, wade(), e['t'], .2)
    elif ty == 'plop': add(fol, plop(), e['t'], .12, -.4)

# beds: wind (brown noise, slow swell) and lapping water; ducked away inside the freezes
n = C.N; tt = np.arange(n) / SR
wind = lp(sfx.brown(n / SR), 700) * (.7 + .3 * np.sin(2 * np.pi * tt / 7.3))
lap = bp(noise(n / SR), 400, 1600) * (.5 + .5 * np.sin(2 * np.pi * tt / 1.9) ** 2)
bed = np.stack([norm(wind) * .05 + norm(lap) * .025, norm(np.roll(wind, 4410)) * .05 + norm(np.roll(lap, 2205)) * .025], 1)
g = np.ones(n)
for a, b in (FZ1, FZ2):
    s, e = int(a * SR), int(b * SR); g[s:e] = .15
from scipy.ndimage import uniform_filter1d
g = uniform_filter1d(g, int(.08 * SR))
bed *= g[:, None]
# subject-time foley also stops in the freezes (drops hang in the air): only the score's chord and tail remain
fol *= np.maximum(g, .0)[:, None] ** .5

vo, vad = C.voice(.72)
mus, msr = sf.read(os.path.join(HERE, 'out', 'score.wav')); assert msr == SR
mus = mus[:n] if len(mus) >= n else np.pad(mus, ((0, n - len(mus)), (0, 0)))
mus = mus * C.duck(vad)[:, None] * .8
mix = mus + vo + fol + bed
C.master(mix, os.path.join(HERE, 'out', 'mix.wav'))
C.report({'voice': vo, 'music': mus, 'foley': fol + bed})
