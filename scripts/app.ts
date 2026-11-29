// Where the Herdr app lives, and what the build takes from it and gives it.

import path from 'node:path';
import { homedir } from 'node:os';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

export const REPO = path.dirname(import.meta.dirname);
export const APP_HOME = process.env.HERDR_APP_HOME ?? path.join(homedir(), '.config/herdr-app');

export const SOURCE = path.join(REPO, 'src/tui');
// The compiled mod, committed as the app and herdr.dev take it: mod.json and JS.
export const MOD = path.join(REPO, 'mods/tui');
export const LAYOUT = path.join(REPO, 'layouts/tui.json');
export const THEME = path.join(REPO, 'themes/gruber-darker-renaissance.json');

// The app writes its API's declarations into every mod folder it loads; the
// installed copy's is the one this build compiles against.
export const refreshTypes = (): void => {
  const from = path.join(APP_HOME, 'mods/tui/gpui-kit.d.ts');
  const to = path.join(REPO, 'types/gpui-kit.d.ts');
  if (!existsSync(from)) {
    if (!existsSync(to)) {
      throw new Error(`no ${from}: open the app once, or copy any mod's gpui-kit.d.ts to ${to}`);
    }

    return;
  }

  mkdirSync(path.dirname(to), { recursive: true });
  copyFileSync(from, to);
};

type Keys = Record<string, Record<string, string>>;

const readKeys = (file: string): Keys => JSON.parse(readFileSync(file, 'utf8')) as Keys;

// The repo's keys.json is merged into the app's where a key is free; a key the
// person already bound stays theirs.
export const ensureKeys = (): void => {
  const file = path.join(APP_HOME, 'keys.json');
  if (!existsSync(file)) {
    return;
  }

  const keys = readKeys(file);
  const wanted = Object.entries(readKeys(path.join(REPO, 'keys.json')));
  const changed: string[] = [];
  // An older keys.json bound ctrl-b in every layout; only layout:tui keeps it.
  for (const section of ['global', 'terminal']) {
    if (keys[section]?.['ctrl-b'] !== 'mod.open:tui') {
      continue;
    }

    delete keys[section]['ctrl-b'];
    changed.push(`${section}.ctrl-b removed`);
  }

  for (const [section, actions] of wanted) {
    const bindings = (keys[section] ??= {});
    for (const [key, action] of Object.entries(actions)) {
      if (Object.hasOwn(bindings, key)) {
        continue;
      }

      bindings[key] = action;
      changed.push(`${section}.${key} → ${action}`);
    }
  }

  if (changed.length === 0) {
    return;
  }

  writeFileSync(file, `${JSON.stringify(keys, undefined, 2)}\n`);
  console.log(`[sync] keys.json: ${changed.join(', ')}`);
};
