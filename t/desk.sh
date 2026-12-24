# a KDE compositor with two virtual screens; inside it runs scenes.sh
export XDG_SESSION_TYPE=wayland XDG_CURRENT_DESKTOP=KDE KDE_FULL_SESSION=true KDE_SESSION_VERSION=6 KWIN_WAYLAND_NO_PERMISSION_CHECKS=1 KWIN_SCREENSHOT_NO_PERMISSION_CHECKS=1 LIBGL_ALWAYS_SOFTWARE=1 QT_LOGGING_RULES="kwin*.debug=false"
timeout 900 kwin_wayland --virtual --output-count 2 --width 1920 --height 1080 --xwayland --no-lockscreen --no-global-shortcuts --exit-with-session "bash /tmp/t/scenes.sh"
echo "== kwin ended $?"
