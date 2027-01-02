// Tips → My tips (TIP-F14, TIP-F03, TIP-F07): an employee's own tips of today and of the week, from Monday, live
// (`tip.report.mine`), each as its figures in all, by card, in cash and other ways, what was paid to them and what is
// still owed to them, «Record tip» and «Declare shift tips»; nothing of managing the tips is offered. Every state: loading, none
// this week, a user with no record of the team, an error with Retry, reconnecting and the app off.
import { StatCard } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { BYE, errorFrame, flush, tabsOf } from '../../../../base/frontend/__tests__/mount-in-shell';
import { EMPLOYEE, MANAGER, mountTip, onTheTwentyFifth } from '../__tests__/mount-tip';
import DeclareTipsModal from '../components/DeclareTipsModal.vue';
import TipFigures from '../components/TipFigures.vue';
import TipFormModal from '../components/TipFormModal.vue';
import type { MineOut } from '../../../../frontend/generated/operation-types/tip';
import MyTipsPage from './MyTipsPage.vue';

const OP = 'tip.report.mine';
const EMPLOYEE_WITH_MENU = withMenu('tip', EMPLOYEE);

const MINE: MineOut = {
  member_name: 'Bea Gil',
  today: '2026-11-25',
  week_from: '2026-11-23',
  day: { card: 300, cash: 200, other: 0, total: 500, count: 2 },
  week: { card: 900, cash: 200, other: 150, total: 1250, count: 5 },
  day_voided: { card: 0, cash: 0, other: 0, total: 0, count: 0 },
  week_voided: { card: 300, cash: 0, other: 0, total: 300, count: 1 },
  paid: 0,
  pending: 0,
};
const NONE = { card: 0, cash: 0, other: 0, total: 0, count: 0 };

onTheTwentyFifth();

async function setup(locale: 'en' | 'es' = 'en', session = EMPLOYEE_WITH_MENU) {
  const m = await mountTip(MyTipsPage, { path: '/tip/mine', locale, session });
  await m.live();
  const figures = () => m.wrapper.findAllComponents(TipFigures).map((row) => [row.props('testid'), row.props('figures')]);
  const payouts = () =>
    m.wrapper
      .findAllComponents(StatCard as unknown as Component)
      .map((card) => card.props() as Record<string, unknown>)
      .filter((card) => String(card.testid).startsWith('tip-mine-p'))
      .map((card) => [card.label, card.value, card.testid]);
  const declaring = () => m.wrapper.findComponent(DeclareTipsModal).props('open');
  const recording = () => m.wrapper.findComponent(TipFormModal).props('open');
  return { ...m, figures, payouts, declaring, recording };
}

