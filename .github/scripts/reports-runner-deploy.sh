#!/usr/bin/env bash
# Points the reports runner of an environment (the Lambda function erplora-<env>-reports-runner, ERPlora/aws) at an
# image already in its ECR repository: records the image's tag in /erplora/<env>/reports-runner/image_tag, which
# Terraform reads so as not to take the function back to an older image, and, when the function exists, updates its
# code to that image and waits for the update to end. Lambda checks the image when it creates a function, so before
# the first image the function does not exist: the next infrastructure release creates it with the recorded tag, and
# its absence is not an error here.
#
# Env: ENVIRONMENT (prod | pre), IMAGE (<registry>/<repository>:<tag>), AWS_REGION.
set -euo pipefail

fail() {
  echo "::error::$*" >&2
  exit 1
}

case "${ENVIRONMENT:-}" in
  prod | pre) ;;
  *) fail "ENVIRONMENT must be prod or pre, not '${ENVIRONMENT:-}'" ;;
esac
image="${IMAGE:-}"
tag="${image##*:}"
if [ -z "$image" ] || [ "$tag" = "$image" ] || [[ "$tag" == */* ]]; then
  fail "IMAGE must be <registry>/<repository>:<tag>, not '$image'"
fi
function="erplora-$ENVIRONMENT-reports-runner"
parameter="/erplora/$ENVIRONMENT/reports-runner/image_tag"

aws ssm put-parameter --name "$parameter" --value "$tag" --overwrite --region "$AWS_REGION" > /dev/null
echo "$parameter = $tag"

if ! found="$(aws lambda get-function-configuration --function-name "$function" --region "$AWS_REGION" 2>&1)"; then
  if [[ "$found" == *ResourceNotFoundException* ]]; then
    echo "$function does not exist yet: the next infrastructure release creates it with $tag"
    exit 0
  fi
  fail "cannot read $function: $found"
fi
aws lambda update-function-code --function-name "$function" --image-uri "$image" --region "$AWS_REGION" > /dev/null
aws lambda wait function-updated --function-name "$function" --region "$AWS_REGION"
echo "$function runs $image"
