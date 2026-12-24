scene start1 1 want wayland 1
scene start2 1 want wayland 1
scene start3 1 want wayland 1
# game already open and in front before Dead Orbit starts
kscreen-doctor output.$1.scale.1 output.$1.position.0,0 output.$2.scale.1 output.$2.position.0,1080 > /dev/null 2>&1; sleep 2
scene same-scale 1 want wayland 1
