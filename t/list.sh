export DO_DELAY=14000
scene native-test-top 0 test wayland 0
scene native-want 0 want wayland 1
scene xway-lower 1 want wayland 1
scene xway-top 1 want wayland 0
APPFRONT=1
scene xway-test-find 1 test wayland 1
APPFRONT=
gdbus call --session --dest org.kde.KWin --object-path /KWin --method org.kde.KWin.supportInformation > $O/kwininfo.txt 2>&1
echo "Xft.dpi: 139" | xrdb -merge
scene dpi-lower 1 want wayland 1
scene dpi-top 1 want wayland 0
scene dpi-x11game 1 want xcb 1
