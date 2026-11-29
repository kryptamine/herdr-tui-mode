import path from 'node:path';

// Every path a plugin reads is anchored here, not at the process working
// directory: an editor runs ESLint from wherever the file is.
export const repoRoot = path.dirname(import.meta.dirname);

// A union is of named types, never of shapes written into it, so it reads as
// a list of names.
export const namedUnionMembers = {
  selector: 'TSUnionType > TSTypeLiteral',
  message: 'Name each member of a union as a type of its own, then join the names.',
};
