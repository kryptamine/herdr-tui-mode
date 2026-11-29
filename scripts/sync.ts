// Copies the built mod and the layout into the app's home, where the app
// hot-reloads them. --watch is the dev loop: tsc --watch, and a copy on every
// change. Copies, not a symlink: the app's watcher doesn't follow links.

import path from 'node:path';
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, watch } from 'node:fs';

import { APP_HOME, DIST, ensureKeys, refreshTypes, REPO, SOURCE } from './app.ts';

const WATCHING = process.argv.includes('--watch');
const LAYOUT = path.join(REPO, 'layouts/tui.json');

const copy = (from: string, to: string): void => {
  mkdirSync(path.dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
};

const syncAll = (): void => {
  copy(DIST, path.join(APP_HOME, 'mods/tui'));
  copy(path.join(SOURCE, 'mod.json'), path.join(APP_HOME, 'mods/tui/mod.json'));
  copy(LAYOUT, path.join(APP_HOME, 'layouts/tui.json'));
  console.log(`[sync] ${new Date().toLocaleTimeString()} → ${APP_HOME}`);
};

if (WATCHING) {
  refreshTypes();
  mkdirSync(DIST, { recursive: true });
  const tsc = spawn(
    path.join(REPO, 'node_modules/.bin/tsc'),
    ['-p', SOURCE, '--watch', '--preserveWatchOutput'],
    { stdio: 'inherit' },
  );

  process.on('SIGINT', () => {
    tsc.kill();
    process.exit(0);
  });

  let timer: NodeJS.Timeout | undefined;
  const later = (): void => {
    clearTimeout(timer);
    timer = setTimeout(syncAll, 150);
  };

  watch(DIST, { recursive: true }, later);
  watch(path.join(SOURCE, 'mod.json'), later);
  watch(path.dirname(LAYOUT), later);
  console.log('[sync] watching mods/tui and layouts/ (ctrl-c to stop)');
} else syncAll();

ensureKeys();
