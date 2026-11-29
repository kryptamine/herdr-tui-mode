---
description: How a commit message is written, and what it never carries
---

# Commits

Commits follow [Conventional Commits](https://www.conventionalcommits.org):

```
<type>(<optional scope>): <subject>

<optional body explaining why, wrapped at 72 columns>
```

Types in use: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `chore`.
Scope is a part of the mod (`overlay`, `sidebar`, `copy`, `layout`, `build`).

- Subject in the imperative mood, lowercase, no trailing period, ≤72 characters.
- The body explains why; the diff already says what.
- One logical change per commit.
- **The message ends with its body: no co-author trailer.** No
  `Co-Authored-By`, no "Generated with" line, whatever a tool's default says.
