import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  worstStatus,
  machineKey,
  unfolded,
  topicFromName,
  spaceTopic,
  spaceLabel,
  sidebarSizes,
  type TopicPane,
  type TopicSpace,
} from '../logic.ts';

test('worst status follows the TUI: blocked > working > done > idle', () => {
  assert.equal(worstStatus(['idle', 'done', 'working']), 'working');
  assert.equal(worstStatus(['done', 'idle']), 'done');
  assert.equal(worstStatus(['working', 'blocked']), 'blocked');
  assert.equal(worstStatus([null, undefined]), undefined);
});

test('topic from an auto-title name: drops place, icon and repo', () => {
  assert.equal(
    topicFromName('3 ·  herdr-tui-mode › Реализация tui-mod-spec.md'),
    'Реализация tui-mod-spec.md',
  );

  assert.equal(topicFromName(' Кликабельность services'), 'Кликабельность services');
  assert.equal(topicFromName('2 ·  nvim › [Scratch]'), '[Scratch]');
  assert.equal(topicFromName(''), undefined);
  assert.equal(topicFromName(null), undefined);
});

const space: TopicSpace = {
  tabs: [
    {
      id: 'a',
      name: '1 ·  repo',
      named: true,
      active: false,
    },
    {
      id: 'b',
      name: '2 ·  repo › fix login',
      named: true,
      active: true,
    },
  ],
};

test('space topic prefers a named agent pane, active tab first', () => {
  const ps: TopicPane[] = [
    {
      tab: 'a',
      status: 'idle',
      name: ' old topic',
    },
    {
      tab: 'b',
      status: 'working',
      name: ' new topic',
    },
  ];

  assert.equal(spaceTopic(space, ps), 'new topic');
});

test("space topic falls back to the active tab's › name", () => {
  assert.equal(
    spaceTopic(space, [
      {
        tab: 'b',
        status: null,
        name: null,
      },
    ]),
    'fix login',
  );
});

test('a shell-only space with a plain tab name has no topic', () => {
  const plain: TopicSpace = {
    tabs: [
      {
        id: 'c',
        name: '1 ·  repo',
        named: true,
        active: true,
      },
    ],
  };

  assert.equal(spaceTopic(plain, []), undefined);
});

test('a folded machine hides all its rows; a folded repo only its worktrees', () => {
  const rows = [
    {
      id: 'a',
      machine: null,
      under: undefined,
    },
    {
      id: 'a-wt',
      machine: null,
      under: 'repo-a',
    },
    {
      id: 'b',
      machine: 'box',
      under: undefined,
    },
    {
      id: 'b-wt',
      machine: 'box',
      under: 'repo-b',
    },
  ];

  const ids = (machines: string[], repos: string[]): string[] =>
    unfolded(rows, new Set(machines), new Set(repos)).map((r) => r.id);

  assert.deepEqual(ids([], []), ['a', 'a-wt', 'b', 'b-wt']);
  assert.deepEqual(ids(['box'], []), ['a', 'a-wt']);
  assert.deepEqual(ids([machineKey(null)], ['repo-b']), ['b']);
});

// A lone `~` looked like an empty row.
test('space label names the home folder', () => {
  assert.equal(spaceLabel('~'), 'home');
  assert.equal(spaceLabel('~/src'), '~/src');
  assert.equal(spaceLabel('eris'), 'eris');
});

// The sizes were set at a 15px terminal font: there they must not move.
test('sidebar sizes follow the terminal font', () => {
  assert.equal(sidebarSizes(15).name, 14.5);
  assert.equal(sidebarSizes(18).name, 17.5);
  assert.equal(sidebarSizes(18).line, 26.5);
  assert.equal(sidebarSizes(undefined).name, 14.5);
  assert.equal(sidebarSizes(40).name, 23);
});

const agentTab = (name: string): TopicSpace => ({
  name: 'herdr-tui-mode',
  tabs: [
    {
      id: 'a',
      name,
      named: true,
      active: true,
    },
  ],
});

const working: TopicPane = {
  tab: 'a',
  status: 'working',
  name: null,
};

// auto-title may name an agent's tab after its topic alone, with no "repo ›".
test("space topic takes an agent tab's name, unless it is the space's", () => {
  assert.equal(spaceTopic(agentTab('1 ·  Sidebar font size'), [working]), 'Sidebar font size');
  assert.equal(spaceTopic(agentTab('3 ·  herdr-tui-mode'), [working]), undefined);
  assert.equal(
    spaceTopic(agentTab('1 ·  Sidebar font size'), [
      {
        ...working,
        status: null,
      },
    ]),
    undefined,
  );
});
