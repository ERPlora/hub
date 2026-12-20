// flow: TIP-F06, BASE-F05 · hub#3933 — «Adjust the tip of …» compared only its «Reason»: with only the amount changed,
// «Cancel», the «×», Escape or a tap outside closed the window and the tip kept its old amount, without asking. Now a
// new amount alone asks «Discard changes?» on each of them; «Keep editing» keeps the amount typed, «Discard changes»
// closes the window and leaves the tip as it was, and opened again it shows the tip's amount and closes at once, in the
// three sizes. What this file makes is deleted after it, and the drawer and the apps it changed go back as they were.
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { psql } from './psql';
import { A } from './stack';
import { drawerOff, restoreDrawer } from './sale-helpers';
import { ownerPage } from './service-helpers';
import { expectWaysOutAskOnDirtyForm } from './unsaved-back-helpers';

interface Tip {
  id: string;
  amount: number;
}

const turnedOn: string[] = [];
let tip: Tip;

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOnMissing(context, A, ['tip'], turnedOn);
  // Cash to the pool: without the drawer on, no session has to be open for it.
  await drawerOff(context);
  const made = await api<Tip>(context, A, 'POST', '/tip/tips', { pool: true, amount: 300 });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  tip = made.data;
  await context.close();
});

test.afterAll(async ({ browser }) => {
  if (tip) psql(`delete from tip_tip where id = '${tip.id}'`);
  restoreDrawer();
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('TIP-F06: a new amount alone asks «Discard changes?» before the adjust window closes, and the tip keeps its amount', async ({ page }) => {
  await expectWaysOutAskOnDirtyForm(
    page,
    {
      app: 'tip',
      flow: 'TIP-F06',
      route: '/tip/tips',
      add: { table: 'tip-list', id: tip.id, action: 'adjust' },
      form: 'tip-adjust',
      field: 'tip-adjust-amount',
      value: '2.50',
      opens: /^3[.,]00$/,
    },
    'tip-adjust-discard',
  );
  const kept = await api<Tip>(page.context(), A, 'GET', `/tip/tips/detail?id=${tip.id}`);
  expect(kept.data.amount).toBe(300);
  await saveSessionForTheSweep(page.context());
});
