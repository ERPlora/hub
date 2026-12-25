// Tip pooling → «Preview» (TIP-F10): a day's split under the rules of now (`tip.policy.preview`), today to begin with:
// the day's tips, declared cash and unassigned above, and a line per person with their role, hours, tips, what they
// declared, contribute, receive and are left with. A day without tips is an empty state, not a failure; Time clock off
// is said with the server's words. Every state: loading, empty, error, reconnecting, the app off, no permission.
import { DataTable, EmptyState, StatCard } from '@erplora/ui/components';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { pick as pickDay, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { BYE, errorFrame, flush, words } from '../../../../base/frontend/__tests__/mount-in-shell';
import { MANAGER, mountTip, onTheTwentyFifth } from '../__tests__/mount-tip';
import type { PoolOut } from '../operations/pools';
import type { PreviewLineOut, PreviewOut } from '../operations/split';
import SplitDayBar from './SplitDayBar.vue';
import SplitPreview from './SplitPreview.vue';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const OP = 'tip.policy.preview';
const POOL_OP = 'tip.pool.get';
/** The table's box on a 390 px phone: the page's 16 px padding each side and the table's border. */

const line = (name: string, fields: Partial<PreviewLineOut> = {}): PreviewLineOut => ({
  member_id: name.toLowerCase(),
  member_name: `${name} Gil`,
  role_name: 'Waiter',
  worked_seconds: 27000,
  tips: 3000,
  declared: 500,
  gives: 1000,
  receives: 0,
  total: 2500,
  ...fields,
});

const PREVIEW: PreviewOut = {
  day: '2026-11-25',
  has_rules: true,
  open_shifts: false,
  rows: [line('Bea'), line('Ciro', { role_name: '', worked_seconds: null, tips: 0, declared: 0, gives: 0, receives: 1000, total: 1000 })],
  tips: 4200,
  declared: 500,
  unassigned: 700,
};

onTheTwentyFifth();

async function setup(locale: 'en' | 'es' = 'en', path = '/tip/split?view=preview') {
  const m = await mountTip(SplitPreview, { path, locale, session: MANAGER });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const cells = (i: number) => rowCells(m.wrapper, m.wrapper.findAll('[data-testid="tip-split-preview-row"]')[i].attributes('data-id') ?? '');
  const figures = () =>
    m.wrapper.findAllComponents(StatCard as unknown as Component).map((card) => {
      const props = card.props() as Record<string, unknown>;
      return [props.label, props.value];
    });
  const empty = () => (m.wrapper.findComponent(EmptyState as unknown as Component).props() as Record<string, unknown>).heading;
  const show = (preview: PreviewOut) => m.result(OP, preview);
  async function fail(code: string) {
    m.net.lastStream().push(errorFrame(m.subId(OP), code));
    await flush();
  }
  return { ...m, table, prop, cells, figures, empty, show, fail };
}

describe('SplitPreview: a day’s split', () => {
  it('left open past midnight on the business’s clock, today’s preview moves to the new day by itself', async () => {
    vi.useRealTimers(); // the clock of every test fakes the date alone: this one ticks each minute too
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-11-25T22:59:30Z')); // 23:59:30 in Madrid
    const s = await setup();
    expect(s.params(OP)).toEqual([{ day: '2026-11-25' }]);
    vi.advanceTimersByTime(60_000);
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([{ day: '2026-11-26' }]);
    expect(picked(s.inDoc('tip-split-preview-day'))).toBe('2026-11-26');
  });

  it('follows today’s preview, loading until the first result', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ day: '2026-11-25' }]);
    expect(picked(s.inDoc('tip-split-preview-day'))).toBe('2026-11-25');
    expect(s.prop('loading')).toBe(true);
    expect(s.prop<{ loading: string }>('labels').loading).toBe('Loading the preview…');
    await s.show(PREVIEW);
    expect(s.prop('loading')).toBe(false);
  });

  it('paints the day’s figures and a line per person', async () => {
    const s = await setup();
    await s.show(PREVIEW);
    expect(s.figures()).toEqual([
      ['Tips', '€42.00'],
      ['Declared', '€5.00'],
      ['Unassigned', '€7.00'],
    ]);
    expect(s.prop<Array<{ label: string }>>('columns').map((column) => column.label)).toEqual([
      'Person',
      'Role',
      'Hours',
      'Tips',
      'Declared',
      'Contributes',
      'Receives',
      'Is left with',
    ]);
    expect(s.cells(0)).toEqual(['Bea Gil', 'Waiter', '7.5 hr', '€30.00', '€5.00', '€10.00', '€0.00', '€25.00']);
    expect(s.cells(1).slice(0, 3)).toEqual(['Ciro Gil', '—', '—']);
    expect(s.table().props()).toMatchObject({ testid: 'tip-split-preview' });
    expect(s.find('tip-split-preview-no-rules').exists()).toBe(false);
  });

  describe('on a phone', () => {
    afterEach(() => vi.restoreAllMocks());

    it('keeps the person, what they are left with and their tips; the rest waits under the row', async () => {
      layOutPhone();
      const s = await setup();
      await s.show(PREVIEW);
      expect(columnHeaders(s.wrapper)).toEqual(['Person', 'Tips', 'Is left with']);
      expect(await openRow(s.wrapper, 'bea')).toEqual({ Role: 'Waiter', Hours: '7.5 hr', Declared: '€5.00', Contributes: '€10.00', Receives: '€0.00' });
    });
  });

  it('another day is followed once picked', async () => {
    const s = await setup();
    await pickDay(s.inDoc('tip-split-preview-day') as Element, '2026-11-24');
    await s.reopen();
    expect(picked(s.inDoc('tip-split-preview-day'))).toBe('2026-11-24');
    expect(s.params(OP)).toEqual([{ day: '2026-11-24' }]);
  });

  it('the day picked is in the address, today leaves it clean, and a reload or a link opens on it', async () => {
    const s = await setup();
    await pickDay(s.inDoc('tip-split-preview-day') as Element, '2026-11-24');
    expect(s.router.currentRoute.value.query).toEqual({ view: 'preview', day: '2026-11-24' });
    await pickDay(s.inDoc('tip-split-preview-day') as Element, '2026-11-25');
    expect(s.router.currentRoute.value.query).toEqual({ view: 'preview' });
    const again = await setup('en', '/tip/split?view=preview&day=2026-11-20');
    expect(picked(again.inDoc('tip-split-preview-day'))).toBe('2026-11-20');
    expect(again.params(OP)).toEqual([{ day: '2026-11-20' }]);
  });

  it('without rules says each tip is whoever served’s', async () => {
    const s = await setup();
    await s.show({ ...PREVIEW, has_rules: false });
    expect(s.find('tip-split-preview-no-rules').text()).toBe('No distribution: each tip belongs to whoever served.');
  });

  it('a day without tips is the empty state, with no figures nor failure', async () => {
    const s = await setup();
    await s.show(PREVIEW);
    await s.fail('tip.day_without_tips');
    expect(s.empty()).toBe('That day has no tips.');
    expect(s.prop('rows')).toEqual([]);
    expect(s.prop('error')).toBeUndefined();
    expect(s.figures()).toEqual([]);
  });

  it('a day with tips of nobody in the team says so under the figures', async () => {
    const s = await setup();
    await s.show({ ...PREVIEW, rows: [], tips: 700, declared: 0 });
    expect(s.empty()).toBe('No one in the team has tips that day.');
    expect(s.figures()[2]).toEqual(['Unassigned', '€7.00']);
  });

  it('with rules and Time clock off, says so with the server’s words in place of the lines', async () => {
    const s = await setup();
    await s.fail('tip.attendance_off');
    expect(s.find('tip-split-preview-attendance-off').text()).toContain('msg tip.attendance_off');
    expect(s.table().exists()).toBe(false);
    expect(s.figures()).toEqual([]);
  });

  it('while the stream reconnects keeps the lines and says «Reconnecting…»', async () => {
    const s = await setup();
    await s.show(PREVIEW);
    s.net.lastStream().push(BYE);
    await flush();
    expect(s.find('tip-split-preview-reconnecting').text()).toBe('Reconnecting…');
    expect(s.cells(0)[0]).toBe('Bea Gil');
  });

  it('a read that fails is the table’s error with Retry; the app off or no permission replaces the preview', async () => {
    const s = await setup();
    await s.fail('tip.boom');
    expect([s.prop('error'), s.prop<{ loadError: string }>('labels').loadError]).toEqual(['msg tip.boom', 'The preview could not be loaded.']);
    await s.fail('app_inactive');
    expect(s.find('tip-split-preview-inactive').exists()).toBe(true);
    expect(s.table().exists()).toBe(false);
    expect(s.inDoc('tip-split-preview-day')).toBeNull();
    await s.fail('permission_denied');
    expect(s.find('tip-split-preview-forbidden').exists()).toBe(true);
  });
});

