// Pure logic of the tui mod: keys to actions, copy-mode motions, sidebar data.
// No imports, so `node --test mods/tui/test/` runs it outside the app.

/** One spelling per key press: printable keys by the character they type
 *  ("T", "?", "-"), named keys and chords by their keystroke ("escape",
 *  "shift-tab", "ctrl-u"). */
export function keyName(e) {
  const m = e.modifiers ?? {};
  if (m.control || m.alt || m.platform) return e.keystroke;
  if (e.key.length > 1) return e.keystroke;
  return e.key_char ?? (m.shift ? e.key.toUpperCase() : e.key);
}

const run = (name, args = {}) => ({ run: [name, args] });

/** The TUI's prefix keymap, in hint order. `key` is a keyName(); `act` is
 *  { run: [command, args] }, { mode }, or { special }. */
export const PREFIX = [
  { key: "c", label: "new tab", act: run("tab.new") },
  { key: "n", label: "next tab", act: run("tab.next") },
  { key: "p", label: "prev tab", act: run("tab.prev") },
  { key: "1-9", label: "tab N" },
  { key: "T", label: "rename tab", act: run("tab.rename") },
  { key: "X", label: "close tab", act: run("tab.close") },
  { key: "v", label: "split right", act: run("pane.split", { direction: "right" }) },
  { key: "-", label: "split down", act: run("pane.split", { direction: "down" }) },
  { key: "h", label: "pane left", act: run("pane.go", { direction: "left" }) },
  { key: "j", label: "pane down", act: run("pane.go", { direction: "down" }) },
  { key: "k", label: "pane up", act: run("pane.go", { direction: "up" }) },
  { key: "l", label: "pane right", act: run("pane.go", { direction: "right" }) },
  { key: "H", label: "swap left", act: run("pane.swap", { direction: "left" }) },
  { key: "J", label: "swap down", act: run("pane.swap", { direction: "down" }) },
  { key: "K", label: "swap up", act: run("pane.swap", { direction: "up" }) },
  { key: "L", label: "swap right", act: run("pane.swap", { direction: "right" }) },
  { key: "tab", label: "next pane", act: { special: "cycle", by: 1 } },
  { key: "shift-tab", show: "⇧tab", label: "prev pane", act: { special: "cycle", by: -1 } },
  { key: "x", label: "close pane", act: run("pane.close") },
  { key: "z", label: "zoom", act: run("pane.zoom") },
  { key: "P", label: "rename pane", act: run("pane.rename") },
  { key: "r", label: "resize mode", act: { mode: "resize" } },
  { key: "[", label: "copy mode", act: { mode: "copy" } },
  { key: "b", label: "sidebar", act: run("layout.toggle", { id: "sidebar" }) },
  { key: "g", label: "goto", act: run("mod.open", { name: "picker" }) },
  { key: "w", label: "spaces list", act: { special: "spaces" } },
  { key: "N", label: "new space", act: run("space.new") },
  { key: "W", label: "rename space", act: run("space.rename") },
  { key: "D", label: "close space", act: run("space.close") },
  { key: "G", label: "new worktree", act: { special: "worktree" } },
  { key: "s", label: "settings", act: run("app.settings") },
  { key: "?", label: "all keys", act: run("app.help") },
  { key: "e", label: "edit scrollback", act: { special: "scrollback" } },
  { key: "o", label: "open attention", act: { special: "attention" } },
  { key: "q", label: "detach (skip)", skip: true },
  { key: "R", label: "reload (skip)", skip: true },
];

const BY_KEY = new Map(PREFIX.filter((b) => b.act).map((b) => [b.key, b.act]));

/** What a key does in prefix mode; anything unknown (Esc included) closes. */
export function prefixAction(k) {
  if (/^[1-9]$/.test(k)) return run("tab.select", { index: Number(k) });
  return BY_KEY.get(k) ?? { close: true };
}

// ---- Copy-mode motions over the terminal's text (rows as strings) ----

// 0: blank (line ends count as blank), 1: word chars, 2: punctuation.
// `big` (W/B/E): any non-blank is one class.
function charClass(ch, big) {
  if (ch === undefined || /\s/.test(ch)) return 0;
  if (big) return 1;
  return /[\p{L}\p{N}_]/u.test(ch) ? 1 : 2;
}

