import { test } from 'node:test';
import assert from 'node:assert/strict';

import { keyName, PREFIX_GROUPS, prefixAction, type KeyPress } from '../logic.ts';

type Mods = Partial<NonNullable<KeyPress['modifiers']>>;

const ev = (key: string, mods: Mods = {}, key_char?: string, keystroke?: string): KeyPress => ({
  key,
  key_char,
  keystroke: keystroke ?? key,
  modifiers: {
    shift: false,
    control: false,
    alt: false,
    platform: false,
    ...mods,
  },
});

const press = (...args: Parameters<typeof ev>): ReturnType<typeof prefixAction> =>
  prefixAction(keyName(ev(...args)));

test('prefix c opens a new tab', () => {
  assert.deepEqual(press('c', {}, 'c'), { run: ['tab.new', {}] });
});

test('shifted letters arrive as uppercase: T renames the tab', () => {
  assert.deepEqual(press('t', { shift: true }, 'T', 'shift-t'), {
    run: ['tab.rename', {}],
  });
});

test('shift without key_char still uppercases', () => {
  assert.deepEqual(press('x', { shift: true }, undefined, 'shift-x'), {
    run: ['tab.close', {}],
  });
});

test('digits select that tab', () => {
  assert.deepEqual(press('3', {}, '3'), { run: ['tab.select', { index: 3 }] });
});

test('tab and shift-tab cycle panes', () => {
  assert.deepEqual(press('tab'), {
    special: 'cycle',
    by: 1,
  });

  assert.deepEqual(press('tab', { shift: true }, undefined, 'shift-tab'), {
    special: 'cycle',
    by: -1,
  });
});

test('splits, swaps and modes', () => {
  assert.deepEqual(prefixAction('-'), { run: ['pane.split', { direction: 'down' }] });
  assert.deepEqual(prefixAction('v'), { run: ['pane.split', { direction: 'right' }] });
  assert.deepEqual(prefixAction('K'), { run: ['pane.swap', { direction: 'up' }] });
  assert.deepEqual(prefixAction('r'), { mode: 'resize' });
  assert.deepEqual(prefixAction('['), { mode: 'copy' });
});

test('unknown keys, escape and the skipped q/R close', () => {
  for (const k of ['escape', 'y', 'q', 'R', 'ctrl-x']) {
    assert.deepEqual(prefixAction(k), { close: true });
  }
});

test('ctrl chords keep their keystroke', () => {
  assert.equal(keyName(ev('u', { control: true }, 'u', 'ctrl-u')), 'ctrl-u');
  assert.equal(keyName(ev('space', {}, ' ', 'space')), 'space');
});

// The hint lays each group out as a column; a ninth row would push the card
// past the status bar.
test('every hint group fits in eight rows', () => {
  for (const g of PREFIX_GROUPS) {
    assert.ok(g.keys.length <= 8, g.name);
  }
});
