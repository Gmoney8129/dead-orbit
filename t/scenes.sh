cd /tmp; O=/out; sleep 2
echo "## screens"; kscreen-doctor -o 2>&1 | sed 's/\x1b\[[0-9;]*m//g' > $O/screens0.txt; A=$(grep -oE "Output: [0-9]+ [^ ]+" $O/screens0.txt | awk '{print $3}'); set -- $A; echo "== outputs $1 $2 DISPLAY=$DISPLAY WAYLAND=$WAYLAND_DISPLAY"
kscreen-doctor output.$1.scale.1.45 output.$1.position.0,0 output.$1.priority.1 output.$2.scale.1 output.$2.position.0,745 output.$2.priority.2 > $O/kscreen.txt 2>&1; sleep 2
kscreen-doctor -o 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -E "Output:|Geometry|Scale|priority" | sed 's/^/== /'
xrdb -query | sed 's/^/== xrdb /'; xwininfo -root | grep -E "Width|Height" | sed 's/^/== X root/'
CFG=$HOME/.config/DeadOrbit
scene() { # name, on-xwayland 0|1, hook, game platform (or none), game screen, app args...
  local n=$1 x=$2 h=$3 gp=$4 gs=$5; shift 5; echo "## $n"
  rm -f $CFG/overlay-on-xwayland $CFG/overlay-on-xwayland-failed $CFG/Singleton*; mkdir -p $CFG; [ $x = 1 ] && echo on > $CFG/overlay-on-xwayland
  : > $O/$n.game; (cd /opt/DeadOrbit-Experimental && XDG_CURRENT_DESKTOP=KDE KDE_FULL_SESSION=true KDE_SESSION_VERSION=6 DO_HOOK=$h setsid ./start-dead-orbit.sh --no-sandbox "$@" > $O/$n.app 2>&1 &) ; sleep 9
  if [ $gp != none ]; then QT_QPA_PLATFORM=$gp python /tmp/t/game.py $gs $O/$n.game 2> $O/$n.gameerr & sleep 3; [ -n "$APPFRONT" ] && KDE_SESSION_VERSION=6 kdotool search --name '^Dead Orbit' windowactivate; sleep 6; else sleep 3; fi
  python /tmp/t/shot.py $O/$n.png > $O/$n.shot 2>&1 || tail -1 $O/$n.shot; python /tmp/t/overlaypos.py $O/$n.png
  [ -n "$PROBE" ] && . /tmp/t/probe.sh $n
  # clicks: the middle of the lower screen, then of the upper one
  [ -n "$LONG" ] && sleep $LONG
  IFS=";" read -ra P <<< "${CLICKS:-700 1300;900 1500;1500 900;600 300}"; for p in "${P[@]}"; do : > $O/c; c0=$(grep -c CLICK $O/$n.game); click $p; sleep 0.4; c1=$(grep -c CLICK $O/$n.game); echo "== click at $p: game got $((c1-c0))"; done
  grep -E "^HOOK|linux overlay|overlay|xwayland" $O/$n.app | head -40 | sed 's/^HOOK/HOOK/; t; s/^/HOOK log /'
  pkill -f game.py; pkill dead-orbit; sleep 2; pkill -9 dead-orbit; sleep 1
}
. /tmp/t/list-$PART.sh
