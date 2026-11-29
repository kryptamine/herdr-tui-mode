import { test } from 'node:test';
import assert from 'node:assert/strict';

import { barLead, tabLabel, TRAFFIC_LIGHTS, type LayoutNode } from '../logic.ts';

const tab = (index: number, name: string, named = true): Parameters<typeof tabLabel>[0] => ({
  index,
  name,
  named,
});

// Auto-titled tabs carry their number and icon already: the bar shows each once.
test('tab label drops an auto-title number and icon', () => {
  assert.equal(tabLabel(tab(1, '1 · \u{F489} Shell')), '1 Shell');
  assert.equal(tabLabel(tab(3, '3 · \u{F07C} satretdinov.dev')), '3 satretdinov.dev');
  assert.equal(tabLabel(tab(2, 'api › tests')), '2 api › tests');
  assert.equal(tabLabel(tab(4, '~')), '4 ~');
});

test('an unnamed tab is its number', () => {
  assert.equal(tabLabel(tab(2, '2', false)), '2');
  assert.equal(tabLabel(tab(2, '2 · \u{F489}')), '2');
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
