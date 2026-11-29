// Compiles the mod into mods/tui, beside its mod.json, as the app loads it.

import path from 'node:path';
import { readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

import { MOD, refreshTypes, REPO, SOURCE } from './app.ts';

refreshTypes();
// A source deleted or renamed must not leave its old build behind.
for (const file of readdirSync(MOD)) {
  if (file.endsWith('.js')) {
    rmSync(path.join(MOD, file));
  }
}

execFileSync(path.join(REPO, 'node_modules/.bin/tsc'), ['-p', SOURCE], { stdio: 'inherit' });
console.log(`[build] ${MOD}`);
