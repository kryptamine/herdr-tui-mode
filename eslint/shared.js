import path from 'node:path';

// Every path a plugin reads is anchored here, not at the process working
// directory: an editor runs ESLint from wherever the file is.
export const repoRoot = path.dirname(import.meta.dirname);
