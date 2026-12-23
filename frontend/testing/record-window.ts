// The tests a list of the Hub runs for the record it opens in a window over itself at an address of its own
// (`open=<id>&modal=record`, kept by its DataTable): a tap on its row or its «Edit» opens it and names it to the table,
// closing it takes it out of the address, a link to one that is not on the page of the list reads it by its id, who
// may not open it from its row gets no window from a link either and is told they may not, and the window carries
// «Copy link» and fills a phone, while «New» is the usual sheet, empty and without an address.
import { DataTable, FormModal } from '@erplora/ui/components';
import { type SessionMe, toastError } from '@erplora/ui/shell';
import type { VueWrapper } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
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
  /** Who sees the list but may not open its records; none when everyone who sees it opens them. */
  reader?: SessionMe;
  /** What the window's prop holds for a record: the record itself unless said (its id, for a window that reads it). */
  holds?: (row: Row) => unknown;
  /** The query of its read by id: `{ id }` unless said. */
  query?: (id: string) => Record<string, string>;
  /** What its read answers for `elsewhere`: the record itself unless said. */
  answer?: (row: Row) => unknown;
  /** The row action that opens it on a list whose rows open nothing when tapped («View»); a tap on the row unless said. */
  from?: string;
  /** The row action that opens the same window: «Edit» unless said; `null` when none does. */
  edit?: string | null;
  /** The table's event of «New», which opens the same window, empty and without an address: `add` unless said; `null`
   *  when «New» opens another window or there is none. */
  create?: string | null;
  /** The window reads its record whole as it opens on one (the list shows it in part): one more read each time. */
  windowReads?: boolean;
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
  /** What the table keeps in the address, whether the window is open, and on which record. */
  const shown = () => [record(), said('open'), said(screen.prop)];
  const form = () => window().findComponent(FormModal);
  /** Opens the record of `row` as a person does on this list. */
  const open = (row: Row) => (screen.from ? act('table', 'action', { actionId: screen.from, row }) : act('table', 'rowClick', row));
  return { act, open, shown, form, reads, record, said };
}

export function itOpensItsRecordAtItsAddress<Row extends { id: string }>(screen: RecordScreen<Row>): void {
  const [first, second] = screen.rows;
  const holds = screen.holds ?? ((row: Row) => row);
  const edit = screen.edit === undefined ? 'edit' : screen.edit;
  const query = screen.query ?? ((id: string) => ({ id }));
  /** The reads of the record `id` when its window opens on it: the list's, when it does not show it, then the window's. */
  const readsOf = (id: string, listReads: boolean) => [...(listReads ? [query(id)] : []), ...(screen.windowReads ? [query(id)] : [])];

  it(`${screen.from ? `«${screen.from}»` : 'a tap'} on a row opens it in its window and names it to the table, which keeps it in the address; closing it takes it out`, async () => {
    const s = await opened(screen);
    await s.open(second);
    expect(s.shown()).toEqual([second.id, true, holds(second)]);
    expect(s.reads().map((call) => call.query)).toEqual(readsOf(second.id, false));
    await s.act('window', 'update:open', false);
    expect([s.record(), s.said('open') ?? false]).toEqual([null, false]);
  });

  if (edit) {
    it(`its «${edit}» opens the same window at the same address`, async () => {
      const s = await opened(screen);
      await s.act('table', 'action', { actionId: edit, row: first });
      expect(s.shown()).toEqual([first.id, true, holds(first)]);
    });
  }

  it('a link to one that is not on the page of the list reads it by its id and opens it', async () => {
    const { elsewhere } = screen;
    const s = await opened(screen, { path: screen.link(elsewhere.id), answers: { [screen.detail]: [200, screen.answer?.(elsewhere) ?? elsewhere] } });
    await flush();
    expect(s.reads().map((call) => call.query)).toEqual(readsOf(elsewhere.id, true));
    expect(s.shown()).toEqual([elsewhere.id, true, holds(elsewhere)]);
  });

  if (screen.reader) {
    const reader = screen.reader;
    it('who may not open it from its row gets no window from a link, nothing is read, and a toast says they may not', async () => {
      const s = await opened(screen, { session: reader, path: screen.link(first.id) });
      await flush();
      expect([s.record(), s.said('open') ?? false, s.reads()]).toEqual([null, false, []]);
      expect(vi.mocked(toastError).mock.calls).toEqual([['You do not have permission to open this.']]);
    });
  }

  it('the window carries «Copy link» and fills a phone', async () => {
    const s = await opened(screen);
    await s.open(first);
    expect([s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([true, 'fullscreen']);
  });

  itOpensNewAsAnEmptySheet(screen);
}

function itOpensNewAsAnEmptySheet<Row extends { id: string }>(screen: RecordScreen<Row>): void {
  const create = screen.create === undefined ? 'add' : screen.create;
  if (!create) return;
  it('«New» is the same window as a sheet, empty, without «Copy link» and without an address, also after one was open', async () => {
    const s = await opened(screen);
    await s.open(screen.rows[0]);
    await s.act('window', 'update:open', false);
    await s.act('table', create);
    expect([...s.shown(), s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([null, true, null, false, 'sheet']);
  });
}
