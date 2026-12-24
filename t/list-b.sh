kscreen-doctor output.$1.scale.1.45 output.$1.position.1920,0 output.$2.scale.1 output.$2.position.0,0 > /dev/null 2>&1; sleep 2
CLICKS="700 500;900 700;1700 300;2500 300"
scene side-left 1 want wayland 0
scene side-test 1 test none 0
kscreen-doctor output.$1.scale.1.45 output.$1.position.0,0 output.$2.scale.1 output.$2.position.1325,0 output.$2.priority.1 output.$1.priority.2 > /dev/null 2>&1; sleep 2
scene side-right 1 want wayland 1
