// Pure logic of the tui mod: keys to actions, copy-mode motions, sidebar data.
// It imports nothing, so node:test runs it outside the app.

export type Cell = {
  row: number;
  col: number;
};

export type KeyPress = {
  key: string;
  keystroke: string;
  key_char?: string;
  modifiers?: {
    shift: boolean;
    control: boolean;
    alt: boolean;
    platform: boolean;
  };
};

export type RunAction = {
  run: [string, Record<string, unknown>];
};
export type ModeAction = {
  mode: 'resize' | 'copy';
};
export type CycleAction = {
  special: 'cycle';
  by: 1 | -1;
};
export type SpecialAction = {
  special: 'spaces' | 'worktree' | 'scrollback' | 'attention';
};
export type PopupAction = {
  special: 'popup';
  program: string;
};
export type CloseAction = {
  close: true;
};
export type PrefixAction =
  RunAction | ModeAction | CycleAction | SpecialAction | PopupAction | CloseAction;

export type PrefixBinding = {
  key: string;
  label: string;
  act?: Exclude<PrefixAction, CloseAction>;
  show?: string;
  skip?: true;
};

// Russian ЙЦУКЕН letters by the QWERTY key they sit on.
const RU = 'йцукенгшщзхъфывапролджэячсмитьбюё';
const QWERTY = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`";
const RU_KEYS: Readonly<Record<string, string>> = Object.fromEntries(
  Array.from({ length: RU.length }, (_, i) => [RU.charAt(i), QWERTY.charAt(i)]),
);

const SHIFTED: Readonly<Record<string, string>> = {
  '[': '{',
  ']': '}',
  ';': ':',
  "'": '"',
  ',': '<',
  '.': '>',
  '`': '~',
};

// A Russian letter as the Latin key it was typed on, shifted by its case.
const latin = (char: string): string | undefined => {
  const lower = char.toLowerCase();
  const base = RU_KEYS[lower];
  if (!base || char === lower) {
    return base;
  }

  return SHIFTED[base] ?? base.toUpperCase();
};

// One spelling per key press: printable keys by the character they type
// ("T", "?", "-"), named keys and chords by their keystroke ("escape",
// "shift-tab", "ctrl-u"). Russian letters act as the QWERTY key they sit on.
export const keyName = (e: KeyPress): string => {
  const m = e.modifiers;
  if (m?.control || m?.alt || m?.platform) {
    return e.keystroke;
  }

  if (e.key.length > 1) {
    return e.keystroke;
  }

  if (e.key_char) {
    return latin(e.key_char) ?? e.key_char;
  }

  return m?.shift ? e.key.toUpperCase() : e.key;
};

export type PrefixGroup = {
  name: string;
  keys: readonly PrefixBinding[];
};

const run = (name: string, args: Record<string, unknown> = {}): RunAction => ({
  run: [name, args],
});

const popup = (key: string, program: string): PrefixBinding => ({
  key: `alt-${key}`,
  show: `⌥${key}`,
  label: program,
  act: {
    special: 'popup',
    program,
  },
});

