#!/usr/bin/env bash
# Tests for clone-repo.sh against a repository served over file:// (GITHUB_SERVER_URL), through a fake
# git in the PATH that answers each call that would reach GitHub (the clone, the sparse checkout and a
# later fetch) from a plan and logs what it was given; on "ok" it hands the call to the real git, which
# reaches the file:// server also for git@github.com: URLs.
#   bash .github/scripts/clone-repo.test.sh
# Conditions are single-quoted on purpose: check() evaluates them later.
# shellcheck disable=SC2016
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
failures=0
root="$(mktemp -d)"
# agents_started: the pids of the ssh-agents the case started, from what the ssh-agent in the PATH logged.
agents_started() { sed -n 's/^SSH_AGENT_PID=\([0-9]*\);.*/\1/p' "$@" 2> /dev/null || true; }
# The ssh-agents a clone over SSH leaves up for the rest of the job.
cleanup() {
  local pid
  for pid in $(agents_started "$root"/case.*/agents); do kill "$pid" 2> /dev/null || true; done
  rm -rf "$root"
}
trap cleanup EXIT

# No machine or user git config (hooks, headers) and no background maintenance, whose lock a local clone may copy.
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=maintenance.auto GIT_CONFIG_VALUE_0=false
REAL_GIT="$(command -v git)"
export REAL_GIT
TOKEN="ghs_job-token-of-the-test"
SERVER="file://$root/server"
# A deploy key of the test's own: KEY is its private half, as the secret holds it; PUBLIC, what an agent lists.
ssh-keygen -q -t ed25519 -N "" -C "" -f "$root/deploy_key"
KEY="$(cat "$root/deploy_key")"
PUBLIC="$(cut -d ' ' -f 2 "$root/deploy_key.pub")"
KEY_BODY="$(sed -n 2p "$root/deploy_key")"

# The repository on the fake server: two commits, so a clone at depth 1 is shallow, and two folders, so
# a sparse clone shows which ones it checked out.
git init --quiet -b main "$root/source"
mkdir -p "$root/source/public/declaracion" "$root/source/other"
echo v1 > "$root/source/public/declaracion/v1"
git -C "$root/source" add . && git -C "$root/source" -c user.name=t -c user.email=t@t commit --quiet -m one
FIRST="$(git -C "$root/source" rev-parse HEAD)"
echo other > "$root/source/other/file"
git -C "$root/source" add . && git -C "$root/source" -c user.name=t -c user.email=t@t commit --quiet -m two
git clone --quiet --bare "$root/source" "$root/server/ERPlora/saas.git"
git -C "$root/server/ERPlora/saas.git" config uploadpack.allowFilter true

# The fake git: for clone, sparse-checkout and fetch, one answer per call from $PLAN (one word per call, the
# last repeating): ok (the real git), fail (GitHub's 403, after leaving a partial clone) or hang. Each of
# those calls is logged to $CALLS as "<command> existed=<yes|no> agent=<the public keys its ssh-agent holds>
# key_in_env=<yes|no> ssh=[<GIT_SSH_COMMAND>] header=<the extraheader git sees> args=<argv>".
mkdir -p "$root/bin"
cat > "$root/bin/git" <<'SHEOF'
#!/usr/bin/env bash
set -euo pipefail
args=("$@") dir=""
while [ "${args[0]:-}" = -C ]; do dir="${args[1]}" args=("${args[@]:2}"); done
command="${args[0]:-}"
case "$command" in clone) target="${args[${#args[@]}-1]}" ;; sparse-checkout | fetch) target="$dir" ;; *) exec "$REAL_GIT" "$@" ;; esac
plan=($(cat "$PLAN"))
served="$(wc -l < "$CALLS" | tr -d ' ')"
answer="${plan[$((served < ${#plan[@]} ? served : ${#plan[@]} - 1))]}"
header="$("$REAL_GIT" config --get "http.$GITHUB_SERVER_URL/.extraheader" || true)"
agent="$({ ssh-add -L 2> /dev/null || true; } | cut -d ' ' -f 2 | paste -sd , -)"
key_in_env="$(env | grep -q "BEGIN OPENSSH PRIVATE KEY" && echo yes || echo no)"
echo "$command existed=$([ -e "$target" ] && echo yes || echo no) agent=$agent key_in_env=$key_in_env" \
  "ssh=[${GIT_SSH_COMMAND:-}] header=$header args=$*" >> "$CALLS"
