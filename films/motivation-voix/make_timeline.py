"""Shared timeline for the three motivation films: voice placement, word times, beats, cues."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(f'{HERE}/out/words.json'))
DUR = json.load(open(f'{HERE}/out/dur.json'))
BPM = 120; BEAT = 60 / BPM; BAR = 4 * BEAT
START = {'l1': 0.5, 'l2': 3.0, 'l3': 8.0, 'l4': 11.0, 'l5': 14.5, 'l6': 20.0}
# words shown on screen (digits, capitals); same count as whisper words
SHOW = {
 'l1': 'Tout le monde veut le résultat.',
 'l2': 'Personne ne veut se lever à 5 h du matin.',
 'l3': 'Jour 1. Tu tombes.',
 'l4': 'Jour 2. Tu te relèves.',
 'l5': 'Jour 100. Plus personne ne t’arrête.',
 'l6': 'Et demain, tu recommences.',
}
def merge(ws):
    # whisper splits elisions (t + 'arrête): glue a word starting with an apostrophe to the one before
    out = []
    for w, a, b in ws:
        if out and w[:1] in "'’": out[-1] = [out[-1][0] + w, out[-1][1], b]
        else: out.append([w, a, b])
    return out
lines = []
for lid, t0 in START.items():
    ws = merge(W[lid]); show = SHOW[lid].replace('5 h', '5 h').split(' ')
    assert len(ws) == len(show), (lid, ws, show)
    words = []
    for (w, a, b), s in zip(ws, show):
        a = max(0.0, a); b = max(a + 0.08, b)
        words.append({'w': s.replace(' ', ' '), 't0': round(t0 + a, 3), 't1': round(t0 + b, 3)})
    end = t0 + DUR[lid]
    lines.append({'id': lid, 't0': t0, 't1': round(end, 3), 'text': SHOW[lid], 'words': words})
# subtitle hold: at least max(1.8 s, speech + 0.6 s), never past the next line
for i, L in enumerate(lines):
    hold = max(1.8, (L['t1'] - L['t0']) + 0.6)
    nxt = lines[i + 1]['t0'] - 0.1 if i + 1 < len(lines) else 99
    L['show_until'] = round(min(L['t0'] + max(hold, L['t1'] - L['t0'] + 0.6), nxt), 3)
    assert L['show_until'] - L['t0'] >= 1.8, L
# key cues (seconds), all on the beat grid except voice-locked hits
fall = next(w['t0'] for w in lines[2]['words'] if w['w'].startswith('tombes'))
rise = next(w['t0'] for w in lines[3]['words'] if w['w'].startswith('relèves'))
CUE = {
 'bpm': BPM, 'beat': BEAT, 'bar': BAR, 'dur': 26.5,
 'silence1': [7.0, 8.0],      # record stop before the turn
 'turn': 8.0,                 # day 1 hit (first sound after silence)
 'fall': round(fall, 3),      # on "tombes"
 'rise': round(rise, 3),      # on "relèves"
 'silence2': [13.0, 14.0],    # held breath before the drop
 'drop': 14.0,                # day 100: full beat
 'calm': 20.0,                # last line, music thins
 'end': 22.4,                 # end card "RECOMMENCE." (after the last subtitle leaves; hold ~4 s)
}
json.dump({'cue': CUE, 'lines': lines}, open(f'{HERE}/timeline.json', 'w'), ensure_ascii=False, indent=1)
for L in lines: print(L['id'], L['t0'], L['t1'], L['show_until'], ' '.join(f"{w['w']}@{w['t0']}" for w in L['words']))
print(CUE)
