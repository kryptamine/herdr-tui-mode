<div align="center">
  <h1>herdr-tui-mode</h1>
  <p>The <a href="https://herdr.dev">Herdr</a> desktop app, made to work like the herdr TUI: a <code>ctrl-b</code> prefix with a which-key hint, resize and vim-style copy modes, and a TUI-style spaces sidebar.</p>
  <p>
    <a href="https://github.com/kryptamine/herdr-tui-mode/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/kryptamine/herdr-tui-mode/ci.yml?branch=main&label=ci&logo=githubactions&logoColor=white&color=efd45b&style=for-the-badge&labelColor=000000" alt="CI"></a>
    <a href="package.json"><img src="https://img.shields.io/github/package-json/v/kryptamine/herdr-tui-mode?label=version&color=efd45b&style=for-the-badge&labelColor=000000" alt="Version"></a>
    <a href="https://herdr.dev"><img src="https://img.shields.io/badge/herdr--app-0.1.18%2B-efd45b?style=for-the-badge&labelColor=000000" alt="herdr-app 0.1.18+"></a>
    <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/github/package-json/dependency-version/kryptamine/herdr-tui-mode/dev/typescript?label=typescript&logo=typescript&logoColor=white&color=efd45b&style=for-the-badge&labelColor=000000" alt="TypeScript"></a>
  </p>
  <p>
    <a href="RECIPE.md"><b>What it does</b></a> ·
    <a href="https://herdr.dev"><b>Herdr</b></a>
  </p>
</div>

<img src="assets/tour.gif" alt="The ctrl-b hint, a split, a border resized, then copy mode: a search for FAIL, five lines selected and copied" width="100%">

## Works with

[herdr-auto-title](https://github.com/kryptamine/herdr-auto-title) names
tabs and agent panes `1 · <icon> repo › topic`. The tab bar shows the icon,
in a Nerd Font, and the sidebar takes the topic under each space from it.
Without it, tabs show their number and row 2 of the sidebar is mostly empty.

## Install

From herdr.dev: give the app's agent the gallery's prompt:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this layout: https://github.com/kryptamine/herdr-tui-mode/tree/main
```

It copies `mods/tui`, `layouts/tui.json` and the theme, and merges `keys.json`.

To update, ask the agent to add it again **and replace the installed `tui`**.
Otherwise it keeps your copy and adds the new one beside it under another
name, since the app's agent never overwrites a taken name. The `keys.json`
merge adds only keys you don't have yet.
`ctrl-b` now lives in `keys.json`'s `layout:tui`; an install from before
that keeps it in `global` and `terminal` too, where it can be removed.

From a clone:

```sh
pnpm sync        # builds, copies mod, layout and theme, merges keys.json where free
herdr-app do layout.switch --name tui
```

## Development

See [docs/development.md](docs/development.md).

## License

[MIT](LICENSE)
