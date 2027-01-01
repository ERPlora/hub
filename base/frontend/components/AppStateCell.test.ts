// The state of an app in the Apps table: its pill, whether the country requires it, what can be done about it
// («Upgrade plan», «Retry», each with its words) and why its switch cannot move. It is the cell of the «Status» column, which may wait under
// the row on a phone while the switch stays in it.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { app } from '../__tests__/app-row';
import { accessibleName, flush, mountBase } from '../__tests__/mount-base';
import type { AppsTableState } from '../lib/apps-table';
import type { AppOut } from '../../../frontend/generated/operation-types/base';
import AppStateCell from './AppStateCell.vue';

/** The keys a test reads back instead of the words. */
const t = (key: string, values?: Record<string, unknown>) => (values ? `${key}(${Object.values(values).join(',')})` : key);
const OWNER_TABLE: AppsTableState = { t, mayManage: true, mayBuy: true, pending: null };

const mount = (row: AppOut, table: Partial<AppsTableState> = {}) =>
  mountBase(AppStateCell, { props: { row, table: { ...OWNER_TABLE, ...table }, mandatory: 'Mandatory in Spain' } });
type Mounted = Awaited<ReturnType<typeof mount>>;
const find = (m: Mounted, testid: string) => m.wrapper.find(`[data-testid="${testid}"]`);

const STOCK = app('stock', { name: 'Stock', state: 'blocked', premium: true, right: 'missing', path: null });
const FLOW = app('flow', { name: 'Flows', state: 'failed', path: null });

afterEach(() => vi.restoreAllMocks());

describe('AppStateCell', () => {
  it('an app on reads its state in its tone, with nothing to do and nothing to explain', async () => {
    const m = await mount(app('tax', { name: 'Taxes' }));
    expect([find(m, 'apps-state').text(), find(m, 'apps-state').attributes('data-tone')]).toEqual(['base.appsPage.state.on', 'success']);
    expect(m.wrapper.findAll('ion-button')).toHaveLength(0);
    expect(find(m, 'apps-why').exists()).toBe(false);
    expect(find(m, 'apps-mandatory').exists()).toBe(false);
  });

  it('says beside the state that the country requires the app', async () => {
    const m = await mount(app('tax', { name: 'Taxes', mandatory: true }));
    expect(find(m, 'apps-mandatory').text()).toBe('Mandatory in Spain');
  });

  it('a paid app without its right offers «Upgrade plan» with its text, named with the app, to whoever may buy it', async () => {
    const m = await mount(STOCK);
    const button = find(m, 'apps-row-stock-plans');
    expect(button.text()).toBe('base.appsPage.buy');
    expect([accessibleName(button.element), button.attributes('title')]).toEqual(['base.appsPage.buyApp(Stock)', 'base.appsPage.buyApp(Stock)']);
    expect(button.find('[slot="start"]').exists()).toBe(true);
    expect(find(m, 'apps-why').exists()).toBe(false);
  });

  it('pressing «Upgrade plan» says so, and the press does not open the row', async () => {
    const m = await mount(STOCK);
    const reached = vi.fn();
    document.body.addEventListener('click', reached);
    await find(m, 'apps-row-stock-plans').trigger('click');
    await flush();
    document.body.removeEventListener('click', reached);
    expect(m.wrapper.findComponent(AppStateCell).emitted('action')).toEqual([['plans']]);
    expect(reached).not.toHaveBeenCalled();
  });

  it('whoever cannot buy it here reads where it is bought instead', async () => {
    const m = await mount(STOCK, { mayBuy: false });
    expect(find(m, 'apps-row-stock-plans').exists()).toBe(false);
    expect(find(m, 'apps-why').text()).toBe('base.appsPage.buyWhere');
  });

  // A refresh arrow reads as reloading: «Retry» keeps its words beside it.
  it('an app that could not be set up offers «Retry» with its text, named with the app, and says what went wrong in red', async () => {
    const m = await mount(FLOW);
    const button = find(m, 'apps-row-flow-retry');
    expect([button.text(), accessibleName(button.element), button.attributes('title')]).toEqual([
      'base.appsPage.toggle.retry',
      'base.appsPage.toggle.retryApp(Flows)',
      'base.appsPage.toggle.retryApp(Flows)',
    ]);
    expect(button.find('[slot="start"]').exists()).toBe(true);
    expect(find(m, 'apps-why').text()).toBe('base.appBlocked.failed.heading(Flows)');
    expect(find(m, 'apps-why').classes()).toContain('app-state__why--danger');
    await find(m, 'apps-row-flow-retry').trigger('click');
    expect(m.wrapper.findComponent(AppStateCell).emitted('action')).toEqual([['retry']]);
  });

  it('«Retry» waits while a change is on its way', async () => {
    const m = await mount(FLOW, { pending: 'task' });
    expect(find(m, 'apps-row-flow-retry').attributes('disabled')).toBeDefined();
  });

  it('a refusal reads quietly under the state', async () => {
    const m = await mount(app('verifactu', { name: 'VeriFactu', refusal: 'VeriFactu can’t be turned off once it’s on.' }));
    expect(find(m, 'apps-why').text()).toBe('VeriFactu can’t be turned off once it’s on.');
    expect(find(m, 'apps-why').classes()).toContain('app-state__why--muted');
  });

  it('who does not run the business reads the state, without «Retry» nor the reason', async () => {
    const m = await mount(FLOW, { mayManage: false, mayBuy: false });
    expect(find(m, 'apps-state').text()).toBe('base.appsPage.state.failed');
    expect(find(m, 'apps-row-flow-retry').exists()).toBe(false);
    expect(find(m, 'apps-why').exists()).toBe(false);
  });
});
