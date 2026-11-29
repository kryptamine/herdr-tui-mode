import { test } from 'node:test';
import assert from 'node:assert/strict';

import { motion, type Cell } from '../logic.ts';

const at = (row: number, col: number): Cell => ({
  row,
  col,
});

test('w goes to the next word start on the same line', () => {
  assert.deepEqual(motion(['foo bar'], at(0, 0), 'w'), at(0, 4));
});

test('w stops at punctuation, W skips it', () => {
  assert.deepEqual(motion(['foo.bar baz'], at(0, 0), 'w'), at(0, 3));
  assert.deepEqual(motion(['foo.bar baz'], at(0, 0), 'W'), at(0, 8));
});

test("w crosses to the next line's first word", () => {
  assert.deepEqual(motion(['foo', '  bar'], at(0, 1), 'w'), at(1, 2));
});

test('e goes to the end of this or the next word', () => {
  assert.deepEqual(motion(['foo bar'], at(0, 0), 'e'), at(0, 2));
  assert.deepEqual(motion(['foo bar'], at(0, 2), 'e'), at(0, 6));
  assert.deepEqual(motion(['a.b c'], at(0, 0), 'E'), at(0, 2));
});

test('b goes back to the word start, across lines', () => {
  assert.deepEqual(motion(['foo bar'], at(0, 5), 'b'), at(0, 4));
  assert.deepEqual(motion(['foo bar'], at(0, 4), 'b'), at(0, 0));
  assert.deepEqual(motion(['foo bar', 'baz'], at(1, 0), 'b'), at(0, 4));
  assert.deepEqual(motion(['x a.b'], at(0, 4), 'B'), at(0, 2));
});

test('cyrillic counts as word characters', () => {
  assert.deepEqual(motion(['привет мир'], at(0, 0), 'w'), at(0, 7));
});

test('motions stay put at the edges', () => {
  assert.deepEqual(motion(['foo'], at(0, 0), 'b'), at(0, 0));
  assert.deepEqual(motion(['foo'], at(0, 2), 'w'), at(0, 3));
});

test('} and { jump to blank lines between paragraphs', () => {
  const text = ['a', 'b', '', 'c', 'd', '', 'e'];
  assert.deepEqual(motion(text, at(0, 0), '}'), at(2, 0));
  assert.deepEqual(motion(text, at(2, 0), '}'), at(5, 0));
  assert.deepEqual(motion(text, at(5, 0), '}'), at(6, 0));
  assert.deepEqual(motion(text, at(4, 1), '{'), at(2, 0));
  assert.deepEqual(motion(text, at(1, 0), '{'), at(0, 0));
});
