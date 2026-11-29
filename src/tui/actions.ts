// Prefix keys that are more than one app command.

import { agents, exec, focused, layout, openOverlay, panes, run } from 'herdr';

// Half a terminal's visible rows, for ctrl-u / ctrl-d.
export const halfPage = (term: string): number => {
  const len = panes().find((p) => p.terminal === term)?.scroll?.len;
  return Math.max(1, Math.floor((len ?? 24) / 2));
};

// tab / shift-tab: the shown tab's panes in order, wrapping.
export const cyclePane = (by: 1 | -1): void => {
  const f = focused();
  const list = panes().filter((p) => p.tab === f?.tab);
  if (list.length < 2) return;
  const i = Math.max(
    0,
    list.findIndex((p) => p.pane === f?.pane),
  );

  const next = list[(i + by + list.length) % list.length];
  if (next) run('pane.focus', { pane: next.pane });
};

type LayoutNode = {
  content?: {
    mod?: string;
    props?: {
      view?: string;
    };
  };
  children?: LayoutNode[];
};

const hasSpacesView = (node: LayoutNode | undefined): boolean => {
  if (node?.content?.mod === 'tui' && node.content.props?.view === 'spaces') return true;
  return (node?.children ?? []).some((child) => hasSpacesView(child));
};

// prefix+w: the tui sidebar takes the keyboard through its nextCommand(); a
// layout without one gets the picker.
export const showSpaces = (): void => {
  if (!hasSpacesView(layout() as LayoutNode | undefined)) {
    run('mod.open', { name: 'picker' });
    return;
  }

  run('layout.show', { id: 'sidebar' });
  run('tui.navigate');
};

export const newWorktree = (): void => {
  const f = focused();
  if (!f?.space) return;
  openOverlay({
    mod: 'worktree',
    kind: 'dialog',
    width: 440,
    height: 260,
    props: {
      space: f.space,
      folder: f.cwd,
      action: 'new',
    },
  });
};

// prefix+o: the latest agent that's blocked or done.
export const openAttention = (): void => {
  const [best] = agents()
    .filter((a) => a.status === 'blocked' || a.status === 'done')
    .toSorted((a, b) => b.seq - a.seq);

  if (best) run('agent.focus', { terminal: best.address });
};

// The editor gets a temp file of the scrollback and removes it when it exits.
const DUMP =
  'f="$(mktemp "${TMPDIR:-/tmp}/herdr-scrollback.XXXXXX")" && hc read "$1" --lines 100000 > "$f" && printf "%s\\n%s" "${EDITOR:-vi}" "$f"';

// prefix+e: the focused terminal's scrollback in $EDITOR, in a new tab.
export const editScrollback = async (): Promise<void> => {
  const term = focused()?.terminal;
  if (!term) return;
  const r = await exec('sh', ['-c', DUMP, 'sh', term]);
  if (r.code !== 0) return;
  const [editor, file] = r.stdout.split('\n', 2);
  if (!editor || !file) return;
  run('tab.new', { argv: ['sh', '-c', `${editor} "$1"; rm -f "$1"`, 'sh', file] });
};
