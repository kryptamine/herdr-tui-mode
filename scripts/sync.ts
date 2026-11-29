// Copies the built mod, the layout and its theme into the app's home, where the
// app hot-reloads them. --watch is the dev loop: tsc --watch, and a copy on
// every change. Copies, not a symlink: the app's watcher doesn't follow links.

import path from 'node:path';
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, watch } from 'node:fs';

import { APP_HOME, ensureKeys, LAYOUT, MOD, refreshTypes, REPO, SOURCE, THEME } from './app.ts';

const WATCHING = process.argv.includes('--watch');

const copy = (from: string): void => {
  const to = path.join(APP_HOME, path.relative(REPO, from));
  mkdirSync(path.dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
};

const syncAll = (): void => {
  copy(MOD);
  copy(LAYOUT);
  copy(THEME);
  console.log(`[sync] ${new Date().toLocaleTimeString()} → ${APP_HOME}`);
};

if (WATCHING) {
  refreshTypes();
  // ctrl-c reaches tsc too: it shares the terminal's process group.
  spawn(
    path.join(REPO, 'node_modules/.bin/tsc'),
    ['-p', SOURCE, '--watch', '--preserveWatchOutput'],
    { stdio: 'inherit' },
  );

  let timer: NodeJS.Timeout | undefined;
  const later = (): void => {
    clearTimeout(timer);
    timer = setTimeout(syncAll, 150);
  };

  watch(MOD, { recursive: true }, later);
  watch(path.dirname(LAYOUT), later);
  watch(path.dirname(THEME), later);
  console.log('[sync] watching mods/tui, layouts/ and themes/ (ctrl-c to stop)');
} else {
  syncAll();
}

ensureKeys();
