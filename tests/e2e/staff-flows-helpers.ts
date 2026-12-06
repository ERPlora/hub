// What staff-flows.spec.ts runs its flows with: its hooks, a staff list's rows and search, and the people and time
// off it makes through the API (all named «E2E…», taken away by the hooks).
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { hubUserIdOf } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { signedIn, staffCleanUp } from './staff-helpers';

export const TAG = 'E2E';

const cleanup = (): void => staffCleanUp(TAG);

/** Registers the spec's hooks: what a run left is removed before it and what it made after it. */
export function staffFlowsSpec(): void {
  test.beforeAll(async ({ browser }) => {
    cleanup();
    // The employee's account exists in the hub only after their first sign-in (the SaaS creates it on the
    // way in): F03 picks it, and F08 and F24 link a record to it before the employee opens anything.
    const employee = await signedIn(browser, '/staff/members', EMPLOYEE);
    await employee.context.close();
  });
  test.afterAll(cleanup);
}

export const stamp = (): string => Date.now().toString(36);
export const day = (offset: number): string => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
/** The employee's person in the business's database (`base.HubUser`): what a staff record hangs from. */
export const employeeUser = (): string =>
  hubUserIdOf(EMPLOYEE.email);

/** A row (or, on a phone, a card) of a staff list by its id. */
export const rowOf = (page: Page, table: string, id: string): Locator => shown(page).locator(`[data-testid=${table}-row][data-id="${id}"]`);

export async function search(page: Page, table: string, text: string): Promise<void> {
  await shown(page).locator(`[data-testid=${table}-search] input`).fill(text);
}

export interface Member {
  id: string;
  full_name: string;
}

export async function member(context: BrowserContext, body: Record<string, unknown>): Promise<Member> {
  const res = await api<Member>(context, A, 'POST', '/staff/members', { first_name: `${TAG} Ana`, last_name: `Flow${stamp()}`, ...body });
  expect(res.status, JSON.stringify(res.data)).toBe(201);
  return res.data;
}

export async function timeOff(context: BrowserContext, memberId: string, from: string, to: string, approve = false): Promise<string> {
  const res = await api<{ id: string }>(context, A, 'POST', '/staff/time_off', { member_id: memberId, start_date: from, end_date: to });
  expect(res.status, JSON.stringify(res.data)).toBe(201);
  if (approve) expect((await api(context, A, 'POST', '/staff/time_off/approve', { id: res.data.id })).status).toBe(200);
  return res.data.id;
}

/** Terminates a record: its account (if any) is free again for the next test. */
export async function release(context: BrowserContext, id: string): Promise<void> {
  expect((await api(context, A, 'POST', '/staff/members/terminate', { id })).status).toBe(200);
}
