# syntax=docker/dockerfile:1
# Image of the hub: the web (Daphne), the worker and the one-off tasks, plus the PgBouncer sidecar
# of hub and worker (same image, command `pgbouncer-entrypoint`, healthcheck `pgbouncer-healthcheck`).
# Contract with the infra: aws/README.md, «Imagen». Needs the packages/live and packages/ui
# submodules checked out.
#   docker buildx build --platform linux/arm64 --provenance=false -t erplora/hub .
#   bash docker/image.test.sh erplora/hub

ARG PYTHON_IMAGE=python:3.14-slim

FROM ghcr.io/astral-sh/uv:0.11 AS uv

# 1) The SPA, built on the builder's own platform: its output is plain files.
FROM --platform=$BUILDPLATFORM node:24-slim AS web
ARG PNPM_VERSION=10.34.7
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
# Python runs `pnpm build:definitions` below; it needs no package besides.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 \
 && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare "pnpm@${PNPM_VERSION}" --activate
WORKDIR /app
# @erplora/ui is the packages/ui submodule, a member of this repo's pnpm workspace.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches patches
COPY packages/ui/package.json packages/ui/package.json
COPY packages/ui/patches packages/ui/patches
RUN pnpm install --frozen-lockfile
COPY packages/ui packages/ui
# `pnpm build`'s vue-tsc checks tsconfig.app.json, the SPA's project alone (no tests): the build-time scripts the
# tests import (scripts/, gen:app-icons) are not needed here. Vite's esbuild reads tsconfig.json and the projects
# it references (tsconfig.test.ts): without them it compiles class fields otherwise and ships another bundle. Vite
# loads its config before anything else, with the root files it imports (vitest.load.ts, tsconfig.test.ts too).
COPY tsconfig*.json vite.config.ts vitest.load.ts ./
# What the SPA is made of: the shell entry, base's Home (main.ts imports and globs it) and each app's frontend.
# Every file `pnpm build` reads must be copied here: tsconfig.test.ts checks it against this stage.
COPY frontend frontend
COPY base/frontend base/frontend
COPY apps apps
RUN pnpm build
# The types of each app's operations (frontend/definitions/), which the server reads: never in frontend/dist, which
# is published.
COPY scripts/operation_definitions.py scripts/operation_definitions.py
RUN pnpm build:definitions

# 2) The virtualenv, the compiled catalogues and the collected static files; no database, no secrets.
FROM ${PYTHON_IMAGE} AS build
COPY --from=uv /uv /usr/local/bin/uv
RUN apt-get update \
 && apt-get install -y --no-install-recommends gettext \
 && rm -rf /var/lib/apt/lists/*
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    UV_PROJECT_ENVIRONMENT=/app/.venv \
    PATH="/app/.venv/bin:${PATH}"
WORKDIR /app/project
# Dependencies first, so code changes reuse this layer. live is installed as a wheel: its
# catalogues are compiled before, so the installed package carries them.
COPY pyproject.toml uv.lock ./
COPY packages/live packages/live
RUN find packages/live/live -name '*.po' -exec sh -c 'msgfmt --check-format -o "${1%.po}.mo" "$1"' _ {} \; \
 && uv sync --frozen --no-dev --no-editable
COPY . .
COPY --from=web /app/frontend/dist frontend/dist
COPY --from=web /app/frontend/definitions frontend/definitions
# register_apps --check: no image with invalid module metadata, icons or
# documentation; it reads only files (no database, no network).
RUN DEBUG=1 python manage.py compilemessages --ignore=packages \
 && DEBUG=1 python manage.py collectstatic --noinput \
 && DEBUG=1 python manage.py register_apps --check \
 && rm -rf packages

# 3) Runtime: read-only filesystem except /tmp (the sidecar writes its config there).
FROM ${PYTHON_IMAGE}
# PgBouncer and the PostgreSQL 18 client (psql for `manage.py dbshell`, pg_isready) from PGDG, signed with the
# key kept in docker/ (fingerprint B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8).
COPY --chmod=644 docker/pgdg.asc /usr/share/keyrings/pgdg.asc
RUN . /etc/os-release \
 && echo "deb [signed-by=/usr/share/keyrings/pgdg.asc] https://apt.postgresql.org/pub/repos/apt ${VERSION_CODENAME}-pgdg main" \
      > /etc/apt/sources.list.d/pgdg.list \
 && apt-get update \
 && apt-get install -y --no-install-recommends pgbouncer postgresql-client-18 \
 && rm -rf /var/lib/apt/lists/*
# WeasyPrint (live.pdf, the PDF of ERPlora's invoices and lists): Pango and HarfBuzz's subsetter, as its
# documentation lists them for Debian. The fonts (the image has none): DejaVu, what the A4 prints with, whose italics
# are in -extra; emoji; and WenQuanYi Micro Hei, Chinese, Japanese and Korean in 5 MB (Noto CJK takes 90).
RUN apt-get update \
 && apt-get install -y --no-install-recommends libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz-subset0 \
      fonts-dejavu-core fonts-dejavu-extra fonts-noto-color-emoji fonts-wqy-microhei \
 && rm -rf /var/lib/apt/lists/*
# CA bundle of RDS: TLS verify-full of the app (DB_SSLROOTCERT) and of PgBouncer towards Aurora. A copy of
# AWS's https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem.
COPY --chmod=644 docker/rds-global-bundle.pem /etc/ssl/certs/rds-global-bundle.pem
COPY --chmod=755 docker/pgbouncer_entrypoint.py /usr/local/bin/pgbouncer-entrypoint
COPY --chmod=755 docker/pgbouncer-healthcheck.sh /usr/local/bin/pgbouncer-healthcheck
RUN useradd --system --uid 10001 --home-dir /app app
COPY --from=build /app/.venv /app/.venv
COPY --from=build /app/project /app/project
WORKDIR /app/project
# The release travels with the image: deploy.yml passes the commit's sha and its
# time (ISO 8601); register_apps refuses to write without them in production. Late, for the cache.
ARG APP_VERSION=""
ARG APP_RELEASED_AT=""
ENV APP_VERSION=${APP_VERSION} \
    APP_RELEASED_AT=${APP_RELEASED_AT}
# XDG_CACHE_HOME: Fontconfig's cache (WeasyPrint) in /tmp, the only writable place.
# MALLOC_ARENA_MAX: Django serves each request in a thread of its own, and glibc gives threads that allocate at once an
# arena each (eight per core) that keeps what they free; capped, they share two and reuse it (tests/test_process_memory.py).
ENV PATH="/app/.venv/bin:${PATH}" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    DJANGO_SETTINGS_MODULE=config.settings \
    XDG_CACHE_HOME=/tmp/.cache \
    MALLOC_ARENA_MAX=2
USER 10001
EXPOSE 8000
# The ALB idle timeout is 120 s; Twisted keeps idle connections far longer, so the ALB always
# closes first (no 502s). --proxy-headers trusts X-Forwarded-For from the ALB. Daphne's own command line, with an
# access log that never writes the key of a customer's link (config/web_server.py).
CMD ["python", "-m", "config.web_server", "--bind", "0.0.0.0", "--port", "8000", "--proxy-headers", "config.asgi:application"]
