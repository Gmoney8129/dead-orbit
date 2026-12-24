# left running past the 25 s start-up guard: the choice must still be on, the overlay still right
LONG=30
scene long-run 1 want wayland 1
echo "== choice still on: $(ls $CFG/overlay-on-xwayland 2>/dev/null) failed: $(ls $CFG/overlay-on-xwayland-failed 2>/dev/null)"
LONG=
# told it is on X11 by the environment while it really runs on Wayland
export DEADORBIT_X11=1 DO_DELAY=14000
scene wrongly-x11 0 test wayland 0
scene wrongly-x11-want 0 want wayland 0
unset DEADORBIT_X11
