// flow: BASE-F138 ATTENDANCE-F10
// «Download» of the lists of the agenda apps against the stack, in Spanish: each list searched down to the one row a
// spec made and downloaded in Excel, PDF and CSV (kept in DT_TOOLBAR_FILES, `/tmp/dt-toolbar-agenda-files` by default,
// for a person to open); the Excel read here with a reader of its own, its headers the table's in Spanish and its row in
// the screen's words (a status, how it was booked), never the internal value. The Agenda's «List» and the online
// bookings share one appointment, booked on a Monday ahead and marked as booked online.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import readXlsxFile from 'read-excel-file/node';

import { aMonday, bookACut, cleanSalonAndCards, openForACut } from './appointment-helpers';
import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { removeTagged } from './attendance-helpers';
import { api } from './hub-api';
import { downloadFrom, type ListFormat } from './list-tools-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { localOwner } from './reports-local-auth';
import { bookingOn, cleanUpTagged, madridDay } from './reservation-helpers';
import { stamp } from './sale-helpers';
import { post } from './service-helpers';
import { staffCleanUp } from './staff-helpers';
import { A } from './stack';

const RUN = stamp();
const SALON = `E2E DLA ${RUN}`;
const CLOCK = `E2E DLT ${RUN}`;
const BOOK = `E2E DLR ${RUN}`;
const TEAM = `E2E DLS ${RUN}`;
/** The most reservations of the spec's slot: no other spec's slot takes this many, so its clean-up finds it. */
const SENTINEL = 73;
const DESK = { width: 1280, height: 900 };
const NEEDED = ['customer', 'service', 'schedule', 'staff', 'appointment', 'online_booking', 'attendance', 'reservation'];
const turnedOn: string[] = [];
const DAY = aMonday(2);
const FILES = process.env.DT_TOOLBAR_FILES ?? '/tmp/dt-toolbar-agenda-files';

function cleanUp(): void {
  cleanSalonAndCards(SALON);
  removeTagged(CLOCK);
  cleanUpTagged(BOOK, SENTINEL);
  staffCleanUp(TEAM);
}

