# the stand-in game: a full-screen window that says so when it is clicked. game.py <screen index> <log>
import sys
from PyQt6.QtWidgets import QApplication, QWidget
from PyQt6.QtGui import QPainter, QColor
app = QApplication(['starcitizen.exe']); app.setDesktopFileName('starcitizen.exe'); app.setApplicationName('starcitizen.exe')
log = open(sys.argv[2], 'a', buffering=1)
class W(QWidget):
    def paintEvent(self, e): p = QPainter(self); p.fillRect(self.rect(), QColor(20, 110, 40)); p.setPen(QColor('white')); p.drawText(60, 60, 'STAND-IN GAME')
    def keyPressEvent(self, e): log.write('KEY %x\n' % e.key())
    def mousePressEvent(self, e): log.write('CLICK %d %d\n' % (e.position().x(), e.position().y()))
w = W(); w.setWindowTitle('Star Citizen'); s = sorted(app.screens(), key=lambda s: (s.geometry().y(), s.geometry().x()))[int(sys.argv[1])]
w.setGeometry(s.geometry()); w.create(); w.windowHandle().setScreen(s); w.showFullScreen(); log.write('UP %s %s\n' % (app.platformName(), s.geometry()))
app.exec()
