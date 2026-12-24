# shot.py out.png : the whole desktop, through KWin
import dbus, os, sys, threading
from PIL import Image
b = dbus.SessionBus(); o = dbus.Interface(b.get_object('org.kde.KWin', '/org/kde/KWin/ScreenShot2'), 'org.kde.KWin.ScreenShot2')
r, w = os.pipe(); buf = []
def rd():
    while True:
        d = os.read(r, 1 << 20)
        if not d: break
        buf.append(d)
t = threading.Thread(target=rd); t.start(); m = o.CaptureWorkspace({}, dbus.types.UnixFd(w)); os.close(w); t.join(15)
Image.frombuffer('RGBA', (int(m['width']), int(m['height'])), b''.join(buf), 'raw', 'BGRA', int(m['stride']), 1).convert('RGB').save(sys.argv[1]); print('shot', m['width'], m['height'])
