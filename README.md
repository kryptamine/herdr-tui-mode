# herdr-tui-mode

A [Herdr app](https://herdr.dev) mod that makes the desktop app behave like the
herdr TUI: the `ctrl-b` prefix keymap with a which-key hint, resize and copy
modes, and a TUI-style spaces sidebar. Spec: `~/.config/herdr-app/tui-mod-spec.md`.

## Layout

```
src/tui/           the mod's source, in TypeScript
  main.ts          picks a role by props: overlay or { view: "spaces" }
  overlay.ts       ctrl-b overlay: prefix and resize modes
  copy.ts          copy mode: keys move a cursor the mod keeps
  sync.ts          draws copy mode's state as the terminal selection
  actions.ts       prefix keys that are more than one command
  sidebar.ts       spaces sidebar; git.ts reads each space's repository
  logic.ts         pure logic: keymaps, motions, search, topics
  test/            node:test, for logic.ts
mods/tui/          what the app loads: mod.json and the compiled JS (committed)
layouts/tui.json   the layout (clone of `main`)
themes/            the theme the layout names
keys.json          ctrl-b, merged into the app's keys.json
RECIPE.md          the herdr.dev brief; preview.png its screenshot
scripts/           build.ts compiles, sync.ts copies into the app's home
types/             the app's gpui-kit.d.ts, copied from the app (git-ignored)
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
loads; the build copies the installed one into `types/`.

## Install

From herdr.dev: ask the app's agent to add `herdr.dev/layouts/kryptamine/herdr-tui-mode`.
It copies `mods/tui`, `layouts/tui.json` and the theme, and merges `keys.json`.
Updating is the same request again.

From a clone:

```sh
pnpm sync        # builds, copies mod, layout and theme, merges keys.json where free
herdr-app do layout.switch --name tui
```

## Release

The repository has the `herdr-layout` topic, so herdr.dev lists it within the
hour. For a release: `pnpm verify` must pass, bump the version in
`RECIPE.md` and `package.json`, and tag the commit `vX.Y.Z`.

## Known limits

See `~/.config/herdr-app/AGENTS.local.md`.
