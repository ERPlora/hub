import { describe, expect, it } from 'vitest';

import { app as appRow } from '../__tests__/app-row';
import type { AppOut } from '../../../frontend/generated/operation-types/base';
import {
  appActions,
  appStateLabel,
  appStateTone,
  appSwitch,
  appSwitchColumn,
  type AppsTableState,
  appWhy,
  offersRetry,
  offersUpgrade,
} from './apps-table';

function app(fields: Partial<AppOut> = {}): AppOut {
  return appRow('flow', { name: 'Flows', ...fields });
}
/** The keys a test reads back instead of the words. */
const t = (key: string, values?: Record<string, unknown>) => (values ? `${key}(${Object.values(values).join(',')})` : key);
const owner = (extra: Partial<AppsTableState> = {}): AppsTableState => ({ t, mayManage: true, mayBuy: true, pending: null, ...extra });
const ids = (state: AppsTableState, row: AppOut) => appActions(state).filter((a) => a.hidden?.(row) !== true).map((a) => a.id);

describe('appSwitch: the switch of an app', () => {
  const read = (state: AppsTableState, row: AppOut) => {
    const s = appSwitch(state);
    return { checked: s.checked(row), disabled: s.disabled?.(row), busy: s.busy?.(row) };
  };

  it('on for an app on or being set up; off for one off, failed or without its right', () => {
    const on = (state: AppOut['state']) => appSwitch(owner()).checked(app({ state }));
    expect([on('on'), on('creating'), on('off'), on('failed'), on('blocked')]).toEqual([true, true, false, false, false]);
  });

  it('named with the app and its state', () => {
    const s = appSwitch(owner());
    expect([s.label(app()), s.label(app({ state: 'off' }))]).toEqual([
      'base.appsPage.toggle.labelOn(Flows)',
      'base.appsPage.toggle.labelOff(Flows)',
    ]);
  });

  it('moves when the app can be turned off, on or retried; never one refused, being set up or without its right', () => {
    const disabled = (row: AppOut) => read(owner(), row).disabled;
    expect([disabled(app()), disabled(app({ state: 'off' })), disabled(app({ state: 'failed' }))]).toEqual([false, false, false]);
    expect([disabled(app({ refusal: 'Never off.' })), disabled(app({ state: 'off', refusal: 'Not here.' })), disabled(app({ state: 'blocked' }))]).toEqual([
      true,
      true,
      true,
    ]);
    expect(read(owner(), app({ state: 'creating' }))).toMatchObject({ busy: true });
  });

  it('while one change is sent, its switch waits and the others cannot move', () => {
    const state = owner({ pending: 'flow' });
    expect(read(state, app())).toMatchObject({ busy: true });
    expect(read(state, app({ id: 'task' }))).toMatchObject({ busy: false, disabled: true });
  });

  // The reason belongs to the state, which may wait under the row while the switch stays in it.
  it('says nothing under itself: why it cannot move is said with the state', () => {
    const s = appSwitch(owner());
    expect([s.note, s.noteTone, s.hidden]).toEqual([undefined, undefined, undefined]);
  });
});

describe('appSwitchColumn: the column of its own that holds the switch', () => {
  it('is «Turn on», right-aligned and not sorted, holding the switch', () => {
    const column = appSwitchColumn(owner());
    expect(column).toMatchObject({ key: 'switch', label: 'base.appsPage.columns.turnOn', align: 'right', sortable: false });
    expect(column.toggle?.label(app())).toBe('base.appsPage.toggle.labelOn(Flows)');
  });

  // Lower stays longest: only the app's name outlasts it, and the state leaves the table before it does.
  it('outlasts every other column but the name', () => {
    expect(appSwitchColumn(owner())).toMatchObject({ priority: 0, minWidth: '4rem' });
  });
});

