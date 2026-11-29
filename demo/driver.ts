// The demo's ctrl-b: the mod's own overlay, fed one step of the take instead
// of the keyboard.

import { exec } from 'herdr';
import { View, type AsyncContext, type Element, type KeyEvent } from 'gpui-kit';

import { Overlay } from '../src/tui/overlay.ts';

// eslint-disable-next-line sonarjs/publicly-writable-directories -- the take's own folder, which demo/record.sh makes and empties
const STEP = '/tmp/herdr-demo/step';

// A key as the keyboard would send it: `v`, `L` (shifted), `escape`, `ctrl-b`.
const keyEvent = (token: string): KeyEvent => {
  const control = token.startsWith('ctrl-');
  const key = control ? token.slice('ctrl-'.length) : token;
  const named = key.length > 1;
  const shift = !named && key !== key.toLowerCase();
  let keystroke = key;
  if (control) {
    keystroke = token;
  } else if (shift) {
    keystroke = `shift-${key.toLowerCase()}`;
  }

  return {
    key: named ? key : key.toLowerCase(),
    keystroke,
    key_char: control || named ? undefined : key,
    modifiers: {
      shift,
      control,
      alt: false,
      platform: false,
      function: false,
    },
  };
};

export default class Driver extends View {
  private readonly overlay = new Overlay();

  // The step is keys and `@ms` pauses between them, as demo/record.sh wrote it.
  override init(_props: unknown, cx: AsyncContext): void {
    this.overlay.init(cx);
    cx.spawn(async (cx) => {
      const step = await exec('cat', [STEP]);
      for (const token of step.stdout.trim().split(/\s+/)) {
        if (token.startsWith('@')) {
          await cx.sleep(Number(token.slice(1)));
        } else {
          this.overlay.press(keyEvent(token), cx);
        }
      }
    });
  }

  override close(): void {
    this.overlay.onClosed();
  }

  render(): Element {
    return this.overlay.render();
  }
}
