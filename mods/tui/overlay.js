// The ctrl-b overlay: a which-key hint that takes the keyboard. Prefix mode
// runs one command and closes; resize and copy modes stay until Esc.

import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, run, closeOverlay, openOverlay, theme, focused, panes, agents, exec, layout } from "herdr";
import { keyName, prefixAction, PREFIX, motion, find } from "./logic.js";

const DIRS = { h: "left", j: "down", k: "up", l: "right", left: "left", down: "down", up: "up", right: "right" };
const STEP = 40;

// Copy-mode keys moved by the app's own selection commands.
const ADJUST = {
  ...DIRS,
  "0": "line_start", "^": "line_start", home: "line_start", $: "line_end", end: "line_end",
  g: "home", G: "end",
  pageup: "page_up", "ctrl-b": "page_up", pagedown: "page_down", "ctrl-f": "page_down",
};
const TEXT_MOTIONS = new Set(["w", "b", "e", "W", "B", "E", "{", "}"]);

export class Overlay {
  init(cx) {
    this.mode = "prefix";
    this.copy = null; // { term, selecting, line, query, dir, typing, note }
    this.copied = false;
    this.busy = false; // prefix+e is reading the scrollback: ignore keys meanwhile
    this.jobs = []; // copy-mode keys waiting for the loop below
    this.wake = null;
    this.handle = cx.focus_handle();
    this.handle.focus();
    // Copy-mode keys run one after another in this task (with its own cx): each
    // waits for the selection it changed before the next reads it.
    cx.spawn(async (cx) => {
      for (;;) {
        if (!this.jobs.length) await new Promise((r) => { this.wake = r; });
        const job = this.jobs.shift();
        try { await job(cx); } catch (e) { console.log("tui copy:", e); }
        cx.notify();
      }
    });
    // The popup may not be on screen yet in init: take the keyboard again once it is.
    cx.timer.after(30, () => this.handle.focus());
  }

  close() {
    closeOverlay(props().overlay);
  }

  // The app closes a popup on Esc (or a click beside it) without asking the mod:
  // leave no copy-mode selection behind.
  onClosed() {
    if (this.mode === "copy" && this.copy && !this.copied) run("terminal.clear_selection", { terminal: this.copy.term });
  }

  key(e, cx) {
    if (this.busy) return;
    const k = keyName(e);
    if (this.mode === "prefix") this.prefix(k, cx);
    else if (this.mode === "resize") this.resize(k);
    else this.copyKey(e, k, cx);
    cx.notify();
  }

  // ---- prefix ----

  prefix(k, cx) {
    const act = prefixAction(k);
    if (act.close) return this.close();
    if (act.mode === "resize") { this.mode = "resize"; return; }
    if (act.mode === "copy") return this.enterCopy();
    // Closing ends this copy's tasks: async work closes when it's done.
    if (act.special === "scrollback") {
      this.busy = true;
      return editScrollback(cx, () => this.close());
    }
    this.close();
    if (act.run) return run(...act.run);
    switch (act.special) {
      case "cycle": return cyclePane(act.by);
      case "spaces": return showSpaces();
      case "worktree": return newWorktree();
      case "attention": return openAttention();
    }
  }

  // ---- resize ----

  resize(k) {
    if (k === "escape" || k === "enter" || k === "q") return this.close();
    const big = k.startsWith("shift-") || /^[HJKL]$/.test(k);
    const dir = DIRS[k.replace(/^shift-/, "").toLowerCase()];
    if (dir) run("pane.resize", { direction: dir, px: big ? STEP * 3 : STEP });
  }

  // ---- copy ----

  enterCopy() {
    const term = focused()?.terminal;
    if (!term) return this.close();
    this.mode = "copy";
    this.copy = { term, selecting: false, line: false, query: "", dir: 1, typing: null, note: "" };
    // A one-cell selection at the program's cursor is copy mode's cursor; its
    // row lines the core's text up with the app's rows (see text()).
    this.enqueue(async (cx) => {
      await this.sel(cx, "terminal.select", {});
      this.copy.cursorRow = this.selection()?.start.row ?? null;
    });
  }

