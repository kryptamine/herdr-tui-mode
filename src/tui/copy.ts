// Copy mode: the app's terminal selection driven from the keyboard, vim-style.

import { h_flex, v_flex } from 'gpui-base';
import { exec, focused, panes, run } from 'herdr';
import { div, type AsyncContext, type Context, type Element, type KeyEvent } from 'gpui-kit';

import { hintLine } from './hint.ts';
import { halfPage } from './actions.ts';
import { type Colors } from './colors.ts';
import { DIRECTIONS, find, isMotion, motion, type Cell, type Motion } from './logic.ts';

type Selection = {
  start: Cell;
  end: Cell;
};

type Job = (cx: AsyncContext) => Promise<void>;

type Query = {
  dir: 1 | -1;
  text: string;
};

type Text = {
  lines: string[];
  offset: number;
};

// Keys moved by the app's own selection commands.
const ADJUST: Record<string, string> = {
  ...DIRECTIONS,
  '0': 'line_start',
  '^': 'line_start',
  home: 'line_start',
  $: 'line_end',
  end: 'line_end',
  g: 'home',
  G: 'end',
  pageup: 'page_up',
  'ctrl-b': 'page_up',
  pagedown: 'page_down',
  'ctrl-f': 'page_down',
};

const HINTS: [string, string][] = [
  ['hjkl', 'move'],
  ['w b e  W B E', 'words'],
  ['{ }', 'paragraph'],
  ['0 $ g G', 'line/top/end'],
  ['PgUp PgDn ^b ^f ^u ^d', 'pages'],
  ['v Space', 'select'],
  ['V', 'lines'],
  ['y Enter', 'copy'],
  ['/ ? n N', 'search'],
  ['q', 'quit'],
];

const now =
  (work: () => void): Job =>
  () => {
    work();
    return Promise.resolve();
  };

const selection = (): Selection | undefined => focused()?.selection ?? undefined;

const cursor = (): Cell | undefined => selection()?.end;

const cellText = (c: Cell): string => `L${String(c.row + 1)}:C${String(c.col + 1)}`;

const snapshot = (): string => JSON.stringify(selection());

export class CopyMode {
  private selecting = false;
  private line = false;
  private query = '';
  private dir: 1 | -1 = 1;
  private typing: Query | undefined;
  private note = '';
  private copied = false;
  private cursorRow: number | undefined;
  private readonly jobs: Job[] = [];
  private wake: (() => void) | undefined;
  private readonly term: string;
  private readonly exit: () => void;

  constructor(term: string, exit: () => void) {
    this.term = term;
    this.exit = exit;
  }

  private async nextJob(cx: AsyncContext): Promise<void> {
    if (this.jobs.length === 0)
      await new Promise<void>((resolve) => {
        this.wake = resolve;
      });
    const job = this.jobs.shift();
    try {
      await job?.(cx);
    } catch (error) {
      console.log('tui copy:', error);
    }
  }

  private enqueue(job: Job): void {
    this.jobs.push(job);
    this.wake?.();
    this.wake = undefined;
  }

  private handler(k: string): Job | undefined {
    switch (k) {
      case 'escape': {
        return (cx) => this.escape(cx);
      }

      case 'q': {
        return now(() => {
          this.leave();
        });
      }

      case 'y':
      case 'enter': {
        return now(() => {
          this.yank();
        });
      }

      case 'v':
      case 'space': {
        return (cx) => this.toggle(cx);
      }

      case 'V': {
        return (cx) => this.lines(cx);
      }

      case 'ctrl-u':
      case 'ctrl-d': {
        return (cx) => this.move(cx, k === 'ctrl-u' ? 'up' : 'down', halfPage(this.term));
      }

      case 'n':
      case 'N': {
        return (cx) => this.search(cx, k === 'n' ? this.dir : this.reverse());
      }
    }

    const direction = ADJUST[k];
    if (direction) return (cx) => this.move(cx, direction);
    if (isMotion(k)) return (cx) => this.textMotion(cx, k);
    return undefined;
  }

  private reverse(): 1 | -1 {
    return this.dir > 0 ? -1 : 1;
  }

