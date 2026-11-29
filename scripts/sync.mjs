#!/usr/bin/env node
// Copies the mod and layout from this repo into the Herdr app's home, so the
// app hot-reloads them. `--watch` keeps copying on every save (dev loop).
// The app's watcher doesn't follow symlinks, hence copies instead of a link.

import { cpSync, mkdirSync, watch, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const home = process.env.HERDR_APP_HOME ?? join(homedir(), ".config/herdr-app");
const SKIP = new Set(["jsconfig.json", "gpui-kit.d.ts"]); // written by the app

const PAIRS = [
  [join(repo, "mods/tui"), join(home, "mods/tui")],
  [join(repo, "layouts/tui.json"), join(home, "layouts/tui.json")],
];

function copy(src, dst) {
  mkdirSync(dirname(dst), { recursive: true });
  cpSync(src, dst, {
    recursive: true,
    filter: (p) => !SKIP.has(p.split("/").pop()),
  });
}

function syncAll() {
  for (const [src, dst] of PAIRS) copy(src, dst);
  console.log(`[sync] ${new Date().toLocaleTimeString()} → ${home}`);
}

// keys.json: add ctrl-b where missing, keep everything else as it is.
function ensureKeys() {
  const path = join(home, "keys.json");
  if (!existsSync(path)) return;
  const text = readFileSync(path, "utf8");
  const keys = JSON.parse(text);
  let changed = false;
  for (const section of ["global", "terminal"]) {
    keys[section] ??= {};
    if (!keys[section]["ctrl-b"]) { keys[section]["ctrl-b"] = "mod.open:tui"; changed = true; }
  }
  if (changed) {
    writeFileSync(path, JSON.stringify(keys, null, 2) + "\n");
    console.log("[sync] keys.json: ctrl-b → mod.open:tui");
  }
}

syncAll();
ensureKeys();

if (process.argv.includes("--watch")) {
  let timer = null;
  const later = () => { clearTimeout(timer); timer = setTimeout(syncAll, 100); };
  watch(join(repo, "mods/tui"), { recursive: true }, (_e, file) => { if (file && !SKIP.has(file.split("/").pop())) later(); });
  watch(join(repo, "layouts"), later);
  console.log("[sync] watching mods/tui and layouts/ (ctrl-c to stop)");
}
