// @vitest-environment node
// A screen of the hub says it loads by the `pending` of its live read, never by comparing its `status` with `loading`
// (hub#5461): without the connection, a search or a filter not read yet leaves `status` at `reconnecting`, and a list
// asking `status === 'loading'` said «No results» and «0 customers» for rows that exist. «Reconnecting…» still comes
// from `status`. A state that is not a live read, and that the file does not keep in its own ref, is listed here with
// what it is.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { frontendFiles, HUB_DIR } from './__tests__/frontend-files';
import { loadingByState } from './__tests__/live-loading';

const EVENT_SAMPLE = 'the sample of the event that starts an automation, asked once by a call (useEventSample)';
const DISH_GROUPS = 'the choices of a dish, asked once by a call when it is opened (useDishGroups)';

const NOT_A_LIVE_READ: Record<string, string> = {
  'apps/flow/frontend/components/NoDataNote.vue#state': EVENT_SAMPLE,
  'apps/flow/frontend/composables/useNotBrought.ts#now': EVENT_SAMPLE,
  'apps/online_order/frontend/components/MenuDishOptions.vue#groups.state': DISH_GROUPS,
  'apps/reports/frontend/pages/NotebookPage.vue#notebook.status.value': 'the notebook, asked by a call when the page opens (notebookState)',
  'apps/sale/frontend/components/pos/ComboDishOptions.vue#groups.state': DISH_GROUPS,
  "base/frontend/components/SystemUsage.vue#case 'loading'": 'the messages of the assistant this month, asked by a call (plan-usage)',
};

const scripts = frontendFiles().filter((file) => /\.(?:ts|vue)$/.test(file) && !/\.(?:test|spec|d)\.ts$|__tests__/.test(file));
const found = scripts.flatMap((file) => loadingByState(file, readFileSync(join(HUB_DIR, file), 'utf8')));

describe('how the screens of the hub say they load', () => {
  it('reads the hub’s sources', () => {
    expect(scripts.length > 500).toBe(true);
  });

  it('never by the status of a live read: by its pending, so without the connection they never say there is nothing', () => {
    expect(found.filter((state) => !(state in NOT_A_LIVE_READ))).toEqual([]);
  });

  it('lists a state of its own only while the screen still compares it', () => {
    expect(Object.keys(NOT_A_LIVE_READ).filter((state) => !found.includes(state))).toEqual([]);
  });
});
