"""« Recommence » (Silhouette) — original score, 120 BPM, tuned wood and metal percussion.
The runner owns the log drum: it lands on every footfall (events.json). 0–7 ostinato builds · 7.0 record stop ·
freeze 1: one held string chord · 13–14 silence · 14 drop, double time · 17.5 freeze: cymbal + held chord only · 20 kalimba alone.
Run: $LIB/.venv/bin/python score.py → out/score.wav   (needs events.json)"""
import os, sys, json
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'motivation-voix'))
import common as C                                         # noqa: E402
from core.audio import sampler as S                        # noqa: E402
from core.audio.sfx import SR, add, lp, hp                 # noqa: E402

S.seed(42); rng = np.random.default_rng(42)
CUE = C.CUE; E8, E16 = .25, .125
ev = json.load(open(os.path.join(HERE, 'events.json')))['ev']
FZ1 = (CUE['fall'] + .45, CUE['fall'] + 1.95); FZ2 = (17.5, 18.5)
st = {k: C.buf() for k in ['perc', 'bass', 'mal', 'kal', 'str', 'cym']}

# F major / D minor pentatonic world; the drop lifts to F major
DM = [62, 65, 67, 69, 72, 74, 77]                          # D F G A C D F
def mar(t, m, v=.55, g=.5, pan=0.): add(st['mal'], S.note('marimba', m, .25, v), t, g, pan)
def kal(t, m, v=.6, g=.55, pan=0.): add(st['kal'], S.note('kalimba', m, .6, v), t, g, pan)
def bass(t, m, d=.4, v=.75, g=.9): add(st['bass'], S.note('jazz_bass', m, d, v), t, g, -.05)
def clap(t, v=.6, g=.42): add(st['perc'], S.hit('claps', 'group', v), t, g, .15)
def shk(t, v=.35, g=.22): add(st['perc'], S.hit('shaker', 'down' if int(t / E8) % 2 == 0 else 'up', v), t, g, .3)
def kick(t, v=.85, g=.8): add(st['perc'], S.hit('drum_kit', 'kick_drum_left', v), t, g)

PAT = [0, 3, 1, 4, 2, 4, 1, 3]                             # marimba cell over DM, 8ths
ROOTS = [38, 38, 41, 36]                                    # D2 D2 F2 C2, one per bar

