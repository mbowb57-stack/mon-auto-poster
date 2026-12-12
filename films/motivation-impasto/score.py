"""« Recommence » (Impasto) — original score, 120 BPM, acoustic strings and piano.
0–7 pizzicato 8ths + piano chords (D minor) · 7–8 silence · 8–13 one solo cello · 13–14 silence ·
14 the drop: held strings, piano, timpani, a rising pizzicato arpeggio (F major) · 20 piano alone, resolved chord at the end card.
Run: $LIB/.venv/bin/python score.py → out/score.wav"""
import os, sys
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'motivation-voix'))
import common as C                                         # noqa: E402
from core.audio import sampler as S                        # noqa: E402
from core.audio.sfx import SR, add, lp                     # noqa: E402

S.seed(11); CUE = C.CUE; E8 = .25
st = {k: C.buf() for k in ['pizz', 'piano', 'cello', 'str', 'timp']}
def pz(t, m, v=.6, g=.5, pan=0., inst='violins_pizz'): add(st['pizz'], S.note(inst, m, .3, v), t, g, pan)
def pno(t, ms, d=1.0, v=.55, g=.5): [add(st['piano'], S.note('piano', m, d, v), t, g, -.1 + .05 * i) for i, m in enumerate(ms)]

# ---- 0–7: D minor walk. i – VI – III – VII, one chord per bar (2 s)
CH = [([50, 57, 62, 65], [62, 65, 69, 74]), ([46, 53, 58, 62], [62, 65, 70, 74]), ([53, 60, 65, 69], [65, 69, 72, 77]), ([48, 55, 60, 64], [64, 67, 72, 76])]
CELL = [0, 2, 1, 3, 2, 1, 3, 2]
for i, t in enumerate(np.arange(.5, 7.0, E8)):
    bar = int(t // 2) % 4; up = CH[bar][1]
    pz(t, up[CELL[i % 8]], .5 + .15 * (i % 2 == 0), .45, -.3 if i % 2 else .3)
    if i % 4 == 0: pz(t, CH[bar][0][0] - 12, .7, .6, -.05, 'cellos_pizz')
for t in np.arange(2.0, 7.0, 2.0): pno(t, CH[int(t // 2) % 4][0][1:], 1.8, .45, .45)
pno(.5, [62], 1.5, .5, .4)
# ---- 8–13: the solo cello (he falls, he gets up)
for t, m, d, v in [(8.0, 62, 1.4, .6), (9.4, 60, .6, .55), (10.0, 58, 1.0, .55), (11.0, 57, .9, .6), (11.94, 62, .5, .6), (12.4, 65, .6, .62)]:
    add(st['cello'], S.note('cellos', m, d, v, attack=.06), t, .7, -.1)
# ---- 14: the drop, F major
UP = [53, 57, 60, 65, 69, 72, 77, 81]
for i, t in enumerate(np.arange(14.0, 20.0, E8 / 2)):
    pz(t, UP[(i % 16) if (i % 16) < 8 else 15 - (i % 16)] + (12 if t > 17 else 0), .55 + .1 * (i % 4 == 0), .4, -.35 if i % 2 else .35)
PROG = [([41, 53, 57, 60, 65], 14.0), ([38, 50, 57, 62, 65], 16.0), ([46, 53, 58, 62, 65], 18.0)]
for ms, t in PROG:
    for m in ms: add(st['str'], S.note('cellos' if m < 52 else ('violas' if m < 60 else 'violins'), m, 2.1, .6, attack=.12), t, .5, .1 * (m % 3 - 1))
    pno(t, ms[1:], 1.6, .62, .5); pno(t + 1.0, ms[2:], .9, .45, .35)
    add(st['timp'], S.note('timpani', ms[0], 1.2, .85), t, .7)
for k in range(4): add(st['timp'], S.note('timpani', 41, .3, .5 + .1 * k), 19.0 + k * .25, .45)
# ---- 20: piano alone, the resolved chord laid with the title
for t, m in [(20.0, 77), (20.5, 76), (21.0, 72), (21.5, 74)]: pno(t, [m], .6, .45, .45)
pno(CUE['end'], [41, 53, 60, 65, 69, 72], 3.6, .6, .55)
add(st['str'], S.note('violins', 77, 3.4, .4, attack=.5), CUE['end'], .35)
add(st['str'], S.note('cellos', 41, 3.4, .5, attack=.4), CUE['end'], .4)

mix = st['pizz'] * .85 + st['piano'] * .8 + st['cello'] * 1.0 + st['str'] * .8 + st['timp'] * .75
mix = S.room(mix, size=.45, mix=.22)
mix = C.gate(mix, [CUE['silence1'], CUE['silence2']])
mix = mix / (np.abs(mix).max() + 1e-9) * .8
sf.write(os.path.join(HERE, 'out', 'score.wav'), mix.astype(np.float32), SR, subtype='FLOAT')
print('score.wav', mix.shape[0] / SR, 's')
