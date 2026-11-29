---
name: pr
description: 'Use when writing a pull request body, or before `gh pr create` or `gh pr edit --body`.'
metadata:
  upstream: 'https://github.com/mattpocock/skills/tree/6fd947921b935b7e1e69293a200400f0fdd5c15f/skills/engineering/pr'
  license: 'MIT, Copyright (c) 2026 Matt Pocock'
  credits:
    skill: show-me
    author: Dex Horthy
    organisation: Humanlayer
    url: 'https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md'
---

# PR

Every pull request body here follows
[.github/pull_request_template.md](../../../.github/pull_request_template.md).
Read it, fill each section as below, and delete its HTML comments. Keep the
`Before merging` checklist, ticking only what is true. Pass the body with
`gh pr create --body-file` so the Markdown survives the shell.

Skip preambles and keep prose brief. Use the words
[RECIPE.md](../../../RECIPE.md) and [README.md](../../../README.md) use:
overlay, prefix, hint, resize mode, copy mode, sidebar, space, tab, pane,
layout, mod. Write in English, whatever language the request came in. Add no
"Generated with" line or other attribution, for the same reason
[AGENTS.md](../../../AGENTS.md) forbids a co-author trailer in a commit.

## Summary

Pick the smallest view that makes the key point clear, and put a line of why
beside it. Link the issue with `Closes #N`, or `Refs #N` when the issue stays
open after this pull request.

- Logic or an algorithm as pseudocode:

```text
on(key in copy mode)
  move the cursor the mod keeps
  SelectionSync draws the latest span
    keep the start if it holds, adjust only the end
```

- Runtime control flow as a call tree:

```text
Overlay.press
  prefixAction
    runOnce
      run('pane.split', { direction: 'right' })
  CopyMode.key
    SelectionSync.want
```

- File responsibility or a broad refactor as a shallow file tree:

```text
src/tui/
├── overlay.ts   # ctrl-b: prefix and resize modes
├── copy.ts      # copy mode: keys move a cursor the mod keeps
├── sync.ts      # draws that state as the terminal selection
└── logic.ts     # pure: keymaps, motions, spans, search
```

- Component interaction or data flow with Mermaid:

```mermaid
sequenceDiagram
    participant Key
    participant CopyMode
    participant Sync as SelectionSync
    participant App
    Key->>CopyMode: j
    CopyMode->>Sync: want(span)
    Sync->>App: adjust_selection down
    App-->>Sync: selection
```

- A `diff` when the point is what changes and the surrounding shape already
  exists. Match the diff shape to the topic:

```diff
 Overlay.press
   CopyMode.key
-    adjust, then collapse onto the end
+    step the cursor
+    SelectionSync.want(span)
```

- The whole block when most of it is new, when omitted context would hide
  ownership or order, or when the reader needs a copyable target shape.

Place each visual next to the short text it supports. Keep only the calls,
files, fields, states and boundaries needed to make the point. One view is
usually enough, several are sometimes needed, all of them never are.

## Evidence

Concrete evidence the change works: a before and an after.

- The app is S-tier when the change is visible there: a `herdr-app shot` of
  the overlay or the sidebar, or a frame of `demo/record.sh` when the tour
  shows it; the screen described in text when one is not to hand.
- Execution-based evidence is A-tier: the exact test in `src/tui/test/` that
  failed and now passes, named, with its output; a `herdr-app do` or
  `herdr-app status` run and what it printed.
- CI green is the floor, not evidence. Say it only in the checklist.

## Merge Danger

**Door:** `one-way` or `two-way`. A two-way door is cheap to walk back. Here
the usual one-way doors are a binding `keys.json` merges into users'
`keys.json`, a renamed layout, theme or mod folder that installs already
point at, a path in `mods/tui` that herdr.dev copies, and a tag a release
has pushed.

**Blast Radius:** one word, then a line of what could break and for whom: the
prefix, copy mode, the sidebar, the layout, the herdr.dev install, the demo.
