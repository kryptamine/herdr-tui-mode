## Summary

<!--
The smallest view that makes the point: pseudocode, a call tree, a file
tree, a Mermaid diagram or a diff sketch, each beside one or two lines of
why. The diff already says what; this says why and its shape.
-->

Closes #

## Evidence

<!--
A before and an after: a failing then passing test, a `herdr-app shot` of
the overlay or the sidebar, a frame of `demo/record.sh`. CI is the gate;
show what you looked at beyond it.
-->

- **Before:**
  **After:**

## Merge Danger

<!--
A two-way door is cheap to walk back; a one-way door is not: a key that
users' keys.json now holds, a layout or theme renamed, an install path
herdr.dev copies from.
-->

**Door:** <!-- one-way or two-way -->

**Blast Radius:** <!-- one word: what could break, and for whom -->

## Before merging

- [ ] `pnpm typecheck && pnpm lint && pnpm test` pass locally.
- [ ] `pnpm sync && pnpm check` pass, and the app was looked at.
- [ ] `mods/tui` is rebuilt and committed with its source (`pnpm verify`).
- [ ] `RECIPE.md` is updated for a change users see.
- [ ] One logical change per commit, Conventional Commits, no co-author
      trailer.
- [ ] This pull request is one thing.
