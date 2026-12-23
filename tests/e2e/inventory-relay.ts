// The worker's part for Inventory: an event another app left in the outbox of business `a`, handed to Inventory as the
// outbox relay does.
import { execFileSync } from 'node:child_process';

import { expect } from '@playwright/test';

import { HUB_DIR } from './paths';
import { psql } from './psql';

const RELAY = `
import os
from django.db import transaction
from live.models import OutboxEvent
from base import relay
event = OutboxEvent.objects.get(pk=os.environ["INVENTORY_EVENT"])
with transaction.atomic():
    relay.deliver("inventory", event)
`;

/** The newest `name` event whose payload holds `id` under `key`, handed to Inventory. */
export function relayToInventory(name: string, key: string, id: string): void {
  const event = psql(
    `select id from live_outboxevent where name = '${name}' and payload->>'${key}' = '${id}' order by created_at desc, id desc limit 1`,
  );
  expect(event, `${name} of ${id} in the outbox`).not.toBe('');
  execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', RELAY], {
    cwd: HUB_DIR,
    encoding: 'utf8',
    env: { ...process.env, INVENTORY_EVENT: event },
  });
}
