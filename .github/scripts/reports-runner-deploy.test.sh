#!/usr/bin/env bash
# Tests for reports-runner-deploy.sh through a fake aws in the PATH, which logs each call and answers
# get-function-configuration as $FUNCTION says: present, missing (ResourceNotFoundException) or denied.
#   bash .github/scripts/reports-runner-deploy.test.sh
# Conditions are single-quoted on purpose: check() evaluates them later, with the variables they read (SC2016, SC2034).
# shellcheck disable=SC2016,SC2034
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
failures=0
root="$(mktemp -d)"
trap 'rm -rf "$root"' EXIT
IMAGE="123456789012.dkr.ecr.eu-west-1.amazonaws.com/erplora/reports-runner:abc123"

mkdir -p "$root/bin"
cat > "$root/bin/aws" <<'SHEOF'
#!/usr/bin/env bash
echo "$*" >> "$CALLS"
if [ "$1 $2" = "lambda get-function-configuration" ]; then
  case "$FUNCTION" in
    present) echo '{"FunctionName": "f"}' ;;
    missing) echo "An error occurred (ResourceNotFoundException) when calling the GetFunctionConfiguration operation" >&2; exit 254 ;;
    denied) echo "An error occurred (AccessDeniedException) when calling the GetFunctionConfiguration operation" >&2; exit 254 ;;
  esac
fi
SHEOF
chmod +x "$root/bin/aws"

# deploy <FUNCTION> [VAR=value...]: runs the script for prod with $IMAGE; its calls in $root/calls, its log in $root/out.
deploy() {
  local function="$1"
  shift
  : > "$root/calls"
  status=0
  env PATH="$root/bin:$PATH" CALLS="$root/calls" FUNCTION="$function" AWS_REGION=eu-west-1 ENVIRONMENT=prod \
    IMAGE="$IMAGE" "$@" bash "$here/reports-runner-deploy.sh" > "$root/out" 2>&1 || status=$?
}

check() {
  local name="$1" condition="$2"
  if (eval "$condition"); then
    echo "ok   - $name"
  else
    echo "FAIL - $name"
    failures=$((failures + 1))
  fi
}

called() { grep -qx -- "$1" "$root/calls"; }
line_of() { grep -nx -- "$1" "$root/calls" | cut -d: -f1; }
PUT="ssm put-parameter --name /erplora/prod/reports-runner/image_tag --value abc123 --overwrite --region eu-west-1"
UPDATE="lambda update-function-code --function-name erplora-prod-reports-runner --image-uri $IMAGE --region eu-west-1"
WAIT="lambda wait function-updated --function-name erplora-prod-reports-runner --region eu-west-1"

deploy present
check "an existing function: the deploy passes" '[ "$status" -eq 0 ]'
check "the image's tag goes to the environment's parameter" 'called "$PUT"'
check "the function is pointed at the image, after the tag is recorded" 'called "$UPDATE" && [ "$(line_of "$PUT")" -lt "$(line_of "$UPDATE")" ]'
check "and the deploy waits for the update to end" 'called "$WAIT" && [ "$(line_of "$UPDATE")" -lt "$(line_of "$WAIT")" ]'

deploy missing
check "a function not created yet: the deploy passes" '[ "$status" -eq 0 ]'
check "it records the tag the next infrastructure release creates the function with" 'called "$PUT"'
check "and updates no function" '! grep -q "update-function-code" "$root/calls"'
check "and says so" 'grep -q "does not exist yet" "$root/out"'

deploy denied
check "any other error reading the function fails the deploy" '[ "$status" -ne 0 ] && grep -q "::error::.*AccessDenied" "$root/out"'
check "and updates no function" '! grep -q "update-function-code" "$root/calls"'

deploy present ENVIRONMENT=pre IMAGE="${IMAGE/reports-runner:/reports-runner-pre:}"
check "pre has its own function and parameter" \
  'called "lambda update-function-code --function-name erplora-pre-reports-runner --image-uri ${IMAGE/reports-runner:/reports-runner-pre:} --region eu-west-1" && grep -q "^ssm put-parameter --name /erplora/pre/reports-runner/image_tag " "$root/calls"'

deploy present ENVIRONMENT=staging
check "an unknown environment is refused before any call" '[ "$status" -ne 0 ] && [ ! -s "$root/calls" ]'
deploy present IMAGE=erplora/reports-runner
check "an image without its tag is refused before any call" '[ "$status" -ne 0 ] && [ ! -s "$root/calls" ]'

if [ "$failures" -gt 0 ]; then
  echo "$failures test(s) failed"
  exit 1
fi
echo "all tests passed"
