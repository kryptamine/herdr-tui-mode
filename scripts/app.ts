// Where the Herdr app lives, and what the build takes from it and gives it.

import path from 'node:path';
import { homedir } from 'node:os';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

export const REPO = path.dirname(import.meta.dirname);
export const APP_HOME = process.env.HERDR_APP_HOME ?? path.join(homedir(), '.config/herdr-app');

// The compiled mod, as the app loads it.
export const DIST = path.join(REPO, 'dist/tui');
export const SOURCE = path.join(REPO, 'mods/tui');

// The app writes its API's declarations into every mod folder it loads; the
// installed copy's is the one this build compiles against.
export const refreshTypes = (): void => {
  const from = path.join(APP_HOME, 'mods/tui/gpui-kit.d.ts');
  const to = path.join(REPO, 'types/gpui-kit.d.ts');
  if (!existsSync(from)) {
    if (!existsSync(to))
      throw new Error(`no ${from}: open the app once, or copy any mod's gpui-kit.d.ts to ${to}`);
    return;
  }

  mkdirSync(path.dirname(to), { recursive: true });
  copyFileSync(from, to);
};

// keys.json gets ctrl-b where it has none; every other binding stays.
export const ensureKeys = (): void => {
  const file = path.join(APP_HOME, 'keys.json');
  if (!existsSync(file)) return;
  const keys = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Record<string, string>>;
  let changed = false;
  for (const section of ['global', 'terminal']) {
    const bindings = (keys[section] ??= {});
    if (bindings['ctrl-b']) continue;
    bindings['ctrl-b'] = 'mod.open:tui';
    changed = true;
  }

  if (!changed) return;
  writeFileSync(file, `${JSON.stringify(keys, undefined, 2)}\n`);
  console.log('[sync] keys.json: ctrl-b → mod.open:tui');
};
