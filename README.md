# herdr-tui-mode

A [Herdr app](https://herdr.dev) mod that makes the desktop app behave like the
herdr TUI: the `ctrl-b` prefix keymap with a which-key hint, resize and copy
modes, and a TUI-style spaces sidebar. Spec: `~/.config/herdr-app/tui-mod-spec.md`.

## Layout

```
mods/tui/          the mod, in TypeScript; tsc compiles it into dist/tui
  main.ts          picks a role by props: overlay or { view: "spaces" }
  overlay.ts       ctrl-b overlay: prefix and resize modes
  copy.ts          copy mode: the terminal selection driven by keys
  actions.ts       prefix keys that are more than one command
  sidebar.ts       spaces sidebar; git.ts reads each space's repository
  logic.ts         pure logic: keymaps, motions, search, topics
  test/            node:test, for logic.ts
layouts/tui.json   the layout (clone of `main`)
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
```

The app runs JavaScript, so the mod is compiled: sources import `./x.ts`, and
`tsc` rewrites that to `./x.js` (`rewriteRelativeImportExtensions`). The app's
runtime has ES2025, which is the target.

The app hot-reloads mods on save, but its watcher doesn't follow symlinks:
`sync.ts` copies instead. Edit here, never in `~/.config/herdr-app/mods/tui`.

The API's types are the `gpui-kit.d.ts` the app writes into every mod folder it
loads; the build copies the installed one into `types/`.

## Install

```sh
pnpm sync        # builds, copies the mod and layout, adds ctrl-b to keys.json if missing
herdr-app do layout.switch --name tui
```

## Known limits

See `~/.config/herdr-app/AGENTS.local.md`.