// Positions run row by row; each row ends with one virtual blank at col = length.
function stream(lines) {
  const rows = lines.map((l) => Array.from(l));
  const starts = [];
  let n = 0;
  for (const r of rows) { starts.push(n); n += r.length + 1; }
  const toIndex = ({ row, col }) => {
    const r = Math.max(0, Math.min(row, rows.length - 1));
    return starts[r] + Math.max(0, Math.min(col, rows[r].length));
  };
  const toCell = (i) => {
    let r = 0;
    while (r + 1 < rows.length && starts[r + 1] <= i) r++;
    return { row: r, col: i - starts[r] };
  };
  const charAt = (i) => {
    const { row, col } = toCell(i);
    return rows[row][col];
  };
  return { n, toIndex, toCell, charAt };
}

/** Where a vim-style motion lands from `at`: w b e W B E { }. */
export function motion(lines, at, kind) {
  if (!lines.length) return at;
  const s = stream(lines);
  const big = kind === "W" || kind === "B" || kind === "E";
  const cls = (i) => charClass(s.charAt(i), big);
  const last = s.n - 1;
  let i = s.toIndex(at);
  switch (kind) {
    case "w": case "W": {
      const c = cls(i);
      if (c) while (i < last && cls(i) === c) i++;
      while (i < last && cls(i) === 0) i++;
      break;
    }
    case "e": case "E": {
      if (i < last) i++;
      while (i < last && cls(i) === 0) i++;
      const c = cls(i);
      while (i < last && cls(i + 1) === c) i++;
      break;
    }
    case "b": case "B": {
      if (i > 0) i--;
      while (i > 0 && cls(i) === 0) i--;
      const c = cls(i);
      while (i > 0 && cls(i - 1) === c) i--;
      break;
    }
    case "}": case "{": {
      const by = kind === "}" ? 1 : -1;
      const blank = (r) => lines[r].trim() === "";
      let r = at.row + by;
      while (r >= 0 && r < lines.length && blank(r)) r += by;
      while (r >= 0 && r < lines.length && !blank(r)) r += by;
      r = Math.max(0, Math.min(r, lines.length - 1));
      return { row: r, col: 0 };
    }
    default:
      return at;
  }
  return s.toCell(i);
}

/** The next (`dir` 1) or previous (-1) match of `query` from `at`, wrapping;
 *  smartcase: a query with an uppercase letter is case-sensitive. Null: none. */
export function find(lines, at, query, dir) {
  if (!query) return null;
  const fold = query === query.toLowerCase();
  const norm = (s) => (fold ? s.toLowerCase() : s);
  const q = Array.from(norm(query)).join("");
  const hits = [];
  lines.forEach((line, row) => {
    const chars = Array.from(norm(line));
    const joined = chars.join("");
    for (let i = joined.indexOf(q); i !== -1; i = joined.indexOf(q, i + 1)) {
      hits.push({ row, col: Array.from(joined.slice(0, i)).length });
    }
  });
  if (!hits.length) return null;
  const after = (h) => h.row > at.row || (h.row === at.row && h.col > at.col);
  const before = (h) => h.row < at.row || (h.row === at.row && h.col < at.col);
  if (dir > 0) return hits.find(after) ?? hits[0];
  return hits.findLast(before) ?? hits[hits.length - 1];
}

// ---- Spaces sidebar data ----

const URGENCY = { blocked: 4, working: 3, done: 2, idle: 1 };

/** The most urgent status the TUI shows: blocked > working > done > idle. */
export function worstStatus(statuses) {
  let best = null;
  for (const s of statuses) if (URGENCY[s] && (!best || URGENCY[s] > URGENCY[best])) best = s;
  return best;
}

/** The topic part of a herdr-auto-title name ("3 · <icon> repo › topic"):
 *  without the place number, the leading icon, and anything before the last ›. */
export function topicFromName(name) {
  if (!name) return null;
  let s = name.replace(/^\s*\d+\s*·\s*/, "");
  const cut = s.lastIndexOf("›");
  if (cut !== -1) s = s.slice(cut + 1);
  s = s.replace(/^[^\p{L}\p{N}\[\(]+/u, "").trim();
  return s || null;
}

/** A space's $topic: its agent panes' names (auto-title names them after the
 *  agent's topic), active tab first; else the active tab's "repo › topic". */
export function spaceTopic(space, panes) {
  const tabs = [...(space.tabs ?? [])].sort((a, b) => Number(b.active) - Number(a.active));
  for (const t of tabs) {
    const agent = panes.find((p) => p.tab === t.id && p.status && p.name);
    if (agent) return topicFromName(agent.name);
  }
  const active = tabs.find((t) => t.active);
  if (active?.named && active.name.includes("›")) return topicFromName(active.name);
  return null;
}
