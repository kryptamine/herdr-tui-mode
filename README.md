# herdr-tui-mode

A [Herdr app](https://herdr.dev) mod that makes the desktop app behave like the
herdr TUI: the `ctrl-b` prefix keymap with a which-key hint, resize and copy
modes, and a TUI-style spaces sidebar. Spec: `~/.config/herdr-app/tui-mod-spec.md`.

## Layout

```
mods/tui/          the mod (copied into ~/.config/herdr-app/mods/tui)
  main.js          picks a role by props: overlay or { view: "spaces" }
  overlay.js       ctrl-b overlay: prefix, resize and copy modes
  sidebar.js       spaces sidebar (git logic cloned from the shipped `spaces` mod)
  logic.js         pure logic: keymaps, copy-mode motions, search, topics
  test/            node --test, for logic.js
layouts/tui.json   the layout (clone of `main`)
scripts/sync.mjs   copies the above into the app's home; --watch for dev
```

## Develop

```sh
npm run dev     # copy into ~/.config/herdr-app and keep copying on save
npm test        # logic.js tests
npm run check   # herdr-app check on the installed copy
```

The app hot-reloads mods on save, but its watcher does not follow symlinks:
that's why `sync.mjs` copies instead of linking. Edit here, never in
`~/.config/herdr-app/mods/tui` (it gets overwritten).

`~/.config/herdr-app/AGENTS.md`, `herdr.d.ts` and `gpui-kit.d.ts` are the app's
contract. The app writes `jsconfig.json` and `gpui-kit.d.ts` into mod folders;
they're git-ignored.

## Install

```sh
npm run sync    # copies the mod and layout, adds ctrl-b to keys.json if missing
herdr-app do layout.switch --name tui
```

## Known limits

See `~/.config/herdr-app/AGENTS.local.md`.