// The TUI's prefix keymap as the hint shows it: a column per group.
export const PREFIX_GROUPS: readonly PrefixGroup[] = [
  {
    name: 'tabs',
    keys: [
      {
        key: 'c',
        label: 'new tab',
        act: run('tab.new'),
      },
      {
        key: 'n',
        label: 'next tab',
        act: run('tab.next'),
      },
      {
        key: 'p',
        label: 'prev tab',
        act: run('tab.prev'),
      },
      {
        key: '1-9',
        label: 'tab N',
      },
      {
        key: 'T',
        label: 'rename tab',
        act: run('tab.rename'),
      },
      {
        key: 'X',
        label: 'close tab',
        act: run('tab.close'),
      },
    ],
  },
  {
    name: 'panes',
    keys: [
      {
        key: 'v',
        label: 'split right',
        act: run('pane.split', { direction: 'right' }),
      },
      {
        key: '-',
        label: 'split down',
        act: run('pane.split', { direction: 'down' }),
      },
      {
        key: 'h',
        label: 'pane left',
        act: run('pane.go', { direction: 'left' }),
      },
      {
        key: 'j',
        label: 'pane down',
        act: run('pane.go', { direction: 'down' }),
      },
      {
        key: 'k',
        label: 'pane up',
        act: run('pane.go', { direction: 'up' }),
      },
      {
        key: 'l',
        label: 'pane right',
        act: run('pane.go', { direction: 'right' }),
      },
      {
        key: 'tab',
        label: 'next pane',
        act: {
          special: 'cycle',
          by: 1,
        },
      },
      {
        key: 'shift-tab',
        show: '⇧tab',
        label: 'prev pane',
        act: {
          special: 'cycle',
          by: -1,
        },
      },
    ],
  },
  {
    name: 'arrange',
    keys: [
      {
        key: 'H',
        label: 'swap left',
        act: run('pane.swap', { direction: 'left' }),
      },
      {
        key: 'J',
        label: 'swap down',
        act: run('pane.swap', { direction: 'down' }),
      },
      {
        key: 'K',
        label: 'swap up',
        act: run('pane.swap', { direction: 'up' }),
      },
      {
        key: 'L',
        label: 'swap right',
        act: run('pane.swap', { direction: 'right' }),
      },
      {
        key: 'x',
        label: 'close pane',
        act: run('pane.close'),
      },
      {
        key: 'z',
        label: 'zoom',
        act: run('pane.zoom'),
      },
      {
        key: 'P',
        label: 'rename pane',
        act: run('pane.rename'),
      },
      {
        key: 'r',
        label: 'resize mode',
        act: { mode: 'resize' },
      },
    ],
  },
  {
    name: 'spaces',
    keys: [
      {
        key: 'b',
        label: 'sidebar',
        act: run('layout.toggle', { id: 'sidebar' }),
      },
      {
        key: 'g',
        label: 'goto',
        act: run('mod.open', { name: 'picker' }),
      },
      {
        key: 'w',
        label: 'spaces list',
        act: { special: 'spaces' },
      },
      {
        key: 'N',
        label: 'new space',
        act: run('space.new'),
      },
      {
        key: 'W',
        label: 'rename space',
        act: run('space.rename'),
      },
      {
        key: 'D',
        label: 'close space',
        act: run('space.close'),
      },
      {
        key: 'G',
        label: 'new worktree',
        act: { special: 'worktree' },
      },
    ],
  },
  {
    name: 'more',
    keys: [
      {
        key: '[',
        label: 'copy mode',
        act: { mode: 'copy' },
      },
      {
        key: 's',
        label: 'settings',
        act: run('app.settings'),
      },
      {
        key: '?',
        label: 'all keys',
        act: run('app.help'),
      },
      {
        key: 'e',
        label: 'edit scrollback',
        act: { special: 'scrollback' },
      },
      {
        key: 'o',
        label: 'open attention',
        act: { special: 'attention' },
      },
      {
        key: 'alt-1-9',
        show: '⌥1-9',
        label: 'agent N',
      },
      {
        key: 'q',
        label: 'detach (skip)',
        skip: true,
      },
      {
        key: 'R',
        label: 'reload (skip)',
        skip: true,
      },
    ],
  },
  {
    name: 'popups',
    keys: [popup('g', 'lazygit'), popup('b', 'btop'), popup('f', 'yazi')],
  },
];

const PREFIX: readonly PrefixBinding[] = PREFIX_GROUPS.flatMap((g) => g.keys);

const BY_KEY = new Map(PREFIX.flatMap((b) => (b.act ? [[b.key, b.act] as const] : [])));

// What a key does in prefix mode; anything unknown (Esc included) closes.
export const prefixAction = (k: string): PrefixAction => {
  if (/^[1-9]$/.test(k)) {
    return run('tab.select', { index: Number(k) });
  }

  // In the agents list's order.
  const agent = /^alt-([1-9])$/.exec(k)?.[1];
  if (agent) {
    return run('agent.select', { index: Number(agent) });
  }

  return BY_KEY.get(k) ?? { close: true };
};