  private leave(): void {
    run('terminal.clear_selection', { terminal: this.term });
    this.exit();
  }

  private yank(): void {
    if (this.selecting) run('terminal.copy');
    this.copied = true;
    this.leave();
  }

  private async escape(cx: AsyncContext): Promise<void> {
    if (!this.selecting) {
      this.leave();
      return;
    }

    this.selecting = false;
    this.line = false;
    await this.collapse(cx);
  }

  private async toggle(cx: AsyncContext): Promise<void> {
    this.selecting = !this.selecting;
    this.line = false;
    if (!this.selecting) await this.collapse(cx);
  }

  private async lines(cx: AsyncContext): Promise<void> {
    const at = cursor();
    if (at)
      await this.sel(cx, 'terminal.select', {
        at,
        mode: 'line',
      });
    this.selecting = true;
    this.line = true;
  }

  private async textMotion(cx: AsyncContext, kind: Motion): Promise<void> {
    const to = await this.onText((lines, at) => motion(lines, at, kind));
    if (to) await this.goTo(cx, to);
  }

  private typeQuery(e: KeyEvent, k: string, typing: Query): void {
    if (k === 'escape') {
      this.typing = undefined;
      return;
    }

    if (k === 'enter') {
      this.query = typing.text;
      this.dir = typing.dir;
      this.typing = undefined;
      this.enqueue((cx) => this.search(cx, this.dir));
      return;
    }

    if (k === 'backspace') {
      typing.text = typing.text.slice(0, -1);
      return;
    }

    if (e.key_char && !e.modifiers.control && !e.modifiers.platform) typing.text += e.key_char;
  }

  // focused().selection follows a command a moment later: wait until it
  // changed (or give up: a move at an edge changes nothing).
  private async sel(
    cx: AsyncContext,
    command: string,
    args: Record<string, unknown>,
  ): Promise<void> {
    const before = snapshot();
    run(command, {
      terminal: this.term,
      ...args,
    });

    for (let i = 0; i < 30 && snapshot() === before; i++) await cx.sleep(10);
    await this.steady(cx);
  }

  // The selection can report a step at a time: read it once it holds still.
  private async steady(cx: AsyncContext): Promise<void> {
    let last = snapshot();
    for (let i = 0; i < 10; i++) {
      await cx.sleep(20);
      const current = snapshot();
      if (current === last) return;
      last = current;
    }
  }

  // Wait (briefly) until the selection's end reads as `target`.
  private async reached(cx: AsyncContext, target: Cell): Promise<void> {
    const there = (): boolean => {
      const c = cursor();
      return c?.row === target.row && c.col === target.col;
    };

    for (let i = 0; i < 30 && !there(); i++) await cx.sleep(10);
  }

  private async adjust(cx: AsyncContext, direction: string, times = 1): Promise<void> {
    for (let i = 0; i < times; i++) await this.sel(cx, 'terminal.adjust_selection', { direction });
  }

  // Without a selection, moving the end also moves the anchor: collapse onto it.
  private async collapse(cx: AsyncContext): Promise<void> {
    const at = cursor();
    if (at) await this.sel(cx, 'terminal.select', { at });
  }

  private async move(cx: AsyncContext, direction: string, times = 1): Promise<void> {
    await this.adjust(cx, direction, times);
    if (!this.selecting) await this.collapse(cx);
  }

  // Put the cursor on a cell: jump without a selection, walk the end with one.
  private async goTo(cx: AsyncContext, target: Cell): Promise<void> {
    if (!this.selecting) {
      run('terminal.select', {
        terminal: this.term,
        at: target,
      });

      await this.reached(cx, target);
      return;
    }

    let at = cursor();
    if (!at) return;
    const dy = target.row - at.row;
    if (dy) await this.adjust(cx, dy > 0 ? 'down' : 'up', Math.abs(dy));
    at = cursor() ?? at;
    const dx = target.col - at.col;
    if (dx) await this.adjust(cx, dx > 0 ? 'right' : 'left', Math.abs(dx));
    await this.reached(cx, target);
  }

