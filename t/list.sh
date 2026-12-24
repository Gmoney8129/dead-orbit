scene native-test 0 test wayland 1
scene xway 1 want wayland 1
scene xway-test 1 test none 1
echo "Xft.dpi: 139" | xrdb -merge
scene xway-dpi 1 want wayland 1
scene xway-dpi-x11game 1 want xcb 1
scene xway-dpi-top 1 want wayland 0
