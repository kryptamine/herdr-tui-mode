# Development

## Layout

```
src/tui/           the mod's source, in TypeScript
  main.ts          picks a role by props: overlay or { view: "spaces" }
  overlay.ts       ctrl-b overlay: prefix and resize modes
  copy.ts          copy mode: keys move a cursor the mod keeps
  sync.ts          draws copy mode's state as the terminal selection
  actions.ts       prefix keys that are more than one command
  sidebar.ts       spaces sidebar; git.ts reads each space's repository
  sidebar-row.ts   the stateless parts of a space's row
  logic.ts         pure logic: keymaps, motions, search, topics
  test/            node:test, for logic.ts
mods/tui/          what the app loads: mod.json and the compiled JS (committed)
layouts/tui.json   the layout (clone of `main`)
themes/            the theme the layout names
keys.json          ctrl-b, merged into the app's keys.json
RECIPE.md          the herdr.dev brief
demo/              the README's tour: sample repos and the script that records it
assets/tour.gif    the tour; preview.png is RECIPE.md's still
scripts/           build.ts compiles, sync.ts copies into the app's home
types/             the app's gpui-kit.d.ts, as the build last copied it
eslint/            ESLint config, a file to a concern
```

## Develop

```sh
pnpm install
pnpm dev         # tsc --watch, and every build copied into ~/.config/herdr-app
pnpm test        # logic.ts tests, run on the .ts sources by Node
pnpm typecheck
pnpm lint        # ESLint and Prettier; lint:fix fixes what they can
pnpm check       # herdr-app check on the installed copy
pnpm verify      # rebuilds mods/tui and fails if it differs from the commit
```

The app runs JavaScript, so the mod is compiled: sources import `./x.ts`, and
`tsc` rewrites that to `./x.js` (`rewriteRelativeImportExtensions`). The app's
runtime has ES2025, which is the target. The build lands in `mods/tui/` and is
committed: herdr.dev installs by copying that folder, with no build step.

The app hot-reloads mods on save, but its watcher doesn't follow symlinks:
`sync.ts` copies instead. Edit here, never in `~/.config/herdr-app/mods/tui`.

The API's types are the `gpui-kit.d.ts` the app writes into every mod folder it
loads. The build copies the installed one into `types/`, which is committed so
CI, with no app, compiles against it: a diff there after an app update is the
API that changed.

CI runs typecheck, lint, the tests and `verify` on every pull request; `main`
takes changes only through one.

## Demo

`demo/record.sh` records `assets/tour.gif`, and `preview.png` for
`RECIPE.md`, in a Herdr window of its own: its
own app home, herdr-core session and `HOME` under `/tmp/herdr-demo`, so none of
your spaces or paths show, and nothing of yours changes. `demo/setup.sh` makes
the sample repos the sidebar shows, and `demo/agent.sh` plays the agents. The
keys are played through the mod's own overlay by `demo/driver.ts`, and the
frames are `herdr-app shot`s, so the window can stay in the background. Needs
`ffmpeg`.

## Release

The repository has the `herdr-mod` and `herdr-layout` topics, so herdr.dev
lists it under both mods and layouts within the hour. For a release:
`pnpm verify` must pass, bump the version in `RECIPE.md` and `package.json`,
and tag the commit `vX.Y.Z`.

## Known limits

See `~/.config/herdr-app/AGENTS.local.md`.