const APPROVED: PoolOut = {
  id: 'p1',
  day: '2026-11-25',
  settled: true,
  settled_at: '2026-11-25T22:30:00Z',
  settled_by: 'Ana',
  settled_by_platform: false,
  paid: false,
  rows: [{ ...line('Bea', { tips: 3000, total: 2000 }), role_name: 'Waiter' }],
  tips: 3000,
  declared: 0,
  unassigned: 100,
};

describe('SplitPreview: the day’s approval (TIP-F11)', () => {
  it('follows whether the day picked is approved, and hands it to the day’s strip with its preview', async () => {
    const s = await setup();
    expect(s.params(POOL_OP)).toEqual([{ day: '2026-11-25' }]);
    await s.show(PREVIEW);
    await s.result(POOL_OP, { ...APPROVED, settled: false, rows: [] });
    const bar = s.wrapper.findComponent(SplitDayBar as unknown as Component);
    expect(bar.props()).toMatchObject({ day: '2026-11-25', preview: PREVIEW, pool: { settled: false } });
    await pickDay(s.inDoc('tip-split-preview-day') as Element, '2026-11-24');
    await s.reopen();
    expect(s.params(POOL_OP)).toEqual([{ day: '2026-11-24' }]);
  });

  it('an approved day shows what was fixed, not the preview under the rules of now', async () => {
    const s = await setup();
    await s.show({ ...PREVIEW, has_rules: false });
    await s.result(POOL_OP, APPROVED);
    expect(s.find('tip-split-preview-no-rules').exists()).toBe(false);
    expect(s.figures()).toEqual([
      ['Tips', '€30.00'],
      ['Declared', '€0.00'],
      ['Unassigned', '€1.00'],
    ]);
    expect(s.prop<unknown[]>('rows')).toHaveLength(1);
    expect(s.cells(0)).toEqual(['Bea Gil', 'Waiter', '7.5 hr', '€30.00', '€5.00', '€10.00', '€0.00', '€20.00']);
  });

  it('an approved day stays on screen when its preview no longer can be worked out', async () => {
    const s = await setup();
    await s.result(POOL_OP, APPROVED);
    expect([s.prop('loading'), s.cells(0)[0]]).toEqual([false, 'Bea Gil']);
    await s.fail('tip.attendance_off');
    expect(s.find('tip-split-preview-attendance-off').exists()).toBe(false);
    expect(s.cells(0)[0]).toBe('Bea Gil');
    await s.fail('tip.day_without_tips');
    expect([s.prop('error'), s.prop<unknown[]>('rows').length]).toEqual([undefined, 1]);
  });

  it('an approved day does not stay on screen under another day picked, while that one comes', async () => {
    const s = await setup();
    await s.show(PREVIEW);
    await s.result(POOL_OP, APPROVED);
    expect(s.figures()[2]).toEqual(['Unassigned', '€1.00']);
    await pickDay(s.inDoc('tip-split-preview-day') as Element, '2026-11-24');
    await s.reopen();
    expect(s.figures().map(([, value]) => value)).not.toContain('€1.00');
    expect(s.wrapper.findAll('[data-testid="tip-split-preview-row"]').map((row) => words(row.element)).join(' ')).not.toContain('€20.00');
  });

  it('whether the day is approved failing to load is the table’s error', async () => {
    const s = await setup();
    await s.show(PREVIEW);
    s.net.lastStream().push(errorFrame(s.subId(POOL_OP), 'tip.boom'));
    await flush();
    expect(s.prop('error')).toBe('msg tip.boom');
  });
});

describe('SplitPreview: in Spanish', () => {
  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.show(PREVIEW);
    expect(s.prop<Array<{ label: string }>>('columns').map((column) => column.label)).toEqual([
      'Persona',
      'Puesto',
      'Horas',
      'Propinas',
      'Declarado',
      'Aporta',
      'Recibe',
      'Le queda',
    ]);
    expect(s.cells(0)[2]).toBe('7,5 h');
    await s.fail('tip.day_without_tips');
    expect(s.empty()).toBe('Ese día no tiene propinas.');
  });
});
