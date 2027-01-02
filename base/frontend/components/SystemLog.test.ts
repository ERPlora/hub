import { DataTable } from '@erplora/ui/components';
import { columnHeaders, listQueryOf, openRow } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { errorFrame, flush, mountBase, subId } from '../__tests__/mount-base';
import type { EventLogEntryOut } from '../../../frontend/generated/operation-types/base';
import SystemLog from './SystemLog.vue';
import { layOutTables, PHONE_BOX_PX } from '../../../frontend/testing/table-box';

const OP = 'base.event.list';

function entry(id: string, over: Partial<EventLogEntryOut> = {}): EventLogEntryOut {
  return {
    id,
    at: '2026-10-23T18:50:00Z',
    level: 'info',
    label: 'A sale is charged',
    name: 'sale.sale.completed',
    app: 'sale',
    app_name: 'Sales & POS',
    detail: 'Delivered to Invoicing.',
    ...over,
  };
}

/** A prop of the log's DataTable (a generic component: its props are read untyped). */
const prop = <T = unknown>(m: Awaited<ReturnType<typeof open>>, name: string) =>
  (m.wrapper.findComponent(DataTable as unknown as Component).props() as Record<string, unknown>)[name] as T;

async function open(options: Parameters<typeof mountBase>[1] = {}) {
  const m = await mountBase(SystemLog, options);
  const call = await m.live();
  return { ...m, call };
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('SystemLog', () => {
  it('follows the log live, in a table of time, level and event, 20 a page, searchable and filtered by level', async () => {
    const m = await open();
    expect(m.client.stream.subscriptions(OP).map((sub) => sub.params)).toEqual([{}]);
    await m.result(m.call, OP, { entries: [entry('e1'), entry('e2', { level: 'error', detail: 'Invoicing could not take it: it is in Failed events.' })] });
    expect(prop<{ key: string; label: string }[]>(m, 'columns').map((column) => [column.key, column.label])).toEqual([
      ['at', 'Time'],
      ['level', 'Level'],
      ['event', 'Event'],
      // Only the file writes them: the event's cell paints them under its words.
      ['app_name', 'App'],
      ['detail', 'Detail'],
      ['name', 'Internal name'],
    ]);
    expect(prop(m, 'pageSize')).toBe(20);
    expect(prop(m, 'searchPlaceholder')).toBe('Search event…');
    expect(prop(m, 'searchKeys')).toEqual(['label', 'name', 'app_name', 'detail']);
    const level = prop<unknown[]>(m, 'columns')[1] as { filter: { type: string; options: { value: string; label: string }[] } };
    expect(level.filter.options).toEqual([
      { value: 'info', label: 'Info' },
      { value: 'warning', label: 'Warning' },
      { value: 'error', label: 'Error' },
    ]);
    expect(m.wrapper.findAll('[data-testid="system-log-label"]').map((label) => label.text())).toEqual([
      'A sale is charged',
      'A sale is charged',
    ]);
    expect(m.wrapper.find('[data-testid="system-log-name"]').text()).toBe('sale.sale.completed');
    expect(m.wrapper.text()).toContain('Sales & POS');
    expect(m.wrapper.text()).toContain('Invoicing could not take it: it is in Failed events.');
  });

  // The System page nests the log in its section: on a phone its box is narrower than a list page's.
  it('on a phone each event keeps its time and level, and opens with what happened whole, never past the screen’s edge', async () => {
    layOutTables(PHONE_BOX_PX - 36);
    const m = await open();
    await m.result(m.call, OP, { entries: [entry('e1')] });
    expect(columnHeaders(m.wrapper)).toEqual(['Time', 'Level']);
    const at = prop<{ format: (value: unknown, row: EventLogEntryOut) => string }[]>(m, 'columns')[0];
    expect(at.format(undefined, entry('e1'))).toMatch(/^Oct 2[34], 2026, \d{1,2}:50 [AP]M$/);
    expect((await openRow(m.wrapper, 'e1')).Event).toContain('Delivered to Invoicing.');
  });

  it('paints each level as a pill in the person’s language', async () => {
    const m = await open({ locale: 'es' });
    await m.result(m.call, OP, { entries: [entry('e1', { level: 'warning' })] });
    expect(m.wrapper.find('[data-testid="system-log-level"]').text()).toBe('Aviso');
  });

  it('no events says so in plain words', async () => {
    const m = await open();
    await m.result(m.call, OP, { entries: [] });
    expect(prop(m, 'emptyMessage')).toBe(
      "No events yet: nothing has gone between this business's apps.",
    );
  });

  it('loading, then a failed read with «Retry»', async () => {
    const m = await open();
    expect(prop(m, 'loading')).toBe(true);
    m.call.push(errorFrame(subId(m.client, OP), 'internal_error'));
    await flush();
    expect(prop(m, 'error')).toBe(
      'The log could not be loaded. Check the connection and try again.',
    );
  });
});

describe('SystemLog: the query of the list', () => {
  it('hands its table the log with the level and the search on screen, for «Download» and «Analyze» (BASE-F138)', async () => {
    const m = await open();
    expect(listQueryOf(m.wrapper)).toEqual({ operation: OP, params: {} });
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    table.vm.$emit('update:filters', { level: 'error' });
    table.vm.$emit('update:search', ' kitchen ');
    await flush();
    expect(listQueryOf(m.wrapper)).toEqual({ operation: OP, params: { level: 'error', search: 'kitchen' } });
  });
});

describe('SystemLog: what «Download» writes', () => {
  it('the event in words', async () => {
    const m = await open();
    expect(prop<{ key: string; exportKey?: string }[]>(m, 'columns').find((column) => column.key === 'event')?.exportKey).toBe('label');
  });

  it('the table carries the heading of the list, «Event log», once, and the file is named after it, not after System', async () => {
    const m = await open();
    expect(prop(m, 'title')).toBe('Event log');
    expect(m.wrapper.findAll('h2').map((heading) => heading.text())).toEqual(['Event log']);
  });
});
