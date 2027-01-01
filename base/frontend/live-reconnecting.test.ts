// @vitest-environment node
// A screen of the platform fed by a live read says «Reconnecting…» while the stream recovers, as every app's list
// does: without the connection, a read that has not answered yet stays on «Loading…», and the person cannot tell a
// hung app from a lost connection (hub#5499). A screen here is a page of base, or a list of base (a live read painted
// in a DataTable), which is the whole of its tab. The notice is `ReconnectingNotice`, given the read's `status`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { frontendFiles, HUB_DIR } from '../../frontend/__tests__/frontend-files';
import { uncommented } from '../../frontend/__tests__/held-by';

const READS_LIVE = /\buseLive(?:List|AllRows)?\s*[<(]/;

const scriptOf = (code: string): string =>
  uncommented([...code.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]).join('\n'));
const templateOf = (code: string): string => (code.match(/<template>([\s\S]*)<\/template>/)?.[1] ?? '').replace(/<!--[\s\S]*?-->/g, ' ');

/** Whether the file `file` (relative to the hub) is a platform screen fed by a live read that never says «Reconnecting…». */
export function silentWhileReconnecting(file: string, code: string): boolean {
  if (!READS_LIVE.test(scriptOf(code))) return false;
  const template = templateOf(code);
  const screen = file.startsWith('base/frontend/pages/') || /<DataTable\b/.test(template);
  return screen && !/<ReconnectingNotice\b/.test(template);
}

const screens = frontendFiles().filter((file) => file.startsWith('base/frontend/') && file.endsWith('.vue'));
const silent = screens.filter((file) => silentWhileReconnecting(file, readFileSync(join(HUB_DIR, file), 'utf8')));

const vue = (script: string, template: string) => `<script setup lang="ts">\n${script}\n</script>\n<template>\n${template}\n</template>\n`;
const LIST_READ = "const { data, status } = useLive('base.person.list', {});";

describe('how a platform screen fed by a live read says the connection is lost', () => {
  it('reads base’s screens', () => {
    expect(screens.length > 100).toBe(true);
  });

  it('every page of base and every live list of base says «Reconnecting…» with ReconnectingNotice', () => {
    expect(silent).toEqual([]);
  });

  it('finds a page, or a list in a DataTable, that reads live and has no notice', () => {
    const table = '<DataTable :rows="rows" />';
    expect(silentWhileReconnecting('base/frontend/pages/RolePage.vue', vue(LIST_READ, '<p>{{ data }}</p>'))).toBe(true);
    expect(silentWhileReconnecting('base/frontend/components/PeopleList.vue', vue(LIST_READ, table))).toBe(true);
    expect(silentWhileReconnecting('base/frontend/components/X.vue', vue("const all = useLiveAllRows('base.event.list', {});", table))).toBe(true);
    expect(silentWhileReconnecting('base/frontend/components/X.vue', vue("const rows = useLiveList<Row>('base.event.list', q, w);", table))).toBe(true);
    expect(silentWhileReconnecting('base/frontend/pages/X.vue', vue(LIST_READ, '<!-- <ReconnectingNotice :status="status" /> -->'))).toBe(true);
  });

  it('leaves alone a screen with the notice, a card that is not a list, and a screen that reads nothing live', () => {
    const said = '<ReconnectingNotice :status="status" />\n<DataTable :rows="rows" />';
    expect(silentWhileReconnecting('base/frontend/components/PeopleList.vue', vue(LIST_READ, said))).toBe(false);
    expect(silentWhileReconnecting('base/frontend/components/DevicesCard.vue', vue(LIST_READ, '<p>{{ data }}</p>'))).toBe(false);
    expect(silentWhileReconnecting('base/frontend/pages/X.vue', vue('// useLive(\nconst rows = ref([]);', '<DataTable :rows="rows" />'))).toBe(false);
  });
});
