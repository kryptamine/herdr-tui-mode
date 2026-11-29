// The demo's ctrl-b: the tui mod's own overlay, fed the keys of one step of
// the take instead of the keyboard's. demo/record.sh copies the mod's JS here.

import { exec } from 'herdr';
import { View } from 'gpui-kit';

import { Overlay } from './overlay.js';

const STEP = '/tmp/herdr-demo/step';

const event = (k) => {
  const ctrl = k.startsWith('ctrl-');
  const base = ctrl ? k.slice(5) : k;
  const named = base.length > 1;
  const upper = !named && base !== base.toLowerCase();
  return {
    key: named ? base : base.toLowerCase(),
    keystroke: ctrl ? k : named ? base : upper ? `shift-${base.toLowerCase()}` : base,
    key_char: ctrl || named ? undefined : base,
    modifiers: { control: ctrl, alt: false, shift: upper, platform: false, function: false },
  };
};

export default class Driver extends View {
  init(_props, cx) {
    this.overlay = new Overlay();
    this.overlay.init(cx);
    cx.spawn(async (cx) => {
      const step = (await exec('cat', [STEP])).stdout.trim().split(/\s+/);
      for (const token of step) {
        if (token.startsWith('@')) await cx.sleep(Number(token.slice(1)));
        else {
          this.overlay.key(event(token), cx);
          cx.notify();
        }
      }
    });
  }

  close() {
    this.overlay.onClosed();
  }

  render(cx) {
    return this.overlay.render(cx);
  }
}
