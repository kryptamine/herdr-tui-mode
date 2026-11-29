import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

import { findNode, tabInsets, type LayoutNode } from '../logic.ts';

const tui = (): LayoutNode =>
  JSON.parse(
    readFileSync(new URL('../../../layouts/tui.json', import.meta.url), 'utf8'),
  ) as LayoutNode;

// The which-key hint spans the terminals: past the sidebar and its divider,
// above the status bar.
test('the tab block sits right of the sidebar and over the status bar', () => {
  assert.deepEqual(tabInsets(tui()), {
    right: 0,
    bottom: 28,
    left: 269,
  });
});

test('a hidden sidebar moves the left edge to the window', () => {
  const root = tui();
  const sidebar = findNode(root, 'sidebar');
  if (!sidebar) {
    throw new Error('tui.json lost its sidebar');
  }

  sidebar.hidden = true;
  assert.deepEqual(tabInsets(root), {
    right: 0,
    bottom: 28,
    left: 0,
  });
});

test('a weight-sized sibling on the way gives no insets', () => {
  const root: LayoutNode = {
    type: 'row',
    children: [{ size: {} }, { content: { tab: 'active' } }],
  };

  assert.equal(tabInsets(root), undefined);
});
