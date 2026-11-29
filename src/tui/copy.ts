// Copy mode: a vim-style cursor kept by the mod, shown as the terminal's
// selection. Keys change the state at once; SelectionSync draws it.

import { h_flex, v_flex } from 'gpui-base';
import { exec, focused, notify, panes, run } from 'herdr';
import { div, type AsyncContext, type Context, type Element, type KeyEvent } from 'gpui-kit';

import { hintLine } from './hint.ts';
import { type Colors } from './colors.ts';
import { SelectionSync, selectAtCursor } from './sync.ts';
import {
  MOVES,
  find,
  isMotion,
  motion,
  span,
  step,
  toggleMode,
  type Cell,
  type CopyState,
  type Direction,
  type Grid,
  type Motion,
} from './logic.ts';

// A key's effect: the next state, at once or after reading the terminal.
type Action = (s: CopyState) => CopyState | Promise<CopyState>;

type Query = {
  dir: 1 | -1;
  text: string;
};

type Text = {
  lines: string[];
  offset: number;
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

const MODE_NAMES: Record<CopyState['mode'], string> = {
  normal: '',
  char: '-- VISUAL --',
  line: '-- V-LINE --',
};

const cellText = (c: Cell): string => `L${String(c.row + 1)}:C${String(c.col + 1)}`;

type Size = {
  cols: number;
  rows: number;
};

const positive = (n: unknown): n is number => typeof n === 'number' && n > 0;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

// What `hc <args> --json` prints, or undefined when hc fails or prints no object.
const hcJson = async (args: string[]): Promise<Record<string, unknown> | undefined> => {
  const r = await exec('hc', [...args, '--json']);
  if (r.code !== 0) {
    return undefined;
  }

  try {
    const out: unknown = JSON.parse(r.stdout);
    return isRecord(out) ? out : undefined;
  } catch {
    return undefined;
  }
};

// The terminal's size, which the app doesn't give a mod.
const terminalSize = async (term: string): Promise<Size | undefined> => {
  const info = await hcJson(['get', term]);
  const cols = info?.cols;
  const rows = info?.rows;
  return positive(cols) && positive(rows)
    ? {
        cols,
        rows,
      }
    : undefined;
};

// Plain `hc read` prints a note under the text when history is incomplete;
// its JSON keeps the text apart.
const readText = async (term: string): Promise<string | undefined> => {
  const out = await hcJson(['read', term, '--lines', '100000']);
  return typeof out?.text === 'string' ? out.text : undefined;
};

// How often copy mode looks for its terminal losing focus or closing.
const WATCH_MS = 100;

export class CopyMode {
  private state: CopyState | undefined;
  private sync: SelectionSync | undefined;
  private cols = 0;
  private rows = 0;
  // Set once the terminal is gone: a command to it would raise an error toast.
  private gone = false;
  private ended = false;
  // The program's cursor row on entry: it lines the core's text up with the
  // app's rows (see text()).
  private cursorRow = 0;
  // Keys act in order; a word motion or a search reads the terminal first.
  private chain: Promise<void>;
  private ready: (() => void) | undefined;
  private query = '';
  private dir: 1 | -1 = 1;
  private typing: Query | undefined;
  private note = '';
  private readonly term: string;
  private readonly exit: () => void;

  constructor(term: string, exit: () => void) {
    this.term = term;
    this.exit = exit;
    this.chain = new Promise((resolve) => {
      this.ready = resolve;
    });
  }

  // The app held the end back (a right past a line's text): the cursor is
  // where it stopped. A line span's end is always reachable.
  private reconcile(end: Cell): void {
    const s = this.state;
    if (s && s.mode !== 'line') {
      this.state = {
        ...s,
        cursor: end,
      };
    }
  }

  // The alternate screen has no scroll: then it is the screen alone.
  private grid(): Grid {
    const scroll = panes().find((p) => p.terminal === this.term)?.scroll;
    return {
      rows: scroll ? scroll.total : this.rows,
      cols: this.cols,
      page: scroll ? scroll.len : this.rows,
    };
  }

  private show(): void {
    if (this.state) {
      this.sync?.want(span(this.state, this.grid()));
    }
  }

  private act(action: Action): void {
    const previous = this.chain;
    this.chain = (async () => {
      await previous;
      try {
        if (!this.state) {
          return;
        }

        this.state = await action(this.state);
        this.show();
      } catch (error) {
        console.log('tui copy:', error);
      }
    })();
  }

  private halfPage(): number {
    return Math.max(1, Math.floor(this.grid().page / 2));
  }

  private move(s: CopyState, direction: Direction, times = 1): CopyState {
    return {
      ...s,
      cursor: step(s.cursor, direction, times, this.grid()),
    };
  }

  private action(k: string): Action | undefined {
    switch (k) {
      case 'escape': {
        return (s) => {
          if (s.mode === 'normal') {
            this.leave();
          }

          return {
            ...s,
            mode: 'normal',
          };
        };
      }

      case 'q': {
        return (s) => {
          this.leave();
          return s;
        };
      }

      case 'y':
      case 'enter': {
        return (s) => this.yank(s);
      }

      case 'v':
      case 'space': {
        return (s) => toggleMode(s, 'char');
      }

      case 'V': {
        return (s) => toggleMode(s, 'line');
      }

      case 'ctrl-u':
      case 'ctrl-d': {
        return (s) => this.move(s, k === 'ctrl-u' ? 'up' : 'down', this.halfPage());
      }

      case 'n':
      case 'N': {
        return (s) => this.search(s, k === 'n' ? this.dir : this.reverse());
      }
    }

    const direction = MOVES[k];
    if (direction) {
      return (s) => this.move(s, direction);
    }

    if (isMotion(k)) {
      return (s) => this.textMotion(s, k);
    }

    return undefined;
  }

  private reverse(): 1 | -1 {
    return this.dir > 0 ? -1 : 1;
  }

  // Runs once however copy mode ends, a key or the popup closing; a `y` has
  // copied by then.
  private end(): void {
    if (this.ended) {
      return;
    }

    this.ended = true;
    this.sync?.stop();
    if (!this.gone) {
      run('terminal.clear_selection', { terminal: this.term });
    }
  }

  private leave(): void {
    this.end();
    this.exit();
  }

  // Keys go to the popup, not to a terminal: once focus leaves this one, or it
  // closes, copy mode would act out of sight.
  private async watch(cx: AsyncContext): Promise<void> {
    while (!this.ended && focused()?.terminal === this.term) {
      await cx.sleep(WATCH_MS);
    }

    this.gone = panes().every((p) => p.terminal !== this.term);
    this.leave();
  }

  // Copies what the app shows, so wait for it to catch up with the keys.
  private async yank(s: CopyState): Promise<CopyState> {
    if (s.mode !== 'normal') {
      await this.sync?.settled();
      run('terminal.copy');
      const { start, end } = span(s, this.grid());
      const lines = Math.abs(end.row - start.row) + 1;
      notify({
        title: 'Copied to clipboard',
        body: lines === 1 ? '1 line' : `${String(lines)} lines`,
        level: 'success',
      });
    }

    this.leave();
    return s;
  }

  private async textMotion(s: CopyState, kind: Motion): Promise<CopyState> {
    return goTo(s, await this.onText(s.cursor, (lines, at) => motion(lines, at, kind)));
  }

  private async search(s: CopyState, dir: 1 | -1): Promise<CopyState> {
    const { query } = this;
    if (!query) {
      return s;
    }

    const hit = await this.onText(s.cursor, (lines, at) => find(lines, at, query, dir));
    this.note = hit ? '' : `not found: ${query}`;
    return goTo(s, hit);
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
      this.act((s) => this.search(s, this.dir));
      return;
    }

    if (k === 'backspace') {
      typing.text = typing.text.slice(0, -1);
      return;
    }

    if (e.key_char && !e.modifiers.control && !e.modifiers.platform) {
      typing.text += e.key_char;
    }
  }

  // The terminal's history and screen, one string per row, and what to add to
  // a line's index to get the app's row. See AGENTS.local.md on why rows are
  // lined up at the cursor; on the alternate screen they match as they are.
  private async text(): Promise<Text> {
    const text = await readText(this.term);
    if (text === undefined) {
      return {
        lines: [],
        offset: 0,
      };
    }

    const lines = text.split('\n');
    while (lines.length > 1 && !lines.at(-1)?.trim()) {
      lines.pop();
    }

    const history = panes().find((p) => p.terminal === this.term)?.scroll;
    return {
      lines,
      offset: history ? this.cursorRow - (lines.length - 1) : 0,
    };
  }

  // A motion or search over the text, from and to app cells.
  private async onText(
    at: Cell,
    fn: (lines: string[], at: Cell) => Cell | undefined,
  ): Promise<Cell | undefined> {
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

  private statusLeft(t: Colors): Element {
    const { typing } = this;
    if (typing) {
      return h_flex()
        .child(
          div()
            .text_color(t.accent)
            .child(typing.dir > 0 ? '/' : '?'),
        )
        .child(div().text_color(t.foreground).child(typing.text))
        .child(div().w(7).h(15).bg(t.accent));
    }

    if (this.note) {
      return div().text_color(t.blocked).child(this.note);
    }

    return div()
      .text_color(t.accent)
      .font_bold()
      .child(this.state ? MODE_NAMES[this.state.mode] : '');
  }

  // Vim's last line: the mode or the query being typed, and where the cursor is.
  private status(t: Colors): Element {
    const at = this.state?.cursor;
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

  start(cx: Context): void {
    cx.spawn(async (cx) => {
      const [size, at] = await Promise.all([
        terminalSize(this.term),
        selectAtCursor(cx, this.term),
      ]);

      if (!size || !at) {
        console.log('tui copy: no terminal size or cursor', this.term);
        this.leave();
        return;
      }

      this.cols = size.cols;
      this.rows = size.rows;
      this.cursorRow = at.row;
      this.state = {
        mode: 'normal',
        anchor: at,
        cursor: at,
      };

      const sync = new SelectionSync(this.term, size.cols);
      this.sync = sync;
      this.show();
      this.ready?.();
      cx.spawn(async (cx) => {
        await this.watch(cx);
      });

      await sync.run(
        cx,
        () => {
          cx.notify();
        },
        (actual) => {
          this.reconcile(actual.end);
        },
      );
    });
  }

  // The app closes a popup on Esc without asking the mod: leave no selection
  // behind.
  onClosed(): void {
    this.end();
  }

  key(e: KeyEvent, k: string): void {
    if (this.typing) {
      this.typeQuery(e, k, this.typing);
      return;
    }

    // Synchronous, so the query's first letters don't race the chain.
    if (k === '/' || k === '?') {
      this.typing = {
        dir: k === '/' ? 1 : -1,
        text: '',
      };

      return;
    }

    const action = this.action(k);
    if (!action) {
      return;
    }

    this.note = '';
    this.act(action);
  }

  body(t: Colors): Element {
    return v_flex().child(hintLine(t, HINTS)).child(this.status(t));
  }
}

const goTo = (s: CopyState, to: Cell | undefined): CopyState =>
  to
    ? {
        ...s,
        cursor: to,
      }
    : s;
