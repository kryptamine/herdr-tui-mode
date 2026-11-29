import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

import { tabInsets, type LayoutNode } from '../logic.ts';

const tui = (): LayoutNode =>
  JSON.parse(
    readFileSync(new URL('../../../layouts/tui.json', import.meta.url), 'utf8'),
  ) as LayoutNode;

const find = (
  n: LayoutNode & {
    id?: string;
  },
  id: string,
):
  | (LayoutNode & {
      id?: string;
    })
  | undefined => (n.id === id ? n : (n.children ?? []).map((c) => find(c, id)).find(Boolean));

// The which-key hint spans the terminals: past the sidebar and its divider,
// above the status bar, short of the files panel only while it is shown.
test('the tab block sits right of the sidebar and over the status bar', () => {
  assert.deepEqual(tabInsets(tui()), {
    right: 0,
    bottom: 28,
    left: 269,
  });
});

test('a shown panel and a hidden sidebar move the edges', () => {
  const root = tui();
  const sidebar = find(root, 'sidebar');
  const panel = find(root, 'panel');
  if (!sidebar || !panel) {
    throw new Error('tui.json lost its sidebar or panel');
  }

  sidebar.hidden = true;
  panel.hidden = false;
  assert.deepEqual(tabInsets(root), {
    right: 368,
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
