#!/usr/bin/env bash
# Clones a GitHub repository at depth 1, retrying a failed attempt:
#   GH_TOKEN=<token> bash .github/scripts/clone-repo.sh <owner/name> <dir> [<path>...]
#   SSH_KEY=<deploy key> bash .github/scripts/clone-repo.sh <owner/name> <dir> [<path>...]
# With paths, only those are checked out, and only their files are downloaded. <owner/name>@<commit>, the whole hash
# and no paths, checks that commit out instead of the newest: a submodule, at the one its parent repository records.
# A public repository goes as the job's token. GitHub limits anonymous clones from its shared runners and refuses
# them with a 403. git only offers credentials after a 401, which a public repository never asks for, so the token
# goes up front in an Authorization header, on every call that reaches GitHub: the clone, the fetch of a commit and, in
# a sparse clone, the checkout that fetches the paths' files. It goes through git's environment, so it is in neither
# the arguments nor the clone's config.
# A private repository, which the job's token cannot read, goes over SSH with its read-only deploy key, which works
# the same while the repository is public. The key goes into an ssh-agent through a pipe, never into a file, an
# argument, git's environment or the clone's config, and ssh accepts only the github.com host keys in known_hosts.
# The agent stays up for the rest of the job (GITHUB_ENV), so later git commands in the clone (a fetch) reach it too.
# An attempt that fails (a 403, a 5xx, a cut or hung connection) starts over from an empty folder: ATTEMPTS in all,
# RETRY_DELAY_SECONDS apart, each cut at ATTEMPT_TIMEOUT_SECONDS.
#
# Env: SSH_KEY or GH_TOKEN; GITHUB_ENV (set by Actions) with SSH_KEY; optional ATTEMPTS (5), RETRY_DELAY_SECONDS (10)
# and ATTEMPT_TIMEOUT_SECONDS (120).
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"

fail() {
  echo "::error::$*" >&2
  exit 1
}

[ "$#" -ge 2 ] || fail "usage: clone-repo.sh <owner/name>[@<commit>] <dir> [<path>...]"
repo="${1%%@*}" dir="$2" commit=""
if [[ "$1" == *@* ]]; then
  commit="${1#*@}"
  [[ "$commit" =~ ^[0-9a-f]{40}$ ]] || fail "$repo is asked for at '$commit', which is not a whole commit hash"
  [ "$#" -eq 2 ] || fail "$repo is asked for at a commit and with paths: it takes one or the other"
fi
shift 2
if [ -z "${SSH_KEY:-}${GH_TOKEN:-}" ]; then
  fail "neither SSH_KEY nor GH_TOKEN is set: GitHub refuses anonymous clones from its runners, so $repo is cloned" \
    "with its deploy key or as the job's token"
fi
attempts="${ATTEMPTS:-5}" delay="${RETRY_DELAY_SECONDS:-10}" timeout="${ATTEMPT_TIMEOUT_SECONDS:-120}"
if ! [[ "$attempts" =~ ^[1-9][0-9]*$ ]]; then
  fail "ATTEMPTS must be a whole number of 1 or more, not '$attempts'"
fi
if ! [[ "$delay" =~ ^[0-9]+$ ]]; then
  fail "RETRY_DELAY_SECONDS must be a whole number of 0 or more, not '$delay'"
fi
if ! [[ "$timeout" =~ ^[1-9][0-9]*$ ]]; then
  fail "ATTEMPT_TIMEOUT_SECONDS must be a whole number of 1 or more, not '$timeout'"
fi

if [ -n "${SSH_KEY:-}" ]; then
  url="git@github.com:$repo.git"
  : "${GITHUB_ENV:?is not set: the agent with the deploy key reaches the later steps of the job through it}"
  eval "$(ssh-agent -s)" > /dev/null
  if ! printf '%s\n' "$SSH_KEY" | ssh-add -q -; then
    ssh-agent -k > /dev/null
    fail "SSH_KEY is not a private key ssh-add can load, so $repo cannot be cloned over SSH"
  fi
  unset SSH_KEY
  GIT_SSH_COMMAND="ssh -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$(printf %q "$here/known_hosts")"
  export GIT_SSH_COMMAND
  printf '%s\n' "SSH_AUTH_SOCK=$SSH_AUTH_SOCK" "SSH_AGENT_PID=$SSH_AGENT_PID" "GIT_SSH_COMMAND=$GIT_SSH_COMMAND" \
    >> "$GITHUB_ENV"
else
  server="${GITHUB_SERVER_URL:-https://github.com}"
  url="$server/$repo.git"
  credentials="$(printf 'x-access-token:%s' "$GH_TOKEN" | base64 | tr -d '\n')"
  echo "::add-mask::$credentials"
  export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0="http.$server/.extraheader"
  export GIT_CONFIG_VALUE_0="AUTHORIZATION: basic $credentials"
fi
echo "cloning $url${commit:+ at $commit} into $dir"

clone() {
  if [ -n "$commit" ]; then
    git init --quiet "$dir" &&
      timeout "$timeout" git -C "$dir" fetch --quiet --depth 1 "$url" "$commit" &&
      git -C "$dir" checkout --quiet --detach FETCH_HEAD
  elif [ "$#" -eq 0 ]; then
    timeout "$timeout" git clone --quiet --depth 1 "$url" "$dir"
  else
    timeout "$timeout" git clone --quiet --depth 1 --filter=blob:none --sparse "$url" "$dir" &&
      timeout "$timeout" git -C "$dir" sparse-checkout set "$@"
  fi
}

for attempt in $(seq "$attempts"); do
  rm -rf "$dir"
  if clone "$@"; then
    exit 0
  fi
  if [ "$attempt" -lt "$attempts" ]; then
    echo "attempt $attempt of $attempts to clone $repo failed; trying again in $delay s" >&2
    sleep "$delay"
  fi
done
rm -rf "$dir"
fail "could not clone $repo after $attempts attempt(s) (git's error above); if GitHub is down, re-run the job once it answers"
