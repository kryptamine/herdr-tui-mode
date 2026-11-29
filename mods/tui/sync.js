// Brings the app's terminal selection to the span copy mode wants, one batch
// of commands at a time; spans asked for meanwhile collapse into the latest.
import { focused, panes, run } from 'herdr';
import {} from 'gpui-kit';
import { path, sameCell, sameSpan, scrollBy } from "./logic.js";
// The app reports a batch's selection ~10-20ms after it; past this, the end
// was held back (a right past a line's text) and the app's span stands.
const LAND_MS = 200;
const POLL_MS = 10;
const shown = () => focused()?.selection ?? undefined;
export class SelectionSync {
    target;
    wake;
    idle = [];
    term;
    cols;
    constructor(term, cols) {
        this.term = term;
        this.cols = cols;
    }
    poke() {
        this.wake?.();
        this.wake = undefined;
    }
    // Only the end moves while the start holds: a reselect would flash.
    send(now, target) {
        const keep = now && sameCell(now.start, target.start);
        if (!keep) {
            run('terminal.select', {
                terminal: this.term,
                at: target.start,
            });
        }
        const steps = path(keep ? now.end : target.start, target.end, this.cols);
        for (const direction of steps) {
            this.adjust(direction);
        }
    }
    adjust(direction) {
        run('terminal.adjust_selection', {
            terminal: this.term,
            direction,
        });
    }
    async land(cx, target) {
        for (let t = 0; t < LAND_MS; t += POLL_MS) {
            const now = shown();
            if (now && sameSpan(now, target)) {
                return true;
            }
            await cx.sleep(POLL_MS);
        }
        return false;
    }
    // An adjust keeps its end in view, a select doesn't: scroll after one.
    reveal(row) {
        const scroll = panes().find((p) => p.terminal === this.term)?.scroll;
        if (!scroll) {
            return;
        }
        const lines = scrollBy(row, scroll.offset, scroll.len);
        if (lines) {
            run('terminal.scroll', {
                terminal: this.term,
                lines,
            });
        }
    }
    want(target) {
        this.target = target;
        this.poke();
    }
    // Resolves once the app shows the latest span asked for.
    settled() {
        const done = new Promise((resolve) => {
            this.idle.push(resolve);
        });
        this.poke();
        return done;
    }
    // `landed` runs after each wake or batch; `missed` gets the app's span when
    // a batch fell short of the target.
    async run(cx, landed, missed) {
        for (;;) {
            const { target } = this;
            const now = shown();
            if (!target || (now && sameSpan(now, target))) {
                for (const resolve of this.idle.splice(0)) {
                    resolve();
                }
                await new Promise((resolve) => {
                    this.wake = resolve;
                });
                landed();
                continue;
            }
            this.send(now, target);
            const reached = await this.land(cx, target);
            const actual = shown();
            if (reached) {
                this.reveal(target.end.row);
            }
            // Taking the app's span as the target stops a retry of what can't land.
            else if (actual && this.target === target) {
                this.target = actual;
                missed(actual);
            }
            landed();
        }
    }
}
