# The reports runner: the AWS Lambda function that runs the Python of a report block, isolated from the Hub
# (README.md). Built from this folder:
#   docker buildx build --platform linux/arm64 --provenance=false -t erplora/reports-runner:test --load reports_runner
#   python3 reports_runner/image.test.py erplora/reports-runner:test
ARG LAMBDA_IMAGE=public.ecr.aws/lambda/python:3.14

FROM ghcr.io/astral-sh/uv:0.11 AS uv

FROM ${LAMBDA_IMAGE}

# The locked libraries, hashes checked, beside the code in the task root: Lambda imports the handler from there, and
# the block's process finds both on its PYTHONPATH (runner/sandbox.py). uv itself stays out of the image.
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never
RUN --mount=from=uv,source=/uv,target=/bin/uv \
    --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    uv export --frozen --no-dev --no-emit-project -o /tmp/requirements.txt \
 && uv pip install --python /var/lang/bin/python3.14 --target "${LAMBDA_TASK_ROOT}" -r /tmp/requirements.txt \
 && rm /tmp/requirements.txt

COPY runner ${LAMBDA_TASK_ROOT}/runner

# matplotlib's font list, built once here: every block's folder starts with a copy (runner/sandbox.py).
RUN MPLCONFIGDIR="${LAMBDA_TASK_ROOT}/matplotlib-fonts" PYTHONPATH="${LAMBDA_TASK_ROOT}" \
    python3 -c "import matplotlib.font_manager"

CMD ["runner.handler.handle"]
