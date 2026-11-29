// STAFF-F01, F02 — the hourly rate in the business's currency, and a business whose money cannot be read.
import { describe, expect, it } from 'vitest';

import { expectSaveWaitsForMoney, expectWindowSaysMoneyUnreadable } from '../../../../base/frontend/__tests__/save-waits-for-money';
import { PAY, ROUTES, ROW, setup } from '../__tests__/member-form';
import { BUSINESS, business, click, ionValue, JAPANESE, mountStaff, page, POLISH, settle } from '../__tests__/mount-staff';
import MemberFormModal from './MemberFormModal.vue';

describe('MemberFormModal: the business\'s currency (staff-business-currency)', () => {
  const YEN_PAY = { '/api/staff/members/compensation': [200, page([{ ...PAY, hourly_rate: 1500 }])] } as Record<string, [number, unknown]>;
  /** What the end of the Hourly rate field says (the currency's symbol), `null` when it says nothing. */
  const symbol = (s: Awaited<ReturnType<typeof setup>>) => s.inDoc('staff-member-form-hourly_rate-currency')?.textContent?.trim() ?? null;
  async function answer(s: Awaited<ReturnType<typeof setup>>, fields: Parameters<typeof business>[0]) {
    await s.live();
    await s.result(BUSINESS, business(fields));
    await settle();
  }

  it('a business in Poland types the rate in złoty: «zł» at the end of the field, never «€»', async () => {
    const s = await setup(ROW, { locale: 'es', business: null });
    await answer(s, POLISH);
    expect(symbol(s)).toBe('zł');
    expect(s.field('hourly_rate').value).toBe('12,50');
    await ionValue(s.field('hourly_rate'), '13,75', 'ionInput');
    await click(s.save());
    expect(s.posts().map((c) => c.body)).toEqual([{ id: 'm1', hourly_rate: 1375 }]);
  });

  it('a business in Spain still types it in euros', async () => {
    const s = await setup(null, { business: null });
    await answer(s, {});
    expect(symbol(s)).toBe('€');
  });

  it('until the business answers, the field shows no symbol, never «€»', async () => {
    const s = await setup(null, { business: null });
    expect(symbol(s)).toBeNull();
  });

  // In yen what is typed is yen: «1500» is 1500, not 150000.
  it('a business in Japan types whole yen: «1500» goes as 1500', async () => {
    const s = await setup(null, { business: null });
    await answer(s, JAPANESE);
    expect(symbol(s)).toBe('¥');
    await ionValue(s.field('first_name'), 'Bea', 'ionInput');
    await ionValue(s.field('last_name'), 'Ruiz', 'ionInput');
    await ionValue(s.field('hourly_rate'), '1500', 'ionInput');
    await click(s.save());
    expect(s.posts()[0].body).toMatchObject({ hourly_rate: 1500 });
  });

  it('a rate read before the business answers is rewritten in its decimals when it does, and saving it unchanged sends nothing', async () => {
    const s = await setup(ROW, { routes: YEN_PAY, business: null });
    expect(s.field('hourly_rate').value).toBe('15.00');
    await answer(s, JAPANESE);
    expect(s.field('hourly_rate').value).toBe('1500');
    await click(s.save());
    expect(s.posts().map((c) => c.body)).toEqual([{ id: 'm1' }]);
  });

  it('with the business known when the record opens, its rate comes in its decimals at once', async () => {
    const s = await setup(ROW, { routes: YEN_PAY, business: JAPANESE });
    expect(s.field('hourly_rate').value).toBe('1500');
    await click(s.save());
    expect(s.posts().map((c) => c.body)).toEqual([{ id: 'm1' }]);
  });

  it('a rate typed before the business answers stays as typed and is read in its currency when saving', async () => {
    const s = await setup(ROW, { routes: YEN_PAY, business: null });
    await ionValue(s.field('hourly_rate'), '1600', 'ionInput');
    await answer(s, JAPANESE);
    expect(s.field('hourly_rate').value).toBe('1600');
    await click(s.save());
    expect(s.posts().map((c) => c.body)).toEqual([{ id: 'm1', hourly_rate: 1600 }]);
  });

  it('a rate typed in a new record before the business answers is never read without it: Save waits in grey, then «1500» is 1500 yen (hub#921)', async () => {
    const s = await setup(null, { business: null });
    await ionValue(s.field('first_name'), 'Bea', 'ionInput');
    await ionValue(s.field('last_name'), 'Ruiz', 'ionInput');
    await ionValue(s.field('hourly_rate'), '1500', 'ionInput');
    await expectSaveWaitsForMoney({ ...s, sent: s.posts, amount: () => s.field('hourly_rate'), settle }, () => answer(s, JAPANESE));
    expect(s.field('hourly_rate').value).toBe('1500');
    await click(s.save());
    expect(s.posts().map((c) => (c.body as { hourly_rate: number }).hourly_rate)).toEqual([1500]);
  });
});

// hub#938 (STAFF-F02): if the business's money cannot be read, the record says so with «Retry» instead of waiting in grey
// without a word, also when it opens after the read had failed (the page read the money on loading).
describe('MemberFormModal: a business whose money cannot be read (hub#938)', () => {
  it.each([false, true])('says so with «Retry»; once the yen arrives «Save» lights up (opened after the failure: %s)', async (late) => {
    const m = await mountStaff(MemberFormModal, { props: { open: !late, member: ROW }, answers: ROUTES });
    await m.live();
    const opens = late ? () => m.wrapper.setProps({ open: true }) : undefined;
    const posts = () => m.sent().filter((call) => call.method === 'POST');
    await expectWindowSaysMoneyUnreadable(m, 'staff-member-form-submit', posts, opens);
  });
});
