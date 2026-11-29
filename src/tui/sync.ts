// Brings the app's terminal selection to the span copy mode wants, one batch
// of commands at a time; spans asked for meanwhile collapse into the latest.

import { focused, panes, run } from 'herdr';
import { type AsyncContext } from 'gpui-kit';

import { path, sameCell, sameSpan, scrollBy, type Direction, type Span } from './logic.ts';

// The app reports a batch's selection ~10-20ms after it; past this, the end
// was held back (a right past a line's text) and the app's span stands.
const LAND_MS = 200;
const POLL_MS = 10;

const shown = (): Span | undefined => focused()?.selection ?? undefined;

export class SelectionSync {
  private target: Span | undefined;
  private wake: (() => void) | undefined;
  private idle: (() => void)[] = [];
  private readonly term: string;
  private readonly cols: number;

  constructor(term: string, cols: number) {
    this.term = term;
    this.cols = cols;
  }

  private poke(): void {
    this.wake?.();
    this.wake = undefined;
  }

  // Only the end moves while the start holds: a reselect would flash.
  private send(now: Span | undefined, target: Span): void {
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

  private adjust(direction: Direction): void {
    run('terminal.adjust_selection', {
      terminal: this.term,
      direction,
    });
  }

  private async land(cx: AsyncContext, target: Span): Promise<boolean> {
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
  private reveal(row: number): void {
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

  want(target: Span): void {
    this.target = target;
    this.poke();
  }

  // Resolves once the app shows the latest span asked for.
  settled(): Promise<void> {
    const done = new Promise<void>((resolve) => {
      this.idle.push(resolve);
    });

    this.poke();
    return done;
  }

  // `landed` runs after each wake or batch; `missed` gets the app's span when
  // a batch fell short of the target.
  async run(cx: AsyncContext, landed: () => void, missed: (actual: Span) => void): Promise<void> {
    for (;;) {
      const { target } = this;
      const now = shown();
      if (!target || (now && sameSpan(now, target))) {
        for (const resolve of this.idle.splice(0)) {
          resolve();
        }

        await new Promise<void>((resolve) => {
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