  enqueue(work) {
    this.jobs.push(work);
    this.wake?.();
    this.wake = null;
  }

  selection() {
    return focused()?.selection ?? null;
  }

  cursor() {
    return this.selection()?.end ?? null;
  }

  // focused().selection follows a command a moment later: wait until it changed
  // (or give up: a move at an edge changes nothing).
  async sel(cx, command, args) {
    const before = JSON.stringify(this.selection());
    run(command, { terminal: this.copy.term, ...args });
    for (let i = 0; i < 30 && JSON.stringify(this.selection()) === before; i++) await cx.sleep(10);
    return this.steady(cx);
  }

  // The selection can report a step at a time: read it once it holds still.
  async steady(cx) {
    let last = JSON.stringify(this.selection());
    for (let i = 0; i < 10; i++) {
      await cx.sleep(20);
      const now = JSON.stringify(this.selection());
      if (now === last) break;
      last = now;
    }
    return this.cursor();
  }

  // Wait (briefly) until the selection's end reads as `target`.
  async reached(cx, target) {
    const at = (c) => c && c.row === target.row && c.col === target.col;
    for (let i = 0; i < 30 && !at(this.cursor()); i++) await cx.sleep(10);
  }

  async adjust(cx, direction, times = 1) {
    for (let i = 0; i < times; i++) await this.sel(cx, "terminal.adjust_selection", { direction });
  }

  // Without a selection, moving the end also moves the anchor: collapse onto it.
  async collapse(cx) {
    const at = this.cursor();
    if (at) await this.sel(cx, "terminal.select", { at });
  }

  async move(cx, direction, times = 1) {
    await this.adjust(cx, direction, times);
    if (!this.copy.selecting) await this.collapse(cx);
  }

  // Put the cursor on a cell: jump without a selection, walk the end with one.
  async goTo(cx, target) {
    if (!this.copy.selecting) {
      run("terminal.select", { terminal: this.copy.term, at: target });
      return this.reached(cx, target);
    }
    let at = this.cursor();
    if (!at) return;
    const dy = target.row - at.row;
    if (dy) await this.adjust(cx, dy > 0 ? "down" : "up", Math.abs(dy));
    at = this.cursor() ?? at;
    const dx = target.col - at.col;
    if (dx) await this.adjust(cx, dx > 0 ? "right" : "left", Math.abs(dx));
    await this.reached(cx, target);
  }

  // The terminal's history and screen, one string per row, and what to add to a
  // line's index to get the app's row. The core and the app may keep different
  // history, so they are lined up at the program's cursor, taken to be on the
  // last line with text (a shell's prompt). On the alternate screen (no history)
  // rows match as they are.
  async text() {
    const term = this.copy.term;
    const r = await exec("hc", ["read", term, "--lines", "100000"]);
    if (r.code !== 0) return { lines: [], offset: 0 };
    const lines = r.stdout.split("\n");
    while (lines.length > 1 && !lines[lines.length - 1].trim()) lines.pop();
    const history = panes().find((p) => p.terminal === term)?.scroll;
    const row = this.copy.cursorRow;
    return { lines, offset: history && row != null ? row - (lines.length - 1) : 0 };
  }

  // A motion or search over the text, from and to app cells.
  async onText(fn) {
    const at = this.cursor();
    if (!at) return null;
    const { lines, offset } = await this.text();
    const hit = fn(lines, { row: at.row - offset, col: at.col });
    return hit && { row: hit.row + offset, col: hit.col };
  }

  async search(cx, dir) {
    const c = this.copy;
    if (!c.query) return;
    const hit = await this.onText((lines, at) => find(lines, at, c.query, dir));
    c.note = hit ? "" : `not found: ${c.query}`;
    if (hit) await this.goTo(cx, hit);
  }

