import globals from 'globals';
import n from 'eslint-plugin-n';
import tseslint from 'typescript-eslint';

// What is no source of the mod: the build's scripts and a tool's config.
export default [
  {
    // The build runs in Node, which runs the TypeScript itself.
    files: ['scripts/**/*.ts', 'eslint/*.js', '*.config.js'],
    extends: [n.configs['flat/recommended-module']],
    languageOptions: { globals: globals.node },
    rules: {
      // eslint-plugin-n resolves no TypeScript import; import-x/no-unresolved
      // is the check that does.
      'n/no-missing-import': 'off',
    },
  },

  {
    // A config is the call its tool asks for, `export default defineConfig(…)`,
    // and that call is the side effect the rule names.
    files: ['**/*.config.{ts,js}', 'eslint/*.js'],
    rules: { 'unicorn/no-top-level-side-effects': 'off' },
  },

  {
    // ESLint's config is in no tsconfig, so no rule here can be type-aware.
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
    rules: {
      'import-x/no-default-export': 'off',
      'import-x/no-named-as-default': 'off',
      'import-x/no-named-as-default-member': 'off',
    },
  },
];
