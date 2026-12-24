set -e
pacman -Syu --noconfirm --needed git nodejs npm gcc gdb pkgconf wayland plasma-wayland-protocols kwin libkscreen xorg-xwayland xorg-xprop xorg-xwininfo xorg-xrdb xdotool python-pyqt6 qt6-wayland python-dbus python-xlib python-pillow dbus mesa gtk3 nss alsa-lib libxss libxtst libnotify at-spi2-core ttf-dejavu xkeyboard-config breeze sudo curl tar >/tmp/pac.txt 2>&1 || { tail -30 /tmp/pac.txt; exit 1; }
echo "== $(pacman -Q kwin xorg-xwayland libkscreen | tr '\n' ' ')"; ls -la /dev/dri 2>&1 | sed 's/^/== /'
curl -fsSL https://github.com/jinliu/kdotool/releases/download/v0.3.0/kdotool-0.3.0-x86_64-unknown-linux-gnu.tar.gz | tar xz -C /tmp; install -m755 "$(find /tmp -name kdotool -type f | head -1)" /usr/local/bin/kdotool
curl -fsSL https://github.com/Gmoney8129/dead-orbit/releases/download/v1.62-linux-experimental.1/DeadOrbit-linux-x64-EXPERIMENTAL.tar.gz | tar xz -C /opt
bash t/repack.sh
gcc -o /usr/local/bin/click t/click.c $(bash t/proto.sh) $(pkg-config --cflags --libs wayland-client)
ln -s click /usr/local/bin/key; useradd -m u; for g in video render; do usermod -aG $g u || true; done; chmod a+rw /dev/dri/* 2>/dev/null || true
mkdir -p /run/user/1000 /out; chown -R u /run/user/1000 /out /opt/DeadOrbit-Experimental; chmod 700 /run/user/1000; cp -r t /tmp/t; chmod -R a+rX /tmp/t
sudo -u u env HOME=/home/u XDG_RUNTIME_DIR=/run/user/1000 LANG=C.UTF-8 PART=$PART dbus-run-session bash /tmp/t/desk.sh 2>&1 | tee /out/desk.txt | grep -E "^(##|==|ok|BAD|HOOK|GAME|click|#[0-9])" || true
cp -r /out/. /w/out/; chmod -R a+rwX /w/out