case "$answer" in
  fail) if [ "$command" = clone ]; then mkdir -p "$target/.git"; fi
    echo "fatal: unable to access '$GITHUB_SERVER_URL': The requested URL returned error: 403" >&2
    exit 128 ;;
  hang) exec sleep 10 ;;
esac
exec "$REAL_GIT" -c "url.$GITHUB_SERVER_URL/.insteadOf=git@github.com:" "$@"
SHEOF
chmod +x "$root/bin/git"
# The ssh-agent in the PATH: the real one, with what it prints (the agent's pid, when it starts one) logged to $AGENTS.
REAL_SSH_AGENT="$(command -v ssh-agent)"
export REAL_SSH_AGENT
cat > "$root/bin/ssh-agent" <<'SHEOF'
#!/usr/bin/env bash
set -euo pipefail
"$REAL_SSH_AGENT" "$@" | tee -a "$AGENTS"
SHEOF
chmod +x "$root/bin/ssh-agent"

# clone <plan> [<path>...]: runs clone-repo.sh ERPlora/saas (at $commit, when set) into $work/saas with 3 attempts, no wait between
# them, each cut at 3 s, and the job's token; $key is its SSH_KEY, and $settings (VAR=value words) overrides
# that environment. No ssh-agent of the machine's reaches it. Sets status (its exit code), elapsed (its
# seconds) and work: $work/out.log (its output), $work/calls (the fake git's log), $work/github_env and
# $work/agents (what the ssh-agents it started printed).
settings="" key="" commit=""
clone() {
  local plan="$1"
  shift
  work="$(mktemp -d "$root/case.XXXXXX")"
  printf '%s\n' "$plan" > "$work/plan"
  : > "$work/calls"
  : > "$work/github_env"
  : > "$work/agents"
  status=0
  local started="$SECONDS"
  # shellcheck disable=SC2086
  env -u SSH_AUTH_SOCK -u SSH_AGENT_PID -u GIT_SSH_COMMAND PATH="$root/bin:$PATH" PLAN="$work/plan" \
    CALLS="$work/calls" AGENTS="$work/agents" GITHUB_SERVER_URL="$SERVER" GITHUB_ENV="$work/github_env" \
    GH_TOKEN="$TOKEN" SSH_KEY="$key" ATTEMPTS=3 RETRY_DELAY_SECONDS=0 ATTEMPT_TIMEOUT_SECONDS=3 $settings \
    bash "$here/clone-repo.sh" "ERPlora/saas$commit" "$work/saas" "$@" > "$work/out.log" 2>&1 || status=$?
  elapsed=$((SECONDS - started))
  settings="" key="" commit=""
}

# later <git args>: runs git (the fake one) as a later step of the job would, with the variables the clone
# left in GITHUB_ENV, and exits as it does.
later() {
  local variables=() line
  while IFS= read -r line; do variables+=("$line"); done < "$work/github_env"
  env -u SSH_AUTH_SOCK -u SSH_AGENT_PID -u GIT_SSH_COMMAND PATH="$root/bin:$PATH" PLAN="$work/plan" \
    CALLS="$work/calls" GITHUB_SERVER_URL="$SERVER" ${variables[@]+"${variables[@]}"} \
    git "$@" >> "$work/out.log" 2>&1
}

