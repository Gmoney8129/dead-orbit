p() { echo "== \$ $*"; KDE_SESSION_VERSION=6 timeout 5 "$@" 2>&1 | head -12 | sed 's/^/==    /'; }
p kdotool --version
p kdotool search --name 'Star Citizen'
p kdotool search --name 'Star Citizen' getwindowgeometry
p kdotool search --class starcitizen getwindowgeometry
p kdotool search --name 'Dead Orbit Overlay' getwindowgeometry
p kdotool search --name 'Dead Orbit Overlay' getwindowgeometry %@
p kdotool search --class dead-orbit getwindowname %@
p kdotool --debug search 'Overlay'
p kdotool getactivewindow getwindowgeometry
p cat $HOME/.config/kwinrc
p xrdb -query
p python - <<'PY'
from Xlib import display, X
from Xlib.ext import shape
d = display.Display(); r = d.screen().root
def walk(w):
    for c in w.query_tree().children:
        try: n = c.get_wm_name()
        except Exception: n = None
        if n and 'Overlay' in str(n):
            g = c.get_geometry(); p = c.translate_coords(r, 0, 0); print(hex(c.id), n, g.width, g.height, -p.x, -p.y, 'input', [(q.x, q.y, q.width, q.height) for q in shape.get_rectangles(c, shape.SK.Input).rectangles])
        walk(c)
walk(r)
PY
# does a hotkey reach Dead Orbit while a native Wayland game is in front? (Ctrl+Shift+N hides the cards: 29 42 49)
key 29 42 49; sleep 1; grep -h "hotkey" $O/$1.app | tail -2 | sed 's/^/== after key: /'; echo "== keys the game got: $(grep -c KEY $O/$1.game)"
