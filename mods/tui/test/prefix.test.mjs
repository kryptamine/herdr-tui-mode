import { test } from "node:test";
import assert from "node:assert/strict";
import { keyName, prefixAction } from "../logic.js";

const ev = (key, mods = {}, key_char, keystroke) => ({
  key, key_char, keystroke: keystroke ?? key,
  modifiers: { shift: false, control: false, alt: false, platform: false, function: false, ...mods },
});

test("prefix c opens a new tab", () => {
  assert.deepEqual(prefixAction(keyName(ev("c", {}, "c"))), { run: ["tab.new", {}] });
});

test("shifted letters arrive as uppercase: T renames the tab", () => {
  assert.deepEqual(prefixAction(keyName(ev("t", { shift: true }, "T", "shift-t"))), { run: ["tab.rename", {}] });
});

test("shift without key_char still uppercases", () => {
  assert.deepEqual(prefixAction(keyName(ev("x", { shift: true }, undefined, "shift-x"))), { run: ["tab.close", {}] });
});

test("digits select that tab", () => {
  assert.deepEqual(prefixAction(keyName(ev("3", {}, "3"))), { run: ["tab.select", { index: 3 }] });
});

test("tab and shift-tab cycle panes", () => {
  assert.deepEqual(prefixAction(keyName(ev("tab"))), { special: "cycle", by: 1 });
  assert.deepEqual(prefixAction(keyName(ev("tab", { shift: true }, undefined, "shift-tab"))), { special: "cycle", by: -1 });
});

test("splits, swaps and modes", () => {
  assert.deepEqual(prefixAction("-"), { run: ["pane.split", { direction: "down" }] });
  assert.deepEqual(prefixAction("v"), { run: ["pane.split", { direction: "right" }] });
  assert.deepEqual(prefixAction("K"), { run: ["pane.swap", { direction: "up" }] });
  assert.deepEqual(prefixAction("r"), { mode: "resize" });
  assert.deepEqual(prefixAction("["), { mode: "copy" });
});

test("unknown keys, escape and the skipped q/R close", () => {
  for (const k of ["escape", "y", "q", "R", "ctrl-x"]) assert.deepEqual(prefixAction(k), { close: true });
});

test("ctrl chords keep their keystroke", () => {
  assert.equal(keyName(ev("u", { control: true }, "u", "ctrl-u")), "ctrl-u");
  assert.equal(keyName(ev("space", {}, " ", "space")), "space");
});
