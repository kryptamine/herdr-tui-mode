// The tab bar: the shown space's tabs on one line, tmux-style. A click shows
// a tab, a double-click renames it, a drag onto another moves it there.
import { h_flex } from 'gpui-base';
import { div } from 'gpui-kit';
import { layout, run, spaces, window } from 'herdr';
import { colors } from "./colors.js";
import { barLead, tabLabel } from "./logic.js";
export class Tabs {
    pressed;
    over;
    tab(tab, t) {
        const dragged = this.pressed !== undefined && this.pressed !== tab.id;
        const mark = tab.status && tab.status !== 'idle' ? tab.status : undefined;
        return h_flex()
            .id(`tui-tab-${tab.id}`)
            .flex_none()
            .max_w(220)
            .h(20)
            .px(8)
            .gap(5)
            .items_center()
            .when(tab.active, (el) => el.bg(t.accent).text_color(t.accent_foreground).font_bold())
            .when(!tab.active, (el) => el
            .bg(t.raised)
            .text_color(t.muted)
            .hover((s) => s.bg(t.hover)))
            .when(dragged && this.over === tab.id, (el) => el.border_l_2().border_color(t.accent))
            .on_mouse_down('left', () => {
            this.pressed = tab.id;
        })
            .on_mouse_move((_e, cx) => {
            if (this.pressed === undefined || this.over === tab.id) {
                return;
            }
            this.over = tab.id;
            cx.notify();
        })
            .on_mouse_up('left', (_e, cx) => {
            const from = this.pressed;
            this.pressed = undefined;
            this.over = undefined;
            if (from !== undefined && from !== tab.id) {
                run('tab.move', {
                    id: from,
                    index: tab.index,
                });
            }
            cx.notify();
        })
            .on_click((e) => {
            if (e.click_count === 2) {
                run('tab.rename', { id: tab.id });
            }
            else {
                run('tab.select', { id: tab.id });
            }
        })
            .child(div().min_w(0).truncate().child(tabLabel(tab)))
            .when(tab.zoomed, (el) => el.child(div().opacity(0.7).child('Z')))
            .when(mark !== undefined, (el) => el.child(div()
            .text_color(tab.active ? t.accent_foreground : t[mark ?? 'idle'])
            .child('●')));
    }
    init() {
        // Everything it draws is live app state.
    }
    render(_cx) {
        const t = colors();
        const w = window();
        const lights = w?.platform === 'macos' && w.titlebar === 'none' && !w.fullscreen;
        const lead = barLead(layout(), lights);
        const space = spaces().find((s) => s.active);
        // A settled tab is put away: it shows again once it's selected.
        const tabs = (space?.tabs ?? []).filter((tab) => tab.active || !tab.settled);
        return h_flex()
            .id('tui-tabs')
            .size_full()
            .items_center()
            .bg(t.chrome)
            .text_size(12)
            .on_mouse_up('left', (_e, cx) => {
            this.pressed = undefined;
            this.over = undefined;
            cx.notify();
        })
            .child(div().flex_none().w(lead).h_full().border_r_1().border_color(t.border))
            .child(h_flex()
            .flex_1()
            .min_w(0)
            .px(6)
            .gap(4)
            .items_center()
            .overflow_hidden()
            .children(tabs.map((tab) => this.tab(tab, t)))
            .child(div()
            .id('tui-tab-new')
            .flex_none()
            .px(6)
            .text_color(t.dim)
            .hover((s) => s.text_color(t.accent))
            .on_click(() => {
            run('tab.new');
        })
            .child('+')));
    }
}
