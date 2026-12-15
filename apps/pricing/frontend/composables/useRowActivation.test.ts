// `useRowActivation`: «Activate» of a row in one of Pricing's tables, which runs at once without asking. The tap marks
// the row as being activated in the live list, and the mark stays until the server lists the row anew, also after it
// answered; a refusal takes it away and is said in a toast.
import { useLive } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { rule } from '../__tests__/fixtures';
import { flush, mountPricing, page } from '../__tests__/mount-pricing';
import { type RowActivation, useRowActivation } from './useRowActivation';

const OP = 'pricing.rule.list';
const A = rule({ id: 'r1', is_active: false });
const B = rule({ id: 'r2', code: 'B', is_active: false });

let captured: { activation: RowActivation; list: ReturnType<typeof useLive<typeof OP>> } | undefined;

const Host = defineComponent({
  setup() {
    captured = { activation: useRowActivation('pricing.rule.activate'), list: useLive(OP, { status: 'all' }) };
    return () => h('div');
  },
});

async function setup() {
  const m = await mountPricing(Host);
  await m.live();
  await m.result(OP, page([A, B]));
  const replies: Array<(answer: Response) => void> = [];
  m.net.onApi(() => new Promise<Response>((resolve) => replies.push(resolve)));
  const { activation, list } = captured!;
  /** Whether each row, as the list shows it now, is being activated. */
  const busy = () => (list.data.value?.rows ?? []).map((row) => activation.busy(row));
  return { ...m, activation, busy, replies };
}

describe('useRowActivation', () => {
  it('marks only the tapped row, from the tap until the server lists it anew, also after it answered', async () => {
    const s = await setup();
    const done = s.activation.activate(A);
    await flush();
    expect([s.sent().map((call) => [call.path, call.body]), s.busy()]).toEqual([[['/api/pricing/rules/activate', { id: 'r1' }]], [true, false]]);
    s.replies[0](Response.json({ ...A, is_active: true }));
    await done;
    await flush();
    expect(s.busy()).toEqual([true, false]);
    await s.result(OP, page([{ ...A, is_active: true }, B]), {}, 2);
    expect(s.busy()).toEqual([false, false]);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('a refusal takes the mark away and says the server’s words in a toast', async () => {
    const s = await setup();
    const refused = s.activation.activate(A);
    await flush();
    s.replies[0](Response.json({ error: { code: 'pricing.rule_already_active', message: 'That discount rule is already active.' } }, { status: 409 }));
    await refused;
    await flush();
    expect(s.busy()).toEqual([false, false]);
    expect(toastError).toHaveBeenCalledWith('That discount rule is already active.');
  });
});
