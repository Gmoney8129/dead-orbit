export DO_DELAY=14000
scene xway-top 1 want wayland 0
APPFRONT=1
scene xway-test-find 1 test wayland 1
APPFRONT=
gdbus call --session --dest org.kde.KWin --object-path /KWin --method org.kde.KWin.supportInformation > $O/kwininfo.txt 2>&1
