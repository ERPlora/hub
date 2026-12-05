// «Analyze» (base's AnalyzeButton) in the tests of the lists that place it: a person who may ask for reports in a
// business with Reports on, and what a click asks of a new report.
import type { SessionMe } from '@erplora/ui/shell';
import type { VueWrapper } from '@vue/test-utils';
import type { Router } from 'vue-router';

import type { ApiHandler } from '../../../packages/ui/src/sdk/__tests__/live-harness';
import { accessibleName } from './mount-base';
import { flush, type SentCall } from './mount-in-shell';

/** `session` with Reports on and the permission to ask for reports. */
export function withReports(session: SessionMe): SessionMe {
  return { ...session, permissions: [...session.permissions, 'reports.manage'], apps: [...session.apps, { label: 'reports', state: 'on' }] };
}

/** `session` with Reports off (or never added) in the business, the permission kept. */
export function withReportsOff(session: SessionMe): SessionMe {
  const on = withReports(session);
  return { ...on, apps: on.apps.map((app) => (app.label === 'reports' ? { ...app, state: 'off' } : app)) };
}

interface Mounted {
  wrapper: VueWrapper;
  router: Router;
  net: { onApi: (handler: ApiHandler) => void };
  sent: () => SentCall[];
}

/** Presses the «Analyze» whose testid is `testid`, the new report answered: the sources it asked for and where the
 *  page went. */
export async function analyze(m: Mounted, testid: string): Promise<{ sources: unknown[]; path: string }> {
  m.net.onApi(() => Response.json({ id: 'r-1', title: '', sources: [], blocks: [] }, { status: 201 }));
  await m.wrapper.get(`[data-testid="${testid}"]`).trigger('click');
  await flush();
  await flush();
  const asked = m.sent().filter((call) => call.method === 'POST' && call.path === '/api/reports/reports');
  return { sources: asked.flatMap((call) => (call.body as { sources: unknown[] }).sources), path: m.router.currentRoute.value.path };
}

/** Where a list's «Analyze» is: named «Analyze» with Reports on and the permission, and gone otherwise. */
export const ONLY_WITH_REPORTS = { name: 'Analyze', withReportsOff: false, withoutPermission: false };

/** The «Analyze» whose testid is `testid` on the list `open` mounts for a session, for `person`: its name with Reports
 *  on and the permission to ask for reports, and whether it is there with Reports off and without the permission. */
export async function analyzeOffered(
  open: (session: SessionMe) => Promise<{ wrapper: VueWrapper }>,
  testid: string,
  person: SessionMe,
): Promise<{ name: string | null | undefined; withReportsOff: boolean; withoutPermission: boolean }> {
  const button = async (session: SessionMe) => (await open(session)).wrapper.find(`[data-testid="${testid}"]`);
  const offered = await button(withReports(person));
  return {
    name: offered.exists() ? accessibleName(offered.element) : undefined,
    withReportsOff: (await button(withReportsOff(person))).exists(),
    withoutPermission: (await button(person)).exists(),
  };
}
