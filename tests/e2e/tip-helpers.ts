// Tips asking for a tip at the till's charge for a spec, and given back after it as the spec found them.
import { type BrowserContext, expect } from '@playwright/test';

import { A, api, turnOffTurnedOn, turnOnMissing } from './helpers';

export interface TipSettings {
  enabled: boolean;
  preselected: number;
}

/** Tips on (noted in `turnedOn` when this turned it on) and asking for a tip at the charge, opening on the suggestion
 *  `preselected`. Returns its settings as they were, for `tipsBack`. */
export async function askForTips(context: BrowserContext, turnedOn: string[], preselected: number): Promise<TipSettings> {
  await turnOnMissing(context, A, ['tip'], turnedOn);
  const before = (await api<TipSettings>(context, A, 'GET', '/tip/settings')).data;
  const saved = await api(context, A, 'POST', '/tip/settings', { enabled: true, preselected });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  return before;
}

/** Tips' settings and apps back as `askForTips` found them. */
export async function tipsBack(context: BrowserContext, before: TipSettings, turnedOn: string[]): Promise<void> {
  await api(context, A, 'POST', '/tip/settings', { enabled: before.enabled, preselected: before.preselected });
  await turnOffTurnedOn(context, A, turnedOn);
}
