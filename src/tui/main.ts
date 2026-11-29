// The herdr TUI, in the app: one mod, two roles chosen by props.
//   props().overlay       → the ctrl-b keyboard overlay (prefix, resize, copy modes)
//   props().view "spaces" → the TUI-style spaces sidebar
//   props().view "tabs"   → the tab bar

import { props } from 'herdr';
import { div, View, type AsyncContext, type Context, type Element } from 'gpui-kit';

import { Tabs } from './tabs.ts';
import { Overlay } from './overlay.ts';
import { Sidebar } from './sidebar.ts';

type Role = {
  init: (cx: AsyncContext) => void;
  render: (cx: Context) => Element;
  onClosed?: () => void;
};

type RoleProps = {
  overlay?: string;
  view?: string;
};

const pick = (p: RoleProps): Role | undefined => {
  if (p.overlay) {
    return new Overlay();
  }

  if (p.view === 'spaces') {
    return new Sidebar();
  }

  if (p.view === 'tabs') {
    return new Tabs();
  }

  return undefined;
};

export default class Tui extends View {
  private role: Role | undefined;

  override init(p: RoleProps | undefined, cx: AsyncContext): void {
    this.role = pick(p ?? (props() as RoleProps | undefined) ?? {});
    this.role?.init(cx);
  }

  render(cx: Context): Element | string {
    return this.role
      ? this.role.render(cx)
      : div().child('tui: give props { view: "spaces" | "tabs" } or open it with mod.open');
  }

  override close(): void {
    this.role?.onClosed?.();
  }
}
