// The mod: code the Herdr app runs, against the modules it provides.
export default [
  {
    files: ['src/**/*.ts', 'demo/*.ts'],
    rules: {
      // Declared by types/gpui-kit.d.ts and answered by the app's runtime, so
      // no path on disk resolves them.
      'import-x/no-unresolved': ['error', { ignore: ['^gpui', '^herdr$'] }],
    },
  },

  {
    // The app takes a mod's view from its entry module's default export.
    files: ['src/*/main.ts', 'demo/driver.ts'],
    rules: { 'import-x/no-default-export': 'off' },
  },
];
