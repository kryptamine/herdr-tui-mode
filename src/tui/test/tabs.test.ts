import { test } from 'node:test';
import assert from 'node:assert/strict';

import { barLead, nerdFont, tabTitle, TRAFFIC_LIGHTS, type LayoutNode } from '../logic.ts';

const tab = (index: number, name: string, named = true): Parameters<typeof tabTitle>[0] => ({
  index,
  name,
  named,
});

// Auto-titled tabs carry their number already: the bar shows it once, and
// keeps the icon apart so it can be drawn in a Nerd Font.
test('tab title splits an auto-title name into icon and name', () => {
  assert.deepEqual(tabTitle(tab(1, '1 · \u{F120} Shell')), {
    icon: '\u{F120}',
    name: 'Shell',
  });

  assert.deepEqual(tabTitle(tab(2, 'api › tests')), { name: 'api › tests' });
  assert.deepEqual(tabTitle(tab(4, '~')), { name: '~' });
  assert.deepEqual(tabTitle(tab(2, '2 · \u{F120}')), { icon: '\u{F120}' });
});

test('an unnamed tab has no title beside its number', () => {
  assert.deepEqual(tabTitle(tab(2, '2', false)), {});
  assert.deepEqual(tabTitle(tab(3, '3')), {});
});

test('icons take the app font if it is a Nerd Font, else one the machine has', () => {
  const fonts = ['Menlo', 'JetBrainsMono Nerd Font Mono', 'JetBrainsMono Nerd Font'];
  assert.equal(nerdFont(['Hack Nerd Font'], fonts), 'Hack Nerd Font');
  assert.equal(nerdFont(['Monaspace Neon', undefined], fonts), 'JetBrainsMono Nerd Font');
  assert.equal(nerdFont(['Menlo'], ['Menlo']), undefined);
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
      divider: { width: 1 },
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

// The tabs start where the terminals do, past the divider: the bar's border
// lands on it, not a pixel left of it. Never under the window buttons.
test('tabs start past the shown sidebar and its divider, clear of the window buttons', () => {
  assert.equal(barLead(layout(false, 268), true), 269);
  assert.equal(barLead(layout(true, 268), true), TRAFFIC_LIGHTS);
  assert.equal(barLead(layout(true, 268), false), 0);
  assert.equal(barLead(layout(false, 44), true), TRAFFIC_LIGHTS);
});
