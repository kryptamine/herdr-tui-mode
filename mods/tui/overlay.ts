// The ctrl-b overlay: a which-key hint that takes the keyboard. Prefix mode
// runs one command and closes; resize and copy modes stay until Esc.

import { h_flex, v_flex } from 'gpui-base';
import { closeOverlay, focused, props, run } from 'herdr';
import {
  div,
  type AsyncContext,
  type Context,
  type Element,
  type FocusHandle,
  type KeyEvent,
} from 'gpui-kit';

import { CopyMode } from './copy.ts';
import { card, hintLine } from './hint.ts';
import { colors, type Colors } from './colors.ts';
import { DIRECTIONS, keyName, prefixAction, PREFIX, type PrefixAction } from './logic.ts';
import { cyclePane, editScrollback, newWorktree, openAttention, showSpaces } from './actions.ts';

type Mode = 'prefix' | 'resize' | 'copy';

const STEP = 40;
const COLUMNS = 4;

const RESIZE_HINTS: [string, string][] = [
  ['h j k l / ←↓↑→', `move border ${String(STEP)}px`],
  ['H J K L / shift', `${String(STEP * 3)}px`],
  ['Esc Enter q', 'done'],
];

const overlayId = (): string =>
  (
    props() as {
      overlay: string;
    }
  ).overlay;

const close = (): void => {
  closeOverlay(overlayId());
};

const runOnce = (
  act: Exclude<
    PrefixAction,
    | {
        close: true;
      }
    | {
        mode: unknown;
      }
  >,
): void => {
  if ('run' in act) {
    run(...act.run);
    return;
  }

  switch (act.special) {
    case 'cycle': {
      cyclePane(act.by);
      return;
    }

    case 'spaces': {
      showSpaces();
      return;
    }

    case 'worktree': {
      newWorktree();
      return;
    }

    case 'attention': {
      openAttention();
      return;
    }

    case 'scrollback': {
      return;
    }
  }
};

export class Overlay {
  private mode: Mode = 'prefix';
  private copy: CopyMode | undefined;
  // prefix+e is reading the scrollback: keys wait for it.
  private busy = false;
  private handle: FocusHandle | undefined;

  private key(e: KeyEvent, cx: Context): void {
    if (this.busy) return;
    const k = keyName(e);
    if (this.copy) this.copy.key(e, k);
    else if (this.mode === 'resize') resize(k);
    else this.prefix(k, cx);
    cx.notify();
  }

  private prefix(k: string, cx: Context): void {
    const act = prefixAction(k);
    if ('close' in act) {
      close();
      return;
    }

    if ('mode' in act) {
      if (act.mode === 'resize') this.mode = 'resize';
      else this.enterCopy(cx);
      return;
    }

    // Closing ends this copy's tasks: async work closes when it's done.
    if ('special' in act && act.special === 'scrollback') {
      this.busy = true;
      cx.spawn(async () => {
        await editScrollback();
        close();
      });

      return;
    }

    close();
    runOnce(act);
  }

  private enterCopy(cx: Context): void {
    const term = focused()?.terminal;
    if (!term) {
      close();
      return;
    }

    this.mode = 'copy';
    this.copy = new CopyMode(term, close);
    this.copy.start(cx);
  }

  private label(): string {
    if (this.copy) return this.copy.label();
    return this.mode === 'resize' ? 'RESIZE' : 'PREFIX  ctrl-b';
  }

  private body(t: Colors): Element {
    if (this.copy) return this.copy.body(t);
    return this.mode === 'resize' ? hintLine(t, RESIZE_HINTS) : grid(t);
  }

  init(cx: AsyncContext): void {
    const handle = cx.focus_handle();
    this.handle = handle;
    handle.focus();
    // The popup may not be on screen yet in init: take the keyboard again once it is.
    cx.timer.after(30, () => {
      handle.focus();
    });
  }

  onClosed(): void {
    this.copy?.onClosed();
  }

  render(): Element {
    const t = colors();
    const help = this.mode === 'prefix' ? 'Esc · any other key closes' : 'Esc leaves';
    return v_flex()
      .id('tui-overlay')
      .map((el) => (this.handle ? el.track_focus(this.handle) : el))
      .on_key_down((e, cx) => {
        cx.stop_propagation();
        this.key(e, cx);
      })
      .size_full()
      .justify_end()
      .child(card(t, this.label(), help, this.body(t)));
  }
}

const resize = (k: string): void => {
  if (['escape', 'enter', 'q'].includes(k)) {
    close();
    return;
  }

  const big = k.startsWith('shift-') || /^[HJKL]$/.test(k);
  const direction = DIRECTIONS[k.replace(/^shift-/, '').toLowerCase()];
  if (direction)
    run('pane.resize', {
      direction,
      px: big ? STEP * 3 : STEP,
    });
};

const grid = (t: Colors): Element => {
  const per = Math.ceil(PREFIX.length / COLUMNS);
  const column = (i: number): Element =>
    v_flex()
      .flex_1()
      .min_w(0)
      .gap(1)
      .children(
        PREFIX.slice(i * per, (i + 1) * per).map((b) =>
          h_flex()
            .gap(8)
            .h(17)
            .items_center()
            .child(
              div()
                .w(40)
                .flex_none()
                .text_color(b.skip ? t.dim : t.accent)
                .font_bold()
                .child(b.show ?? b.key),
            )
            .child(
              div()
                .min_w(0)
                .truncate()
                .text_color(b.skip ? t.dim : t.muted)
                .child(b.label),
            ),
        ),
      );

  return h_flex()
    .px(10)
    .py(6)
    .gap(12)
    .items_start()
    .children(Array.from({ length: COLUMNS }, (_, i) => column(i)));
};