check() {
  local name="$1" condition="$2"
  if (eval "$condition"); then
    echo "ok   - $name"
  else
    echo "FAIL - $name"
    sed 's/^/       /' "$work/out.log" "$work/calls"
    failures=$((failures + 1))
  fi
}

# calls <command>: how many times the fake git was asked for <command>.
calls() { grep -c "^$1 " "$work/calls" || true; }
took_under() { [ "$elapsed" -lt "$1" ]; }
took_at_least() { [ "$elapsed" -ge "$1" ]; }
cloned() { [ "$status" -eq 0 ] && [ "$(git -C "$work/saas" rev-parse --is-shallow-repository)" = true ]; }
# not_downloaded <path>: the clone does not hold the file at <path> (rev-list prints it as missing, without fetching it).
not_downloaded() {
  git -C "$work/saas" rev-list --objects --missing=print HEAD | grep -qx "?$(git -C "$root/source" rev-parse "HEAD:$1")"
}
refused() { [ "$status" -ne 0 ] && [ ! -e "$work/saas" ] && grep -qE "::error::.*$1" "$work/out.log"; }
lower() { printf '%s' "$1" | tr '[:upper:]' '[:lower:]'; }
# every_call_has_the_token: each logged call carried "Authorization: Basic <base64 of x-access-token:<token>>".
every_call_has_the_token() {
  local line name scheme credentials
  [ -s "$work/calls" ] && while read -r line; do
    line="${line#* header=}"
    read -r name scheme credentials <<< "${line%% args=*}"
    [ "$(lower "$name $scheme")" = "authorization: basic" ] || return 1
    [ "$(printf '%s' "$credentials" | base64 -d)" = "x-access-token:$TOKEN" ] || return 1
  done < "$work/calls"
}
# every_call_over_ssh: each logged call had the deploy key in its ssh-agent, never in its environment, checked
# github.com's host key against the known_hosts beside the script and carried no token.
every_call_over_ssh() {
  local line
  [ -s "$work/calls" ] && while read -r line; do
    [[ "$line" == *" agent=$PUBLIC key_in_env=no ssh=["* ]] || return 1
    [[ "$line" == *"-o StrictHostKeyChecking=yes"* && "$line" == *"-o UserKnownHostsFile=$here/known_hosts"* ]] || return 1
    [[ "$line" == *"] header= args="* ]] || return 1
  done < "$work/calls"
}
# none_alive [<pid>...]: at least one pid, and none of them is still running after up to 2 s (a stopped agent
# only gets a SIGTERM).
none_alive() {
  local pid
  [ "$#" -gt 0 ] || return 1
  for pid in "$@"; do
    for _ in $(seq 20); do
      if ! kill -0 "$pid" 2> /dev/null; then break; fi
      sleep 0.1
    done
    ! kill -0 "$pid" 2> /dev/null || return 1
  done
}
# key_in <file>...: the private half of the deploy key is in one of the files.
key_in() { grep -qF "$KEY_BODY" "$@" 2> /dev/null; }
# pinned_hosts: "<fingerprint> <host>" of each key in the known_hosts beside the script, sorted.
pinned_hosts() { ssh-keygen -lf "$here/known_hosts" | awk '{ print $2, $3 }' | sort; }
# masked_first: the log opens by masking the credentials the first call carried, before git could print them.
masked_first() {
  local header
  header="$(head -n 1 "$work/calls")"
  header="${header%% args=*}"
  [ "$(head -n 1 "$work/out.log")" = "::add-mask::${header##* }" ]
}

# --- clones -------------------------------------------------------------------------------------
clone "ok"
check "a clone without paths brings the whole tree, at depth 1" \
  'cloned && [ -f "$work/saas/public/declaracion/v1" ] && [ -f "$work/saas/other/file" ]'

clone "ok" public/declaracion
check "a clone with paths checks out and downloads only those, at depth 1" \
  'cloned && [ -f "$work/saas/public/declaracion/v1" ] && [ ! -e "$work/saas/other" ] && not_downloaded other/file'
