// Compiles the mod into dist/tui, next to its mod.json, as the app loads it.

import path from 'node:path';
import { copyFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

import { DIST, refreshTypes, REPO, SOURCE } from './app.ts';

refreshTypes();
rmSync(DIST, {
  recursive: true,
  force: true,
});

execFileSync(path.join(REPO, 'node_modules/.bin/tsc'), ['-p', SOURCE], { stdio: 'inherit' });
copyFileSync(path.join(SOURCE, 'mod.json'), path.join(DIST, 'mod.json'));
console.log(`[build] ${DIST}`);
