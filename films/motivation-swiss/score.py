"""« Recommence » (Swiss) — original motorik score, 120 BPM, D minor, from the shared cue map.
0–7 build (kit + bass, marimba from 3.0) · 7–8 hard stop · 8 timpani hit, kick alone · 13–14 silence ·
14 drop: full kit, glockenspiel climbing with the counter · 16 crash at day 100 · 20 drums out, marimba alone · 22.4 last chord.
Run: $LIB/.venv/bin/python score.py → out/score.wav"""
import os, sys
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'motivation-voix'))
import common as C                                         # noqa: E402
from core.audio import sampler as S                        # noqa: E402
from core.audio.sfx import SR, add, lp, hp                 # noqa: E402

S.seed(100); rng = np.random.default_rng(100)
CUE = C.CUE; E8, E16, BAR = .25, .125, 2.0
st = {k: C.buf() for k in ['drums', 'bass', 'mar', 'glk', 'cym']}

def kit(v, t, vel, gain=1.0, pan=0.0, to='drums'): add(st[to], S.hit('drum_kit', v, vel), t, gain, pan)
def kick(t, vel=.85, g=1.0): kit('kick_drum_left', t, vel, g)
def snare(t, vel=.7, g=.75): kit('snare_1', t, vel, g, .05)
def hat(t, vel=.45, g=.4): kit('hi_hat_closed', t, vel, g, .25, 'cym')
def crash(t, vel=.85, g=.55, pan=-.2): kit('crash_left', t, vel, g, pan, 'cym')

def motorik(t0, full=True):
    for b in (0, 1.0, 1.25): kick(t0 + b, .9 if b != 1.25 else .7)
    if full: snare(t0 + .5); snare(t0 + 1.5)
    for i in range(8): hat(t0 + i * E8, .55 if i % 2 else .38, .38 if i % 2 else .28)

D1 = 26  # D1
def bnote(t, m, d=.22, vel=.75, g=1.0): add(st['bass'], S.note('electric_bass', m, d, vel, release=.05), t, g, -.05)
PROG = [0, 0, -2, -4]                                       # Dm – Dm – C – Bb (semitones from D), one per bar
def bass_bar(t0, root):
    for i in range(8): bnote(t0 + i * E8, D1 + root + (12 if i == 7 else 0), vel=.8 if i % 2 == 0 else .66)

# marimba ostinato: D minor pentatonic cells on 16ths
CELL = [62, 69, 65, 69, 62, 69, 67, 69]                    # D4 A4 F4 A4 D4 A4 G4 A4
def mar_bar(t0, root, vel=.55, g=.55):
    for i in range(16):
        m = CELL[i % 8] + (root if i % 8 in (0, 4) else 0)
        add(st['mar'], S.note('marimba', m, .2, vel * (1.0 if i % 4 == 0 else .75)), t0 + i * E16, g, .2 if i % 2 else -.2)

# ---- 0–7: the grid draws itself, the beat builds ----
for i in range(8): hat(0.0 + i * E8, .25, .2)                                   # ticks while lines grow
kick(0.0, .7, .8); kick(1.0, .7, .8)
for b, t0 in enumerate(np.arange(2.0, 7.0, BAR)):
    motorik(t0, full=t0 >= 4.0); bass_bar(t0, PROG[b % 4])
    if t0 >= 4.0: mar_bar(t0, PROG[b % 4])
for i in range(8): add(st['mar'], S.note('marimba', CELL[i], .2, .5), 3.0 + i * E8, .5, .2 if i % 2 else -.2)   # enters with line 2
# (bar 6–7 is cut to silence by the gate below)

# ---- 8: day 1. one timpani hit, then the kick alone (a heartbeat) ----
add(st['drums'], S.hit('timpani', 'drum2', .95), CUE['turn'], 1.2)
add(st['bass'], S.note('contrabass', 'D1', 2.5, .7, attack=.05), CUE['turn'], .9)
for t in np.arange(9.0, 13.0, 1.0): kick(t, .6, .8); kick(t + .25, .45, .55)
add(st['bass'], S.note('contrabass', 'A1', 2.0, .6, attack=.1), 11.0, .8)
# ---- 14: the drop ----
crash(CUE['drop'], 1.0, .7)
for b, t0 in enumerate(np.arange(14.0, 20.0, BAR)):
    motorik(t0); bass_bar(t0, PROG[b % 4]); mar_bar(t0, PROG[b % 4], .62, .6)
    for i in range(4): kick(t0 + i * .5, .8, .7)                                 # four on the floor under motorik
# glockenspiel climbs with the counter, one note per 16th (14.0–16.0)
scale = [74, 76, 77, 79, 81, 82, 84, 86, 88, 89, 91, 93, 94, 96, 98, 100]
for n, m in enumerate(scale): add(st['glk'], S.note('glockenspiel', m, .3, .5 + .3 * n / 16), 14.0 + n * E16, .35, .3)
crash(16.0, .9, .55, .2); add(st['glk'], S.note('glockenspiel', 98, 1.0, .8), 16.0, .45)
# ---- 20: drums out, marimba alone ----
mar_bar(20.0, 0, .5, .5)
# ---- 22.4: last chord (D minor add 9), let ring ----
for m, v in [(50, .7), (57, .6), (62, .6), (65, .55), (69, .5), (76, .45)]:
    add(st['mar'], S.note('marimba', m, 3.0, v), CUE['end'], .55)
add(st['bass'], S.note('electric_bass', 'D1', 3.0, .8, release=1.0), CUE['end'], 1.0)
add(st['glk'], S.note('glockenspiel', 86, 2.0, .6), CUE['end'] + .25, .35)

# bright parts filtered; hard silences (digital zero) on the cue map
st['cym'] = np.stack([hp(st['cym'][:, c], 300) for c in range(2)], 1)
st['glk'] = np.stack([lp(st['glk'][:, c], 9000) for c in range(2)], 1)
mix = st['drums'] * .9 + st['bass'] * .85 + st['mar'] * .8 + st['glk'] * .7 + st['cym'] * .6
mix = C.gate(mix, [CUE['silence1'], CUE['silence2']])
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
mix = mix / (np.abs(mix).max() + 1e-9) * .8
sf.write(os.path.join(HERE, 'out', 'score.wav'), mix.astype(np.float32), SR, subtype='FLOAT')
print('score.wav', mix.shape[0] / SR, 's')
