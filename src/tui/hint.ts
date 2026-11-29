// The which-key look shared by the overlay's modes.

import { h_flex, v_flex } from 'gpui-base';
import { div, type Element } from 'gpui-kit';

import { type Colors } from './colors.ts';

// Key and what it does, side by side, wrapping.
export const hintLine = (t: Colors, pairs: readonly (readonly [string, string])[]): Element =>
  h_flex()
    .px(10)
    .py(6)
    .gap(16)
    .flex_wrap()
    .children(
      pairs.map(([k, label]) =>
        h_flex()
          .gap(6)
          .child(div().text_color(t.accent).font_bold().child(k))
          .child(div().text_color(t.muted).child(label)),
      ),
    );

// The overlay's card: a header in the accent color over `body`.
export const card = (t: Colors, label: string, help: string, body: Element): Element =>
  v_flex()
    .w_full()
    .flex_none()
    .bg(t.chrome)
    .border_1()
    .border_color(t.accent)
    .rounded(2)
    .text_size(12)
    .text_color(t.foreground)
    .child(
      h_flex()
        .h(22)
        .px(8)
        .gap(10)
        .items_center()
        .bg(t.accent)
        .text_color(t.accent_foreground)
        .font_bold()
        .child(label)
        .child(div().flex_1())
        .child(div().font_normal().child(help)),
    )
    .child(body);
