#!/bin/sh
# bench/compare/editors/run.sh [OUT.md]: the app beside whole editors. Linux x64, on an X server of its own without a screen: nothing shows on yours.
# The rules: ../README.md#whole-editors. Needs what fetch.sh needs, Blood, Xvfb and openbox. About 45 minutes.
# ONLY="monacula gedit": not all. ROUNDS=1. BUILT=1: the app of the last run. CORES=8-11: the editors run on these, the X server and the clock do not have to.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../../.." && pwd)
cd "$root"
sh "$here/fetch.sh"
out=$root/.deps/editors
bun "$here/texts.ts" "$out/texts"
[ -n "${BUILT:-}" ] || sh app/linux/package.sh "$out/monacula" >/dev/null
only=${ONLY:-monacula vscodium sublime gedit codemirror monaco}
cores=${CORES:+-c $CORES}
rm -rf "$out/raw" "$out/shots"
mkdir -p "$out/raw" "$out/shots"
work=$(mktemp -d "$out/work.XXXXXX")
# The names of sockets have to be short.
sockets=$(mktemp -d "${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/editors.XXXXXX")
run=
rules='<application class="*" type="normal"><decor>no</decor><maximized>yes</maximized><focus>yes</focus></application>'
# screen.sh makes its settings out of `rules`: the rule belongs in <applications>.
rules="<applications>$rules</applications><keyboard/><mouse/>"
. "$root/tools/screen.sh"

# home NAME: an empty one, with what switches off updates, reports, AI and wrapping.
home() {
    h=$work/$1
    mkdir -p "$h/.config"
    case $1 in
        monacula) mkdir -p "$h/state"; echo '{ "updates": false, "wrap": "never", "theme": "dark" }' >"$h/state/settings.json" ;;
        vscodium)
            mkdir -p "$h/data/User"
            echo '{ "telemetry.telemetryLevel": "off", "update.mode": "none", "extensions.autoCheckUpdates": false, "extensions.autoUpdate": false, "workbench.enableExperiments": false, "workbench.settings.enableNaturalLanguageSearch": false, "chat.disableAIFeatures": true, "workbench.startupEditor": "none", "workbench.secondarySideBar.defaultVisibility": "hidden", "security.workspace.trust.enabled": false, "editor.wordWrap": "off" }' >"$h/data/User/settings.json" ;;
        sublime)
            mkdir -p "$h/.config/sublime-text/Packages/User"
            echo '{ "update_check": false, "hot_exit": "disabled", "remember_open_files": false, "word_wrap": false }' >"$h/.config/sublime-text/Packages/User/Preferences.sublime-settings" ;;
        gedit)
            mkdir -p "$h/.config/glib-2.0/settings"
            printf "[org/gnome/gedit/preferences/editor]\nwrap-mode='none'\ndisplay-line-numbers=true\nhighlight-current-line=true\n" >"$h/.config/glib-2.0/settings/keyfile" ;;
    esac
}

# start NAME FILE STEPS...: watches one start.
start() {
    name=$1 file=$2
    shift 2
    h=$work/$name
    # As it was after the first start: nothing that was typed comes back.
    if [ -d "$h.clean" ]; then rm -rf "$h"; cp -a "$h.clean" "$h"; fi
    set -- "$@" -- env -i HOME="$h" PATH=/usr/bin:/bin LANG=C.UTF-8 DISPLAY="$DISPLAY" XDG_RUNTIME_DIR="$sockets" NO_AT_BRIDGE=1 DBUS_SESSION_BUS_ADDRESS=disabled:
    case $name in
        monacula) set -- "$@" MONACULA_STATE="$h/state" "$out/monacula/monacula-linux-x64/lib/monacula" "$file" ;;
        vscodium) set -- "$@" "$out/vscodium/codium" --no-sandbox --disable-gpu --user-data-dir "$h/data" --extensions-dir "$h/extensions" --disable-crash-reporter --skip-welcome --skip-release-notes "$file" ;;
        sublime) set -- "$@" "$out/sublime/sublime_text/sublime_text" --launch-or-new-window --wait "$file" ;;
        gedit) lib=$(dirname "$(find "$out/gedit/usr/lib" -name 'libgedit-tepl*.so*' | head -1)")
            set -- "$@" GSETTINGS_BACKEND=keyfile LD_LIBRARY_PATH="$lib:$lib/gedit" XDG_DATA_DIRS="$out/gedit/usr/share:/usr/share" GI_TYPELIB_PATH="$lib/girepository-1.0" "$out/gedit/usr/bin/gedit" --standalone "$file" ;;
        codemirror | monaco)
            rm -f "$work/port"
            bun "$out/web/serve.ts" "$out/web/out" "$file" "$work/port" &
            web=$!
            until [ -s "$work/port" ]; do sleep 0.05; done
            set -- "$@" "$out/chromium/chrome-linux/chrome" --no-sandbox --test-type --disable-gpu --user-data-dir="$h/data" --no-first-run --no-default-browser-check --disable-background-networking --disable-component-update --disable-sync --disable-crash-reporter --password-store=basic --start-maximized --app="http://127.0.0.1:$(cat "$work/port")/$name" ;;
    esac
    # shellcheck disable=SC2086
    timeout 900 "$out/watch" $cores "$@" 2>>"$out/raw/$name.log" || true
    [ -z "${web:-}" ] || { kill "$web"; web=; }
    rm -rf "${sockets:?}"/*
}

for name in $only; do
    [ "$name" != gedit ] || [ -d "$out/gedit/usr" ] || continue
    home "$name"
    # The first start fills caches, so it has a row of its own.
    start "$name" "$out/texts/small.js" open 3 | sed "s/^/first	/" >>"$out/raw/$name.tsv"
    cp -a "$work/$name" "$work/$name.clean"
done
round=1
while [ $round -le "${ROUNDS:-3}" ]; do
    for name in $only; do
        [ -d "$work/$name" ] || continue
        echo "round $round: $name" >&2
        {
            start "$name" "$out/texts/small.js" open 2 calm memory 10 press Down 13 keys m 20 shot "$out/shots/$name-small.ppm" press ctrl+Home 1 keys Page_Down 3 | sed "s/^/small	/"
            start "$name" "$out/texts/large.js" open 3 calm memory 10 press Down 13 keys m 20 keys Page_Down 20 once ctrl+End 3 press Home 1 press Up 13 keys m 10 shot "$out/shots/$name-large.ppm" memory 1 | sed "s/^/large	/"
            start "$name" "$out/texts/line.js" open 3 calm memory 10 press Down 13 keys m 10 shot "$out/shots/$name-line.ppm" once End 3 keys m 10 shot "$out/shots/$name-line-end.ppm" | sed "s/^/line	/"
        } >>"$out/raw/$name.tsv"
    done
    round=$((round + 1))
done

size() { du -sb "$@" | awk '{ n += $1 } END { printf "size\t%.0f\n", n / 1e6 }'; }
for name in $only; do
    [ -d "$work/$name" ] || continue
    case $name in
        monacula) size "$out/monacula/monacula-linux-x64" ;;
        gedit) size "$out/gedit/usr" ;;
        codemirror) size "$out/chromium" "$out/web/out/codemirror.js" ;;
        monaco) size "$out/chromium" "$out/web/out"/monaco* "$out/web/out"/*worker.js "$out/web/out"/*.ttf ;;
        *) size "$out/$name" ;;
    esac >>"$out/raw/$name.tsv"
done
bun "$here/table.ts" "$out/raw" ${1:+"$1"}
