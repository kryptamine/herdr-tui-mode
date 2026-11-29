// The TUI's spaces sidebar ([ui.sidebar.spaces] in ~/.config/herdr/config.toml):
//   row 1: state icon · space · branch · ahead/behind/dirty
//   row 2: $topic, bold
// Git tracking, worktree nesting and drag reorder are cloned from the shipped
// `spaces` mod (only the machine reconnect UI is left out); dirty is added.
// prefix+w (or pane.go onto it, "focusable") gives it the keyboard:
// j/k or arrows move, Enter shows that space, Esc goes back to the panes.

import { div } from "gpui-kit";
import { v_flex, h_flex, ScrollHandle } from "gpui-base";
import { spaces, machines, panes, agents, run, openOverlay, exec, theme, shared, watchFolder, window, nextCommand, checking, focused } from "herdr";
import { worstStatus, spaceTopic, keyName } from "./logic.js";

// ---- cloned from mods/spaces/main.js ----

function place(s, ps) {
  const tabs = new Set((s.tabs ?? []).map((c) => c.id));
  return ps.find((p) => tabs.has(p.tab) && p.cwd)?.cwd || s.folder;
}
const where = (s, ps) => JSON.stringify([s.machine ?? null, place(s, ps)]);
const base = (path) => path.replace(/\/+$/, "").split("/").pop();
const repoName = (common) => {
  if (common.endsWith("/.git")) return base(common.slice(0, -5));
  const own = base(common);
  return own === ".bare" ? base(common.slice(0, -own.length - 1)) : own.replace(/\.git$/, "");
};
const FALLBACK = 60000;
const AT_ONCE = 6;

async function settle(...runs) {
  const done = await Promise.allSettled(runs);
  const failed = done.find((d) => d.status === "rejected");
  if (failed) throw failed.reason;
  return done.map((d) => d.value);
}

// ---- the TUI look ----

const SPIN = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
const ICON = { blocked: "", done: "", idle: "○" };

