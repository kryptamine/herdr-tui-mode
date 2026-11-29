import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  detour,
  path,
  scrollBy,
  span,
  step,
  toggleMode,
  type Cell,
  type CopyState,
} from '../logic.ts';

const at = (row: number, col: number): Cell => ({
  row,
  col,
});

const grid = {
  rows: 10,
  cols: 20,
  page: 4,
};

const state = (mode: CopyState['mode'], anchor: Cell, cursor: Cell): CopyState => ({
  mode,
  anchor,
  cursor,
});

test('step moves by the count and stays on the grid', () => {
  assert.deepEqual(step(at(5, 5), 'down', 3, grid), at(8, 5));
  assert.deepEqual(step(at(5, 5), 'down', 9, grid), at(9, 5));
  assert.deepEqual(step(at(5, 1), 'left', 3, grid), at(5, 0));
  assert.deepEqual(step(at(5, 18), 'right', 3, grid), at(5, 19));
  assert.deepEqual(step(at(5, 5), 'page_up', 1, grid), at(1, 5));
  assert.deepEqual(step(at(5, 5), 'home', 1, grid), at(0, 0));
  assert.deepEqual(step(at(5, 5), 'end', 1, grid), at(9, 0));
});

// The app's line_end goes to the last column, not the text's end.
test('step to a line end is the last column', () => {
  assert.deepEqual(step(at(2, 3), 'line_end', 1, grid), at(2, 19));
  assert.deepEqual(step(at(2, 3), 'line_start', 1, grid), at(2, 0));
});

const a11 = at(1, 1);
const c34 = at(3, 4);

test('span is the cursor alone in normal mode, anchor to cursor in visual', () => {
  assert.deepEqual(span(state('normal', a11, c34), grid), {
    start: at(3, 4),
    end: at(3, 4),
  });

  assert.deepEqual(span(state('char', a11, c34), grid), {
    start: at(1, 1),
    end: at(3, 4),
  });
});

// Upward, the anchor's line must start at its last cell, or it is cut short.
test('a line span covers whole lines on either side of the anchor', () => {
  const anchor = at(3, 7);
  const below = state('line', anchor, at(5, 2));
  const above = state('line', anchor, at(1, 2));
  assert.deepEqual(span(below, grid), {
    start: at(3, 0),
    end: at(5, 19),
  });

  assert.deepEqual(span(above, grid), {
    start: at(3, 19),
    end: at(1, 0),
  });
});

test('v and V start at the cursor, switch keeping the anchor, and leave', () => {
  const normal = state('normal', at(0, 0), at(2, 2));
  const char = toggleMode(normal, 'char');
  assert.deepEqual(char, state('char', at(2, 2), at(2, 2)));
  const moved = {
    ...char,
    cursor: at(4, 1),
  };

  assert.deepEqual(toggleMode(moved, 'line'), state('line', at(2, 2), at(4, 1)));
  assert.equal(toggleMode(moved, 'char').mode, 'normal');
});

// Rows first: a right past a short line's text would be held back.
test('path walks rows, then columns', () => {
  assert.deepEqual(path(at(5, 2), at(3, 4), 20), ['up', 'up', 'right', 'right']);
  assert.deepEqual(path(at(1, 4), at(2, 1), 20), ['down', 'left', 'left', 'left']);
  assert.deepEqual(path(at(2, 2), at(2, 2), 20), []);
});

test('path reaches a line edge in one step', () => {
  assert.deepEqual(path(at(1, 4), at(2, 19), 20), ['down', 'line_end']);
  assert.deepEqual(path(at(1, 4), at(1, 0), 20), ['line_start']);
});

// A down onto a blank row lands a row further; up keeps the column.
test('detour climbs back from a skipped blank row', () => {
  assert.deepEqual(detour(at(2, 5), at(1, 5)), ['up']);
  assert.deepEqual(detour(at(4, 110), at(2, 110)), ['up', 'up']);
});

// A right past `short` wraps to the next row; a left from its start stops on
// the `t`, so the end stays on its line as vim's `l` does.
test('detour returns a wrapped right to the text end above', () => {
  assert.deepEqual(detour(at(3, 3), at(2, 8)), ['line_start', 'left']);
  assert.deepEqual(detour(at(4, 1), at(2, 8)), ['line_start', 'up', 'left']);
});

test('detour leaves an end that reached or stopped short of its row', () => {
  assert.deepEqual(detour(at(2, 4), at(2, 8)), []);
  assert.deepEqual(detour(at(2, 8), at(2, 8)), []);
  assert.deepEqual(detour(at(1, 0), at(2, 0)), []);
});

test('scrollBy brings a row into view, and leaves a shown one', () => {
  assert.equal(scrollBy(5, 10, 20), -5);
  assert.equal(scrollBy(35, 10, 20), 6);
  assert.equal(scrollBy(15, 10, 20), 0);
});
