"""Shared audio for the three motivation films: timeline, voice track, ducking, master bus.
Usage from a film's mix.py:  sys.path.insert(0, '<this folder>'); import common as C
"""
import os, sys, json
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
from scipy.ndimage import maximum_filter1d, uniform_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.environ.get('LIB', '/root/lemo-opuscar')
sys.path.insert(0, LIB)
from core.audio import sfx                      # noqa: E402
from core.audio.sfx import SR, add              # noqa: E402

TL = json.load(open(os.path.join(HERE, 'timeline.json')))
CUE, LINES = TL['cue'], TL['lines']
DUR = CUE['dur']
N = int((DUR + .5) * SR)
BEAT, BAR = CUE['beat'], CUE['bar']


def buf():
    return np.zeros((N, 2))


def voice(gain=.72):
    """Voice-over placed on the timeline: high-passed, compressed, normalised. Returns (stereo, vad 0/1 per sample)."""
    vo = buf(); vad = np.zeros(N)
    for L in LINES:
        y, sr = sf.read(os.path.join(HERE, 'out', L['id'] + '.wav'))
        if y.ndim > 1: y = y.mean(1)
        y = resample_poly(y, SR, sr)
        y = sfx.hp(y, 90)
        y = sfx.compress(y / (np.abs(y).max() + 1e-9), thr=.3, ratio=3, att=.003, rel=.1)
        y = sfx.norm(y, .9)
        add(vo, y, L['t0'], gain)
        s = int(L['t0'] * SR); vad[s:s + len(y)] = 1
    return vo, vad


def duck(vad, depth=.68):
    """Ducking envelope: duck 80 ms early, release 250 ms. depth .68 ≈ −10 dB."""
    v = maximum_filter1d(vad, size=int(.16 * SR)); v = uniform_filter1d(v, size=int(.25 * SR))
    return 1 - depth * v


def gate(x, spans):
    """Zero a stereo buffer inside the given [a, b] spans (digital silence), with 10 ms fades."""
    f = int(.01 * SR)
    for a, b in spans:
        s, e = int(a * SR), int(b * SR)
        x[max(0, s - f):s] *= np.linspace(1, 0, min(f, s))[:, None]
        x[s:e] = 0
        x[e:e + f] *= np.linspace(0, 1, f)[:, None]
    return x


def master(mix, path):
    for c in range(2): mix[:, c] = sfx.limit(mix[:, c], .95)
    assert np.isfinite(mix).all()
    sf.write(path, mix.astype(np.float32), SR, subtype='FLOAT')
    print('peak %.2f dBFS -> %s' % (20 * np.log10(np.abs(mix).max() + 1e-12), path))


def report(parts):
    """RMS per line and section for a dict of stereo stems."""
    def db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
    for L in LINES:
        s, e = int(L['t0'] * SR), int(L['t1'] * SR)
        print(L['id'], '  '.join(f'{k} {db(v[s:e]):6.1f}' for k, v in parts.items()))
    for a, b in [(0, 7), (7, 8), (8, 13), (13, 14), (14, 20), (20, 26)]:
        s, e = int(a * SR), int(b * SR)
        print(f'{a:>2}-{b:<2}', '  '.join(f'{k} {db(v[s:e]):6.1f}' for k, v in parts.items()))
