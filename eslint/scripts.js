import tseslint from 'typescript-eslint';

// What is no source of the mod: a tool's config.
export default [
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
