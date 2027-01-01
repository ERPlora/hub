// @vitest-environment node
// What a screen of the hub hands a piece as its error (a table, a list, a figure), and what picks the branch a list
// paints (`v-if`, `v-else-if`, `v-show`), says a live read failed with `readFailed`, or `readFailure` for the error
// itself, never by comparing its `status` with `error` (hub#5498): when the server answers the live connection with an
// error, every read gets the error and the stream tries again, so `status` says `reconnecting`; a piece told
// `status === 'error'` was neither loading nor failed, and a list said «No templates» and «0 templates», or a customer's
// card «This customer has no appointments yet», for rows that exist. A state that is not a live read, and that the file
// does not keep in its own ref, is listed here with what it is.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { frontendFiles, HUB_DIR } from './__tests__/frontend-files';
import { failureByState, liveStatusCompared } from './__tests__/live-error';

const DISH_GROUPS = 'the choices of a dish, asked once by a call when it is opened (useDishGroups)';

const NOT_A_LIVE_READ: Record<string, string> = {
  'apps/inventory/frontend/components/ImportPreviewModal.vue#rehearsal.status': 'the check of a file to import, asked by a call (useProductImport)',
  'apps/online_order/frontend/components/MenuDishOptions.vue#groups.state': DISH_GROUPS,
  'apps/reports/frontend/pages/NotebookPage.vue#notebook.status.value': 'the notebook, asked by a call when the page opens (notebookState)',
  'apps/sale/frontend/components/pos/ComboDishOptions.vue#groups.state': DISH_GROUPS,
  'apps/sales_order/frontend/components/OrderPanel.vue#pricing': 'the prices of the order, asked by a call when its lines change (useTakeOrder)',
  'apps/sales_order/frontend/components/ProductTabs.vue#products.status.value': 'the products to add to an order, asked by calls (useProducts)',
  'base/frontend/components/HomeMyApps.vue#session.status.value': 'the session of the shell, which hands no error of its own (useSession)',
};

const read = (path: string): string | undefined => (existsSync(join(HUB_DIR, path)) ? readFileSync(join(HUB_DIR, path), 'utf8') : undefined);
const sources = frontendFiles().filter((file) => /\.(?:ts|vue)$/.test(file) && !/\.(?:test|spec|d)\.ts$|__tests__/.test(file));
const screens = sources.filter((file) => file.endsWith('.vue'));
const found = [
  ...new Set([
    ...screens.flatMap((file) => failureByState(file, read(file) ?? '', read)),
    ...sources.flatMap((file) => liveStatusCompared(file, read(file) ?? '')),
  ]),
].sort();

describe('how the screens of the hub say a live read failed', () => {
  it('reads the hub’s screens', () => {
    expect(screens.length > 500).toBe(true);
  });

  it('never by the status of a live read, so while the stream tries again they never say there is nothing', () => {
    expect(found.filter((state) => !(state in NOT_A_LIVE_READ))).toEqual([]);
  });

  it('lists a state of its own only while the screen still compares it', () => {
    expect(Object.keys(NOT_A_LIVE_READ).filter((state) => !found.includes(state))).toEqual([]);
  });
});
