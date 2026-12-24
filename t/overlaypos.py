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
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); m = Image.new('L', im.size); r, gg, b = im.split()
m = Image.composite(Image.composite(r.point(lambda v: 255 * (v > 235)), m, gg.point(lambda v: 255 * (v < 40))), m, b.point(lambda v: 255 * (v > 235)))
q = m.getbbox(); o = [[q[0], q[1], q[2] - q[0], q[3] - q[1]]] if q else []  # the overlay's test frame, as seen on the screen
g = geo('^Star Citizen$')
ok = bool(o and g and all(abs(a - b) <= 3 for a, b in zip(o[0], g[0])))
print('ok ' if ok else 'BAD', 'place: overlay seen at', o, 'game', g)
