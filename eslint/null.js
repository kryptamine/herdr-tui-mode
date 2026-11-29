// The files that say null, each for what it hands null to.
export default [
  {
    // The app's data says null for "none": a space's machine is null for this
    // computer, a pane's status and name are null when it has none.
    files: ['mods/tui/sidebar.ts', 'mods/tui/git.ts', 'mods/tui/test/*.test.ts'],
    rules: { 'unicorn/no-null': 'off' },
  },
];
