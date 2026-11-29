import { test } from "node:test";
import assert from "node:assert/strict";
import { find } from "../logic.js";

const at = (row, col) => ({ row, col });
const text = ["error one", "ok", "ERROR two", "error three"];

test("forward search finds the next match after the cursor", () => {
  assert.deepEqual(find(text, at(0, 0), "error", 1), at(2, 0));
});

test("backward search finds the previous match", () => {
  assert.deepEqual(find(text, at(3, 0), "error", -1), at(2, 0));
});

test("search wraps around", () => {
  assert.deepEqual(find(text, at(3, 0), "error", 1), at(0, 0));
  assert.deepEqual(find(text, at(0, 0), "error", -1), at(3, 0));
});

test("an uppercase query is case-sensitive", () => {
  assert.deepEqual(find(text, at(0, 0), "ERROR", 1), at(2, 0));
  assert.deepEqual(find(text, at(2, 0), "ERROR", 1), at(2, 0));
});

test("no match gives null", () => {
  assert.equal(find(text, at(0, 0), "nope", 1), null);
  assert.equal(find(text, at(0, 0), "", 1), null);
});

test("columns count characters, not UTF-16 units", () => {
  assert.deepEqual(find(["😀 мир"], at(0, 0), "мир", 1), at(0, 2));
});