check "the clone and the sparse checkout (which fetches the paths' files) both reach GitHub as the job's token" \
  '[ "$(calls clone)" = 1 ] && [ "$(calls sparse-checkout)" = 1 ] && every_call_has_the_token'
check "the token is in neither git's arguments nor the clone's config" \
  '! grep -qF "$TOKEN" "$work/calls" && ! grep -rqiE "extraheader|basic" "$work/saas/.git/config"'
check "the header's credentials are masked in the job's log before any call to GitHub" 'masked_first'

# --- GitHub failing -----------------------------------------------------------------------------
clone "fail ok" public/declaracion
check "a clone GitHub refuses (403) is retried and ends in green" 'cloned && [ "$(calls clone)" = 2 ]'
check "the partial clone of a failed attempt is gone before the next" \
  '[ "$(grep "^clone " "$work/calls" | sed -n 2p | grep -c "existed=no")" = 1 ]'

clone "ok fail ok" public/declaracion
check "a failed sparse checkout is retried from a new clone" \
  'cloned && [ "$(calls clone)" = 2 ] && [ "$(calls sparse-checkout)" = 2 ] && [ -f "$work/saas/public/declaracion/v1" ]'

clone "hang ok"
check "a hung attempt is cut at the attempt's timeout and retried" 'cloned && [ "$(calls clone)" = 2 ] && took_under 8'

clone "hang ok" public/declaracion
check "a hung partial clone is cut at the attempt's timeout and retried" \
  'cloned && [ "$(calls clone)" = 2 ] && took_under 8'

clone "ok hang ok" public/declaracion
check "a hung sparse checkout is cut at the attempt's timeout and retried from a new clone" \
  'cloned && [ "$(calls clone)" = 2 ] && [ "$(calls sparse-checkout)" = 2 ] && took_under 8'

clone "fail"
check "a clone that never passes ends in red with an ::error:: that names the repository, and no folder" \
  'refused "ERPlora/saas" && [ "$(calls clone)" = 3 ]'

settings="ATTEMPTS="
clone "fail"
check "by default it tries 5 times" 'refused "ERPlora/saas" && [ "$(calls clone)" = 5 ]'

settings="RETRY_DELAY_SECONDS=2"
clone "fail ok"
check "it waits RETRY_DELAY_SECONDS before trying again" 'cloned && took_at_least 2'

# --- one commit, as the submodule of another repository records it ---------------------------------
commit="@$FIRST"
clone "ok"
check "with @<commit>, it checks out that commit and not the newest, at depth 1, as the job's token" \
  'cloned && [ "$(git -C "$work/saas" rev-parse HEAD)" = "$FIRST" ] && [ ! -e "$work/saas/other" ] &&
   [ "$(calls fetch)" = 1 ] && every_call_has_the_token'
check "and the token is in neither git's arguments nor the clone's config" \
  '[ -f "$work/saas/.git/config" ] && ! grep -qF "$TOKEN" "$work/calls" && ! grep -qiE "extraheader|basic" "$work/saas/.git/config"'

commit="@$FIRST"
clone "fail ok"
check "a commit GitHub refuses (403) is retried from an empty folder and ends in green" \
  'cloned && [ "$(calls fetch)" = 2 ] && [ -f "$work/saas/public/declaracion/v1" ]'

commit="@$FIRST"
clone "hang ok"
check "a hung download of a commit is cut at the attempt's timeout and retried" \
  'cloned && [ "$(calls fetch)" = 2 ] && took_under 8'

commit="@$FIRST"
clone "fail"
check "a commit that never comes ends in red with an ::error:: that names the repository, and no folder" \
  'refused "ERPlora/saas" && [ "$(calls fetch)" = 3 ]'

