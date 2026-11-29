#!/usr/bin/env bash
# Records assets/tour.gif, the README's tour, and preview.png, RECIPE.md's
# still, in a Herdr window of its own: README.md's Demo says how.
set -euo pipefail

repo=$(cd "$(dirname "$0")/.." && pwd)
# Short on purpose: the app's and the core's sockets live under it, and a Unix
# socket path is capped at 103 bytes.
root=/private/tmp/herdr-demo
frames=$root/frames
out=${1:-$repo/assets/tour.gif}

export HC_SESSION=tui-demo
export XDG_CONFIG_HOME=$root/x/config XDG_DATA_HOME=$root/x/data
export XDG_STATE_HOME=$root/x/state XDG_CACHE_HOME=$root/x/cache
export HERDR_APP_HOME=$root/app
export HOME=$root/home

stop() {
  [[ -n ${shooter:-} ]] && kill "$shooter" 2>/dev/null || true
  [[ -n ${app:-} ]] && kill "$app" 2>/dev/null || true
  hc server stop >/dev/null 2>&1 || true
}
trap stop EXIT

rm -rf "$root"
"$repo/demo/setup.sh" "$HOME"
mkdir -p "$XDG_CONFIG_HOME/herdr-core" "$XDG_DATA_HOME" "$XDG_STATE_HOME" "$XDG_CACHE_HOME" "$frames"
printf 'shell = ["/bin/bash", "--rcfile", "%s/.bashrc", "-i"]\n' "$HOME" \
  > "$XDG_CONFIG_HOME/herdr-core/config.toml"

# The app home: the mod as committed, and beside it the driver that plays the
# take's keys through the mod's own overlay.
mkdir -p "$HERDR_APP_HOME/mods/tui" "$HERDR_APP_HOME/mods/tui-demo" "$HERDR_APP_HOME/layouts" "$HERDR_APP_HOME/themes"
cp "$repo"/mods/tui/* "$HERDR_APP_HOME/mods/tui/"
cp "$repo"/mods/tui/*.js "$HERDR_APP_HOME/mods/tui-demo/"
cp "$repo/demo/driver/main.js" "$HERDR_APP_HOME/mods/tui-demo/main.js"
cp "$repo/demo/driver/mod.json" "$HERDR_APP_HOME/mods/tui-demo/mod.json"
cp "$repo/layouts/tui.json" "$HERDR_APP_HOME/layouts/"
cp "$repo"/themes/*.json "$HERDR_APP_HOME/themes/"
cp "$repo/demo/settings.json" "$repo/demo/window.json" "$HERDR_APP_HOME/"
# The welcome and this version's What changed have been seen: either would
# open over the take.
printf '{ "frame.welcomed": "finished" }\n' >"$HERDR_APP_HOME/shared.json"
version=$(herdr-app --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
printf '{ "last_run": "%s", "presented": ["%s"] }\n' "$version" "$version" >"$HERDR_APP_HOME/update-notes.json"

herdr-app >"$root/app.log" 2>&1 &
app=$!
for _ in $(seq 50); do herdr-app status >/dev/null 2>&1 && break; sleep 0.2; done

do_() { herdr-app 'do' "$@" >/dev/null; }
do_ overlay.close
do_ layout.switch --name tui
for name in api web infra docs; do
  do_ space.new --folder "$HOME/work/$name" --focus "$([[ $name == api ]] && echo true || echo false)"
done
sleep 1
tab() { herdr-app ls | python3 -c "import json,sys; print(next(s['tabs'][0]['id'] for s in json.load(sys.stdin)['spaces'] if s['name']=='$1'))"; }
term() { herdr-app ls | python3 -c "import json,sys; print(next(s['tabs'][0]['terminals'][0]['terminal'] for s in json.load(sys.stdin)['spaces'] if s['name']=='$1'))"; }
do_ tab.rename --id "$(tab api)" --name 'api › retry declined cards'
do_ tab.rename --id "$(tab web)" --name 'web › checkout flow'
api=$(term api)
hc send "$api" 'clear; cat .test-run.txt' >/dev/null
do_ space.select --id "$(herdr-app ls | python3 -c "import json,sys; print(next(s['id'] for s in json.load(sys.stdin)['spaces'] if s['name']=='api'))")"
do_ pane.focus --terminal "$api"
sleep 2

# One step of the take: ctrl-b, then the keys, with @ms pauses between them.
# A second argument is a still to save a second in.
step() {
  echo "$1" >"$root/step"
  do_ mod.open --name tui-demo
  if [[ -n ${2:-} ]]; then
    sleep 1
    herdr-app shot "$2" >/dev/null
  fi
  for _ in $(seq 100); do
    sleep 0.1
    herdr-app status | grep -q '"tui-demo"' || break
  done
}

(
  i=0
  while :; do
    herdr-app shot "$(printf '%s/%05d.png' "$frames" "$i")" >/dev/null 2>&1 || true
    i=$((i + 1))
    sleep 0.05
  done
) &
shooter=$!
start=$(python3 -c 'import time; print(time.time())')

sleep 1.2
step '@1800 v' "$repo/preview.png"
sleep 0.8
step '@500 h'
sleep 0.4
step '@700 r @500 l @300 l @300 l @300 l @700 escape'
sleep 0.6
step '@600 [ @900 / @250 F @200 A @200 I @200 L @500 enter @900 V @500 j @350 j @350 j @350 j @1000 y'
sleep 2.4
step '@1500 escape'
sleep 0.8

kill "$shooter"
shooter=
end=$(python3 -c 'import time; print(time.time())')
count=$(find "$frames" -name '*.png' | wc -l | tr -d ' ')
fps=$(python3 -c "print(round($count / ($end - $start), 2))")

palette=$root/palette.png
filters='fps=12,scale=1280:-1:flags=lanczos'
ffmpeg -loglevel error -y -framerate "$fps" -i "$frames/%05d.png" -vf "$filters,palettegen=stats_mode=diff" "$palette"
ffmpeg -loglevel error -y -framerate "$fps" -i "$frames/%05d.png" -i "$palette" \
  -lavfi "$filters [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" "$out"
echo "$out: $count frames at $fps fps"
