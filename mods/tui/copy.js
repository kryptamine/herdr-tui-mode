// Copy mode: a vim-style cursor kept by the mod, shown as the terminal's
// selection. Keys change the state at once; SelectionSync draws it.
import { h_flex, v_flex } from 'gpui-base';
import { exec, focused, notify, panes, run } from 'herdr';
import { div } from 'gpui-kit';
import { hintLine } from "./hint.js";
import {} from "./colors.js";
import { SelectionSync } from "./sync.js";
import { MOVES, find, isMotion, motion, span, step, toggleMode, } from "./logic.js";
const HINTS = [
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
const MODE_NAMES = {
    normal: '',
    char: '-- VISUAL --',
    line: '-- V-LINE --',
};
const cellText = (c) => `L${String(c.row + 1)}:C${String(c.col + 1)}`;
// The terminal's width, which the app doesn't give a mod.
const terminalCols = async (term) => {
    const r = await exec('hc', ['get', term, '--json']);
    if (r.code !== 0) {
        return undefined;
    }
    const info = JSON.parse(r.stdout);
    if (typeof info !== 'object' || info === null || !('cols' in info)) {
        return undefined;
    }
    const { cols } = info;
    return typeof cols === 'number' && cols > 0 ? cols : undefined;
};
// The selection the app puts at the program's cursor shows up a moment later;
// one left from before reads unchanged until then.
const cursorCell = async (cx, term) => {
    const before = JSON.stringify(focused()?.selection);
    run('terminal.select', { terminal: term });
    for (let i = 0; i < 30 && JSON.stringify(focused()?.selection) === before; i++) {
        await cx.sleep(10);
    }
    return focused()?.selection?.start;
};
export class CopyMode {
    state;
    sync;
    cols = 0;
    // The program's cursor row on entry: it lines the core's text up with the
    // app's rows (see text()).
    cursorRow = 0;
    // Keys act in order; a word motion or a search reads the terminal first.
    chain;
    ready;
    query = '';
    dir = 1;
    typing;
    note = '';
    copied = false;
    term;
    exit;
    constructor(term, exit) {
        this.term = term;
        this.exit = exit;
        this.chain = new Promise((resolve) => {
            this.ready = resolve;
        });
    }
    // The app held the end back (a right past a line's text): the cursor is
    // where it stopped. A line span's end is always reachable.
    reconcile(end) {
        const s = this.state;
        if (s && s.mode !== 'line') {
            this.state = {
                ...s,
                cursor: end,
            };
        }
    }
    grid() {
        const scroll = panes().find((p) => p.terminal === this.term)?.scroll;
        if (!scroll) {
            throw new Error(`no scroll for ${this.term}`);
        }
        return {
            rows: scroll.total,
            cols: this.cols,
            page: scroll.len,
        };
    }
    show() {
        if (this.state) {
            this.sync?.want(span(this.state, this.grid()));
        }
    }
    act(action) {
        const previous = this.chain;
        this.chain = (async () => {
            await previous;
            try {
                if (!this.state) {
                    return;
                }
                this.state = await action(this.state);
                this.show();
            }
            catch (error) {
                console.log('tui copy:', error);
            }
        })();
    }
    halfPage() {
        return Math.max(1, Math.floor(this.grid().page / 2));
    }
    move(s, direction, times = 1) {
        return {
            ...s,
            cursor: step(s.cursor, direction, times, this.grid()),
        };
    }
    action(k) {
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
    reverse() {
        return this.dir > 0 ? -1 : 1;
    }
    leave() {
        run('terminal.clear_selection', { terminal: this.term });
        this.exit();
    }
    // Copies what the app shows, so wait for it to catch up with the keys.
    async yank(s) {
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
        this.copied = true;
        this.leave();
        return s;
    }
    async textMotion(s, kind) {
        return goTo(s, await this.onText(s.cursor, (lines, at) => motion(lines, at, kind)));
    }
    async search(s, dir) {
        const { query } = this;
        if (!query) {
            return s;
        }
        const hit = await this.onText(s.cursor, (lines, at) => find(lines, at, query, dir));
        this.note = hit ? '' : `not found: ${query}`;
        return goTo(s, hit);
    }
    typeQuery(e, k, typing) {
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
    async text() {
        const r = await exec('hc', ['read', this.term, '--lines', '100000']);
        if (r.code !== 0) {
            return {
                lines: [],
                offset: 0,
            };
        }
        const lines = r.stdout.split('\n');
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
    async onText(at, fn) {
        const { lines, offset } = await this.text();
        const hit = fn(lines, {
            row: at.row - offset,
            col: at.col,
        });
        return (hit && {
            row: hit.row + offset,
            col: hit.col,
        });
    }
    statusLeft(t) {
        const { typing } = this;
        if (typing) {
            return h_flex()
                .child(div()
                .text_color(t.accent)
                .child(typing.dir > 0 ? '/' : '?'))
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
    status(t) {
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
            .when(Boolean(this.query) && !this.typing, (el) => el.child(div()
            .text_color(t.dim)
            .child(`${this.dir > 0 ? '/' : '?'}${this.query}`)))
            .when(Boolean(at), (el) => el.child(div()
            .text_color(t.muted)
            .child(at ? cellText(at) : '')));
    }
    start(cx) {
        cx.spawn(async (cx) => {
            const [cols, at] = await Promise.all([terminalCols(this.term), cursorCell(cx, this.term)]);
            if (!cols || !at) {
                console.log('tui copy: no terminal size or cursor', this.term);
                this.leave();
                return;
            }
            this.cols = cols;
            this.cursorRow = at.row;
            this.state = {
                mode: 'normal',
                anchor: at,
                cursor: at,
            };
            const sync = new SelectionSync(this.term, cols);
            this.sync = sync;
            this.show();
            this.ready?.();
            await sync.run(cx, () => {
                cx.notify();
            }, (actual) => {
                this.reconcile(actual.end);
            });
        });
    }
    // The app closes a popup on Esc without asking the mod: leave no selection
    // behind unless it was copied.
    onClosed() {
        if (!this.copied) {
            run('terminal.clear_selection', { terminal: this.term });
        }
    }
    key(e, k) {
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
    body(t) {
        return v_flex().child(hintLine(t, HINTS)).child(this.status(t));
    }
}
const goTo = (s, to) => to
    ? {
        ...s,
        cursor: to,
    }
    : s;
