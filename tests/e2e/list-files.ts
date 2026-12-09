// A list, searched down to what a spec made, downloaded in its three formats as a person does it, each file kept in a
// folder to be opened by hand: the Excel read back to its header row and its rows, the PDF and the CSV checked as such.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, type Request } from '@playwright/test';
import readXlsxFile from 'read-excel-file/node';

import { downloadFrom, LIST_FILES, type ListFormat } from './list-tools-helpers';
import { testid } from './page-on-view';

/** A request of the live stream that reads a list searched for `words`: the search has reached the list's query. */
function readsSearched(request: Request, words: string): boolean {
  const url = new URL(request.url());
  if (url.pathname !== '/api/live') return false;
  const subscriptions = JSON.parse(Buffer.from(url.searchParams.get('s') ?? '', 'base64url').toString('utf8') || '[]') as { params?: { search?: unknown } }[];
  return subscriptions.some((subscription) => subscription.params?.search === words);
}

/** The table `table` searched for `words`, once the list reads that search, until it shows `rows` rows: a list that
 *  already showed that many before the search took hold would otherwise download unsearched. */
export async function searchedList(page: Page, table: string, words: string, rows: number): Promise<void> {
  const read = page.waitForRequest((request) => readsSearched(request, words));
  await testid(page, `${table}-search`).locator('input').fill(words);
  await read;
  await expect(page.locator(`[data-testid="${table}-row"]:visible`)).toHaveCount(rows);
}

/** «Download» of the table `table` in `format`, the file kept as `<name>.<format>`: its bytes and its name. */
export async function listFile(page: Page, table: string, format: ListFormat, name: string): Promise<{ bytes: Buffer; filename: string }> {
  mkdirSync(LIST_FILES, { recursive: true });
  const download = await downloadFrom(page, table, format);
  const path = join(LIST_FILES, `${name}.${format}`);
  await download.saveAs(path);
  return { bytes: readFileSync(path), filename: download.suggestedFilename() };
}

/** The table `table` in Excel, PDF and CSV (`rows` rows each): the Excel's header row and rows. */
export async function listInEveryFormat(page: Page, table: string, name: string, rows: number): Promise<unknown[][]> {
  const pdf = await listFile(page, table, 'pdf', name);
  expect(pdf.bytes.subarray(0, 4).toString()).toBe('%PDF');
  const csv = await listFile(page, table, 'csv', name);
  expect(csv.bytes.toString('utf8').replace(/^﻿/, '').trim().split(/\r?\n/)).toHaveLength(rows + 1);
  const [{ data }] = await readXlsxFile((await listFile(page, table, 'xlsx', name)).bytes);
  return data;
}