  exitCopy() {
    run("terminal.clear_selection", { terminal: this.copy.term });
    this.close();
  }

  copyKey(e, k, cx) {
    const c = this.copy;
    if (c.typing) return this.typeQuery(e, k, cx);
    // Synchronous, so the query's first letters don't race the queue.
    if (k === "/" || k === "?") { c.typing = { dir: k === "/" ? 1 : -1, text: "" }; return; }
    this.enqueue(async (cx) => {
      c.note = "";
      if (k === "escape") {
        if (!c.selecting) return this.exitCopy();
        c.selecting = false;
        c.line = false;
        return this.collapse(cx);
      }
      if (k === "q") return this.exitCopy();
      if (k === "y" || k === "enter") {
        if (c.selecting) run("terminal.copy");
        this.copied = true;
        return this.exitCopy();
      }
      if (k === "v" || k === "space") {
        c.selecting = !c.selecting;
        c.line = false;
        if (!c.selecting) await this.collapse(cx);
        return;
      }
      if (k === "V") {
        const at = this.cursor();
        if (at) await this.sel(cx, "terminal.select", { at, mode: "line" });
        c.selecting = true;
        c.line = true;
        return;
      }
      if (k === "ctrl-u" || k === "ctrl-d") return this.move(cx, k === "ctrl-u" ? "up" : "down", halfPage(c.term));
      if (ADJUST[k]) return this.move(cx, ADJUST[k]);
      if (TEXT_MOTIONS.has(k)) {
        const to = await this.onText((lines, at) => motion(lines, at, k));
        if (to) await this.goTo(cx, to);
        return;
      }
      if (k === "n") return this.search(cx, c.dir);
      if (k === "N") return this.search(cx, -c.dir);
    });
  }

  typeQuery(e, k, cx) {
    const c = this.copy;
    if (k === "escape") { c.typing = null; return; }
    if (k === "enter") {
      c.query = c.typing.text;
      c.dir = c.typing.dir;
      c.typing = null;
      return this.enqueue((cx) => this.search(cx, c.dir));
    }
    if (k === "backspace") { c.typing.text = c.typing.text.slice(0, -1); return; }
    const m = e.modifiers ?? {};
    if (e.key_char && !m.control && !m.platform) c.typing.text += e.key_char;
  }

  // ---- drawing ----

  render() {
    const t = theme();
    const bar = (label, body) => v_flex()
      .w_full().flex_none().bg(t.chrome).border_1().border_color(t.accent).rounded(2)
      .text_size(12).text_color(t.foreground)
      .child(h_flex().h(22).px(8).gap(10).items_center().bg(t.accent).text_color(t.accent_foreground).font_bold()
        .child(label)
        .child(div().flex_1())
        .child(div().font_normal().child(this.mode === "prefix" ? "Esc · any other key closes" : "Esc leaves")))
      .child(body);
    let card;
    if (this.mode === "prefix") card = bar("PREFIX  ctrl-b", this.grid(t));
    else if (this.mode === "resize") card = bar("RESIZE", this.line(t, [["h j k l / ←↓↑→", `move border ${STEP}px`], ["H J K L / shift", `${STEP * 3}px`], ["Esc Enter q", "done"]]));
    else card = bar(this.copyLabel(), this.copyBody(t));
    return v_flex()
      .id("tui-overlay")
      .track_focus(this.handle)
      .on_key_down((e, cx) => { cx.stop_propagation(); this.key(e, cx); })
      .size_full().justify_end()
      .child(card);
  }

  grid(t) {
    const cols = 4;
    const per = Math.ceil(PREFIX.length / cols);
    const column = (items) => v_flex().flex_1().min_w(0).gap(1).children(items.map((b) =>
      h_flex().gap(8).h(17).items_center()
        .child(div().w(40).flex_none().text_color(b.skip ? t.dim : t.accent).font_bold().child(b.show ?? b.key))
        .child(div().min_w(0).truncate().text_color(b.skip ? t.dim : t.muted).child(b.label))));
    const columns = [];
    for (let i = 0; i < cols; i++) columns.push(column(PREFIX.slice(i * per, (i + 1) * per)));
    return h_flex().px(10).py(6).gap(12).items_start().children(columns);
  }

