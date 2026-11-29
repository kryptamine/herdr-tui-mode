// Brings the app's terminal selection to the span copy mode wants, one batch
// of commands at a time; spans asked for meanwhile collapse into the latest.

import { type AsyncContext } from 'gpui-kit';
import { focused, panes, run, terminals } from 'herdr';

import {
  detour,
  path,
  sameCell,
  sameSpan,
  scrollBy,
  type Cell,
  type Direction,
  type Span,
} from './logic.ts';

// The app reports a batch's selection ~10-20ms after it; past this, the end
// went elsewhere (see detour()) and the app's span stands.
const LAND_MS = 200;
// The selection at the program's cursor shows up within this.
const CURSOR_MS = 300;
const POLL_MS = 10;
const STILL_MS = 30;

type Check = (s: Span | undefined) => boolean;

const same = (a: Span | undefined, b: Span | undefined): boolean =>
  a && b ? sameSpan(a, b) : a === b;

// The terminal's own selection, not the focused one's.
const shownIn = (term: string): Span | undefined => {
  const own = terminals().find((t) => t.address === term);
  if (own) {
    return own.selection ?? undefined;
  }

  const f = focused();
  return f?.terminal === term ? (f.selection ?? undefined) : undefined;
};

// Reads `term`'s selection until `done` holds or `ms` pass, and gives the last.
const waitFor = async (
  cx: AsyncContext,
  term: string,
  done: Check,
  ms: number,
): Promise<Span | undefined> => {
  for (let t = 0; ; t += POLL_MS) {
    const now = shownIn(term);
    if (done(now) || t >= ms) {
      return now;
    }

    await cx.sleep(POLL_MS);
  }
};

// A detour's end often stops short of its target: once the span has left
// `from` and held for STILL_MS, it is final.
const restsAwayFrom = (from: Span): Check => {
  let last: Span | undefined = from;
  let still = 0;
  return (s) => {
    still = same(s, last) ? still + POLL_MS : 0;
    last = s;
    return !same(s, from) && still >= STILL_MS;
  };
};

// Puts a selection at the program's cursor and gives its cell. A selection
// left from before reads unchanged until the new one shows up.
export const selectAtCursor = async (cx: AsyncContext, term: string): Promise<Cell | undefined> => {
  const before = shownIn(term);
  run('terminal.select', { terminal: term });
  const now = await waitFor(cx, term, (s) => !same(s, before), CURSOR_MS);
  return now?.start;
};

export class SelectionSync {
  private target: Span | undefined;
  private wake: (() => void) | undefined;
  private idle: (() => void)[] = [];
  private stopped = false;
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

  // Sends the batch, then walks back a detour the app took on the way; gives
  // the span the app ends up showing.
  private async reach(
    cx: AsyncContext,
    now: Span | undefined,
    target: Span,
  ): Promise<Span | undefined> {
    this.send(now, target);
    const shown = await waitFor(cx, this.term, (s) => same(s, target), LAND_MS);
    if (!shown || same(shown, target) || this.target !== target || this.stopped) {
      return shown;
    }

    const back = detour(shown.end, target.end);
    if (back.length === 0) {
      return shown;
    }

    for (const direction of back) {
      this.adjust(direction);
    }

    const rests = restsAwayFrom(shown);
    return waitFor(cx, this.term, (s) => same(s, target) || rests(s), LAND_MS);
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
    if (this.stopped) {
      return;
    }

    this.target = target;
    this.poke();
  }

  // Once the selection is cleared, a later batch would reselect it, and its
  // adjusts fail for want of one.
  stop(): void {
    this.stopped = true;
    this.target = undefined;
    for (const resolve of this.idle.splice(0)) {
      resolve();
    }

    this.poke();
  }

  // Resolves once the app shows the latest span asked for.
  settled(): Promise<void> {
    if (this.stopped) {
      return Promise.resolve();
    }

    const done = new Promise<void>((resolve) => {
      this.idle.push(resolve);
    });

    this.poke();
    return done;
  }

  // `landed` runs after each wake or batch; `missed` gets the app's span when
  // a batch fell short of the target.
  async run(cx: AsyncContext, landed: () => void, missed: (actual: Span) => void): Promise<void> {
    while (!this.stopped) {
      const { target } = this;
      const now = shownIn(this.term);
      if (!target || same(now, target)) {
        for (const resolve of this.idle.splice(0)) {
          resolve();
        }

        await new Promise<void>((resolve) => {
          this.wake = resolve;
        });

        landed();
        continue;
      }

      const shown = await this.reach(cx, now, target);
      if (same(shown, target)) {
        this.reveal(target.end.row);
      }
      // Taking the app's span as the target stops a retry of what can't land.
      else if (shown && this.target === target) {
        this.target = shown;
        missed(shown);
      }

      landed();
    }
  }
}
