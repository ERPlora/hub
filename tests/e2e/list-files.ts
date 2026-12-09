// A list downloaded in its three formats as a person does it, from «Download» of its table: each file kept in
// LIST_FILES to be opened by hand, the PDF checked as one, and the Excel and the CSV read back.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';
import { readSheet } from 'read-excel-file/node';

import { downloadFrom, LIST_FILES, type ListFormat } from './list-tools-helpers';
import { testid } from './page-on-view';

export interface ListFiles {
  /** The rows of the Excel, its headers first. */
  sheet: unknown[][];
  /** The lines of the CSV, its headers first. */
  csv: string[];
  /** The name the browser gave each file. */
  names: Record<ListFormat, string>;
}

/** The table `table` searched for `words`, until it shows `rows` rows. */
export async function searchedList(page: Page, table: string, words: string, rows: number): Promise<void> {
  await testid(page, `${table}-search`).locator('input').fill(words);
  await expect(page.locator(`[data-testid="${table}-row"]:visible`)).toHaveCount(rows);
}

/** «Download» of the table `table` in Excel, PDF and CSV, each file kept as `<keep>.<format>`. */
export async function listInEveryFormat(page: Page, table: string, keep: string): Promise<ListFiles> {
  mkdirSync(LIST_FILES, { recursive: true });
  const kept = (format: ListFormat) => join(LIST_FILES, `${keep}.${format}`);
  const names = {} as Record<ListFormat, string>;
  for (const format of ['xlsx', 'pdf', 'csv'] as const) {
    const download = await downloadFrom(page, table, format);
    names[format] = download.suggestedFilename();
    await download.saveAs(kept(format));
  }
  expect(readFileSync(kept('pdf')).subarray(0, 4).toString()).toBe('%PDF');
  return {
    sheet: await readSheet(kept('xlsx')),
    csv: readFileSync(kept('csv'), 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/),
    names,
  };
}

/** The name of a list called `list` downloaded today in `format`: «Aprobaciones-2026-12-09.xlsx». */
export function datedName(list: string, format: ListFormat): RegExp {
  return new RegExp(`^${list}-\\d{4}-\\d{2}-\\d{2}\\.${format}$`);
}
