// `useRowActivation`: «Activate» of a row in one of Pricing's tables, which runs at once without asking. The row is
// busy while its activation is on its way (each row on its own), and a refusal stays in `error` until the next one.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { flush, mountPricing } from '../__tests__/mount-pricing';
import { type RowActivation, useRowActivation } from './useRowActivation';

let captured: RowActivation | undefined;

const Host = defineComponent({
  setup() {
    captured = useRowActivation('pricing.rule.activate');
    return () => h('div');
  },
});

async function setup() {
  const m = await mountPricing(Host);
  const replies: Array<(answer: Response) => void> = [];
  m.net.onApi(() => new Promise<Response>((resolve) => replies.push(resolve)));
  return { ...m, rows: captured!, replies };
}

const A = { id: 'r1' };
const B = { id: 'r2' };

describe('useRowActivation', () => {
  it('a row is busy while its activation is on its way, each row on its own', async () => {
    const s = await setup();
    const first = s.rows.activate(A);
    const second = s.rows.activate(B);
    await flush();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/pricing/rules/activate', { id: 'r1' }],
      ['/api/pricing/rules/activate', { id: 'r2' }],
    ]);
    expect([s.rows.busy(A), s.rows.busy(B)]).toEqual([true, true]);
    s.replies[0](Response.json({ ...A, is_active: true }));
    await first;
    expect([s.rows.busy(A), s.rows.busy(B)]).toEqual([false, true]);
    s.replies[1](Response.json({ ...B, is_active: true }));
    await second;
    expect([s.rows.busy(B), s.rows.error.value]).toEqual([false, null]);
  });

  it('keeps the refusal, in the server’s words, until the next activation', async () => {
    const s = await setup();
    const refused = s.rows.activate(A);
    await flush();
    s.replies[0](Response.json({ error: { code: 'pricing.rule_already_active', message: 'That discount rule is already active.' } }, { status: 409 }));
    await refused;
    expect([s.rows.busy(A), s.rows.error.value?.code, s.rows.error.value?.message]).toEqual([
      false,
      'pricing.rule_already_active',
      'That discount rule is already active.',
    ]);
    const again = s.rows.activate(A);
    expect(s.rows.error.value).toBeNull();
    await flush();
    s.replies[1](Response.json({ ...A, is_active: true }));
    await again;
    expect(s.rows.error.value).toBeNull();
  });
});
