import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  colAt,
  indexAt,
  rowText,
  rowWidth,
  span,
  step,
  toggleMode,
  type Cell,
  type CopyState,
  type RowCell,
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

const cells = (...texts: string[]): RowCell[] =>
  texts.map((text) => ({
    text,
    wide: false,
  }));

test('rowText drops trailing blanks and ends one column past the text', () => {
  const row = rowText(cells('a', '', 'b', '', ''));
  assert.equal(row.text, 'a b');
  assert.deepEqual(row.cols, [0, 1, 2, 3]);
});

// A wide cell covers two columns with no spacer cell, so a column after it
// is not its code point's index.
test('rowText puts what follows a wide cell two columns on', () => {
  const row = rowText([
    {
      text: '日',
      wide: true,
    },
    ...cells('x'),
  ]);

  assert.equal(row.text, '日x');
  assert.deepEqual(row.cols, [0, 2, 3]);
  assert.equal(
    rowWidth([
      {
        text: '日',
        wide: true,
      },
      ...cells('x'),
    ]),
    3,
  );
});

test('indexAt and colAt convert between columns and code points', () => {
  const row = rowText([
    {
      text: '日',
      wide: true,
    },
    ...cells('x'),
  ]);

  assert.equal(indexAt(row, 2), 1);
  assert.equal(indexAt(row, 1), 1);
  assert.equal(indexAt(row, 9), 2);
  assert.equal(colAt(row, 1), 2);
  assert.equal(colAt(row, 9), 3);
});
