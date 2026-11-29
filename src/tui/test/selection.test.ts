import { test } from 'node:test';
import assert from 'node:assert/strict';

import { lineSpan, step, walk, type Cell } from '../logic.ts';

const at = (row: number, col: number): Cell => ({
  row,
  col,
});

// Rows go first: a right past a short line's text would be held back.
test('walk moves rows before columns', () => {
  assert.deepEqual(walk(at(5, 2), at(3, 4)), ['up', 'up', 'right', 'right']);
  assert.deepEqual(walk(at(1, 4), at(2, 1)), ['down', 'left', 'left', 'left']);
});

test('walk to the same cell is no step', () => {
  assert.deepEqual(walk(at(2, 2), at(2, 2)), []);
});

test('lineSpan down starts at the anchor line start and ends at a line end', () => {
  assert.deepEqual(lineSpan(at(3, 40), 5), {
    at: at(3, 0),
    steps: ['down', 'down', 'line_end'],
  });

  assert.deepEqual(lineSpan(at(3, 40), 3), {
    at: at(3, 0),
    steps: ['line_end'],
  });
});

// Upward, the anchor must be its line's last cell, or that line is cut short.
test('lineSpan up starts at the anchor line end and ends at a line start', () => {
  assert.deepEqual(lineSpan(at(3, 40), 1), {
    at: at(3, 40),
    steps: ['up', 'up', 'line_start'],
  });
});

const grid = {
  rows: 10,
  cols: 20,
  page: 4,
};

test('step moves by the count and stays on the grid', () => {
  assert.deepEqual(step(at(5, 5), 'down', 3, grid), at(8, 5));
  assert.deepEqual(step(at(5, 5), 'down', 9, grid), at(9, 5));
  assert.deepEqual(step(at(5, 1), 'left', 3, grid), at(5, 0));
  assert.deepEqual(step(at(5, 18), 'right', 3, grid), at(5, 19));
  assert.deepEqual(step(at(5, 5), 'page_up', 1, grid), at(1, 5));
});

// The app's line_end goes to the last column, not the text's end.
test('step to a line end is the last column', () => {
  assert.deepEqual(step(at(2, 3), 'line_end', 1, grid), at(2, 19));
  assert.deepEqual(step(at(2, 3), 'line_start', 1, grid), at(2, 0));
});

test('step leaves home and end to the app', () => {
  assert.equal(step(at(2, 3), 'home', 1, grid), undefined);
  assert.equal(step(at(2, 3), 'end', 1, grid), undefined);
});
