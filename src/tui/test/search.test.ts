import { test } from 'node:test';
import assert from 'node:assert/strict';

import { find, type Cell } from '../logic.ts';

const at = (row: number, col: number): Cell => ({
  row,
  col,
});

const text = ['error one', 'ok', 'ERROR two', 'error three'];

test('forward search finds the next match after the cursor', () => {
  assert.deepEqual(find(text, at(0, 0), 'error', 1), at(2, 0));
});

test('backward search finds the previous match', () => {
  assert.deepEqual(find(text, at(3, 0), 'error', -1), at(2, 0));
});

test('search wraps around', () => {
  assert.deepEqual(find(text, at(3, 0), 'error', 1), at(0, 0));
  assert.deepEqual(find(text, at(0, 0), 'error', -1), at(3, 0));
});

test('an uppercase query is case-sensitive', () => {
  assert.deepEqual(find(text, at(0, 0), 'ERROR', 1), at(2, 0));
  assert.deepEqual(find(text, at(2, 0), 'ERROR', 1), at(2, 0));
});

test('no match gives nothing', () => {
  assert.equal(find(text, at(0, 0), 'nope', 1), undefined);
  assert.equal(find(text, at(0, 0), '', 1), undefined);
});

test('columns count characters, not UTF-16 units', () => {
  assert.deepEqual(find(['😀 мир'], at(0, 0), 'мир', 1), at(0, 2));
});