for commit in "@" "@main" "@${FIRST:0:12}"; do
  asked="$commit"
  clone "ok"
  check "ERPlora/saas$asked is refused before any call to GitHub: it takes a whole commit" \
    'refused "commit" && [ ! -s "$work/calls" ]'
done

commit="@$FIRST"
clone "ok" public/declaracion
check "a commit with paths is refused before any call to GitHub" 'refused "paths" && [ ! -s "$work/calls" ]'

# --- a private repository, over SSH with its deploy key -----------------------------------------
key="$KEY" settings="GH_TOKEN="
clone "ok" public/declaracion
check "with SSH_KEY, the clone goes over SSH to git@github.com:ERPlora/saas.git and checks out only the paths" \
  'cloned && [ -f "$work/saas/public/declaracion/v1" ] && [ ! -e "$work/saas/other" ] && not_downloaded other/file &&
   grep -q "^clone .* args=.* git@github.com:ERPlora/saas.git " "$work/calls"'
check "the clone and the sparse checkout reach GitHub with the key in an ssh-agent, and github.com's host key pinned" \
  '[ "$(calls clone)" = 1 ] && [ "$(calls sparse-checkout)" = 1 ] && every_call_over_ssh'
check "the key is in neither git's arguments, its environment, the clone's config nor GITHUB_ENV" \
  '[ -f "$work/saas/.git/config" ] && ! key_in "$work/calls" "$work/saas/.git/config" "$work/github_env" &&
   ! grep -qiE "sshcommand|extraheader" "$work/saas/.git/config"'
check "a later git command of the job (a fetch) reaches the repository through the agent GITHUB_ENV names" \
  'later -C "$work/saas" fetch --quiet origin && [ "$(calls fetch)" = 1 ] && every_call_over_ssh'

key="$KEY" settings="GH_TOKEN="
clone "fail ok"
check "a clone over SSH GitHub refuses is retried with the same agent and ends in green" \
  'cloned && [ "$(calls clone)" = 2 ] && every_call_over_ssh'

key="not a private key" settings="GH_TOKEN="
clone "ok"
check "a SSH_KEY ssh-add cannot load is refused before any call to GitHub, and leaves no agent behind" \
  'refused "SSH_KEY" && [ "$(calls clone)" = 0 ] && [ ! -s "$work/github_env" ] && none_alive $(agents_started "$work/agents")'

check "the known_hosts beside the script pins github.com's published host keys (ed25519, ECDSA, RSA), and nothing else" \
  '[ "$(pinned_hosts)" = "$(printf "%s github.com\n" SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU \
     SHA256:p2QAMXNIC1TJYWeIOttrVc98/R1BUFWu3/LiyKgUfQM SHA256:uNiVztksCsDhcc0u9e8BujQXVUpKZIDTMczCvj3tD2s | sort)" ]'

# --- what it is given ---------------------------------------------------------------------------
settings="GH_TOKEN="
clone "ok"
check "without SSH_KEY or GH_TOKEN it refuses, before any call to GitHub" \
  'refused "SSH_KEY.*GH_TOKEN" && [ "$(calls clone)" = 0 ]'

for setting in ATTEMPTS=0 ATTEMPTS=x RETRY_DELAY_SECONDS=-1 ATTEMPT_TIMEOUT_SECONDS=0; do
  settings="$setting"
  clone "ok"
  check "$setting is refused before any call to GitHub" 'refused "${setting%%=*}" && [ "$(calls clone)" = 0 ]'
done

work="$(mktemp -d "$root/case.XXXXXX")"
: > "$work/calls"
status=0
GH_TOKEN="$TOKEN" bash "$here/clone-repo.sh" ERPlora/saas > "$work/out.log" 2>&1 || status=$?
check "a missing argument is refused" '[ "$status" -ne 0 ] && grep -q "::error::usage" "$work/out.log"'

echo
if [ "$failures" -gt 0 ]; then
  echo "$failures test(s) failed"
  exit 1
fi
echo "all tests passed"
