// «Revenue of December», small (INVOICE-F44): the Home's figure card of the month's revenue without tax, its change
// against the same days of the month before and its running line; the whole card leads to the report, but not while it
// loads, fails or has nothing to show.
import { StatCard } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { business, errorFrame, flush, mountInvoice } from '../__tests__/mount-invoice';
import { NOTHING, revenueOf } from '../__tests__/revenue';
import { plain } from '../lib/format';
import RevenueFigure from './RevenueFigure.vue';

const OP = 'invoice.invoice.revenue';

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountInvoice(RevenueFigure, { path: '/', locale });
  const call = await m.live();
  await m.result('base.business.get', business());
  const card = () => m.wrapper.getComponent(StatCard);
  return { ...m, call, card };
}

describe('RevenueFigure', () => {
  it('reads this month’s revenue and is loading, opening nothing, until it answers', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ period: 'this_month' }]);
    expect([s.card().props('loading'), s.card().props('to')]).toEqual([true, undefined]);
  });

  it('says the month, the figure without tax, its change with its icon and its running line, and leads to the report', async () => {
    const s = await setup('es');
    await s.result(OP, revenueOf());
    const card = s.card();
    expect([card.props('label'), card.props('note'), plain(card.props('value') ?? '')]).toEqual([
      'Ingresos de diciembre',
      'Sin IVA',
      '2.885,90 €',
    ]);
    expect(card.props('trend')).toMatchObject({ direction: 'up' });
    expect(plain(card.props('trend')?.label ?? '')).toBe('12 % frente a noviembre');
    expect(card.props('sparkline')).toEqual(revenueOf().daily);
    expect([card.props('to'), card.props('icon'), card.props('tone')]).toEqual(['/invoice/revenue', 'ion:wallet-outline', 1]);
  });

  it('with nothing issued says so and opens nothing', async () => {
    const s = await setup('es');
    await s.result(OP, NOTHING);
    expect([s.card().props('value'), s.card().props('emptyLabel'), s.card().props('to')]).toEqual([
      null,
      'Aún no has emitido nada este mes',
      undefined,
    ]);
  });

  it('a failed read offers Retry and opens nothing', async () => {
    const s = await setup();
    await s.result(OP, revenueOf());
    s.call.push(errorFrame(s.subId(OP), 'invoice.boom'));
    await flush();
    expect([s.card().props('error'), s.card().props('value'), s.card().props('to')]).toEqual([true, null, undefined]);
  });
});
