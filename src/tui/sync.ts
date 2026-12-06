// Draws copy mode's span as the terminal's selection: one select a span, and
// a wait for the app to show it.

import { type AsyncContext } from 'gpui-kit';
import { focused, run, terminals } from 'herdr';

import { sameSpan, type Cell, type Span } from './logic.ts';

// The app reports a select's selection ~10-20ms after it.
const LAND_MS = 200;
// The selection at the program's cursor shows up within this.
const CURSOR_MS = 300;
const POLL_MS = 10;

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
  done: (s: Span | undefined) => boolean,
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

// Puts a selection at the program's cursor and gives its cell. A selection
// left from before reads unchanged until the new one shows up.
export const selectAtCursor = async (cx: AsyncContext, term: string): Promise<Cell | undefined> => {
  const before = shownIn(term);
  run('terminal.select', { terminal: term });
  const now = await waitFor(cx, term, (s) => !same(s, before), CURSOR_MS);
  return now?.start;
};

// The view follows the moving end of a select with `to`.
export const select = (term: string, target: Span): void => {
  run('terminal.select', {
    terminal: term,
    at: target.start,
    to: target.end,
  });
};

// Resolves once the app shows `target`, or gives up after LAND_MS.
export const shown = async (cx: AsyncContext, term: string, target: Span): Promise<void> => {
  await waitFor(cx, term, (s) => same(s, target), LAND_MS);
};
