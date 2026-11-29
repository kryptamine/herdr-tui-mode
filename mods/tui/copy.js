// Copy mode: the app's terminal selection driven from the keyboard, vim-style.
import { h_flex, v_flex } from 'gpui-base';
import { exec, focused, notify, panes, run } from 'herdr';
import { div } from 'gpui-kit';
import { hintLine } from "./hint.js";
import { halfPage } from "./actions.js";
import {} from "./colors.js";
import { DIRECTIONS, find, isMotion, lineSpan, motion, step, walk, } from "./logic.js";
// Keys moved by the app's own selection commands.
const ADJUST = {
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
const now = (work) => () => {
    work();
    return Promise.resolve();
};
const selection = () => focused()?.selection ?? undefined;
const cursor = () => selection()?.end;
const cellText = (c) => `L${String(c.row + 1)}:C${String(c.col + 1)}`;
// V-line keeps whole lines, so a move along a line changes nothing.
const ALONG_LINE = new Set(['left', 'right', 'line_start', 'line_end']);
const same = (a, b) => a.row === b.row && a.col === b.col;
// The terminal's width, which the app doesn't tell a mod.
const terminalCols = async (term) => {
    const r = await exec('hc', ['get', term, '--json']);
    if (r.code !== 0)
        return undefined;
    const { cols } = JSON.parse(r.stdout);
    return cols;
};
const snapshot = () => JSON.stringify(selection());
const adjustStep = (direction) => [
    'terminal.adjust_selection',
    {
        direction,
    },
];
export class CopyMode {
    selecting = false;
    line = false;
    query = '';
    dir = 1;
    typing;
    note = '';
    copied = false;
    cursorRow;
    // V's anchor row, and its line's last cell: the start when going up.
    lineAnchor;
    cols;
    jobs = [];
    wake;
    term;
    exit;
    constructor(term, exit) {
        this.term = term;
        this.exit = exit;
    }
    async nextJob(cx) {
        if (this.jobs.length === 0)
            await new Promise((resolve) => {
                this.wake = resolve;
            });
        const entry = this.jobs.shift();
        try {
            if (entry && 'job' in entry)
                await entry.job(cx);
            else if (entry)
                await this.move(cx, entry.move, entry.times);
        }
        catch (error) {
            console.log('tui copy:', error);
        }
    }
    enqueue(entry) {
        const last = this.jobs.at(-1);
        if (last && 'move' in entry && 'move' in last && last.move === entry.move)
            last.times += entry.times;
        else
            this.jobs.push(entry);
        this.wake?.();
        this.wake = undefined;
    }
    handler(k) {
        const job = this.jobHandler(k);
        if (job)
            return {
                job,
            };
        if (k === 'ctrl-u' || k === 'ctrl-d')
            return {
                move: k === 'ctrl-u' ? 'up' : 'down',
                times: halfPage(this.term),
            };
        const direction = ADJUST[k];
        if (!direction)
            return undefined;
        return {
            move: direction,
            times: 1,
        };
    }
    jobHandler(k) {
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
            case 'n':
            case 'N': {
                return (cx) => this.search(cx, k === 'n' ? this.dir : this.reverse());
            }
        }
        if (isMotion(k))
            return (cx) => this.textMotion(cx, k);
        return undefined;
    }
    reverse() {
        return this.dir > 0 ? -1 : 1;
    }
    leave() {
        run('terminal.clear_selection', { terminal: this.term });
        this.exit();
    }
    yank() {
        const s = selection();
        if (s && this.selecting) {
            run('terminal.copy');
            const lines = Math.abs(s.end.row - s.start.row) + 1;
            notify({
                title: 'Copied to clipboard',
                body: lines === 1 ? '1 line' : `${String(lines)} lines`,
                level: 'success',
            });
        }
        this.copied = true;
        this.leave();
    }
    async escape(cx) {
        if (!this.selecting) {
            this.leave();
            return;
        }
        this.selecting = false;
        this.line = false;
        await this.collapse(cx);
    }
    // v in V-line goes charwise, keeping the selection.
    async toggle(cx) {
        if (this.line) {
            this.line = false;
            return;
        }
        this.selecting = !this.selecting;
        if (!this.selecting)
            await this.collapse(cx);
    }
    async lines(cx) {
        const now = selection();
        if (!now)
            return;
        if (this.line) {
            this.line = false;
            this.selecting = false;
            await this.collapse(cx);
            return;
        }
        const row = this.selecting ? now.start.row : now.end.row;
        await this.apply(cx, [
            [
                'terminal.select',
                {
                    at: {
                        row,
                        col: 0,
                    },
                },
            ],
            adjustStep('line_end'),
        ]);
        this.lineAnchor = {
            row,
            col: cursor()?.col ?? 0,
        };
        this.selecting = true;
        this.line = true;
        if (now.end.row !== row)
            await this.reline(cx, now.end.row);
    }
    // Redraw V-line's span from its anchor to `row`.
    async reline(cx, row) {
        const anchor = this.lineAnchor;
        if (!anchor)
            return;
        const { at, steps } = lineSpan(anchor, row);
        const s = selection();
        // Still on the anchor's side: only the end moves, nothing flashes.
        if (s && same(s.start, at)) {
            const col = row >= anchor.row ? anchor.col : 0;
            if (s.end.row === row && s.end.col === col)
                return;
            await this.adjust(cx, [
                ...walk(s.end, {
                    row,
                    col: s.end.col,
                }),
                steps.at(-1) ?? 'line_end',
            ]);
            return;
        }
        await this.apply(cx, [
            [
                'terminal.select',
                {
                    at,
                },
            ],
            ...steps.map((d) => adjustStep(d)),
        ]);
    }
    async textMotion(cx, kind) {
        const to = await this.onText((lines, at) => motion(lines, at, kind));
        if (to)
            await this.goTo(cx, to);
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
            this.enqueue({
                job: (cx) => this.search(cx, this.dir),
            });
            return;
        }
        if (k === 'backspace') {
            typing.text = typing.text.slice(0, -1);
            return;
        }
        if (e.key_char && !e.modifiers.control && !e.modifiers.platform)
            typing.text += e.key_char;
    }
    // The app applies a burst of commands in order and reports the selection
    // ~10-20ms later: wait until it changed (or give up: a move at an edge
    // changes nothing), then until it holds still.
    async apply(cx, steps) {
        if (steps.length === 0)
            return;
        const before = snapshot();
        for (const [command, args] of steps)
            run(command, {
                terminal: this.term,
                ...args,
            });
        for (let i = 0; i < 20 && snapshot() === before; i++)
            await cx.sleep(10);
        let last = snapshot();
        for (let i = 0; i < 10; i++) {
            await cx.sleep(10);
            const current = snapshot();
            if (current === last)
                return;
            last = current;
        }
    }
    // Wait (briefly) until the selection's end reads as `target`.
    async reached(cx, target) {
        const there = () => {
            const c = cursor();
            return c?.row === target.row && c.col === target.col;
        };
        for (let i = 0; i < 30 && !there(); i++)
            await cx.sleep(10);
        return there();
    }
    async adjust(cx, directions) {
        await this.apply(cx, directions.map((d) => adjustStep(d)));
    }
    // Without a selection, moving the end also moves the anchor: collapse onto it.
    async collapse(cx) {
        const s = selection();
        if (!s || (s.start.row === s.end.row && s.start.col === s.end.col))
            return;
        await this.apply(cx, [
            [
                'terminal.select',
                {
                    at: s.end,
                },
            ],
        ]);
    }
    // After the end moved: keep V-line whole, or drag the anchor along.
    async follow(cx) {
        const at = cursor();
        if (at && this.line)
            await this.reline(cx, at.row);
        else if (!this.selecting)
            await this.collapse(cx);
    }
    grid() {
        const scroll = panes().find((p) => p.terminal === this.term)?.scroll;
        if (!scroll || !this.cols)
            return undefined;
        return {
            rows: scroll.total,
            cols: this.cols,
            page: scroll.len,
        };
    }
    // One select straight to the cell: the selection never shows a step between.
    async jump(cx, target) {
        const at = cursor();
        if (at && same(at, target))
            return;
        run('terminal.select', {
            terminal: this.term,
            at: target,
        });
        await this.reached(cx, target);
    }
    async move(cx, direction, times) {
        if (this.line && ALONG_LINE.has(direction))
            return;
        const at = cursor();
        const grid = this.grid();
        const target = at && grid && !this.selecting ? step(at, direction, times, grid) : undefined;
        if (target) {
            await this.jump(cx, target);
            return;
        }
        const before = snapshot();
        await this.adjust(cx, Array.from({ length: times }, () => direction));
        if (snapshot() !== before)
            await this.follow(cx);
    }
    // Put the cursor on a cell: jump without a selection, walk the end with one.
    async goTo(cx, target) {
        if (!this.selecting) {
            await this.jump(cx, target);
            return;
        }
        // A second walk from where the first stopped, for a line it wrapped over.
        for (let i = 0; i < 2; i++) {
            const at = cursor();
            if (!at)
                return;
            await this.adjust(cx, walk(at, target));
            if (await this.reached(cx, target))
                break;
        }
        if (this.line)
            await this.reline(cx, target.row);
    }
    // The terminal's history and screen, one string per row, and what to add to
    // a line's index to get the app's row. See AGENTS.local.md on why rows are
    // lined up at the cursor; on the alternate screen they match as they are.
    async text() {
        const r = await exec('hc', ['read', this.term, '--lines', '100000']);
        if (r.code !== 0)
            return {
                lines: [],
                offset: 0,
            };
        const lines = r.stdout.split('\n');
        while (lines.length > 1 && !lines.at(-1)?.trim())
            lines.pop();
        const history = panes().find((p) => p.terminal === this.term)?.scroll;
        const row = this.cursorRow;
        return {
            lines,
            offset: history && row !== undefined ? row - (lines.length - 1) : 0,
        };
    }
    // A motion or search over the text, from and to app cells.
    async onText(fn) {
        const at = cursor();
        if (!at)
            return undefined;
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
    async search(cx, dir) {
        const { query } = this;
        if (!query)
            return;
        const hit = await this.onText((lines, at) => find(lines, at, query, dir));
        this.note = hit ? '' : `not found: ${query}`;
        if (hit)
            await this.goTo(cx, hit);
    }
    modeName() {
        if (this.line)
            return '-- V-LINE --';
        return this.selecting ? '-- VISUAL --' : '';
    }
    statusLeft(t) {
        const { typing } = this;
        if (typing)
            return h_flex()
                .child(div()
                .text_color(t.accent)
                .child(typing.dir > 0 ? '/' : '?'))
                .child(div().text_color(t.foreground).child(typing.text))
                .child(div().w(7).h(15).bg(t.accent));
        if (this.note)
            return div().text_color(t.blocked).child(this.note);
        return div().text_color(t.accent).font_bold().child(this.modeName());
    }
    // Vim's last line: the mode or the query being typed, and where the cursor is.
    status(t) {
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
            .when(Boolean(this.query) && !this.typing, (el) => el.child(div()
            .text_color(t.dim)
            .child(`${this.dir > 0 ? '/' : '?'}${this.query}`)))
            .when(Boolean(at), (el) => el.child(div()
            .text_color(t.muted)
            .child(at ? cellText(at) : '')));
    }
    // Keys run one after another in a task of their own: each waits for the
    // selection it changed before the next one reads it.
    start(cx) {
        cx.spawn(async (cx) => {
            for (;;) {
                await this.nextJob(cx);
                cx.notify();
            }
        });
        // A one-cell selection at the program's cursor is copy mode's cursor; its
        // row lines the core's text up with the app's rows (see text()).
        this.enqueue({
            job: async (cx) => {
                await this.apply(cx, [['terminal.select', {}]]);
                this.cursorRow = selection()?.start.row;
                this.cols = await terminalCols(this.term);
            },
        });
    }
    // The app closes a popup on Esc without asking the mod: leave no selection
    // behind unless it was copied.
    onClosed() {
        if (!this.copied)
            run('terminal.clear_selection', { terminal: this.term });
    }
    key(e, k) {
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
        const entry = this.handler(k);
        if (!entry)
            return;
        this.note = '';
        this.enqueue(entry);
    }
    body(t) {
        return v_flex().child(hintLine(t, HINTS)).child(this.status(t));
    }
}
