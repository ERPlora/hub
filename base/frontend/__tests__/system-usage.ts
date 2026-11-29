// What the tests of System › «Usage and plan» share: a plan's figures and the screen opened on them.
import { applySurface } from '@erplora/ui/shell';
import { afterEach } from 'vitest';

import { flush, mountBase } from './mount-base';
import SystemUsage from '../components/SystemUsage.vue';
import type { AssistantUsage, PlanMeter, PlanUsage } from '../operations/usage';

export const OP = 'base.plan.usage';
export const GB = 1024 ** 3;
export const PLAN_URL = 'http://localhost:8001/store/plans?business=0199a1b2-0000-7000-8000-000000000001';

export const FIGURES: PlanUsage = {
  known: true,
  demo: false, platform: false,
  plan_slug: 'starter',
  people: { used: 3, limit: 5 },
  devices: { used: 1, limit: 3 },
  apps: { used: 7, limit: 10 },
  database: { bytes: 312 * 1024 * 1024, day: '2026-10-30' },
  files: { bytes: 2 * GB, day: '2026-10-30', limit: 5 * GB, percent: 40, status: 'within' },
  connections: { peak_today: 2, limit: 3, busy_last_7_days: 0, busy_since: null, bigger_plan_gives_more: true },
  requests: { this_month: 18420, since: null },
  activity: { active_now: 2, last_30_days: 6, day: '2026-10-30' },
  meters: [],
};
export const WHATSAPP: PlanMeter = { key: 'whatsapp_inbox', label: 'WhatsApp', used: 40, limit: 150, available: true };
export const MESSAGES: AssistantUsage = { used: 120, limit: 300, resets_at: null, demo: false };

export const figures = (parts: Partial<PlanUsage> = {}): PlanUsage => ({ ...FIGURES, ...parts });
export const NEAR_FILES = { ...FIGURES.files, bytes: 4.2 * GB, percent: 84, status: 'near' } as const;
export const FULL_FILES = { ...FIGURES.files, bytes: 5 * GB, percent: 100, status: 'full' } as const;
export const FELL_SHORT = { ...FIGURES.connections, busy_last_7_days: 4 };
export const TOP_PLAN = { ...FELL_SHORT, peak_today: 6, limit: 6, bigger_plan_gives_more: false };

export function embed(block: object | null) {
  document.head.innerHTML = block
    ? `<script id="hub-home" type="application/json">${JSON.stringify(block)}</script>`
    : '';
}


export async function open(
  usage?: PlanUsage,
  options: Parameters<typeof mountBase>[1] & { assistant?: AssistantUsage | 'failed' | 'waiting' | Promise<Response> } = {},
) {
  const { assistant = MESSAGES, ...rest } = options;
  const asked: string[] = [];
  const m = await mountBase(SystemUsage, {
    onApi: ({ url }) => {
      const path = url.replace(/^.*\/api/, '/api');
      asked.push(path);
      if (assistant instanceof Promise) return assistant;
      if (assistant === 'waiting') return new Promise<Response>(() => {});
      if (assistant === 'failed') return Response.json({ error: { code: 'base.assistant_unavailable', message: 'No' } }, { status: 503 });
      return Response.json(assistant);
    },
    ...rest,
  });
  const call = await m.live();
  if (usage) {
    await m.result(call, OP, usage);
    await flush();
  }
  const part = (id: string) => m.wrapper.find(`[data-testid="system-usage-${id}"]`);
  const row = (id: string) => part(`row-${id}`);
  return { ...m, call, part, row, asked };
}

/** Each test leaves the page on the web, with its head and body empty. */
export function freshEachTest(): void {
  afterEach(() => {
    applySurface('web');
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });
}
