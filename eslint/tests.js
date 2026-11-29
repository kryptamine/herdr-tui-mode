// A test, run by node:test.
export default [
  {
    files: ['**/*.test.ts'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      // A test says what it is protecting. Spelling out the type of every
      // callback it hands a runner gets in the way of reading that.
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/typedef': 'off',
      // node:test's describe and it return promises the runner awaits itself.
      '@typescript-eslint/no-floating-promises': 'off',
      // A helper's argument says at the call what the case is about, even
      // where every case of the file says the same.
      'unicorn/no-unnecessary-parameters': 'off',
    },
  },
];
