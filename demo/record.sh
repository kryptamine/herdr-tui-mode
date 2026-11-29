#!/usr/bin/env bash
# Records assets/tour.gif, the README's tour, and preview.png, RECIPE.md's
# still, in a Herdr window of its own: README.md's Demo says how.
set -euo pipefail

repo=$(cd "$(dirname "$0")/.." && pwd)
# Short on purpose: the app's and the core's sockets live under it, and a Unix
# socket path is capped at 103 bytes. demo/driver.ts reads its step from here.
root=$(cd /tmp && pwd -P)/herdr-demo
frames=$root/frames
out=${1:-$repo/assets/tour.gif}

export HC_SESSION=tui-demo
export XDG_CONFIG_HOME=$root/x/config XDG_DATA_HOME=$root/x/data
export XDG_STATE_HOME=$root/x/state XDG_CACHE_HOME=$root/x/cache
export HERDR_APP_HOME=$root/app
export HOME=$root/home

# Prints a JavaScript expression of `o`, the JSON on stdin.
json() { node -e "const o = JSON.parse(require('fs').readFileSync(0, 'utf8')); console.log($1)"; }
now() { node -e 'console.log(Date.now() / 1000)'; }
do_() { herdr-app 'do' "$@"; }

stop() {
  [[ -n ${shooter:-} ]] && kill "$shooter" 2>/dev/null
  [[ -n ${app:-} ]] && kill "$app" 2>/dev/null
  hc server stop >/dev/null 2>&1 || true
}
trap stop EXIT

rm -rf "$root"
"$repo/demo/setup.sh" "$HOME"
mkdir -p "$XDG_CONFIG_HOME/herdr-core" "$XDG_DATA_HOME" "$XDG_STATE_HOME" "$XDG_CACHE_HOME" "$frames"
printf 'shell = ["/bin/bash", "--rcfile", "%s/.bashrc", "-i"]\n' "$HOME" \
  >"$XDG_CONFIG_HOME/herdr-core/config.toml"

# The app home: the mod as committed, and tui-demo, the driver built beside
# the mod's source with the mod's own popup.
app_home=$HERDR_APP_HOME
mkdir -p "$app_home/mods/tui" "$app_home/layouts" "$app_home/themes"
cp "$repo"/mods/tui/* "$app_home/mods/tui/"
cp "$repo/layouts/tui.json" "$app_home/layouts/"
cp "$repo"/themes/*.json "$app_home/themes/"
cp "$repo/demo/settings.json" "$repo/demo/window.json" "$app_home/"

driver=$app_home/mods/tui-demo
"$repo/node_modules/.bin/tsc" -p "$repo/demo" --noEmit false --outDir "$driver"
echo "export { default } from './demo/driver.js';" >"$driver/main.js"
json '(delete o.palette, JSON.stringify({ ...o, title: "TUI demo" }))' \
  <"$repo/mods/tui/mod.json" >"$driver/mod.json"

# The welcome and this version's What changed have been seen: either would
# open over the take.
printf '{ "frame.welcomed": "finished" }\n' >"$app_home/shared.json"
version=$(herdr-app --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
printf '{ "last_run": "%s", "presented": ["%s"] }\n' "$version" "$version" >"$app_home/update-notes.json"

herdr-app >"$root/app.log" 2>&1 &
app=$!
for _ in $(seq 50); do herdr-app status >/dev/null 2>&1 && break; sleep 0.2; done

do_ overlay.close >/dev/null
do_ layout.switch --name tui >/dev/null
# api first and shown; the others after it, in the background.
api=$(do_ space.new --folder "$HOME/work/api")
web=$(do_ space.new --folder "$HOME/work/web" --focus false)
infra=$(do_ space.new --folder "$HOME/work/infra" --focus false)
docs=$(do_ space.new --folder "$HOME/work/docs" --focus false)
# Tab names as herdr-auto-title writes them: place, Nerd Font icon, repo › topic.
shell=$(printf '\xef\x84\xa0') # U+F120, its shell icon
logs=$(printf '\xef\x80\xad')  # U+F02D
do_ tab.rename --id "$(json o.tab <<<"$api")" --name "1 · $shell api › retry declined cards" >/dev/null
# The agents: one at work, one waiting on a person, one done. auto-title names
# an agent's tab after its topic alone, with its agent icon: the sidebar's topic.
robot=$(printf '\xef\x92\xbe') # U+F4BE
agent() {
  do_ tab.rename --id "$(json o.tab <<<"$1")" --name "1 · $robot $3" >/dev/null
  hc send "$(json o.terminal <<<"$1")" "$repo/demo/agent.sh $2" >/dev/null
}
agent "$infra" blocked 'staging db upgrade'
agent "$docs" 'done' 'broken links'
do_ tab.new --space "$(json o.space <<<"$api")" --folder "$HOME/work/api" --name "2 · $logs api › logs" --focus false >/dev/null
hc send "$(json o.terminal <<<"$api")" 'clear; cat .test-run.txt' >/dev/null
# Their toasts would cover the take: it starts once both agents have said
# blocked and done and the toasts are gone, and the agent at work starts with
# it, to be mid-task when the tour shows it.
state() { hc get "$(json o.terminal <<<"$1")" | json 'o.status?.state'; }
for _ in $(seq 60); do
  [[ $(state "$infra") == blocked && $(state "$docs") == "done" ]] && break
  sleep 0.5
done
sleep 1
for _ in $(seq 60); do
  [[ $(herdr-app status | json 'o.overlays.includes("toast")') == false ]] && break
  sleep 0.5
done
agent "$web" working 'checkout flow'
sleep 2

# One step of the take: ctrl-b, then the keys, with @ms pauses between them.
# A second argument is a still to save a second in. Opening the overlay again
# while a step runs would close it, so a step that doesn't end stops the take.
step() {
  echo "$1" >"$root/step"
  do_ mod.open --name tui-demo >/dev/null
  if [[ -n ${2:-} ]]; then
    sleep 1
    herdr-app shot "$2" >/dev/null
  fi
  for _ in $(seq 300); do
    sleep 0.1
    [[ $(herdr-app status | json 'o.overlays.includes("tui-demo")') == false ]] && return
  done
  echo "step didn't end in 30s: $1" >&2
  exit 1
}

# ffmpeg reads the frames up to the first missing number: one is numbered only
# once it is saved.
(
  i=0
  while :; do
    herdr-app shot "$(printf '%s/%05d.png' "$frames" "$i")" >/dev/null 2>&1 && i=$((i + 1))
    sleep 0.05
  done
) &
shooter=$!
start=$(now)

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
# alt-3 jumps to the third agent in the agents list: web's, at work.
step '@800 alt-3'
sleep 5

kill "$shooter"
shooter=
count=$(find "$frames" -name '*.png' | wc -l | tr -d ' ')
fps=$(node -e "console.log(($count / ($(now) - $start)).toFixed(2))")

palette=$root/palette.png
filters='fps=12,scale=1280:-1:flags=lanczos'
ffmpeg -loglevel error -y -framerate "$fps" -i "$frames/%05d.png" -vf "$filters,palettegen=stats_mode=diff" "$palette"
ffmpeg -loglevel error -y -framerate "$fps" -i "$frames/%05d.png" -i "$palette" \
  -lavfi "$filters [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" "$out"
echo "$out: $count frames at $fps fps"
