#!/usr/bin/env bash
# A scripted coding agent for the tour: it prints a session and reports its
# state over OSC 7501, so the agents list and the sidebar's icons come alive.
# Usage: demo/agent.sh <working|blocked|done>
set -euo pipefail

# It reports itself as Claude Code, so the app draws it as one.
state() { printf '\e]7501;state=%s:app=claude\a' "$1"; }
# Seconds between lines: the one at work is slower, to still be typing when
# the tour reaches it.
pace=1.2
say() {
  printf '%b\n' "$1"
  sleep "${2:-$pace}"
}

dim=$'\e[2m' bold=$'\e[1m' yellow=$'\e[33m' green=$'\e[32m' red=$'\e[31m' off=$'\e[0m'

clear
state working
say "${bold}${yellow}❯${off} ${bold}$(basename "$PWD")${off} ${dim}· agent session${off}\n" 0.6

case ${1:?usage: demo/agent.sh <working|blocked|done>} in
  working)
    pace=2
    say "${bold}›${off} make the checkout flow handle a declined card"
    say "${dim}● Reading app/cart.tsx, app/checkout.tsx${off}"
    say "${dim}● Searching for \"declined\" in app/ — 0 matches${off}"
    say "  Checkout has no error state yet: adding one."
    say "${dim}● Editing app/checkout.tsx${off}"
    say "    ${green}+ const [error, setError] = useState<string>();${off}" 0.4
    say "    ${green}+ if (res.status === 402) setError('Card declined');${off}" 0.4
    say "    ${red}- await pay(cart);${off}"
    say "${dim}● Editing app/copy.ts${off}"
    say "    ${green}+ declined: 'Your card was declined. Try another one.',${off}"
    say "${dim}● Running pnpm test app/checkout${off}" 2.5
    say "  ${green}✓${off} checkout › shows a declined card ${dim}(18ms)${off}" 0.4
    say "  ${green}✓${off} checkout › retries with a new card ${dim}(11ms)${off}"
    say "${dim}● Writing a story for the error state${off}"
    sleep 600
    ;;
  blocked)
    say "${bold}›${off} plan the staging database upgrade"
    say "${dim}● Reading terraform/db.tf${off}"
    say "  Postgres 15 → 16 needs a replacement of the staging instance."
    state blocked
    say "\n${yellow}?${off} Run ${bold}terraform apply -target=module.db${off} on staging? ${dim}[y/n]${off}" 600
    ;;
  done)
    say "${bold}›${off} fix the broken links in the guides"
    say "${dim}● Checking 42 links in guides/${off}"
    say "${dim}● Editing guides/setup.md, guides/deploy.md${off}"
    say "  ${green}✓${off} 3 links fixed, all 42 resolve"
    state 'done'
    sleep 600
    ;;
esac
