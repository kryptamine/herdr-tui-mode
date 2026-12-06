# TUI mode

The Herdr app made to work like the herdr TUI. `ctrl-b` opens a which-key
hint at the bottom of the window and takes the next key the way the TUI's
prefix does. Resize and copy modes stay open until Esc. The spaces sidebar is
in the TUI style: a state icon, the space, its branch and git counts, and the
topic in bold below. All of it is in the dark yellow-on-black Gruber Darker
theme.

![TUI mode](preview.png)

Version 1.0.0, built and checked on herdr-app 0.1.20; needs 0.1.19 or newer.

## What you see

Top to bottom: one bar across the window, then the sidebar and the work
column side by side.

- **Tab bar, 44px.** This mod's, on `chrome` over a 1px `border` line, and
  it drags the window. Over the sidebar it is empty (at least 78px, under
  macOS's window buttons), with the sidebar's 1px `border` carried up to the
  top on the same pixel. Then the shown space's tabs as 32px chips with 8px corners, 6px
  apart: the number at 12.5px bold, then the name at 14px. An auto-title's own
  `1 · ` is dropped and its icon drawn before the name, in `dim` (`accent`
  on the shown tab), in a Nerd Font: the app's font if it is one, else one
  the machine has; with none, the icon is left out. A tab nobody named
  shows its number alone. Chips are
  at most 280px. The shown tab sits on `raised` in a 1px `border` frame, its
  number in `accent` and its name bold; the rest have no background, the
  number in `dim` and the name in `muted`, and take `raised` on hover. A tab
  whose agent is working, blocked or done ends in a 7px dot in that color;
  on hover a `×` takes the dot's place and closes the tab. A zoomed tab
  shows a small `zoom` badge. Then a 32px `+` that turns `accent` on hover.
  A click shows a tab, a double-click renames it, a drag onto another moves
  it there (the target is framed in `accent`). Settled tabs are left out.
- **Sidebar, 268px.** The spaces list and the shipped agents list at equal
  weight, then the footer (69px). The spaces list is this mod's,
  headed `Spaces` at 12px in `dim` and 16px in, as the agents list is. A space
  named `~` shows as `home`. Its sizes below are at a 15px terminal font
  and scale with `font_size`, within 0.8–1.6x. Each space takes up to three
  rows:
  - Row 1, 22px: the space's number at 12px in `dim`, as tmux numbers
    windows (the shown space's bold in `accent`), a 16px state icon, and the
    space name at 14.5px (bold `accent` when it is shown), which takes the
    rest of the width.
  - Row 2, 18px, under the name: the branch in `muted` at 12.5px, then git
    counts in `dim` brackets: `[↑n ↓n ●n]`, `↑n` in `done`, `↓n` in
    `blocked`, `●n` dirty files in `working`. Left out outside a repo.
  - Row 3, 19px: the topic, 13px bold.

  With remote machines, each machine is headed by a 22px `── name ────` rule
  at 12px in `dim`, the line in `border` to the right edge. A machine still
  connecting shows `◐` in `working`, one that can't be reached `unreachable`
  in `blocked`; its git isn't read until it is back. A click on the rule
  folds the machine to `─▸ name ──── <state icon> <count>`: its worst agent
  and how many spaces it hides, the name in `accent` if the shown space is
  among them. A worktree sits under its main checkout behind `├─`/`└─`, and
  the main checkout's row ends in `▾`, which folds them to `▸n`; folded, its
  state icon counts theirs too. Folds outlive the app. The shown space has a 2px
  `accent` left edge on `raised`. The row under the keyboard
  cursor is `selected`. Rows drag to reorder within a machine, and a right
  click opens the shipped space menu.

- **Work column.** The pane area with no gaps and no radius, and the status
  bar (28px), hidden by default. No files or changes panel. Panes are framed
  only when a tab is split (`lone: false`): 1px `border`, `accent` on the
  focused one, with the shipped `sheet-pane` header (24px: program, folder,
  branch) on the program's own background (`program_background`). Panes
  you're not in fade by the theme's background (`veil`).
- **Settings › Look**, the layout's options: Fade other panes (Off, Light
  0.2 by default, Strong 0.4), Pane headers (Always or On hover), and Status
  row (off by default: the branch is in the pane header and the sidebar).
- **Overlay.** A frameless popup whose card spans the terminals, from the
  sidebar's edge to the window's, and sits on the
  status bar, as nvim's which-key does. The card is a box-drawing frame, `┌─ MODE ─── help ─┐`, in 1px
  `accent` lines on `chrome`: the mode inverted in `accent` (`PREFIX`,
  `RESIZE`, `COPY`), `ctrl-b` bold beside `PREFIX`, and the help in `dim`
  on the right. Under it, key and label
  pairs: the key bold in `accent`, the label in `muted`, at 12px. Prefix mode
  lays them out in six columns headed `── tabs`, `── panes`, `── arrange`,
  `── spaces`, `── more`, `── popups` in `dim`; alt keys show as `⌥`. Copy mode ends with a vim-style status
  line: `-- VISUAL --` or `-- V-LINE --`, or the query being typed, then the
  last search and the cursor as `L12:C4`. A click beside the card closes it.
- **Theme** `gruber-darker-renaissance`: background `#000000`, text
  `#d2d2cc`, accent `#efd45b`, subtext `#96a29c`, active row `#1e1e1e`.

## How it behaves

- **State icon:** the worst agent status in the space. Blocked is `!` and done `●`, each in its theme color. Working is a braille spinner at 90ms in
  `working`. Idle is `○`, and a space with no agent leaves the icon blank.
- **Topic:** taken from the names of the space's agent panes, which
  herdr-auto-title sets to `3 · <icon> repo › topic`, else from the name of a
  tab an agent runs in (`1 · <icon> topic`), active tab first. The text after
  the last `›` is used; a tab still named after its space gives none. Without
  an agent, it comes from an active tab named `repo › topic`; otherwise row 3
  is left out.
- **Prefix (`ctrl-b`, then one key):**
  - Tabs: `c` new, `n`/`p` next/previous, `1-9` select, `T` rename, `X` close.
  - Panes: `v` splits right, `-` splits down. `h j k l` focus, `H J K L` swap.
    `tab`/`shift-tab` cycle the shown tab's panes. `x` closes, `z` zooms,
    `P` renames.
  - Modes: `r` resize, `[` copy.
  - Window: `b` toggles the sidebar. `g` opens the picker. `w` gives the
    spaces list the keyboard (`j`/`k` or arrows move, `1-9` or Enter shows
    the space, Space folds its worktrees, Esc goes back).
  - Spaces: `N` new, `W` rename, `D` close (asks first). `G` opens the shipped
    worktree dialog.
  - Other: `s` settings, `?` all keys. `e` opens the focused terminal's
    scrollback in `$EDITOR` in a new tab. `o` jumps to the latest blocked or
    done agent, `alt-1`…`alt-9` to that agent in the agents list's order.
  - Popups: `alt-g` lazygit, `alt-b` btop, `alt-f` yazi, each in a terminal
    of its own in a dialog over the window (80% of it), on the focused
    space's machine and in the focused terminal's folder. It closes when the
    program quits; one that isn't installed says so in a toast.
  - `q` and `R` are listed as skipped.
  - Any other key, and Esc, closes the hint and does nothing. `ctrl-b` again
    toggles it closed.
- **Resize:** `h j k l` or the arrows move the border 40px, and with shift
  120px. Esc, Enter or `q` leave.
- **Copy mode**, vim-style on the terminal's selection:
  - Move: `h j k l`; `w b e` and `W B E` by word; `{ }` by paragraph;
    `0 ^ $` to the line's ends; `g G` to the top and end.
  - Page: `PgUp PgDn`, `ctrl-b ctrl-f`, and `ctrl-u ctrl-d` by half a page.
  - Select and copy: `v`/Space starts a selection, `V` selects whole lines
    (again leaves it; `v` turns it charwise). `y`/Enter copies, says so in
    a toast with the line count, and leaves. Keys move the cursor at once;
    the selection catches up with the latest, so held keys don't queue up.
  - Search: `/` and `?` search forward and back, smartcase; `n`/`N` repeat.
  - `q`/Esc leave. Leaving without a copy clears the selection. Copy mode
    also leaves when focus moves to another terminal or its own closes.
  - `l` stops at a line's text end, as in vim. It works on the alternate
    screen too (`less`, `vim`), over that screen alone.

## Built from

- `mods/tui/`, one mod with three roles picked by props. `{overlay}` is the
  `mod.open:tui` popup, `{view: "spaces"}` the sidebar list and
  `{view: "tabs"}` the tab bar.
  `mod.json` sets `place: "none"`, `focusable: true`, the popup (`at: "top"`,
  as wide and up to as tall as the window), and a palette entry "TUI prefix
  (ctrl-b)".
- `layouts/tui.json`: started as a clone of `main` (0.1.18). A column: the
  `tabs` block (`{mod: "tui", props: {view: "tabs"}}`, 44px, `window_drag`)
  over a row of `sidebar` and the work column. The sidebar has no brand bar,
  and its spaces block is `{mod: "tui", props: {view: "spaces"}}`; the work
  column is the `main` block and the status bar, with no files/changes
  panel. Root `options` declare the three choices above; their `set`
  patches `main`'s pane frame and hides `status`. `titlebar: "none"`, `traffic_lights [14, 16]`. Its theme is
  `gruber-darker-renaissance`, with 1px `border` dividers and
  `terminal_padding [4, 6]`. Shipped mods it uses: `workspace-chrome` (the
  footer), `agents`, `sheet-pane`, `workspace-status`, and from keys `picker` and
  `worktree`.
- `themes/gruber-darker-renaissance.json`: the theme the layout names.
- `keys.json`: `"ctrl-b": "mod.open:tui"` in `layout:tui`, so other
  layouts leave ctrl-b to the shell.
- Herdr calls: `spaces`, `panes`, `agents`, `machines`, `focused`, `layout`,
  `window`, `fonts`, `settings`, `run`
  (`tab.*`, `pane.*`, `space.*`, `layout.toggle`, `terminal.select`,
  `terminal.adjust_selection`, `terminal.copy`, `terminal.clear_selection`,
  `agent.focus`, `agent.select`), `openOverlay`, `closeOverlay`, `notify`,
  `exec`, `hc`, `localStorage` for the folds, and the repo watch the shipped
  `spaces` mod uses.
- Programs it runs: `git` (status, rev-parse, ahead/behind) in each space's
  folder; `hc read <terminal> --lines 100000 --json` for copy mode and `prefix+e`;
  `$EDITOR` (or `vi`) on a temp file from `mktemp`; `hc run --bg --rm` for
  lazygit, btop and yazi when their keys are pressed. It makes no network
  calls and reads no files outside its folder, apart from that temp file.
- The source is TypeScript in `src/tui/`. `mods/tui/*.js` is its `tsc` build,
  which is what the app loads.

## Watch out

- `ctrl-b` is taken from shells while the `tui` layout shows, where it is
  readline's back-char.
- The app closes a popup on Esc itself. In copy mode, Esc can't first clear the
  selection; the mod clears it when the popup closes.
- Prefix keys match the typed character. Russian letters act as the QWERTY
  key they sit on (`м` is `v`); letters of other non-Latin scripts close the
  hint.
- Copy mode reads text through `hc read`, whose history differs from the
  app's. Rows are lined up at the program's cursor on entry, which is assumed
  to be on the last line with text. Wide characters shift columns.
  A terminal's selection lags each command by a few ms, so the mod waits for
  it to settle. The app's `adjust_selection` skips blanks: a `down` passes
  a blank row and a `right` past a line's text wraps, so the mod steps back.
- The app has no store for `$topic`: it exists only as pane names, from
  herdr-auto-title. Without that integration, row 2 is mostly empty.
- A popup opens only at the top or at a point, 9px in from the window's top
  and left, and is as tall as its content. The overlay reads the shown
  layout (`layout()`: live sizes and hidden blocks) to pad itself onto the
  terminals; with a block sized by weight on the way it spans the window.
- `place: "none"` keeps the mod out of other layouts. It appears only where
  `tui.json` puts it, or as the popup.

## Done when

- `herdr-app check mods/tui` passes, and after `layout.switch {name: "tui"}`
  `herdr-app status` lists no errors.
- `ctrl-b` in a terminal shows the hint. `v` splits the pane and closes the
  hint, and an unknown key closes it with no effect.
- `ctrl-b r`, then `l`, moves a border 40px. Esc leaves.
- `ctrl-b [`, then `v`, `w`, `y`, copies a word to the clipboard.
- Each space shows its branch. A repo with an uncommitted file shows `●1`, and
  a running agent spins in its space's row.
- `ctrl-b w`, then `j`, Enter, shows the next space.
- The window has one 44px bar on top, with the shown space's tabs in it, and
  no files or changes panel. Dragging tab 2 onto tab 1 swaps them.
- With another layout shown, `ctrl-b` in a shell moves the cursor back.
- `ctrl-b alt-g` opens lazygit over the window; `q` in it closes the dialog.
- A click on a machine's rule folds its spaces; another unfolds them.
