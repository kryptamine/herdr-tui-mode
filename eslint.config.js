import { defineConfig, globalIgnores } from 'eslint/config';

import mod from './eslint/mod.js';
import base from './eslint/base.js';
import nulls from './eslint/null.js';
import tests from './eslint/tests.js';
import format from './eslint/format.js';
import scripts from './eslint/scripts.js';

// The rules are a file to a concern under eslint/. The order is kept: a later
// block replaces a rule an earlier one set for the same file.
export default defineConfig(
  // demo/driver runs beside a copy of the built mod, the only place its
  // imports resolve; it drives the overlay's private key handler.
  globalIgnores([
    'mods/**/*.js',
    'mods/**/*.d.ts',
    '**/node_modules/**',
    'types/**',
    '.claude/**',
    'demo/driver/**',
  ]),

  base,
  mod,
  nulls,
  tests,
  scripts,
  format,
);
