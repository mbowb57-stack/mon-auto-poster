"""« Recommence » (Swiss) — mix: score + voice-over + print-shop foley (dry, close, no reverb) → out/mix.wav
Run events.mjs first (events.json). The red square is the only thing that sings: a sine glide follows its fall and its climb."""
import os, sys, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'motivation-voix'))
import common as C                                                          # noqa: E402
import soundfile as sf                                                      # noqa: E402
from core.audio import sfx                                                  # noqa: E402
from core.audio.sfx import SR, t_, env_exp, bp, lp, hp, noise, norm, add    # noqa: E402

rng = np.random.default_rng(7)
ev = json.load(open(os.path.join(HERE, 'events.json')))

def type_clack(v=1.0, big=False):
    d = .12 if big else .07; tt = t_(d); p = .92 + rng.random() * .16
    x = hp(noise(d), 2500) * env_exp(d, .0012) * .9
    x += sum(a * np.sin(2 * np.pi * f * p * tt + rng.random() * 6) * env_exp(d, tau) for f, a, tau in [(3300, .45, .010), (5100, .25, .006), (1250, .35, .016)])
    x += np.sin(2 * np.pi * (140 if big else 420) * p * tt) * env_exp(d, .03 if big else .012) * (.9 if big else .35)
    return norm(x) * v
def rule_line():
    d = .05; return norm(bp(noise(d), 3000, 9000) * np.sin(np.pi * t_(d) / d) ** 2)
def knife(d=.25):
    n = noise(d); tt = t_(d); out = np.zeros_like(n); hop = 240
    for i in range(0, len(n), hop):
        f = 1500 + 4500 * (i / len(n)) ** 1.5
        sg = bp(n[max(0, i - 1200):i + hop], f * .8, min(f * 1.25, 20000))[-hop:]; out[i:i + len(sg)] = sg
    out *= np.minimum(1, tt / (d * .7)) ** 1.5 * np.exp(-np.maximum(0, tt - d * .8) / .02)
    sn = t_(.08); snick = np.sin(2 * np.pi * 4200 * sn) * env_exp(.08, .012) + hp(noise(.08), 4000) * env_exp(.08, .003)
    out[-len(sn):] += snick[:len(sn)] * .8
    return norm(out)
def paper():
    d = .25; tt = t_(d)
    return norm(lp(noise(d), 900) * env_exp(d, .03) + np.sin(2 * np.pi * 110 * tt) * env_exp(d, .04) * .6 + hp(noise(d), 3000) * env_exp(d, .006) * .4)
def thunk(big=False):
    d = .25 if big else .12; tt = t_(d); f = 70 if big else 95
    return norm(np.sin(2 * np.pi * f * tt) * env_exp(d, .05 if big else .025) + bp(noise(d), 300, 1500) * env_exp(d, .006) * .6)
def slide(d=.3):
    tt = t_(d); return norm(bp(noise(d), 700, 5000) * np.sin(np.pi * tt / d) ** 1.5)
def snap(big=False):
    d = .06; tt = t_(d)
    return norm(hp(noise(d), 1500) * env_exp(d, .002) + np.sin(2 * np.pi * 1900 * tt) * env_exp(d, .007) * .6 + np.sin(2 * np.pi * (300 if big else 620) * tt) * env_exp(d, .02 if big else .01) * (.9 if big else .4))
def thump():
    d = .5; tt = t_(d)
    return norm(np.sin(2 * np.pi * 58 * tt * (1 - .25 * tt)) * env_exp(d, .09) + lp(noise(d), 250) * env_exp(d, .02) * .4)
def stamp():
    """Rubber stamp on paper: soft felt thump + a short paper slap"""
    d = .09; tt = t_(d)
    return norm(np.sin(2 * np.pi * 160 * tt) * env_exp(d, .018) + bp(noise(d), 800, 3500) * env_exp(d, .004) * .7)
def glide(d, up=False):
    """The red square sings: a sine glide that follows its position (falls a 12th, or climbs back an octave)"""
    tt = t_(d); f0, f1 = (330, 98) if not up else (147, 294)
    ph = 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (tt / d)) / SR
    env = np.minimum(1, tt / .03) * np.minimum(1, (d - tt) / .06)
    return norm(np.sin(ph) + .15 * np.sin(2 * ph)) * env

FOLEY = {
    'clack': (lambda e: type_clack(), .14), 'clackBig': (lambda e: type_clack(big=True), .32),
    'rule': (lambda e: rule_line(), .07), 'knife': (lambda e: knife(), .22),
    'paper': (lambda e: paper(), .28), 'thunk': (lambda e: thunk(), .24), 'thunkBig': (lambda e: thunk(True), .30),
    'slide': (lambda e: slide(), .12), 'snap': (lambda e: snap(), .14), 'snapBig': (lambda e: snap(True), .26),
    'thump': (lambda e: thump(), .40), 'stamp': (lambda e: stamp(), .16),
    'glide': (lambda e: glide(e['d']), .11), 'glideUp': (lambda e: glide(e['d'], True), .14),
}
fol = C.buf()
for e in ev['ev']:
    if e['type'] not in FOLEY: continue
    fn, gain = FOLEY[e['type']]; x = fn(e).astype(np.float64)
    pan = 0.0 if e['type'] in ('glide', 'glideUp', 'thump', 'thunkBig') else float(rng.uniform(-.25, .25))
    add(fol, x, e['t'], gain * e.get('g', 1), pan)

vo, vad = C.voice(.72)
mus, msr = sf.read(os.path.join(HERE, 'out', 'score.wav')); assert msr == SR
mus = mus[:C.N] if len(mus) >= C.N else np.pad(mus, ((0, C.N - len(mus)), (0, 0)))
mus = mus * C.duck(vad)[:, None] * .78
mix = mus + vo + fol
C.master(mix, os.path.join(HERE, 'out', 'mix.wav'))
C.report({'voice': vo, 'music': mus, 'foley': fol})
