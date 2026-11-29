import { test } from 'node:test';
import assert from 'node:assert/strict';

import { lineSpan, walk, type Cell } from '../logic.ts';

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
