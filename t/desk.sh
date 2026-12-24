# a KDE compositor with two virtual screens; inside it runs scenes.sh
export XDG_SESSION_TYPE=wayland XDG_CURRENT_DESKTOP=KDE KDE_FULL_SESSION=true KDE_SESSION_VERSION=6 KWIN_WAYLAND_NO_PERMISSION_CHECKS=1 KWIN_SCREENSHOT_NO_PERMISSION_CHECKS=1
ulimit -c 0
K="kwin_wayland --virtual --width 1920 --height 1080 --xwayland --no-lockscreen --no-global-shortcuts"
works() { timeout 25 env $1 $K --output-count $2 --exit-with-session "sleep 3" > /out/try.txt 2>&1; local r=$?; echo "== kwin with [$1] screens $2: $r"; [ $r -ne 139 ] && [ $r -ne 134 ]; }
for e in A=1 LIBGL_ALWAYS_SOFTWARE=1 KWIN_COMPOSE=Q "KWIN_COMPOSE=O2 GALLIUM_DRIVER=llvmpipe"; do works "$e" 2 && { G=$e; break; }; tail -3 /out/try.txt; done
if [ -z "$G" ]; then gdb -batch -ex run -ex bt --args $K --output-count 2 --exit-with-session "sleep 3" 2>&1 | grep -E "^#|signal|kwin" | head -30; exit 1; fi
timeout 900 env $G $K --output-count 2 --exit-with-session "bash /tmp/t/scenes.sh"
echo "== kwin ended $?"
