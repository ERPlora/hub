// The tests a list of the Hub runs for the record it opens in a window over itself at an address of its own
// (`open=<id>&modal=record`, kept by its DataTable): a tap on its row or its «Edit» opens it and names it to the table,
// closing it takes it out of the address, a link to one that is not on the page of the list reads it by its id, who
// may not open it from its row gets no window from a link either, and the window carries «Copy link» and fills a
// phone, while «New» is the usual sheet, empty and without an address.
import { DataTable, FormModal } from '@erplora/ui/components';
import type { SessionMe } from '@erplora/ui/shell';
import type { VueWrapper } from '@vue/test-utils';
import { expect, it } from 'vitest';
import type { Component } from 'vue';

import { type Answers, flush, type SentCall } from '../../base/frontend/__tests__/mount-in-shell';

export interface RecordScreen<Row extends { id: string }> {
  /** Mounts the screen with `rows` on the first page of its list. */
  mount: (options: { path?: string; session?: SessionMe; answers?: Answers }) => Promise<{ wrapper: VueWrapper; sent: () => SentCall[] }>;
  rows: readonly Row[];
  /** A record the first page of the list does not show. */
  elsewhere: Row;
  /** Its read by id: `/api/<app>/<things>/detail`. */
  detail: string;
  /** The address of a link to the record `id`. */
  link: (id: string) => string;
  window: Component;
  /** The window's prop that holds the record. */
  prop: string;
  /** Who sees the list but may not open its records; none where whoever sees the list opens them. */
  reader?: SessionMe;
}

async function opened<Row extends { id: string }>(screen: RecordScreen<Row>, options: Parameters<RecordScreen<Row>['mount']>[0] = {}) {
  const m = await screen.mount(options);
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const window = () => m.wrapper.findComponent(screen.window);
  const said = (name: string) => (window().exists() ? (window().props() as Record<string, unknown>)[name] : undefined);
  const record = () => (table().props() as Record<string, unknown>).record;
  const reads = () => m.sent().filter((call) => call.path === screen.detail);
  /** What a person does on the list: an event of its table or of the window, then the page settles. */
  async function act(target: 'table' | 'window', event: string, payload?: unknown): Promise<void> {
    (target === 'table' ? table() : window()).vm.$emit(event, payload);
    await flush();
  }
  /** Whether the window is open, on which record, and what the table keeps in the address. */
  const shown = () => [record(), said('open'), said(screen.prop)];
  const form = () => window().findComponent(FormModal);
  return { act, shown, form, reads, record, said };
}

export function itOpensItsRecordAtItsAddress<Row extends { id: string }>(screen: RecordScreen<Row>): void {
  const [first, second] = screen.rows;

  it('a tap on a row opens it in its window and names it to the table, which keeps it in the address; closing it takes it out', async () => {
    const s = await opened(screen);
    await s.act('table', 'rowClick', second);
    expect(s.shown()).toEqual([second.id, true, second]);
    expect(s.reads()).toEqual([]);
    await s.act('window', 'update:open', false);
    expect([s.record(), s.said('open')]).toEqual([null, false]);
  });

  it('its «Edit» opens the same window at the same address', async () => {
    const s = await opened(screen);
    await s.act('table', 'action', { actionId: 'edit', row: first });
    expect(s.shown()).toEqual([first.id, true, first]);
  });

  it('a link to one that is not on the page of the list reads it by its id and opens it', async () => {
    const s = await opened(screen, { path: screen.link(screen.elsewhere.id), answers: { [screen.detail]: [200, screen.elsewhere] } });
    await flush();
    expect(s.reads().map((call) => call.query)).toEqual([{ id: screen.elsewhere.id }]);
    expect(s.shown()).toEqual([screen.elsewhere.id, true, screen.elsewhere]);
  });

  const reader = screen.reader;
  if (reader)
    it('who may not open it from its row gets no window from a link, and nothing is read', async () => {
      const s = await opened(screen, { session: reader, path: screen.link(first.id) });
      await flush();
      expect([s.record(), s.said('open') ?? false, s.reads()]).toEqual([null, false, []]);
    });

  it('the window carries «Copy link» and fills a phone; «New» is the sheet without it and without an address', async () => {
    const s = await opened(screen);
    await s.act('table', 'rowClick', first);
    expect([s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([true, 'fullscreen']);
    await s.act('window', 'update:open', false);
    await s.act('table', 'add');
    expect([...s.shown(), s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([null, true, null, false, 'sheet']);
  });
}
