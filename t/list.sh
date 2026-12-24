PROBE=1
scene xway 1 want wayland 1
xdg=1; echo "== eavesdrop all"; cat >> $HOME/.config/kwinrc <<E
[Xwayland]
XwaylandEavesdrops=All
E
dbus-send --session --dest=org.kde.KWin --type=method_call /KWin org.kde.KWin.reconfigure; sleep 1
scene xway-eaves 1 want wayland 1
