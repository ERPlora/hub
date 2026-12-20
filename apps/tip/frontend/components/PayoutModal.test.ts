// «Pay <name>»: what is pending to a person of the team goes as `tip.payout.add`, in cash out of the drawer or another
// way, all of it unless another amount is typed; an amount it cannot read is said under its field and nothing is sent;
// the server's refusals stay inside the window, and a window opened again starts clean.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { click, flush, ionValue } from '../../../../base/frontend/__tests__/mount-in-shell';
import { mountTip } from '../__tests__/mount-tip';
import PayoutModal from './PayoutModal.vue';

const BEA = { member_id: 'm-bea', member_name: 'Bea Gil', pending: 1250 };
const OVER = 'You cannot pay more than what is pending.';

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountTip(PayoutModal, { props: { open: true, person: BEA }, locale });
  await m.live();
  const amount = () => m.inDoc('tip-payout-amount') as unknown as Record<string, unknown> & Element;
  const typeAmount = (text: string) => ionValue(m.inDoc('tip-payout-amount'), text, 'ionInput');
  const pressed = (way: string) => m.inDoc(`tip-payout-way-${way}`)?.getAttribute('aria-pressed');
  const submit = () => click(m.inDoc('tip-payout-submit'));
  const payouts = () => m.sent().filter((call) => call.path === '/api/tip/payouts');
  return { ...m, amount, typeAmount, pressed, submit, payouts };
}

describe('PayoutModal', () => {
  it('pays the person all that is pending, in cash from the drawer to begin with', async () => {
    const s = await setup();
    expect(s.inDoc('tip-payout')?.getAttribute('aria-label')).toBe('Pay Bea Gil');
    expect([s.amount().label, s.amount().value, s.amount().helperText]).toEqual(['Amount', '12.50', 'Pending: €12.50']);
    expect([s.pressed('cash'), s.pressed('other')]).toEqual(['true', 'false']);
    expect(s.inDoc('tip-payout-way-cash')?.textContent).toContain('In cash, from the drawer');
    expect(s.inDoc('tip-payout-submit')?.textContent).toContain('Pay');
  });

  it('sends the person, the way chosen and the amount in cents, says so and closes', async () => {
    const s = await setup();
    s.answer(201, { id: 'p1', member_id: 'm-bea', member_name: 'Bea Gil', amount: 500, way: 'other', session_id: null, pending: 750, created_at: '2026-11-25T21:00:00Z', created_by: 'Ana' });
    await click(s.inDoc('tip-payout-way-other'));
    expect([s.pressed('cash'), s.pressed('other')]).toEqual(['false', 'true']);
    await s.typeAmount('5');
    await s.submit();
    expect(s.payouts()).toEqual([{ method: 'POST', path: '/api/tip/payouts', query: {}, body: { member_id: 'm-bea', way: 'other', amount: 500 } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Tips paid out.');
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('an amount it cannot read is said under its field and nothing is sent', async () => {
    const s = await setup();
    await s.typeAmount('0');
    await s.submit();
    expect(s.payouts()).toEqual([]);
    expect(s.amount().errorText).toBe('Write the payout as an amount above zero.');
  });

  it('a refusal of the server stays inside the window, which stays open', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'cash_register.session_closed', message: 'The cash register is closed: open a cash session to pay in cash.' } });
    await s.submit();
    expect(s.inDoc('tip-payout-error')?.textContent).toContain('The cash register is closed: open a cash session to pay in cash.');
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
    s.answer(500, { error: { code: 'internal_error', message: 'boom' } });
    await s.submit();
    expect(s.inDoc('tip-payout-error')?.textContent).toContain('The tips could not be paid.');
  });

  it('a closed drawer is said until another way is chosen, without pressing «Pay» again (hub#3322)', async () => {
    const s = await setup();
    const closed = 'The cash register is closed: open a cash session to pay in cash.';
    s.answer(409, { error: { code: 'tip.cash_register_closed', message: closed, fields: { way: closed } } });
    await s.submit();
    expect(s.inDoc('tip-payout-error')?.textContent).toContain(closed);
    await click(s.inDoc('tip-payout-way-other'));
    expect([s.pressed('other'), s.inDoc('tip-payout-error')?.textContent ?? '']).toEqual(['true', '']);
  });

  it('more than what is pending is said under the amount, and goes once the amount is corrected without paying again', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'tip.payout_over_pending', message: OVER, fields: { amount: OVER } } });
    await click(s.inDoc('tip-payout-way-other'));
    await s.typeAmount('30');
    await s.submit();
    const said = () => [s.amount().errorText || '', s.inDoc('tip-payout-error')?.textContent ?? null];
    expect(said()).toEqual([OVER, null]);
    // A keystroke, as a person makes it: the native `input` bubbling out of the field, then Ionic's `ionInput`.
    s.amount().dispatchEvent(new Event('input', { bubbles: true }));
    await s.typeAmount('12.50');
    expect(said()).toEqual(['', null]);
    expect(s.payouts()).toHaveLength(1);
    s.answer(201, { id: 'p1', member_id: 'm-bea', amount: 1250, way: 'other', left: 0 });
    await s.submit();
    expect(s.payouts()).toHaveLength(2);
  });

  it('opened again, it starts clean: no refusal, all that is pending and in cash', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'tip.payout_over_pending', message: OVER, fields: { amount: OVER } } });
    await click(s.inDoc('tip-payout-way-other'));
    await s.typeAmount('99');
    await s.submit();
    expect(s.amount().errorText).toBe(OVER);
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true, person: { ...BEA, pending: 300 } });
    await flush();
    expect([s.amount().errorText || '', s.inDoc('tip-payout-error')]).toEqual(['', null]);
    expect([s.amount().value, s.pressed('cash')]).toEqual(['3.00', 'true']);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    expect(s.inDoc('tip-payout')?.getAttribute('aria-label')).toBe('Pagar a Bea Gil');
    expect([s.amount().label, s.amount().helperText]).toEqual(['Importe', 'Pendiente: 12,50 €']);
    expect(s.inDoc('tip-payout-way-cash')?.textContent).toContain('En efectivo, de la caja');
    expect(s.inDoc('tip-payout-way-other')?.textContent).toContain('Por otra vía');
    expect(s.inDoc('tip-payout-submit')?.textContent).toContain('Pagar');
  });
});
