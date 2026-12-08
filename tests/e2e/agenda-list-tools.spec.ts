// flow: BASE-F138 REPORTS-F09 APPOINTMENT-F01 STAFF-F21
// The lists of the agenda and the team download what they show: the agenda's list searched by a professional holds only
// that professional's appointments, with their status in words; Commissions searched by a name, only that line. Every
// list of Appointments, Reservations, Online booking, Schedules, Staff and Time clock carries «Download» (folded into
// «List actions» on a phone) and «Analyze» while Reports is on. Captures at the three sizes in AGENDA_LIST_SHOTS
// (`/tmp/agenda-list-shots` by default).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { aMonday, bookACut, cleanSalonAndCards, openForACut } from './appointment-helpers';
import { capture } from './captures';
import { downloadFrom } from './list-tools-helpers';
import { testid } from './page-on-view';
import { psql } from './psql';
import { localOwner } from './reports-local-auth';
import { post } from './service-helpers';
import { A } from './stack';

const SHOTS = process.env.AGENDA_LIST_SHOTS ?? '/tmp/agenda-list-shots';
const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 900 },
] as const;
const NEEDED = ['inventory', 'sale', 'customer', 'service', 'staff', 'schedule', 'appointment', 'reservation', 'online_booking', 'attendance', 'reports'];
const TAG = `E2E AgDl ${Date.now().toString(36)}`;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  mkdirSync(SHOTS, { recursive: true });
  const { context } = await localOwner(browser, SIZES[2]);
  await turnOnMissing(context, A, NEEDED, turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  psql(`delete from staff_member where first_name like '${TAG}%'`);
  const { context } = await localOwner(browser, SIZES[2]);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** The download of `table` in CSV with what the server was asked: its rows, without the header, and its params. */
async function csvOf(page: Page, table: string): Promise<{ header: string; rows: string[]; operation: string; params: Record<string, unknown> }> {
  const answered = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/lists/export');
  const file = await downloadFrom(page, table, 'csv');
  const asked = new URL((await answered).url()).searchParams;
  const [header, ...rows] = readFileSync((await file.path()) as string, 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/);
  return { header, rows, operation: asked.get('operation') ?? '', params: JSON.parse(asked.get('params') ?? '{}') };
}

test('BASE-F138 — the agenda’s list searched by a professional downloads only their appointments, the status in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    const day = aMonday();
    const cut = await openForACut(context, TAG, day);
    const bea = await post<{ id: string }>(context, '/staff/members', { first_name: `${TAG} Bea`, last_name: 'Ruiz' });
    await post(context, '/service/assignments/assign', { service_id: cut.service.id, member_id: bea.id }, 200);
    await bookACut(context, { tag: TAG, day, service: cut.service, member: cut.member, customer: 'Lucía', time: '10:00' });
    await bookACut(context, { tag: TAG, day, service: cut.service, member: bea, customer: 'Pepa', time: '11:00' });
    await page.goto(`/appointment/agenda?date=${day}`);
    await testid(page, 'appointment-list-search').locator('input').fill(`${TAG} Bea`);
    await expect(page.locator('[data-testid="appointment-list-row"]:visible')).toHaveCount(1);

    const csv = await csvOf(page, 'appointment-list');
    expect(csv.operation).toBe('appointment.appointment.list');
    expect(csv.params).toMatchObject({ date_from: day, date_to: day, search: `${TAG} Bea` });
    expect(csv.header).toContain('Profesional');
    expect(csv.rows).toHaveLength(1);
    expect(csv.rows[0]).toContain(`${TAG} Pepa`);
    expect(csv.rows[0]).toMatch(/Confirmada|Pendiente/);
    expect(csv.rows[0]).not.toMatch(/,(confirmed|pending)(,|$)/);
  } finally {
    await context.close();
  }
});

test('STAFF-F21 — Commissions searched by a name downloads only that line, in CSV and in Excel', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    await post(context, '/staff/members', { first_name: `${TAG} Carla`, last_name: 'Gil' });
    await page.goto('/staff/commissions');
    await testid(page, 'staff-commissions-search').locator('input').fill(`${TAG} Carla`);
    await expect(page.locator('[data-testid="staff-commissions-row"]:visible')).toHaveCount(1);

    const csv = await csvOf(page, 'staff-commissions');
    expect(csv.operation).toBe('staff.commission.list');
    expect(csv.params).toMatchObject({ period: 'today', search: `${TAG} Carla` });
    expect(csv.rows).toHaveLength(1);
    expect(csv.rows[0]).toContain(`${TAG} Carla Gil`);
    const excel = await downloadFrom(page, 'staff-commissions', 'xlsx');
    expect(readFileSync((await excel.path()) as string).subarray(0, 2).toString()).toBe('PK');
  } finally {
    await context.close();
  }
});

/** Each list of the group: where it is, its table and how to reach it when it is not what the page opens on. */
const LISTS: ReadonlyArray<{ path: string; table: string; open?: (page: Page) => Promise<void> }> = [
  { path: '/appointment/agenda', table: 'appointment-list' },
  { path: '/appointment/agenda', table: 'appointment-series', open: (page) => testid(page, 'appointment-toolbar-view-series').click() },
  { path: '/reservation/reservations', table: 'reservation-list' },
  { path: '/reservation/waitlist', table: 'reservation-waitlist' },
  { path: '/online_booking/bookings', table: 'ob-bookings' },
  { path: '/schedule/special-days', table: 'schedule-overrides' },
  { path: '/schedule/special-days', table: 'schedule-special-days' },
  { path: '/staff/members', table: 'staff-members' },
  { path: '/staff/roles', table: 'staff-roles' },
  { path: '/staff/time-off', table: 'staff-time-off' },
  { path: '/staff/commissions', table: 'staff-commissions' },
  { path: '/attendance/records', table: 'attendance-records' },
];

/** «Download» of `table`, or «List actions» where its tools fold. */
const opener = (page: Page, table: string) =>
  page.locator(`[data-testid="${table}-download"]:visible, [data-testid="${table}-list-actions"]:visible`).first();

/** The tables of the group on the page at `path`, each with its own «Analyze». */
const tablesOn = (path: string): number => LISTS.filter((list) => list.path === path && !list.open).length || 1;

for (const list of LISTS) {
  test(`BASE-F138 REPORTS-F09 — ${list.table} carries «Download» and «Analyze» at the three sizes`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
    try {
      await page.goto(list.path);
      await list.open?.(page);
      await expect(page.locator(`[data-testid="${list.table}-row"]:visible, [data-testid="${list.table}-empty"]:visible`).first()).toBeVisible();
      await expect(opener(page, list.table)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Analizar', exact: true }).filter({ visible: true })).toHaveCount(tablesOn(list.path));
      for (const size of SIZES) {
        await page.setViewportSize(size);
        await expect(opener(page, list.table)).toBeVisible();
        if (size.width === 390) await expect(page.locator(`[data-testid="${list.table}-list-actions"]:visible`)).toBeVisible();
        writeFileSync(join(SHOTS, `${list.table}-${size.width}.png`), await capture(page, `agenda-list-tools-${list.table}-${size.width}`));
      }
    } finally {
      await context.close();
    }
  });
}