describe('the state of an app', () => {
  it('reads on, off, not available, needs a subscription, turning on and could not turn on, in its tone', () => {
    const read = (fields: Partial<AppOut>) => [appStateLabel(t, app(fields)), appStateTone(app(fields))];
    expect([
      read({}),
      read({ state: 'off' }),
      read({ state: 'off', refusal: 'Not here.' }),
      read({ state: 'blocked' }),
      read({ state: 'creating' }),
      read({ state: 'failed' }),
    ]).toEqual([
      ['base.appsPage.state.on', 'success'],
      ['base.appsPage.state.off', 'neutral'],
      ['base.appsPage.state.unavailable', 'neutral'],
      ['base.appsPage.state.blocked', 'warning'],
      ['base.appsPage.state.creating', 'info'],
      ['base.appsPage.state.failed', 'danger'],
    ]);
  });

  it('says why: a refusal, a failure in red, where a paid app is bought; nothing otherwise', () => {
    expect(appWhy(owner(), app({ refusal: 'Never off.' }))).toEqual({ text: 'Never off.', tone: 'muted' });
    expect(appWhy(owner(), app({ state: 'failed' }))).toEqual({ text: 'base.appBlocked.failed.heading(Flows)', tone: 'danger' });
    expect(appWhy(owner({ mayBuy: false }), app({ state: 'blocked' }))).toMatchObject({ text: 'base.appsPage.buyWhere' });
    expect(appWhy(owner(), app({ state: 'blocked' }))).toBeNull();
    expect(appWhy(owner(), app())).toBeNull();
  });

  it('who does not run the business reads only where a paid app is bought', () => {
    const employee = owner({ mayManage: false, mayBuy: false });
    expect(appWhy(employee, app({ refusal: 'Never off.' }))).toBeNull();
    expect(appWhy(employee, app({ state: 'failed' }))).toBeNull();
    expect(appWhy(employee, app({ state: 'blocked' }))?.text).toBe('base.appsPage.buyWhere');
  });

  it('offers «Upgrade plan» on a paid app without its right to whoever may buy it, and «Retry» on a failed one to whoever runs the business', () => {
    expect([offersUpgrade(owner(), app({ state: 'blocked' })), offersUpgrade(owner({ mayBuy: false }), app({ state: 'blocked' }))]).toEqual([true, false]);
    expect(offersUpgrade(owner(), app())).toBe(false);
    expect([offersRetry(owner(), app({ state: 'failed' })), offersRetry(owner({ mayManage: false }), app({ state: 'failed' }))]).toEqual([true, false]);
    expect(offersRetry(owner(), app({ state: 'off' }))).toBe(false);
  });
});

describe('appActions: what a row offers besides its switch', () => {
  it('an app on with a screen: «Open»', () => {
    expect(ids(owner(), app())).toEqual(['open']);
    expect(ids(owner(), app({ path: null }))).toEqual([]);
  });

  // An app turned on gains «Open»: as a button of its own it would widen the row's actions, and on a phone the switch
  // just flipped would leave the row for the space under it.
  it('«Open» waits in the row’s «⋮», so turning an app on never moves its switch', () => {
    expect(appActions(owner()).find((a) => a.id === 'open')).toMatchObject({ menuOnly: true });
  });

  // Their buttons stand beside the state; a button of their own at the row's end would take the switch's room.
  it('a paid app without its right: «Upgrade plan» in «⋮», only for whoever may buy it', () => {
    expect(ids(owner(), app({ state: 'blocked', path: null }))).toEqual(['plans']);
    expect(ids(owner({ mayBuy: false }), app({ state: 'blocked', path: null }))).toEqual([]);
    expect(appActions(owner()).find((a) => a.id === 'plans')).toMatchObject({ menuOnly: true, label: 'base.appsPage.buy' });
  });

  it('a failed app: «Retry» and giving it up, in «⋮»; one being set up can be given up too', () => {
    expect(ids(owner(), app({ state: 'failed', path: null }))).toEqual(['retry', 'off']);
    expect(ids(owner(), app({ state: 'creating', path: null }))).toEqual(['off']);
    expect(appActions(owner()).find((a) => a.id === 'retry')).toMatchObject({ menuOnly: true });
    expect(appActions(owner()).find((a) => a.id === 'off')).toMatchObject({ menuOnly: true });
  });

  it('who does not run the business: only «Open»', () => {
    expect(ids(owner({ mayManage: false }), app({ state: 'failed', path: null }))).toEqual([]);
  });

  it('every action has a baked icon and a label', () => {
    for (const action of appActions(owner())) expect([action.icon?.startsWith('ion:'), typeof action.label]).toEqual([true, 'string']);
  });
});