  line(t, pairs) {
    return h_flex().px(10).py(6).gap(16).flex_wrap().children(pairs.map(([k, label]) =>
      h_flex().gap(6).child(div().text_color(t.accent).font_bold().child(k)).child(div().text_color(t.muted).child(label))));
  }

  copyLabel() {
    const c = this.copy;
    return c.line ? "COPY  V-LINE" : c.selecting ? "COPY  VISUAL" : "COPY";
  }

  copyBody(t) {
    const c = this.copy;
    if (c.typing) return h_flex().px(10).py(6).gap(4)
      .child(div().text_color(t.accent).child(c.typing.dir > 0 ? "/" : "?"))
      .child(div().text_color(t.foreground).child(c.typing.text))
      .child(div().w(7).h(15).bg(t.accent));
    return v_flex()
      .child(this.line(t, [["hjkl", "move"], ["w b e  W B E", "words"], ["{ }", "paragraph"], ["0 $ g G", "line/top/end"],
        ["PgUp PgDn ^b ^f ^u ^d", "pages"], ["v Space", "select"], ["V", "lines"], ["y Enter", "copy"], ["/ ? n N", "search"], ["q", "quit"]]))
      .when(Boolean(c.note), (el) => el.child(div().px(10).pb(4).text_color(t.blocked).child(c.note)));
  }
}

function halfPage(term) {
  const len = panes().find((p) => p.terminal === term)?.scroll?.len;
  return Math.max(1, Math.floor((len || 24) / 2));
}

// tab / shift-tab: the shown tab's panes in order, wrapping.
function cyclePane(by) {
  const f = focused();
  const list = panes().filter((p) => p.tab === f?.tab);
  if (list.length < 2) return;
  const i = Math.max(0, list.findIndex((p) => p.pane === f.pane));
  run("pane.focus", { pane: list[(i + by + list.length) % list.length].pane });
}

// prefix+w: the tui sidebar takes the keyboard (j/k, Enter, Esc) through its
// nextCommand(); a layout without one gets the picker.
function hasSpacesView(node) {
  if (node?.content?.mod === "tui" && node.content.props?.view === "spaces") return true;
  return (node?.children ?? []).some(hasSpacesView);
}
function showSpaces() {
  if (!hasSpacesView(layout())) return run("mod.open", { name: "picker" });
  run("layout.show", { id: "sidebar" });
  run("tui.navigate");
}

function newWorktree() {
  const f = focused();
  if (!f?.space) return;
  openOverlay({ mod: "worktree", kind: "dialog", width: 440, height: 260, props: { space: f.space, folder: f.cwd, action: "new" } });
}

// prefix+o: the latest agent that's blocked or done.
function openAttention() {
  const best = agents().filter((a) => a.status === "blocked" || a.status === "done")
    .sort((a, b) => b.seq - a.seq)[0];
  if (best) run("agent.focus", { terminal: best.address });
}

// prefix+e: the focused terminal's scrollback in $EDITOR, in a new tab.
function editScrollback(cx, done) {
  const term = focused()?.terminal;
  if (!term) return done();
  cx.spawn(async () => {
    const r = await exec("sh", ["-c",
      'f="$(mktemp "${TMPDIR:-/tmp}/herdr-scrollback.XXXXXX")" && hc read "$1" --lines 100000 > "$f" && printf "%s\\n%s" "${EDITOR:-vi}" "$f"',
      "sh", term]);
    if (r.code === 0) {
      const [editor, file] = r.stdout.split("\n");
      run("tab.new", { argv: ["sh", "-c", `${editor} "$1"; rm -f "$1"`, "sh", file] });
    }
    done();
  });
}
