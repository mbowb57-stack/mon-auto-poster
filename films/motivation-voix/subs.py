"""Subtitles .srt from the shared timeline (hold ≥ max(1.8 s, speech + 0.6 s), asserted in make_timeline.py).
Usage: python subs.py out.srt"""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
TL = json.load(open(os.path.join(HERE, 'timeline.json')))

def ts(x):
    h, r = divmod(x, 3600); m, s = divmod(r, 60)
    return f'{int(h):02d}:{int(m):02d}:{int(s):02d},{int(round((s - int(s)) * 1000)):03d}'

out = sys.argv[1]
with open(out, 'w', encoding='utf-8') as f:
    for i, L in enumerate(TL['lines'], 1):
        f.write(f"{i}\n{ts(L['t0'])} --> {ts(L['show_until'])}\n{L['text']}\n\n")
print(out)
