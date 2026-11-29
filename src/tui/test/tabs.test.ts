import { test } from 'node:test';
import assert from 'node:assert/strict';

import { barLead, tabTitle, TRAFFIC_LIGHTS, type LayoutNode } from '../logic.ts';

const tab = (index: number, name: string, named = true): Parameters<typeof tabTitle>[0] => ({
  index,
  name,
  named,
});

// Auto-titled tabs carry their number and icon already: the bar shows each once.
test('tab label drops an auto-title number and icon', () => {
  assert.equal(tabTitle(tab(1, '1 · \u{F489} Shell')), 'Shell');
  assert.equal(tabTitle(tab(3, '3 · \u{F07C} satretdinov.dev')), 'satretdinov.dev');
  assert.equal(tabTitle(tab(2, 'api › tests')), 'api › tests');
  assert.equal(tabTitle(tab(4, '~')), '~');
});

test('an unnamed tab has no title beside its number', () => {
  assert.equal(tabTitle(tab(2, '2', false)), undefined);
  assert.equal(tabTitle(tab(2, '2 · \u{F489}')), undefined);
});

const layout = (hidden: boolean, px: number): LayoutNode => ({
  type: 'column',
  children: [
    {
      id: 'tabs',
      size: { px: 28 },
    },
    {
      type: 'row',
      children: [
        {
          id: 'sidebar',
          hidden,
          size: { px },
        },
        { content: { tab: 'active' } },
      ],
    },
  ],
});

// The tabs start where the terminals do, and never under the window buttons.
test('tabs start past the shown sidebar, clear of the window buttons', () => {
  assert.equal(barLead(layout(false, 268), true), 268);
  assert.equal(barLead(layout(true, 268), true), TRAFFIC_LIGHTS);
  assert.equal(barLead(layout(true, 268), false), 0);
  assert.equal(barLead(layout(false, 44), true), TRAFFIC_LIGHTS);
});
