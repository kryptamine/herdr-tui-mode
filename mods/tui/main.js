// The herdr TUI, in the app: one mod, two roles chosen by props.
//   props().overlay       → the ctrl-b keyboard overlay (prefix, resize, copy modes)
//   props().view "spaces" → the TUI-style spaces sidebar
// Pure logic (keymaps, motions, topics) is in ./logic.js, tested with
// `node --test mods/tui/test/`.

import { View, div } from "gpui-kit";
import { props } from "herdr";
import { Overlay } from "./overlay.js";
import { Sidebar } from "./sidebar.js";

export default class Tui extends View {
  init(p, cx) {
    const role = p ?? props() ?? {};
    if (role.overlay) this.role = new Overlay();
    else if (role.view === "spaces") this.role = new Sidebar();
    else this.role = null;
    this.role?.init(cx);
  }

  render(cx) {
    return this.role ? this.role.render(cx) : div().child("tui: give props { view: \"spaces\" } or open it with mod.open");
  }

  async close(cx) {
    this.role?.onClosed?.(cx);
  }
}