def groove(a, b, dense=False):
    for i, t in enumerate(np.arange(a, b, E8)):
        bar = int(t // 2) % 4
        mar(t, DM[PAT[i % 8]] + (5 if bar == 2 else 0) - (2 if bar == 3 else 0), .5 + .15 * (i % 2 == 0), .45, -.25 if i % 2 else .25)
        shk(t)
        if dense: shk(t + E16, .25, .15)
    for t in np.arange(a, b, .5):
        bar = int(t // 2) % 4
        if (t % 2) in (.5, 1.5): clap(t)
        bass(t, ROOTS[bar] + (12 if (t % 1) == .5 else 0), .35)

# ---- 0–7: the run, ostinato builds (kalimba melody from line 2) ----
for t in np.arange(0, 2.0, E8): mar(t, DM[PAT[int(t / E8) % 8]], .42, .4)
groove(2.0, 7.0)
for t, m in [(3.0, 74), (3.5, 72), (4.0, 69), (5.0, 74), (5.5, 77), (6.0, 76 - 2), (6.5, 72)]: kal(t, m)
# ---- freeze 1: one held string chord (D minor, low), after the splash ----
for m, v in [(50, .6), (57, .5), (62, .5), (65, .45)]:
    add(st['str'], S.note('cellos' if m < 55 else 'violins', m, FZ1[1] - FZ1[0] + 1.2, v, attack=.25), FZ1[0], .55)
# ---- 11–13: he gets up; a sparse marimba pulse, bass on the downbeats ----
for t in np.arange(11.0, 13.0, .5): mar(t, 62 if (t % 1) == 0 else 69, .45, .4)
bass(11.0, 38, 1.5, .7); bass(12.0, 41, 1.0, .7)
# ---- 14: the drop, F major, double time ----
UP = [65, 69, 72, 74, 77, 81, 84]                          # F A C D F A C
def groove2(a, b):
    for i, t in enumerate(np.arange(a, b, E16)):
        if i % 2 == 0: mar(t, UP[PAT[(i // 2) % 8]], .62, .5, -.25 if (i // 2) % 2 else .25)
        else: mar(t, UP[PAT[(i // 2) % 8]] + 12, .35, .22)
        shk(t, .4, .2)
    for t in np.arange(a, b, .5):
        kick(t, .85, .75)
        if (t % 1) == .5: clap(t, .75, .5)
        bass(t, 41 + (7 if (t % 2) >= 1 else 0), .3, .8); bass(t + E8, 53 + (7 if (t % 2) >= 1 else 0), .2, .6, .6)
groove2(14.0, 17.0)
for t, m in [(14.0, 81), (14.5, 84), (15.0, 81), (15.5, 77), (16.0, 79), (16.5, 81)]: kal(t, m, .75, .6)
# takeoff: a rising kalimba run into the freeze
for i, m in enumerate([77, 81, 84, 86]): kal(17.0 + i * E16, m, .7, .5)
# ---- freeze 2: cymbal hit + held F major chord, nothing else ----
add(st['cym'], S.hit('drum_kit', 'crash_left', 1.0), FZ2[0], .8, -.15)
for m, v in [(53, .6), (60, .55), (65, .5), (69, .5), (72, .45)]:
    add(st['str'], S.note('cellos' if m < 55 else 'violins', m, 1.6, v, attack=.05), FZ2[0], .6)
groove2(19.0, 20.0)
# ---- 20: kalimba alone, the last chord at the end card ----
for t, m in [(20.0, 77), (20.5, 74), (21.0, 72), (21.5, 69), (22.0, 72)]: kal(t, m, .55, .5)
for m in (53, 65, 69, 72, 77): kal(CUE['end'], m, .6, .4)
add(st['str'], S.note('violins', 65, 3.5, .45, attack=.4), CUE['end'], .4)
add(st['bass'], S.note('jazz_bass', 41, 3.0, .7), CUE['end'], .9)

# the runner's voice: log drum on every footfall (lo while jogging, hi while sprinting)
for e in ev:
    if e['type'] == 'step':
        add(st['perc'], S.hit('log_drum', 'hi' if e.get('g', .6) > .7 else 'lo', .75), e['t'], .55, float(rng.uniform(-.15, .15)))

mix = st['perc'] * .9 + st['bass'] * .8 + st['mal'] * .8 + st['kal'] * .8 + st['str'] * .9 + st['cym'] * .7
mix[:, 0] = lp(mix[:, 0], 12000); mix[:, 1] = lp(mix[:, 1], 12000)

# record stop at 7.0: the last 0.45 s slows to a halt (pitch and speed fall together), then digital zero
a, b = int((7.0 - .45) * SR), int(7.0 * SR)
seg = mix[a:b].copy(); n = len(seg)
rate = np.linspace(1, 0, n) ** 1.3; pos = np.cumsum(rate); pos = pos / pos[-1] * (n * .55)
for c in range(2): mix[a:b, c] = np.interp(pos, np.arange(n), seg[:, c]) * np.linspace(1, .4, n)
# hard silences, but the held chords and the freeze tail stay inside the freezes
mix = C.gate(mix, [(7.0, 8.0), CUE['silence2']])
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
mix = mix / (np.abs(mix).max() + 1e-9) * .8
sf.write(os.path.join(HERE, 'out', 'score.wav'), mix.astype(np.float32), SR, subtype='FLOAT')
print('score.wav', mix.shape[0] / SR, 's')
