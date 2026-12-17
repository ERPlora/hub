// A sale charged with «Online payment», the method the till does not offer: no person charges with it, so the method
// and its sale are made as an app that charges online makes them.
import { spawnSync } from 'node:child_process';

import { expect } from '@playwright/test';

import { HUB_DIR } from './paths';
import type { SaleOut } from './sale-helpers';

/** The method, and `sku` charged with it by the operations an app that charges online calls. */
export function chargedOnline(sku: string): { method: string; sale: SaleOut } {
  const code = `
from dataclasses import replace
from live.context import Scope, system_context
from live.operations import get
from apps.sale.queries.payment_methods import TAKE_ONLINE_PAYMENT
def run(name, data):
    ctx = system_context(Scope("host", "a"))
    op = get(name)
    return op(replace(ctx, permissions=ctx.permissions | {TAKE_ONLINE_PAYMENT}), op.input.model_validate(data))
method = run("sale.payment_method.ensure_online", {})
payment = {"method_id": str(method.id), "reference": "261200000001 / 501602"}
sale = run("sale.sale.complete", {"idempotency_key": "e2e-${sku}", "lines": [{"product": "${sku}"}], "payments": [payment]})
import json
print(json.dumps({"method": str(method.id), "sale": sale.model_dump(mode="json")}))
`;
  const out = spawnSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', code], {
    cwd: HUB_DIR,
    env: process.env,
    encoding: 'utf8',
  });
  expect(out.status, `charging online: ${out.stderr}`).toBe(0);
  return JSON.parse(out.stdout.trim().split('\n').at(-1)!);
}
