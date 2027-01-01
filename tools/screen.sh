# For the window checks: an X server of its own without a screen, so that yours is not touched, and openbox. It hides the bus of your session too.
# Set `work`, a folder, and `rules`, the settings of openbox or nothing, then `. tools/screen.sh`. Sets DISPLAY.
# At the end it also stops the process with the number `run`, or `app`.
unset WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS
export XDG_RUNTIME_DIR="$work"
Xvfb -displayfd 3 -screen 0 1440x900x24 -nolisten tcp 3>"$work/screen" >"$work/x.log" 2>&1 &
server=$!
manager=
trap 'kill -CONT ${run:-${app:-}} 2>/dev/null || true; kill ${run:-${app:-}} $manager $server 2>/dev/null || true; wait' EXIT
# The server takes a free number and writes it when it is ready.
until grep -q . "$work/screen" 2>/dev/null; do kill -0 $server; sleep 0.1; done
export DISPLAY=:$(cat "$work/screen")
rm -f "$work/ready"
if [ -n "$rules" ]; then printf '<openbox_config xmlns="http://openbox.org/3.4/rc">%s</openbox_config>' "$rules" >"$work/openbox.xml"; fi
openbox ${rules:+--config-file "$work/openbox.xml"} --startup "touch $work/ready" >/dev/null 2>&1 &
manager=$!
# A window that comes before openbox is ready is never shown.
until [ -e "$work/ready" ]; do kill -0 $manager; sleep 0.1; done
