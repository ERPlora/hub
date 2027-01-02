// What the Home reads, for the tests of the Home and of its pieces: a panel as `base.widget.catalog` answers it, a
// step of the setup checklist and the checklist as `base.setup.status` does, and the business's money. One fixture
// each, so a field they gain is added once.
import type { SetupItemOut, SetupStatusOut, WidgetOut } from '../../../frontend/generated/operation-types/base';

/** A business in euros, the money its amounts are painted in. */
export const EUR = { currency: 'EUR', decimals: 2 };

/** A KPI panel of the demo app, its app taken from `key`'s prefix and titled by it; `fields` change it. */
export function widget(key: string, fields: Partial<WidgetOut> = {}): WidgetOut {
  return {
    key,
    app: key.split('.')[0],
    title: key,
    icon: '',
    category: 'Demo',
    size: 'md',
    default: false,
    kind: 'kpi',
    operation: 'demo.item.stats',
    params: {},
    map: { value: 'open' },
    options: {},
    component: null,
    framed: true,
    refresh_on: [],
    live: true,
    ...fields,
  };
}

/** The demo's «Open items» as a small panel of the board on by default, a kpi followed live; `fields` change it. */
export const openItemsPanel = (fields: Partial<WidgetOut> = {}): WidgetOut =>
  widget('demo.open_items', {
    title: 'Open items',
    icon: 'ion:flask-outline',
    size: 'sm',
    default: true,
    refresh_on: ['demo.item.created'],
    ...fields,
  });

/** A pending, functional step of the checklist that the person may do, its app taken from `key`'s prefix and titled by
 *  it; `fields` change it. */
export function setupItem(key: string, fields: Partial<SetupItemOut> = {}): SetupItemOut {
  return {
    key,
    app: key.split('.')[0],
    state: 'pending',
    level: 'functional',
    required: true,
    actionable: true,
    title: key,
    description: '',
    icon: 'ion:settings-outline',
    route: `/${key}`,
    order: 50,
    ...fields,
  };
}

/** The checklist of `items`, counted as the server counts it: pending, unavailable and pending legal ones. */
export function setupStatus(items: SetupItemOut[], fields: Partial<SetupStatusOut> = {}): SetupStatusOut {
  const pending = items.filter((i) => i.state === 'pending').length;
  const unavailable = items.filter((i) => i.state === 'unavailable').length;
  const blocking = items.filter((i) => i.state === 'pending' && i.level === 'legal').length;
  return { title: '', total: items.length, pending, unavailable, blocking_pending: blocking, items, ...fields };
}
