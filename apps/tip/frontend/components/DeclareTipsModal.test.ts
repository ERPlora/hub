// «Declare shift tips»: the cash received in hand during today's working day goes as `tip.declaration.add`; an amount
// it cannot read is said under its field and nothing is sent; the server's refusals stay inside the window.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { click, ionValue } from '../../../../base/frontend/__tests__/mount-in-shell';
import { mountTip } from '../__tests__/mount-tip';
import DeclareTipsModal from './DeclareTipsModal.vue';

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountTip(DeclareTipsModal, { props: { open: true }, locale });
  await m.live();
  const amount = () => m.inDoc('tip-declare-amount') as unknown as Record<string, unknown> & Element;
  const typeAmount = (text: string) => ionValue(m.inDoc('tip-declare-amount'), text, 'ionInput');
  const submit = () => click(m.inDoc('tip-declare-submit'));
  return { ...m, amount, typeAmount, submit };
}

describe('DeclareTipsModal', () => {
  it('asks for the cash tips received in hand, starting empty', async () => {
    const s = await setup();
    expect(s.inDoc('tip-declare')?.getAttribute('aria-label')).toBe('Declare shift tips');
    expect([s.amount().label, s.amount().value]).toEqual(['Cash tips received in hand', '']);
    expect(s.inDoc('tip-declare-submit')?.textContent).toContain('Declare');
  });

  it('sends the amount in cents, says the shift tips are declared and closes', async () => {
    const s = await setup();
    s.answer(201, { id: 'd1', member_id: 'm-bea', member_name: 'Bea Gil', shift_id: 's1', day: '2026-11-25', amount: 850 });
    await s.typeAmount('8.50');
    await s.submit();
    expect(s.sent().at(-1)).toEqual({ method: 'POST', path: '/api/tip/declarations', query: {}, body: { amount: 850 } });
    expect(toastSuccess).toHaveBeenCalledWith('Shift tips declared.');
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('an amount it cannot read is said under its field and nothing is sent', async () => {
    const s = await setup();
    await s.typeAmount('eight');
    await s.submit();
    expect(s.sent().filter((call) => call.path.startsWith('/api/tip'))).toEqual([]);
    expect(s.amount().errorText).toBe('Write what you received in hand as an amount of zero or more.');
  });

  it('a refusal of the server stays inside the window, which stays open', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'tip.no_shift_today', message: 'You have no clocked working day today.' } });
    await s.typeAmount('5');
    await s.submit();
    expect(s.inDoc('tip-declare-error')?.textContent).toContain('You have no clocked working day today.');
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
    s.answer(500, { error: { code: 'internal_error', message: 'boom' } });
    await s.submit();
    expect(s.inDoc('tip-declare-error')?.textContent).toContain('The shift tips could not be declared.');
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    expect(s.inDoc('tip-declare')?.getAttribute('aria-label')).toBe('Declarar propinas del turno');
    expect(s.amount().label).toBe('Propinas en efectivo recibidas en mano');
    expect(s.inDoc('tip-declare-submit')?.textContent).toContain('Declarar');
  });
});