  // The terminal's history and screen, one string per row, and what to add to
  // a line's index to get the app's row. See AGENTS.local.md on why rows are
  // lined up at the cursor; on the alternate screen they match as they are.
  private async text(): Promise<Text> {
    const r = await exec('hc', ['read', this.term, '--lines', '100000']);
    if (r.code !== 0)
      return {
        lines: [],
        offset: 0,
      };
    const lines = r.stdout.split('\n');
    while (lines.length > 1 && !lines.at(-1)?.trim()) lines.pop();
    const history = panes().find((p) => p.terminal === this.term)?.scroll;
    const row = this.cursorRow;
    return {
      lines,
      offset: history && row !== undefined ? row - (lines.length - 1) : 0,
    };
  }

  // A motion or search over the text, from and to app cells.
  private async onText(
    fn: (lines: string[], at: Cell) => Cell | undefined,
  ): Promise<Cell | undefined> {
    const at = cursor();
    if (!at) return undefined;
    const { lines, offset } = await this.text();
    const hit = fn(lines, {
      row: at.row - offset,
      col: at.col,
    });

    return (
      hit && {
        row: hit.row + offset,
        col: hit.col,
      }
    );
  }

  private async search(cx: AsyncContext, dir: 1 | -1): Promise<void> {
    const { query } = this;
    if (!query) return;
    const hit = await this.onText((lines, at) => find(lines, at, query, dir));
    this.note = hit ? '' : `not found: ${query}`;
    if (hit) await this.goTo(cx, hit);
  }

  private modeName(): string {
    if (this.line) return '-- V-LINE --';
    return this.selecting ? '-- VISUAL --' : '';
  }

  private statusLeft(t: Colors): Element {
    const { typing } = this;
    if (typing)
      return h_flex()
        .child(
          div()
            .text_color(t.accent)
            .child(typing.dir > 0 ? '/' : '?'),
        )
        .child(div().text_color(t.foreground).child(typing.text))
        .child(div().w(7).h(15).bg(t.accent));
    if (this.note) return div().text_color(t.blocked).child(this.note);
    return div().text_color(t.accent).font_bold().child(this.modeName());
  }

  // Vim's last line: the mode or the query being typed, and where the cursor is.
  private status(t: Colors): Element {
    const at = cursor();
    return h_flex()
      .h(20)
      .px(10)
      .gap(16)
      .items_center()
      .border_t_1()
      .border_color(t.border)
      .child(this.statusLeft(t))
      .child(div().flex_1())
      .when(Boolean(this.query) && !this.typing, (el) =>
        el.child(
          div()
            .text_color(t.dim)
            .child(`${this.dir > 0 ? '/' : '?'}${this.query}`),
        ),
      )
      .when(Boolean(at), (el) =>
        el.child(
          div()
            .text_color(t.muted)
            .child(at ? cellText(at) : ''),
        ),
      );
  }

  // Keys run one after another in a task of their own: each waits for the
  // selection it changed before the next one reads it.
  start(cx: Context): void {
    cx.spawn(async (cx) => {
      for (;;) {
        await this.nextJob(cx);
        cx.notify();
      }
    });

    // A one-cell selection at the program's cursor is copy mode's cursor; its
    // row lines the core's text up with the app's rows (see text()).
    this.enqueue(async (cx) => {
      await this.sel(cx, 'terminal.select', {});
      this.cursorRow = selection()?.start.row;
    });
  }

  // The app closes a popup on Esc without asking the mod: leave no selection
  // behind unless it was copied.
  onClosed(): void {
    if (!this.copied) run('terminal.clear_selection', { terminal: this.term });
  }

  key(e: KeyEvent, k: string): void {
    if (this.typing) {
      this.typeQuery(e, k, this.typing);
      return;
    }

    // Synchronous, so the query's first letters don't race the queue.
    if (k === '/' || k === '?') {
      this.typing = {
        dir: k === '/' ? 1 : -1,
        text: '',
      };

      return;
    }

    const job = this.handler(k);
    if (job)
      this.enqueue((cx) => {
        this.note = '';
        return job(cx);
      });
  }

  body(t: Colors): Element {
    return v_flex().child(hintLine(t, HINTS)).child(this.status(t));
  }
}
