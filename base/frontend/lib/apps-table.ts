// What the Apps table offers on each row: the switch that turns an app on or off, in a column of its own, the app's
// state and the actions beside them. Pure: the page hands over who reads it and the change on its way, and turns what is
// pressed into the server's operations.
import type { DataTableAction, DataTableColumn, DataTableColumnToggle } from '@erplora/ui/components';

import type { AppOut } from '../../../frontend/generated/operation-types/base';
import { canOpen, canRetry, canTurnOff, canTurnOn } from './apps';

export interface AppsTableState {
  t: (key: string, values?: Record<string, unknown>) => string;
  /** Who runs the business: turns apps on and off. */
  mayManage: boolean;
  /** Who runs the business, on the web: buys on erplora.com. */
  mayBuy: boolean;
  /** The app whose change is on its way: no other starts meanwhile. */
  pending: string | null;
}

/** On while the business wants the app (on, or being set up); a failed one is off until it is retried. */
const wanted = (app: AppOut): boolean => app.state === 'on' || app.state === 'creating';
const waitsForAnother = (state: AppsTableState, app: AppOut): boolean => state.pending !== null && state.pending !== app.id;

/** What an app's state reads. */
export function appStateLabel(t: AppsTableState['t'], app: AppOut): string {
  if (app.state === 'off') return t(app.refusal ? 'base.appsPage.state.unavailable' : 'base.appsPage.state.off');
  return t(`base.appsPage.state.${app.state}`);
}

export function appStateTone(app: AppOut): 'success' | 'info' | 'warning' | 'danger' | 'neutral' {
  const tones = { on: 'success', creating: 'info', failed: 'danger', off: 'neutral', blocked: 'warning' } as const;
  return tones[app.state];
}

/** «Upgrade plan»: a paid app without its right, for whoever may buy it here. */
export const offersUpgrade = (state: AppsTableState, app: AppOut): boolean => state.mayBuy && app.state === 'blocked';
/** «Retry»: an app that could not be set up, for whoever runs the business. */
export const offersRetry = (state: AppsTableState, app: AppOut): boolean => state.mayManage && canRetry(app);

export interface AppWhy {
  text: string;
  tone: 'muted' | 'danger';
}

/** Why an app's switch cannot move, or what went wrong, said with its state: a refusal and a failure only for whoever
 *  runs the business, where a paid app is bought for anyone who cannot buy it here. */
export function appWhy(state: AppsTableState, app: AppOut): AppWhy | null {
  const tone = app.state === 'failed' && !app.refusal ? 'danger' : 'muted';
  if (state.mayManage && app.refusal) return { text: app.refusal, tone };
  if (state.mayManage && app.state === 'failed') return { text: state.t('base.appBlocked.failed.heading', { app: app.name }), tone };
  if (app.state === 'blocked' && !state.mayBuy) return { text: state.t('base.appsPage.buyWhere'), tone };
  return null;
}

/** The switch, for whoever runs the business. */
export function appSwitch(state: AppsTableState): DataTableColumnToggle<AppOut> {
  return {
    checked: wanted,
    label: (row) => state.t(wanted(row) ? 'base.appsPage.toggle.labelOn' : 'base.appsPage.toggle.labelOff', { app: row.name }),
    disabled: (row) => waitsForAnother(state, row) || !(canTurnOn(row) || canTurnOff(row) || canRetry(row)),
    busy: (row) => state.pending === row.id || row.state === 'creating',
    busyLabel: state.t('base.appsPage.toggle.busy'),
  };
}

/** The switch's own column: only the app's name outlasts it, so on a phone it stays in the row while the state waits
 *  under it. */
export function appSwitchColumn(state: AppsTableState): DataTableColumn<AppOut> {
  return {
    key: 'switch',
    label: state.t('base.appsPage.columns.turnOn'),
    toggle: appSwitch(state),
    priority: 0,
    minWidth: '4rem',
    align: 'right',
    sortable: false,
  };
}

/** «Open»; «Upgrade plan» and «Retry», whose buttons stand beside the state; and giving up an app still being set up,
 *  or one that could not be, which its switch cannot say. All in «⋮»: a button at the row's end would take the room
 *  the switch keeps on a phone. */
export function appActions(state: AppsTableState): DataTableAction<AppOut>[] {
  const waiting = {
    loading: (row: AppOut) => state.pending === row.id,
    disabled: (row: AppOut) => waitsForAnother(state, row),
  };
  return [
    { id: 'open', label: state.t('base.appsPage.open'), icon: 'ion:open-outline', menuOnly: true, hidden: (row) => !canOpen(row) },
    {
      id: 'plans',
      label: state.t('base.appsPage.buy'),
      icon: 'ion:storefront-outline',
      menuOnly: true,
      hidden: (row) => !offersUpgrade(state, row),
    },
    {
      id: 'retry',
      label: state.t('base.appsPage.toggle.retry'),
      icon: 'ion:refresh-outline',
      menuOnly: true,
      hidden: (row) => !offersRetry(state, row),
      ...waiting,
    },
    {
      id: 'off',
      label: state.t('base.appsPage.toggle.off'),
      icon: 'ion:close-circle-outline',
      menuOnly: true,
      hidden: (row) => !state.mayManage || !canTurnOff(row) || (row.state !== 'creating' && row.state !== 'failed'),
      ...waiting,
    },
  ];
}