export class Sidebar {
  init(cx) {
    this.git = {};
    this.checked = {};
    this.unsure = new Set();
    this.pending = new Set();
    this.busy = {};
    this.ready = {};
    this.at = {};
    this.watching = new Map();
    this.shown = new Set(spaces().map((s) => s.id));
    this.born = {};
    this.pressed = null;
    this.over = null;
    this.scroll = ScrollHandle.new();
    this.handle = cx.focus_handle();
    this.cursor = null; // space id under the keyboard cursor while navigating
    if (checking()) return;
    cx.timer.every(250, (cx) => this.checkNew(cx));
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        if (c === "focus" || c === "navigate") this.navigate(cx);
      }
    });
  }

  navigate(cx) {
    this.cursor = spaces().find((s) => s.active)?.id ?? spaces()[0]?.id ?? null;
    this.handle.focus();
    cx.notify();
  }

  // Back to the shown tab's focused pane. pane.go doesn't work here: the sidebar
  // took the keyboard itself (prefix+w), so Herdr still counts from that pane.
  leave() {
    this.cursor = null;
    const tab = focused()?.tab;
    const pane = panes().find((p) => p.tab === tab && p.focused)?.pane
      ?? panes().find((p) => p.tab === tab)?.pane;
    if (pane) run("pane.focus", { pane });
    else run("pane.go", { direction: "right" });
  }

  // ---- git (cloned) ----

  checkNew(cx) {
    const now = Date.now();
    const sp = spaces();
    for (const s of sp) if (!this.shown.has(s.id)) this.born[s.id] ??= now;
    const due = this.due(now, sp, panes());
    if (due.size) this.refreshGit(due, cx);
    if (sp.some((s) => !this.shown.has(s.id)) || this.orderingDue(now)) cx.notify();
  }

  due(now, sp, ps) {
    const at = {};
    for (const s of sp) at[s.id] = where(s, ps);
    const keys = new Set(Object.values(at).filter((k) => JSON.parse(k)[1]));
    for (const k of Object.keys(this.git)) if (!keys.has(k)) {
      delete this.git[k];
      delete this.checked[k];
      this.unsure.delete(k);
    }
    const repos = new Set(Object.values(this.git).filter(Boolean).map((g) => g.repo));
    for (const [repo, pending] of this.watching) if (!repos.has(JSON.stringify([null, repo]))) {
      this.watching.delete(repo);
      pending.cancel();
    }
    const due = new Set([...keys].filter((k) => !(k in this.git)));
    for (const [id, k] of Object.entries(at)) if (this.at[id] && this.at[id] !== k && keys.has(k)) due.add(k);
    this.at = at;
    const spaceOf = {};
    for (const s of sp) for (const t of s.tabs ?? []) spaceOf[t.id] = s;
    const busy = {};
    for (const p of ps) {
      if (!p.terminal || !spaceOf[p.tab]) continue;
      busy[p.pane] = p.status === "working" || !(p.program?.shell || p.program?.agent);
      if (this.busy[p.pane] && !busy[p.pane]) this.sameRepo(at[spaceOf[p.tab].id], keys).forEach((k) => due.add(k));
    }
    this.busy = busy;
    for (const m of machines()) {
      const ready = m.layout === "ready";
      if (ready && this.ready[m.name] === false) for (const k of keys) if (JSON.parse(k)[0] === m.name) due.add(k);
      this.ready[m.name] = ready;
    }
    if (window()?.active) {
      for (const k of keys) {
        const asks = this.git[k] || this.unsure.has(k);
        if (asks && now - (this.checked[k] ?? 0) > FALLBACK) due.add(k);
      }
    }
    return due;
  }

  sameRepo(key, keys) {
    const repo = this.git[key]?.repo;
    return [key, ...(repo ? [...keys].filter((k) => this.git[k]?.repo === repo) : [])];
  }

  refreshGit(keys, cx) {
    for (const k of keys) this.pending.add(k);
    if (this.refreshing) return;
    this.refreshing = true;
    cx.spawn(async (cx) => {
      while (this.pending.size) {
        const keys = [...this.pending];
        this.pending.clear();
        let next = 0;
        await Promise.all(Array.from({ length: Math.min(AT_ONCE, keys.length) }, async () => {
          while (next < keys.length) await this.check(keys[next++], cx);
        }));
      }
      this.refreshing = false;
      cx.notify();
    });
  }

  async check(key, cx) {
    const [on, cwd] = JSON.parse(key);
    this.checked[key] = Date.now();
    this.unsure.delete(key);
    try {
      const [r, common] = await settle(
        exec("git", ["rev-parse", "--path-format=absolute", "--show-toplevel"], { cwd, on }),
        exec("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd, on }),
      );
      if (r.code !== 0 || common.code !== 0) {
        if (!/not a git repository/i.test(r.code !== 0 ? r.stderr : common.stderr)) {
          this.unsure.add(key);
          this.git[key] ??= null;
        } else this.git[key] = null;
        return;
      }
      const top = r.stdout.replace(/\n$/, ""), repo = common.stdout.replace(/\n$/, "");
      // --no-optional-locks: status must not rewrite the index, or the repo watch below wakes itself.
      const [branch, counts, status] = await settle(
        exec("git", ["symbolic-ref", "-q", "HEAD"], { cwd, on }),
        exec("git", ["rev-list", "--left-right", "--count", "HEAD...@{upstream}"], { cwd, on }),
        exec("git", ["--no-optional-locks", "status", "--porcelain"], { cwd, on }),
      );
      const [ahead, behind] = counts.code === 0 ? counts.stdout.trim().split(/\s+/).map(Number) : [0, 0];
      const dirty = status.code === 0 ? status.stdout.split("\n").filter(Boolean).length : 0;
      this.git[key] = {
        name: repoName(repo),
        branch: branch.code === 0 ? branch.stdout.trim().replace(/^refs\/heads\//, "") : "(detached)",
        ahead, behind, dirty,
        repo: JSON.stringify([on, repo]),
        linked: repo !== `${top}/.git`,
      };
      if (!on) this.watch(repo, cx);
    } catch {
      this.git[key] ??= null;
      this.unsure.add(key);
    }
  }

  watch(repo, cx) {
    if (this.watching.has(repo)) return;
    const pending = watchFolder(repo);
    this.watching.set(repo, pending);
    cx.spawn(async (cx) => {
      let current = pending;
      try {
        for (;;) {
          await current;
          if (this.watching.get(repo) !== current) return;
          const mine = JSON.stringify([null, repo]);
          const keys = Object.keys(this.git).filter((k) => this.git[k]?.repo === mine);
          if (!keys.length) break;
          this.refreshGit(keys, cx);
          current = watchFolder(repo);
          this.watching.set(repo, current);
        }
      } catch {}
      if (this.watching.get(repo) === current) this.watching.delete(repo);
    });
  }

  orderingDue(now) {
    return this.ordering && now - this.ordering.at >= 1000
      && this.ordering.machines.every((name) => machines().some((m) => m.name === name && m.layout === "ready"));
  }

  ordered() {
    const sp = spaces(), ps = panes();
    const ready = (w) => this.shown.has(w.id) || where(w, ps) in this.git || Date.now() - (this.born[w.id] ??= Date.now()) > 1500;
    for (const w of sp) if (!this.shown.has(w.id) && ready(w)) this.shown.add(w.id);
    const list = sp.map((w, i) => ({ w, i, g: this.git[where(w, ps)] ?? null }));
    const mains = new Set(list.filter((r) => r.g && !r.g.linked).map((r) => r.g.repo));
    const nested = (r) => r.g?.linked && mains.has(r.g.repo);
    const out = [];
    const placed = new Set();
    for (const r of list) {
      if (nested(r)) continue;
      out.push({ ...r, tree: null });
      if (!r.g || r.g.linked || placed.has(r.g.repo)) continue;
      placed.add(r.g.repo);
      const kids = list.filter((k) => nested(k) && k.g.repo === r.g.repo);
      kids.forEach((k, n) => out.push({ ...k, tree: n === kids.length - 1 ? "└─" : "├─" }));
    }
    const order = sp.map((w) => w.id);
    const target = out.map((r) => r.w.id);
    const key = JSON.stringify([order, target, machines()]);
    if (order.every((id, i) => id === target[i])) {
      this.ordering = null;
    } else if (this.ordering?.key !== key || this.orderingDue(Date.now())) {
      const moved = new Set();
      this.ordering = { key, at: Date.now(), machines: [] };
      for (let i = 0; i < out.length; i++) {
        const from = order.indexOf(out[i].w.id);
        if (from === i) continue;
        run("space.move", { id: out[i].w.id, index: i + 1 });
        moved.add(out[i].w.machine ?? null);
        order.splice(i, 0, order.splice(from, 1)[0]);
      }
      this.ordering.machines = [...moved];
    }
    return out.filter((r) => this.shown.has(r.w.id));
  }

  // ---- keys ----

  key(e, cx) {
    const rows = this.rows ?? [];
    const i = rows.findIndex((r) => r.w.id === this.cursor);
    const go = (n) => {
      const r = rows[Math.max(0, Math.min(rows.length - 1, n))];
      if (r) this.cursor = r.w.id;
    };
    switch (keyName(e)) {
      case "j": case "down": go(i + 1); break;
      case "k": case "up": go(i - 1); break;
      case "g": go(0); break;
      case "G": go(rows.length - 1); break;
      case "enter": case "l":
        // Another space: showing it moves the keyboard to its pane. The same
        // space: nothing changes, so give the keyboard back by hand.
        if (this.cursor && this.cursor !== spaces().find((s) => s.active)?.id) {
          run("space.select", { id: this.cursor });
          this.cursor = null;
        } else this.leave();
        break;
      case "escape": case "q": case "h": this.leave(); break;
      default: return;
    }
    cx.stop_propagation();
    cx.notify();
  }

  // ---- drawing ----

  stateIcon(status, t) {
    const cell = div().w(14).flex_none().text_color(status ? t[status] : t.dim);
    if (status === "working") return cell.frames(SPIN, 90);
    return cell.child(status ? ICON[status] : "·");
  }

  gitStatus(g, t) {
    return h_flex().flex_none().gap(4).text_size(11.5)
      .when(g.ahead > 0, (el) => el.child(div().text_color(t.done).child(`↑${g.ahead}`)))
      .when(g.behind > 0, (el) => el.child(div().text_color(t.blocked).child(`↓${g.behind}`)))
      .when(g.dirty > 0, (el) => el.child(div().text_color(t.working).child(`●${g.dirty}`)));
  }

  row({ w, i, g, tree }, t, ag, ps) {
    const status = worstStatus(ag.filter((a) => a.space === w.id).map((a) => a.status));
    const topic = spaceTopic(w, ps);
    const nav = this.cursor === w.id && this.handle.is_focused();
    const fromIndex = this.pressed === null ? -1 : spaces().findIndex((s) => s.id === this.pressed);
    const branch = g?.branch ?? "";
    return v_flex()
      .relative()
      .id(`tui-space-${w.id}`)
      .flex_none()
      .py(3)
      .pl(tree ? 18 : 6)
      .pr(8)
      .gap(1)
      .border_l_2()
      .border_color(w.active ? t.accent : t.chrome)
      .when(w.active, (el) => el.bg(t.raised))
      .when(nav, (el) => el.bg(t.selected))
      .when(!w.active && !nav, (el) => el.hover((s) => s.bg(t.hover)))
      .when(this.pressed === w.id && this.over !== w.id, (el) => el.opacity(0.5))
      .when(this.pressed !== null && this.over === w.id && this.pressed !== w.id, (el) => el.child(
        div().absolute().left(0).right(0).h(1).bg(t.accent)
          .when(fromIndex < i, (line) => line.bottom(0))
          .when(fromIndex > i, (line) => line.top(0))))
      .on_mouse_down("left", () => { this.pressed = w.id; this.over = w.id; })
      .on_mouse_move((_e, cx) => {
        const source = spaces().find((s) => s.id === this.pressed);
        const over = source && (source.machine ?? null) === (w.machine ?? null) ? w.id : null;
        if (this.pressed !== null && this.over !== over) { this.over = over; cx.notify(); }
      })
      .on_mouse_up("left", (_e, cx) => {
        const from = this.pressed, over = this.over;
        this.pressed = null;
        this.over = null;
        if (from !== null && over === w.id && from !== w.id) {
          const index = spaces().findIndex((s) => s.id === w.id);
          if (index !== -1) run("space.move", { id: from, index: index + 1 });
        } else if (from === w.id) run("space.select", { id: w.id });
        cx.notify();
      })
      .on_mouse_down("right", () => openOverlay({ mod: "menu", kind: "popup", width: 200, height: 260, props: { tab: "space", target: { id: w.id } } }))
      .child(h_flex().h(18).gap(6).items_center()
        .child(this.stateIcon(status, t))
        .when(Boolean(tree), (el) => el.child(div().flex_none().text_color(t.dim).child(tree)))
        .child(div().flex_initial().min_w(40).truncate().text_color(w.active ? t.accent : t.foreground).when(w.active, (el) => el.font_bold()).child(w.name))
        .when(Boolean(branch), (el) => el.child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.muted).child(` ${branch}`)))
        .when(!branch, (el) => el.child(div().flex_1()))
        .when(Boolean(g), (el) => el.child(this.gitStatus(g, t))))
      .when(Boolean(topic), (el) => el.child(div().pl(20).h(16).truncate().text_size(12).font_bold().text_color(t.foreground).child(topic)));
  }

  render() {
    const t = theme();
    const rows = this.ordered();
    this.rows = rows;
    const ag = agents(), ps = panes();
    const remote = [...new Set(rows.map((r) => r.w.machine).filter(Boolean))].sort();
    const groups = remote.length ? [null, ...remote] : [null];
    const children = groups.flatMap((m) => {
      const mine = rows.filter((r) => (r.w.machine ?? null) === m);
      const head = remote.length ? [h_flex().id(`tui-machine-${m ?? "local"}`).h(20).px(6).items_center().text_size(11).text_color(t.dim).child(`── ${m ?? "local"}`)] : [];
      return [...head, ...mine.map((r) => this.row(r, t, ag, ps))];
    });
    return v_flex()
      .id("tui-spaces")
      .track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .size_full().min_h(0).bg(t.chrome).text_size(13)
      .child(h_flex().h(26).pl(8).pr(6).items_center().justify_between().text_size(11).text_color(t.dim)
        .border_b_1().border_color(t.border)
        .child(this.handle.is_focused() ? div().text_color(t.accent).child("SPACES  j/k ⏎ esc") : "SPACES")
        .child(div().id("tui-space-new").px(5).hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_click(() => run("space.new")).child("+")))
      .child(v_flex().id("tui-spaces-list").flex_1().min_h(0).overflow_y_scrollbar().track_scroll(this.scroll)
        .on_mouse_up("left", (_e, cx) => { this.pressed = null; cx.notify(); })
        .children(children));
  }
}
