// The counts of a session (CASH_REGISTER-F06, F11): a short list beside the session's summary, from the first to the
// last, with no search and no pages; each count with its icon, its type, when, who and its notes, and the total counted at
// the end of the row. Each count names who made it, as the server names them. They re-run by themselves when a count is
// recorded.
import { formatDateTime } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { business, click, errorFrame, flush, JAPANESE, mountCash } from '../__tests__/mount-cash-register';
import { plain } from '../lib/money';
import SessionCounts from './SessionCounts.vue';

const OP = 'cash_register.count.list';
const OPENING = { id: 'c0', session_id: 's1', type: 'opening', total: 15000, denominations: {}, notes: '', counted_at: '2026-10-14T08:02:00Z', counted_by: 'ana', by_platform: false };
const CLOSING = { id: 'c1', session_id: 's1', type: 'closing', total: 10015, denominations: {}, notes: 'evening', counted_at: '2026-10-14T20:00:00Z', counted_by: 'Luis Gómez', by_platform: false };
const page = (rows: object[]) => ({ rows, total: rows.length, limit: 100, offset: 0 });

async function setup(locale: 'en' | 'es' = 'en', money = business()) {
  const m = await mountCash(SessionCounts, { props: { sessionId: 's1' }, locale, business: money });
  await m.live();
  const items = () => m.wrapper.findAll('[data-testid="cash-register-session-counts-item"]');
  const row = (index: number) => {
    const item = items()[index];
    return {
      icon: item.findComponent(HubIcon).props('name'),
      type: item.find('h3').text(),
      detail: item.find('p').text(),
      total: plain(item.find('ion-note').text()),
    };
  };
  return { ...m, items, row };
}

describe('SessionCounts', () => {
  it('follows every count of the session, from the first to the last, in a single read', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ session_id: 's1', sort: 'counted_at', dir: 'asc', limit: 100 }]);
  });

  it('lists each count with its icon, its type, when · who · its notes and the total counted, with no search and no pages', async () => {
    const s = await setup();
    await s.result(OP, page([OPENING, CLOSING]));
    expect(s.find('cash-register-session-counts').element.tagName).toBe('ION-LIST');
    expect(s.items()).toHaveLength(2);
    expect(s.row(0)).toEqual({ icon: 'ion:log-in-outline', type: 'Opening', detail: `${formatDateTime(OPENING.counted_at, 'en', { timeZone: 'Europe/Madrid' })} · ana`, total: '€150.00' });
    expect(s.row(1)).toEqual({
      icon: 'ion:log-out-outline',
      type: 'Closing',
      detail: `${formatDateTime(CLOSING.counted_at, 'en', { timeZone: 'Europe/Madrid' })} · Luis Gómez · evening`,
      total: '€100.15',
    });
    expect(s.wrapper.find('ion-searchbar').exists()).toBe(false);
    expect(s.wrapper.find('table').exists()).toBe(false);
  });

  it('two closing counts of the same session say who made each one (F11)', async () => {
    const s = await setup('es');
    await s.result(OP, page([{ ...CLOSING, id: 'c2', counted_by: 'Marta Ruiz', notes: '' }, { ...CLOSING, id: 'c3', counted_by: 'Paula Gómez', notes: '' }]));
    expect([s.row(0).detail, s.row(1).detail]).toEqual([
      `${formatDateTime(CLOSING.counted_at, 'es', { timeZone: 'Europe/Madrid' })} · Marta Ruiz`,
      `${formatDateTime(CLOSING.counted_at, 'es', { timeZone: 'Europe/Madrid' })} · Paula Gómez`,
    ]);
  });

  it.each([
    ['en', 'Done by the platform'],
    ['es', 'Lo hizo la plataforma'],
  ] as const)('says the platform made the count no person made, never its mark (%s)', async (locale, said) => {
    const s = await setup(locale);
    await s.result(OP, page([{ ...CLOSING, counted_by: 'system', by_platform: true, notes: '' }]));
    expect(s.row(0).detail).toBe(`${formatDateTime(CLOSING.counted_at, locale, { timeZone: 'Europe/Madrid' })} · ${said}`);
  });

  it('writes the total in the business’s money', async () => {
    const s = await setup('en', business(JAPANESE));
    await s.result(OP, page([{ ...CLOSING, total: 1500 }]));
    expect(s.row(0).total).toBe('¥1,500');
  });

  it('says it is loading until the counts come', async () => {
    const s = await setup();
    expect(s.find('cash-register-session-counts-loading').text()).toContain('Loading…');
    await s.result(OP, page([CLOSING]));
    expect(s.find('cash-register-session-counts-loading').exists()).toBe(false);
  });

  it('a session without counts says so', async () => {
    const s = await setup();
    await s.result(OP, page([]));
    expect(s.items()).toHaveLength(0);
    expect(s.find('cash-register-session-counts-empty').text()).toContain('No counts in this session.');
  });

  it('a failed read says so and «Retry» reads again', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'internal_error'));
    await flush();
    expect(s.find('cash-register-session-counts-error').text()).toContain('Could not load the counts');
    const streams = s.net.streams.length;
    await click(s.find('cash-register-session-counts-retry').element);
    expect(s.net.streams.length).toBeGreaterThan(streams);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.result(OP, page([OPENING]));
    expect(s.find('cash-register-session-counts-heading').text()).toBe('Arqueos');
    expect([s.row(0).type, s.row(0).total]).toEqual(['Apertura', '150,00 €']);
    await s.result(OP, page([]), {}, 2);
    expect(s.find('cash-register-session-counts-empty').text()).toContain('Sin arqueos en esta sesión.');
  });
});
