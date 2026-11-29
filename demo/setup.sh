#!/usr/bin/env bash
# Builds the demo's home: four sample repos, each with its own git state for
# the sidebar to show, and a neutral shell prompt. Usage: demo/setup.sh <home>
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
home=${1:?usage: demo/setup.sh <home>}
work=$home/work
remotes=$home/remotes
rm -rf "$home"
mkdir -p "$work" "$remotes"

g() { git -c user.name=Demo -c user.email=demo@example.com "$@"; }

repo() {
  mkdir -p "$work/$1"
  cd "$work/$1"
  git init -q -b main
  printf '# %s\n' "$1" > README.md
  g add . && g commit -qm "chore: init $1"
}

publish() {
  git clone -q --bare . "$remotes/$1.git"
  git remote add origin "$remotes/$1.git"
  git push -q -u origin "$(git branch --show-current)"
}

# api: two commits ahead of origin and three changed files.
repo api
mkdir -p src tests
printf 'export const orders = () => 200;\n' > src/orders.ts
g add . && g commit -qm 'feat: orders endpoint'
publish api
printf 'export const retry = 3;\n' > src/retry.ts
g add . && g commit -qm 'feat: retry failed payments'
printf '// idempotency key\n' >> src/orders.ts
g commit -qam 'fix: idempotency key on retries'
printf '// wip\n' >> src/orders.ts
printf 'test("retry")\n' > tests/retry.test.ts
printf 'notes\n' > NOTES.md
cp "$here/test-run.txt" "$work/api/.test-run.txt"
printf '.test-run.txt\n' >> .git/info/exclude

# web: a feature branch one commit behind origin, one file changed.
repo web
mkdir -p app
printf 'export const Cart = () => null;\n' > app/cart.tsx
g add . && g commit -qm 'feat: cart page'
git checkout -q -b feat/checkout
publish web
other=$home/.web-other
git clone -q -b feat/checkout "$remotes/web.git" "$other"
(cd "$other" && printf 'export const copy = {};\n' > app/copy.ts && g add . && g commit -qm 'chore: copy tweaks' && git push -q)
rm -rf "$other"
git fetch -q
printf 'export const Checkout = () => null;\n' > app/checkout.tsx

repo infra
repo docs

cat > "$home/.bashrc" <<'RC'
export PS1='\[\e[1;33m\]\W\[\e[0m\] \[\e[35m\]$(git branch --show-current 2>/dev/null)\[\e[0m\] \[\e[33m\]❯\[\e[0m\] '
export BASH_SILENCE_DEPRECATION_WARNING=1 CLICOLOR=1 GIT_PAGER=cat
RC
