---
description: How to write comments, and what never to comment
---

# Comments

Every language this repository holds: TypeScript and the JavaScript configs.
The rules cover every kind of comment — doc comments on any declaration, and
inline ones inside a function.

## Rules

- Comment only where the intent is not obvious at a glance. Obvious code gets
  none, exported or not; a comment that expands the identifier's name is worse
  than silence.
- **A comment is at most three lines.** A hard cap. A longer explanation belongs
  in the README, or in `~/.config/herdr-app/AGENTS.local.md` when it is a limit
  of the app, with one line here pointing at it.
- A comment on a declaration reads as a sentence: it says what the declaration
  is for and skips the name. An inline comment inside a function needs neither
  the name nor a full sentence.
- Comments are `//` lines, doc comments too. **No TSDoc tag that restates the
  signature**: `@param`, `@returns` and `@type` repeat the types. Write the
  sentence the types cannot.
- Say what the thing does, and why when that is not obvious. Call sites move,
  so who calls it or when it runs stays out.
- Provenance stays in `git log`: no probe, issue, session or commit. A
  _measured value_ is worth stating.
- A contract is stated where it is relied on.
- **Keep a comment that stops a reader "fixing" the code**: a measured
  constant, a constraint the app's runtime imposes, an ordering that matters,
  a case that looks unhandled and is not.
- Plain words. A sentence that needs a second read is rewritten shorter.
- **A suppression names its rule and says why in the same line**: an
  `eslint-disable-next-line` names the rule; a `@ts-expect-error` says what the
  compiler cannot see.
- In tests, a comment says what the case protects — the behaviour that would
  otherwise be lost.
- A field, method or constant deleted takes its comment with it.

## Examples

Good, a constraint a reader would otherwise "simplify" away:

```ts
// The app closes a popup on Esc without asking the mod: leave no copy-mode
// selection behind.
onClosed(): void {
```

Good, a measured value, with the story left out:

```ts
// focused().selection lags a command by a few ms: wait up to 300ms for it.
const SELECTION_WAIT_MS = 300;
```

Good, a test comment that says what the case protects:

```ts
// The cursor sits on a blank at the line's end, so `w` from the last word
// lands on the next line's first word, not past it.
it('w crosses to the next line', () => {
```

## Comment pass

Write the code first. As the last step before reporting, check the comments
this change added or touched against the rules above. Edit comments only, never
code.