describe('MyTipsPage', () => {
  it('sits under «Tips», where an employee is offered only «My tips»', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Tips');
    expect(tabsOf(s.wrapper)).toEqual([['mine', 'My tips']]);
  });

  it('follows the caller’s own tips, each row loading until they arrive', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{}]);
    expect(s.figures()).toEqual([
      ['tip-mine-day', undefined],
      ['tip-mine-week', undefined],
    ]);
  });

  it('paints today’s and this week’s, the week said from its Monday', async () => {
    const s = await setup();
    await s.result(OP, MINE);
    expect(s.figures()).toEqual([
      ['tip-mine-day', MINE.day],
      ['tip-mine-week', MINE.week],
    ]);
    expect(s.find('tip-mine-day-heading').text()).toBe('Today');
    expect(s.find('tip-mine-week-heading').text()).toBe('This week, since 11/23/2026');
  });

  it('offers nothing of managing the tips: no list, no report, no adjusting, voiding nor export', async () => {
    const s = await setup();
    await s.result(OP, MINE);
    const buttons = (page: typeof s) => page.wrapper.findAll('ion-button').map((button) => button.attributes('data-testid'));
    expect(buttons(s)).toEqual(['tip-mine-record', 'tip-mine-declare']);
    expect(s.wrapper.find('[data-testid^="tip-list"]').exists()).toBe(false);
    expect(s.wrapper.find('[data-testid^="tip-report"]').exists()).toBe(false);
    const manager = await setup('en', MANAGER);
    await manager.result(OP, MINE);
    expect(buttons(manager)).toEqual(['tip-mine-record', 'tip-mine-declare']);
  });

  it('«Record tip» is the «+» of the bar and opens the window that records the tip of a sale', async () => {
    const s = await setup();
    await s.result(OP, MINE);
    const button = s.find('tip-mine-record');
    expect([button.attributes('aria-label'), button.attributes('title'), button.text()]).toEqual(['Record tip', 'Record tip', '']);
    expect(s.recording()).toBe(false);
    await button.trigger('click');
    expect([s.recording(), s.declaring()]).toEqual([true, false]);
  });

  it('«Declare shift tips» says its words beside its icon, apart from the «+», and opens its window', async () => {
    const s = await setup();
    await s.result(OP, MINE);
    const button = s.find('tip-mine-declare');
    expect(button.text()).toBe('Declare shift tips');
    expect(s.declaring()).toBe(false);
    await button.trigger('click');
    expect([s.recording(), s.declaring()]).toEqual([false, true]);
  });

  it('whoever cannot record tips is offered neither to record nor to declare', async () => {
    const viewer = await setup('en', { ...EMPLOYEE_WITH_MENU, permissions: ['tip.view_tip'] });
    await viewer.result(OP, MINE);
    expect([viewer.find('tip-mine-record').exists(), viewer.find('tip-mine-declare').exists()]).toEqual([false, false]);
  });

  it('with no record of the team, a sale’s tip can still be recorded, but there is no shift to declare in', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'tip.member_not_linked'));
    await flush();
    expect([s.find('tip-mine-record').exists(), s.find('tip-mine-declare').exists()]).toEqual([true, false]);
  });

  it('says what was paid to them and what is still owed to them, even with no tip this week', async () => {
    const s = await setup();
    await s.result(OP, { ...MINE, day: NONE, week: NONE, paid: 1000, pending: 450 });
    expect(s.find('tip-mine-empty').exists()).toBe(true);
    expect(s.find('tip-mine-payouts-heading').text()).toBe('Payouts');
    expect(s.payouts()).toEqual([
      ['Paid', '€10.00', 'tip-mine-paid'],
      ['Pending', '€4.50', 'tip-mine-pending'],
    ]);
  });

  it('with nothing paid nor pending there are no payouts to show', async () => {
    const s = await setup();
    await s.result(OP, MINE);
    expect(s.find('tip-mine-payouts').exists()).toBe(false);
    await s.result(OP, { ...MINE, pending: 300 });
    expect(s.payouts()).toEqual([
      ['Paid', '€0.00', 'tip-mine-paid'],
      ['Pending', '€3.00', 'tip-mine-pending'],
    ]);
  });

  it('with none today but some this week, paints both rows', async () => {
    const s = await setup();
    await s.result(OP, { ...MINE, day: NONE });
    expect(s.find('tip-mine-empty').exists()).toBe(false);
    expect(s.figures()).toEqual([
      ['tip-mine-day', NONE],
      ['tip-mine-week', MINE.week],
    ]);
  });

  it('with no tip this week says so in place of the figures', async () => {
    const s = await setup();
    await s.result(OP, { ...MINE, day: NONE, week: NONE });
    expect(s.find('tip-mine-empty').text()).toContain('You have no tips this week yet.');
    expect(s.figures()).toEqual([]);
  });

  it('a user with no record of the team is told to have it linked, with no Retry', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'tip.member_not_linked'));
    await flush();
    expect(s.find('tip-mine-unlinked').text()).toContain('msg tip.member_not_linked');
    expect(s.find('tip-mine-retry').exists()).toBe(false);
    expect(s.figures()).toEqual([]);
  });

  it('a read that fails says so with «Retry», which reads them again', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'tip.boom'));
    await flush();
    expect(s.find('tip-mine-error').text()).toContain('Your tips could not be loaded.');
    const streams = s.net.streams.length;
    await s.find('tip-mine-retry').trigger('click');
    await flush();
    expect(s.net.streams.length).toBeGreaterThan(streams);
  });

  it('while the stream reconnects keeps the figures and says «Reconnecting…»; the app off replaces them', async () => {
    const s = await setup();
    await s.result(OP, MINE);
    s.net.lastStream().push(BYE);
    await flush();
    expect(s.find('tip-mine-reconnecting').text()).toBe('Reconnecting…');
    expect(s.figures()).toHaveLength(2);
    const off = await setup();
    off.net.lastStream().push(errorFrame(off.subId(OP), 'app_inactive'));
    await flush();
    expect(off.find('tip-mine-inactive').exists()).toBe(true);
    expect(off.find('tip-mine-record').exists()).toBe(false);
    expect(off.figures()).toEqual([]);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.result(OP, MINE);
    expect(tabsOf(s.wrapper)).toEqual([['mine', 'My tips']]);
    expect(s.find('tip-mine-day-heading').text()).toBe('Hoy');
    expect(s.find('tip-mine-week-heading').text()).toBe('Esta semana, desde el 23/11/2026');
    expect(s.find('tip-mine-record').attributes('aria-label')).toBe('Anotar propina');
    expect(s.find('tip-mine-declare').text()).toBe('Declarar propinas del turno');
    await s.result(OP, { ...MINE, paid: 1000 });
    expect(s.find('tip-mine-payouts-heading').text()).toBe('Pagos');
    expect(s.payouts().map(([label]) => label)).toEqual(['Pagado', 'Pendiente']);
  });
});
