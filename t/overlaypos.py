# is the overlay (as KWin sees it) exactly over the game (as KWin sees it)? prints both
import os, re, subprocess as s, sys
E = {**os.environ, 'KDE_SESSION_VERSION': '6'}  # kdotool refuses to run without it
k = lambda *a: s.run(['kdotool', *a], capture_output=True, text=True, env=E).stdout
def geo(name):
    out = []
    for i in k('search', '--name', name).split():
        g = k('getwindowgeometry', i); p = re.search(r'Position: *([-\d.]+),([-\d.]+)', g); z = re.search(r'Geometry: *([\d.]+)x([\d.]+)', g)
        if p and z: out.append([round(float(v)) for v in (*p.groups(), *z.groups())])
    return out
o, g = geo('^Dead Orbit Overlay$'), geo('^Star Citizen$')
ok = bool(o and g and all(abs(a - b) <= 3 for a, b in zip(o[0], g[0])))
print('ok ' if ok else 'BAD', 'place: overlay', o, 'game', g)
