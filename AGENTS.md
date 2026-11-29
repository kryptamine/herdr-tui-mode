# AGENTS.md

A Herdr app mod in TypeScript. README.md says what it is;
docs/development.md has the layout and the commands.

## Language

Everything written into this repository is in English: code comments, commit
messages, documentation, test names. Only the conversation with the user
follows the user's language.

## Rules

- Comments: [.claude/rules/comments.md](.claude/rules/comments.md).
- Commits: [.claude/rules/commits.md](.claude/rules/commits.md). No co-author
  trailer.
- Pull requests: the `pr` skill,
  [.claude/skills/pr/SKILL.md](.claude/skills/pr/SKILL.md), and
  `.github/pull_request_template.md`. Changes reach `main` only through one.

## Working on the mod

- The app's API is `types/gpui-kit.d.ts` (modules `gpui-kit`, `gpui-base`,
  `herdr`) and `~/.config/herdr-app/AGENTS.md`. Don't edit either.
- Source is `src/tui/`. `mods/tui/*.js` is its build, committed because
  herdr.dev installs by copying; never edit it by hand.
- `logic.ts` imports nothing, so node:test runs it; keep what can be pure there.
- A change users see updates `RECIPE.md` too: it is the herdr.dev brief.
- Before reporting: `pnpm typecheck && pnpm lint && pnpm test`, then
  `pnpm sync && pnpm check` and look at the app (`herdr-app shot`). Commit the
  rebuilt `mods/tui` with its source; `pnpm verify` fails when they differ.
