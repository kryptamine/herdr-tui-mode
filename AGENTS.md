# AGENTS.md

A Herdr app mod in TypeScript. README.md has the layout and the commands.

## Language

Everything written into this repository is in English: code comments, commit
messages, documentation, test names. Only the conversation with the user
follows the user's language.

## Rules

- Comments: [.claude/rules/comments.md](.claude/rules/comments.md).
- Commits: [.claude/rules/commits.md](.claude/rules/commits.md). No co-author
  trailer.

## Working on the mod

- The app's API is `types/gpui-kit.d.ts` (modules `gpui-kit`, `gpui-base`,
  `herdr`) and `~/.config/herdr-app/AGENTS.md`. Don't edit either.
- `logic.ts` imports nothing, so node:test runs it; keep what can be pure there.
- Before reporting: `pnpm typecheck && pnpm lint && pnpm test`, then
  `pnpm sync && pnpm check` and look at the app (`herdr-app shot`).