// hjkl and the arrows, as the app's directions.
export const DIRECTIONS: Readonly<Record<string, string>> = {
  h: 'left',
  j: 'down',
  k: 'up',
  l: 'right',
  left: 'left',
  down: 'down',
  up: 'up',
  right: 'right',
};

// ---- Copy-mode cursor and selection: the mod's model, the app's commands ----

// terminal.adjust_selection's directions.
export type Direction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'line_start'
  | 'line_end'
  | 'page_up'
  | 'page_down'
  | 'home'
  | 'end';

// Copy-mode keys that move the cursor.
export const MOVES: Readonly<Record<string, Direction>> = {
  h: 'left',
  j: 'down',
  k: 'up',
  l: 'right',
  left: 'left',
  down: 'down',
  up: 'up',
  right: 'right',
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

// The terminal's cells: every row of history and screen, and a screenful.
export type Grid = {
  rows: number;
  cols: number;
  page: number;
};

export type Span = {
  start: Cell;
  end: Cell;
};

export type SelectMode = 'normal' | 'char' | 'line';

// Copy mode's state, which the app's selection is drawn from.
export type CopyState = {
  mode: SelectMode;
  anchor: Cell;
  cursor: Cell;
};

export const sameCell = (a: Cell, b: Cell): boolean => a.row === b.row && a.col === b.col;

export const sameSpan = (a: Span, b: Span): boolean =>
  sameCell(a.start, b.start) && sameCell(a.end, b.end);

const clamp = (n: number, max: number): number => Math.min(Math.max(n, 0), max);

export const step = (at: Cell, direction: Direction, times: number, grid: Grid): Cell => {
  const row = (to: number): Cell => ({
    row: clamp(to, grid.rows - 1),
    col: at.col,
  });

  const col = (to: number): Cell => ({
    row: at.row,
    col: clamp(to, grid.cols - 1),
  });

  switch (direction) {
    case 'left': {
      return col(at.col - times);
    }

    case 'right': {
      return col(at.col + times);
    }

    case 'up': {
      return row(at.row - times);
    }

    case 'down': {
      return row(at.row + times);
    }

    case 'page_up': {
      return row(at.row - grid.page * times);
    }

    case 'page_down': {
      return row(at.row + grid.page * times);
    }

    case 'line_start': {
      return col(0);
    }

    case 'line_end': {
      return col(grid.cols - 1);
    }

    case 'home': {
      return {
        row: 0,
        col: 0,
      };
    }

    case 'end': {
      return {
        row: grid.rows - 1,
        col: 0,
      };
    }
  }
};

// The selection a state shows. A line span runs from the anchor's line to the
// cursor's, so its anchor end flips sides when the cursor crosses it.
export const span = (s: CopyState, grid: Grid): Span => {
  const last = grid.cols - 1;
  switch (s.mode) {
    case 'normal': {
      return {
        start: s.cursor,
        end: s.cursor,
      };
    }

    case 'char': {
      return {
        start: s.anchor,
        end: s.cursor,
      };
    }

    case 'line': {
      const down = s.cursor.row >= s.anchor.row;
      return {
        start: {
          row: s.anchor.row,
          col: down ? 0 : last,
        },
        end: {
          row: s.cursor.row,
          col: down ? last : 0,
        },
      };
    }
  }
};

// v and V as vim has them: the same key again leaves, the other one switches
// and keeps the anchor.
export const toggleMode = (s: CopyState, to: 'char' | 'line'): CopyState => {
  if (s.mode === to) {
    return {
      ...s,
      mode: 'normal',
    };
  }

  return {
    mode: to,
    anchor: s.mode === 'normal' ? s.cursor : s.anchor,
    cursor: s.cursor,
  };
};

const repeat = (direction: Direction, times: number): Direction[] =>
  Array.from({ length: times }, () => direction);

// The adjust steps that walk a selection's end between cells. Rows go first:
// an up or down keeps the column.
export const path = (from: Cell, to: Cell, cols: number): Direction[] => {
  const rows = repeat(to.row > from.row ? 'down' : 'up', Math.abs(to.row - from.row));
  if (to.col === from.col) {
    return rows;
  }

  if (to.col === 0) {
    return [...rows, 'line_start'];
  }

  if (to.col === cols - 1) {
    return [...rows, 'line_end'];
  }

  return [...rows, ...repeat(to.col > from.col ? 'right' : 'left', Math.abs(to.col - from.col))];
};

// The steps back from where the app took an end past `target`: a down skips
// a blank row, and a right past a line's text wraps to the next row. A left
// from a row's start lands on the text's last cell above, vim's `l` limit.
export const detour = (actual: Cell, target: Cell): Direction[] => {
  const rows = actual.row - target.row;
  if (rows <= 0) {
    return [];
  }

  if (actual.col === target.col) {
    return repeat('up', rows);
  }

  return actual.col < target.col ? ['line_start', ...repeat('up', rows - 1), 'left'] : [];
};

// Lines to scroll a view of `len` rows from `offset` so it shows `row`.
export const scrollBy = (row: number, offset: number, len: number): number => {
  if (row < offset) {
    return row - offset;
  }

  if (row >= offset + len) {
    return row - (offset + len - 1);
  }

  return 0;
};

// ---- Copy-mode motions over the terminal's text (rows as strings) ----

export type Motion = 'w' | 'b' | 'e' | 'W' | 'B' | 'E' | '{' | '}';

const MOTIONS = new Set<string>(['w', 'b', 'e', 'W', 'B', 'E', '{', '}']);

export const isMotion = (k: string): k is Motion => MOTIONS.has(k);

// 0: blank (line ends count as blank), 1: word chars, 2: punctuation.
// `big` (W/B/E): any non-blank is one class.
const charClass = (ch: string | undefined, big: boolean): number => {
  if (ch === undefined || /\s/.test(ch)) {
    return 0;
  }

  if (big) {
    return 1;
  }

  return /[\p{L}\p{N}_]/u.test(ch) ? 1 : 2;
};

type Stream = {
  n: number;
  toIndex: (at: Cell) => number;
  toCell: (i: number) => Cell;
  charAt: (i: number) => string | undefined;
};

// Positions run row by row; each row ends with one virtual blank at col = length.
const stream = (lines: readonly string[]): Stream => {
  // eslint-disable-next-line @typescript-eslint/no-misused-spread -- a column is a code point, as in find()
  const rows = lines.map((l) => [...l]);
  const starts: number[] = [];
  let n = 0;
  for (const r of rows) {
    starts.push(n);
    n += r.length + 1;
  }

  const startOf = (r: number): number => starts[r] ?? 0;
  const toIndex = ({ row, col }: Cell): number => {
    const r = Math.max(0, Math.min(row, rows.length - 1));
    return startOf(r) + Math.max(0, Math.min(col, rows[r]?.length ?? 0));
  };

  const toCell = (i: number): Cell => {
    let r = 0;
    while (r + 1 < rows.length && startOf(r + 1) <= i) {
      r++;
    }

    return {
      row: r,
      col: i - startOf(r),
    };
  };

  const charAt = (i: number): string | undefined => {
    const { row, col } = toCell(i);
    return rows[row]?.[col];
  };

  return {
    n,
    toIndex,
    toCell,
    charAt,
  };
};

const paragraph = (lines: readonly string[], at: Cell, by: 1 | -1): Cell => {
  const blank = (r: number): boolean => lines[r]?.trim() === '';
  const inside = (r: number): boolean => r >= 0 && r < lines.length;
  let r = at.row + by;
  while (inside(r) && blank(r)) {
    r += by;
  }

  while (inside(r) && !blank(r)) {
    r += by;
  }

  return {
    row: Math.max(0, Math.min(r, lines.length - 1)),
    col: 0,
  };
};

type Walk = {
  cls: (i: number) => number;
  last: number;
};

const wordStart = ({ cls, last }: Walk, from: number): number => {
  let i = from;
  const c = cls(i);
  if (c) {
    while (i < last && cls(i) === c) {
      i++;
    }
  }

  while (i < last && cls(i) === 0) {
    i++;
  }

  return i;
};

const wordEnd = ({ cls, last }: Walk, from: number): number => {
  let i = Math.min(from + 1, last);
  while (i < last && cls(i) === 0) {
    i++;
  }

  const c = cls(i);
  while (i < last && cls(i + 1) === c) {
    i++;
  }

  return i;
};

const wordBack = ({ cls }: Walk, from: number): number => {
  let i = Math.max(from - 1, 0);
  while (i > 0 && cls(i) === 0) {
    i--;
  }

  const c = cls(i);
  while (i > 0 && cls(i - 1) === c) {
    i--;
  }

  return i;
};

const WORD_MOTIONS: Record<Exclude<Motion, '{' | '}'>, (walk: Walk, from: number) => number> = {
  w: wordStart,
  W: wordStart,
  e: wordEnd,
  E: wordEnd,
  b: wordBack,
  B: wordBack,
};

// Where a vim-style motion lands from `at`.
export const motion = (lines: readonly string[], at: Cell, kind: Motion): Cell => {
  if (lines.length === 0) {
    return at;
  }

  if (kind === '}' || kind === '{') {
    return paragraph(lines, at, kind === '}' ? 1 : -1);
  }

  const s = stream(lines);
  const big = kind === 'W' || kind === 'B' || kind === 'E';
  const walk = {
    cls: (i: number): number => charClass(s.charAt(i), big),
    last: s.n - 1,
  };

  return s.toCell(WORD_MOTIONS[kind](walk, s.toIndex(at)));
};

// The next (`dir` 1) or previous (-1) match of `query` from `at`, wrapping;
// smartcase: a query with an uppercase letter is case-sensitive.
export const find = (
  lines: readonly string[],
  at: Cell,
  query: string,
  dir: 1 | -1,
): Cell | undefined => {
  if (!query) {
    return undefined;
  }

  const fold = query === query.toLowerCase();
  const norm = (s: string): string => (fold ? s.toLowerCase() : s);
  const q = norm(query);
  const hits: Cell[] = [];
  for (const [row, line] of lines.entries()) {
    const joined = norm(line);
    for (let i = joined.indexOf(q); i !== -1; i = joined.indexOf(q, i + 1)) {
      hits.push({
        row,
        // eslint-disable-next-line @typescript-eslint/no-misused-spread -- code points, as the terminal's cells count them
        col: [...joined.slice(0, i)].length,
      });
    }
  }

  if (dir > 0) {
    return hits.find((h) => h.row > at.row || (h.row === at.row && h.col > at.col)) ?? hits[0];
  }

  return (
    hits.findLast((h) => h.row < at.row || (h.row === at.row && h.col < at.col)) ?? hits.at(-1)
  );
};

// ---- Spaces sidebar data ----

export type Status = 'blocked' | 'working' | 'done' | 'idle';

const URGENCY: Record<Status, number> = {
  blocked: 4,
  working: 3,
  done: 2,
  idle: 1,
};

// The most urgent status the TUI shows: blocked > working > done > idle.
export const worstStatus = (
  statuses: readonly (Status | null | undefined)[],
): Status | undefined => {
  let best: Status | undefined;
  for (const s of statuses) {
    if (s && (!best || URGENCY[s] > URGENCY[best])) {
      best = s;
    }
  }

  return best;
};

// ---- Sidebar folds ----

// A row as folding sees it: its machine, and the repository whose main
// checkout it is nested under, when it is a worktree drawn there.
export type Foldable = {
  machine: string | null;
  under: string | undefined;
};

// This computer has no machine name.
export const machineKey = (m: string | null): string => m ?? '';

// The rows left on screen: none of a folded machine, and no nested worktree
// of a folded repository.
export const unfolded = <T extends Foldable>(
  rows: readonly T[],
  machines: ReadonlySet<string>,
  repos: ReadonlySet<string>,
): T[] =>
  rows.filter(
    (r) => !machines.has(machineKey(r.machine)) && (r.under === undefined || !repos.has(r.under)),
  );

// The topic part of a herdr-auto-title name ("3 · <icon> repo › topic"):
// without the place number, the leading icon, and anything before the last ›.
export const topicFromName = (name: string | null | undefined): string | undefined => {
  if (!name) {
    return undefined;
  }

  let s = name.replace(/^\s*\d+\s*·\s*/, '');
  const cut = s.lastIndexOf('›');
  if (cut !== -1) {
    s = s.slice(cut + 1);
  }

  s = s.replace(/^[^\p{L}\p{N}[(]+/u, '').trim();
  return s || undefined;
};

export type TopicTab = {
  id: string;
  name: string;
  named: boolean;
  active: boolean;
};
export type TopicSpace = {
  name?: string;
  tabs?: readonly TopicTab[];
};
export type TopicPane = {
  tab: string;
  status: Status | null;
  name: string | null;
};

// A space's $topic, active tab first: an agent pane's name, else the name of
// a tab an agent runs in (auto-title names either after the agent's topic);
// else the active tab's "repo › topic".
export const spaceTopic = (space: TopicSpace, panes: readonly TopicPane[]): string | undefined => {
  const tabs = [...(space.tabs ?? [])].toSorted((a, b) => Number(b.active) - Number(a.active));
  for (const t of tabs) {
    const agents = panes.filter((p) => p.tab === t.id && p.status);
    const named = agents.find((p) => p.name);
    if (named) {
      return topicFromName(named.name);
    }

    // A tab still called after its space has no topic yet.
    const topic = agents.length > 0 && t.named ? topicFromName(t.name) : undefined;
    if (topic && topic !== space.name) {
      return topic;
    }
  }

  const active = tabs.find((t) => t.active);
  if (active?.named && active.name.includes('›')) {
    return topicFromName(active.name);
  }

  return undefined;
};

export type LayoutNode = {
  id?: string;
  type?: string;
  children?: readonly LayoutNode[];
  size?: {
    px?: number;
  };
  hidden?: boolean;
  divider?: {
    width?: number;
  };
  gap?: number;
  content?: {
    tab?: string;
  };
};

// Where the tab's block ends, counted in from the window's edges.
export type Insets = {
  right: number;
  bottom: number;
  left: number;
};

// What lies before and after a row's or column's child: the fixed sizes of
// the shown siblings, with a divider or gap at each boundary.
const besides = (node: LayoutNode, child: LayoutNode): [number, number] | undefined => {
  const shown = (node.children ?? []).filter((c) => !c.hidden);
  const at = shown.indexOf(child);
  const line = (node.divider?.width ?? 0) + (node.gap ?? 0);
  const sum = (part: readonly LayoutNode[]): number | undefined =>
    part.every((c) => c.size?.px !== undefined)
      ? part.reduce((n, c) => n + (c.size?.px ?? 0) + line, 0)
      : undefined;

  const before = sum(shown.slice(0, at));
  const after = sum(shown.slice(at + 1));
  return before === undefined || after === undefined ? undefined : [before, after];
};

// How far the tab's block sits from the window's edges, from the shown layout.
// Undefined when it isn't shown, or a sibling on its way is sized by weight.
export const tabInsets = (node: LayoutNode): Insets | undefined => {
  if (node.content?.tab) {
    return {
      right: 0,
      bottom: 0,
      left: 0,
    };
  }

  const shown = (node.children ?? []).filter((c) => !c.hidden);
  for (const child of shown) {
    const inner = tabInsets(child);
    if (!inner) {
      continue;
    }

    if (node.type === 'stack') {
      return inner;
    }

    const side = besides(node, child);
    if (!side) {
      return undefined;
    }

    const [before, after] = side;
    return node.type === 'row'
      ? {
          ...inner,
          left: inner.left + before,
          right: inner.right + after,
        }
      : {
          ...inner,
          bottom: inner.bottom + after,
        };
  }

  return undefined;
};

// ---- Tab bar ----

export const findNode = (node: LayoutNode, id: string): LayoutNode | undefined =>
  node.id === id
    ? node
    : (node.children ?? [])
        .values()
        .reduce<LayoutNode | undefined>((hit, c) => hit ?? findNode(c, id), undefined);

// macOS draws its window buttons over the bar's left end: keep this clear.
export const TRAFFIC_LIGHTS = 78;

const parentOf = (node: LayoutNode, id: string): LayoutNode | undefined =>
  node.children?.some((c) => c.id === id)
    ? node
    : (node.children ?? [])
        .values()
        .reduce<LayoutNode | undefined>((hit, c) => hit ?? parentOf(c, id), undefined);

// Where the tabs start: where the terminals do, past the sidebar and the
// divider after it, so the bar's border lands on that divider. Never under the
// window buttons.
export const barLead = (root: LayoutNode | null, lights: boolean): number => {
  const sidebar = root ? findNode(root, 'sidebar') : undefined;
  const row = root ? parentOf(root, 'sidebar') : undefined;
  const line = (row?.divider?.width ?? 0) + (row?.gap ?? 0);
  const width = sidebar && !sidebar.hidden ? (sidebar.size?.px ?? 0) + line : 0;
  return Math.max(width, lights ? TRAFFIC_LIGHTS : 0);
};

export type BarTab = {
  index: number;
  name: string;
  named: boolean;
};

export type TabTitle = {
  icon?: string;
  name?: string;
};

// What a tab shows beside its number: nothing for a tab nobody named. A
// herdr-auto-title name ("1 · <icon> name") loses its own number, and its
// Nerd Font icon is drawn apart, in a font that has it.
export const tabTitle = (t: BarTab): TabTitle => {
  if (!t.named) {
    return {};
  }

  const rest = t.name.replace(/^\s*\d+\s*·\s*/, '');
  const icon = /^[^\p{L}\p{N}[(~\s]+/u.exec(rest)?.[0];
  const name = rest.slice(icon?.length ?? 0).trim();
  return {
    ...(icon && { icon }),
    ...(name && name !== String(t.index) && { name }),
  };
};

const isNerd = (f: string | undefined): f is string => Boolean(f && /nerd font/i.test(f));

// A Nerd Font for the icons: the app's own font if it is one, else any the
// machine has, the proportional build first.
export const nerdFont = (
  preferred: readonly (string | undefined)[],
  available: readonly string[],
): string | undefined => {
  return (
    preferred.find(isNerd) ??
    available.find((f) => isNerd(f) && !/mono$/i.test(f)) ??
    available.find(isNerd)
  );
};

// The app names a space opened in the home folder `~`, which reads as blank.
export const spaceLabel = (name: string): string => (name === '~' ? 'home' : name);

export type SidebarSizes = Record<
  'name' | 'meta' | 'topic' | 'small' | 'line' | 'metaLine' | 'topicLine' | 'header' | 'cell',
  number
>;

// The sidebar's sizes (px), set at a 15px terminal font and scaled with it, so
// the sidebar keeps its proportion to the terminals; within 0.8–1.6x.
export const sidebarSizes = (fontSize: unknown): SidebarSizes => {
  const scale = typeof fontSize === 'number' ? Math.min(1.6, Math.max(0.8, fontSize / 15)) : 1;
  const px = (at15: number): number => Math.round(at15 * scale * 2) / 2;
  return {
    name: px(14.5),
    meta: px(12.5),
    topic: px(13),
    small: px(12),
    line: px(22),
    metaLine: px(18),
    topicLine: px(19),
    header: px(28),
    cell: px(16),
  };
};
