// Prefix keys that are more than one app command.

import { agents, focused, layout, openOverlay, panes, run } from 'herdr';

// tab / shift-tab: the shown tab's panes in order, wrapping.
export const cyclePane = (by: 1 | -1): void => {
  const f = focused();
  const list = panes().filter((p) => p.tab === f?.tab);
  if (list.length < 2) {
    return;
  }

  const i = Math.max(
    0,
    list.findIndex((p) => p.pane === f?.pane),
  );

  const next = list[(i + by + list.length) % list.length];
  if (next) {
    run('pane.focus', { pane: next.pane });
  }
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
  if (node?.content?.mod === 'tui' && node.content.props?.view === 'spaces') {
    return true;
  }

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
  if (!f?.space) {
    return;
  }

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

  if (best) {
    run('agent.focus', { terminal: best.address });
  }
};

// The editor's tab makes the temp file and removes it however the editor
// ends: closing the tab hangs the shell up rather than exiting it.
const EDIT =
  'f="$(mktemp "${TMPDIR:-/tmp}/herdr-scrollback.XXXXXX")" || exit 1; trap \'rm -f "$f"\' EXIT; trap exit HUP TERM INT; hc read "$1" --lines 100000 > "$f" && ${EDITOR:-vi} "$f"';

// prefix+e: the focused terminal's scrollback in $EDITOR, in a new tab.
export const editScrollback = (): void => {
  const term = focused()?.terminal;
  if (term) {
    run('tab.new', { argv: ['sh', '-c', EDIT, 'sh', term] });
  }
};