test.beforeAll(async ({ browser }) => {
  mkdirSync(FILES, { recursive: true });
  const { context } = await localOwner(browser, DESK);
  await turnOnMissing(context, A, NEEDED, turnedOn);
  const salon = await openForACut(context, SALON, DAY);
  const booked = await bookACut(context, { tag: SALON, day: DAY, ...salon });
  psql(`update appointment_appointment set source = 'online' where id = '${booked.id}'`);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  cleanUp();
  const { context } = await localOwner(browser, DESK);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** The download of the list `table` in `format`, kept in FILES as `<table>.<format>`; its bytes. */
async function kept(page: Page, table: string, format: ListFormat): Promise<Buffer> {
  const path = join(FILES, `${table}.${format}`);
  await (await downloadFrom(page, table, format)).saveAs(path);
  return readFileSync(path);
}

/** The list `table` at `path`, searched for `text` down to one row and downloaded in the three formats: a PDF, a CSV of
 *  its header and that row, and the Excel's first sheet, its headers and its rows. */
async function searchedExcel(page: Page, path: string, table: string, text: string): Promise<{ headers: unknown[]; rows: unknown[][] }> {
  await page.goto(`${A}${path}`);
  await shown(page).locator(`[data-testid=${table}-search] input`).fill(text);
  await expect(shown(page).locator(`[data-testid=${table}-row]`)).toHaveCount(1);
  expect((await kept(page, table, 'pdf')).subarray(0, 4).toString()).toBe('%PDF');
  const csv = (await kept(page, table, 'csv')).toString('utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  expect(csv).toHaveLength(2);
  expect(csv[1]).toContain(text);
  const [{ data }] = await readXlsxFile(await kept(page, table, 'xlsx'));
  const [headers, ...rows] = data;
  return { headers, rows };
}

/** A spec's own signed-in owner, in Spanish. */
async function owner(browser: Parameters<typeof localOwner>[0]): Promise<{ context: BrowserContext; page: Page }> {
  return localOwner(browser, DESK, { language: 'es' });
}

test('BASE-F138 — the Agenda’s «List» downloads the day’s appointments with their status in words', async ({ browser }) => {
  const { context, page } = await owner(browser);
  try {
    const { headers, rows } = await searchedExcel(page, `/appointment/agenda?date=${DAY}`, 'appointment-list', SALON);
    expect(headers).toEqual(['Hora', 'Nº', 'Cliente', 'Servicio', 'Profesional', 'Estado']);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual(expect.arrayContaining([`${SALON} Lucía`, `${SALON} Corte`, 'Confirmada']));
    expect(rows[0][0]).toBeInstanceOf(Date);
  } finally {
    await context.close();
  }
});

test('BASE-F138 — the online bookings download with their status in words', async ({ browser }) => {
  const { context, page } = await owner(browser);
  try {
    const { headers, rows } = await searchedExcel(page, '/online_booking/bookings', 'ob-bookings', SALON);
    expect(headers).toEqual(['Cliente', 'Teléfono', 'Nº', 'Servicio', 'Profesional', 'Fecha', 'Hora', 'Estado', 'Reservada']);
    expect(rows).toHaveLength(1);
    // Her phone, which the screen paints under her name: as the Hub keeps it, like in the file of every list.
    expect(rows[0][1]).toMatch(/^\+346\d{8}$/);
    expect(rows[0]).toEqual(expect.arrayContaining([`${SALON} Lucía`, `${SALON} Corte`, 'Confirmada']));
  } finally {
    await context.close();
  }
});

test('BASE-F138 ATTENDANCE-F10 — the working days download with the person and the status in words', async ({ browser }) => {
  const { context, page } = await owner(browser);
  try {
    const member = await post<{ id: string; full_name: string }>(context, '/staff/members', { first_name: CLOCK, last_name: 'Reloj' });
    for (const path of ['/attendance/clock_in', '/attendance/clock_out']) {
      expect((await api(context, A, 'POST', path, { member_id: member.id })).status, path).toBe(200);
    }
    const { headers, rows } = await searchedExcel(page, '/attendance/records', 'attendance-records', CLOCK);
    expect(headers).toEqual(['Fecha', 'Persona', 'Entrada', 'Salida', 'Pausas (min)', 'Trabajado', 'Estado', 'Ubicación']);
    // Clocked by the team's manager, who shares no location: that cell is a dash on screen and empty in the file.
    expect(rows).toEqual([[expect.any(Date), member.full_name, expect.any(Date), expect.any(Date), 0, '0:00', 'Cerrada', null]]);
  } finally {
    await context.close();
  }
});

test('BASE-F138 — the book of reservations downloads with its status and how it was booked in words', async ({ browser }) => {
  const { context, page } = await owner(browser);
  try {
    await bookingOn({ day: madridDay(3), sentinel: SENTINEL, reason: `${BOOK} abierto` })(context, `${BOOK} Ana`);
    const { headers, rows } = await searchedExcel(page, '/reservation/reservations', 'reservation-list', BOOK);
    expect(headers).toEqual(['Cliente', 'Fecha', 'Hora', 'Teléfono', 'Pax', 'Mesa', 'Estado', 'Motivo de la cancelación', 'Origen']);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual(expect.arrayContaining([`${BOOK} Ana`, 2]));
    // Not cancelled: no reason under its status on screen, and an empty cell in the file.
    expect(rows[0].slice(6)).toEqual(['Pendiente', null, 'Teléfono']);
  } finally {
    await context.close();
  }
});

test('BASE-F138 — the team downloads with each whole name and its status in words', async ({ browser }) => {
  const { context, page } = await owner(browser);
  try {
    const member = await post<{ full_name: string }>(context, '/staff/members', { first_name: TEAM, last_name: 'Ruiz' });
    const { headers, rows } = await searchedExcel(page, '/staff/members', 'staff-members', TEAM);
    expect(headers).toEqual(['Nombre', 'Rol', 'Email', 'Teléfono', 'Estado', 'Tarifa/h']);
    expect(rows).toHaveLength(1);
    expect([rows[0][0], ...rows[0].slice(4)]).toEqual([member.full_name, 'Activo', 0]);
  } finally {
    await context.close();
  }
});
