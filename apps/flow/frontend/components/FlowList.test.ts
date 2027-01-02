// «Your automations» (WORKBOOK FLOW-F02, F03, F06, F07): the live list of the business's automations in a
// server-side DataTable — name and when it starts in words, its last run, Active/Paused with its switch
// —, search, «Order», and «Showing» and «Starts with» behind the table's filters button; several chosen are
// turned on or paused at once; each row is copied or deleted (asked first); a row opens the editor.
import { DataTable, EmptyState } from '@erplora/ui/components';
import { listQueryOf } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import type { FlowOut } from '../../../../frontend/generated/operation-types/flow';
import { click, flush, ionChecked, ionValue, mountFlow, page, settle } from '../__tests__/mount-flow';
import FlowList from './FlowList.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(), toastSuccess: vi.fn(async () => undefined), toastInfo: vi.fn(async () => undefined), toastError: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/shell')>()),
  toastSuccess: mocks.toastSuccess,
  toastInfo: mocks.toastInfo,
  toastError: mocks.toastError,
}));
afterEach(() => {
  mocks.confirm.mockReset();
  mocks.toastSuccess.mockClear();
  mocks.toastInfo.mockClear();
  mocks.toastError.mockClear();
});

const OP = 'flow.flow.list';

const flow = (id: string, over: Partial<FlowOut> = {}): FlowOut =>
  ({
    id,
    name: `Flow ${id}`,
    enabled: true,
    trigger: { kind: 'event', event: 'sale.sale.completed' },
    trigger_label: 'When a sale is charged',
    steps: [],
    grants: [],
    required_grants: [],
    missing_grants: [],
    state: 'active',
    version: 1,
    next_fire_at: null,
    created_at: '2026-10-15T10:00:00+02:00',
    updated_at: '2026-10-15T10:00:00+02:00',
    created_by: '',
    updated_by: '',
    last_run: null,
    ...over,
  }) as FlowOut;

async function setup(rows: FlowOut[] = [flow('f1'), flow('f2', { enabled: false, state: 'paused', name: 'Weekly', trigger: { kind: 'schedule', every: 'day', time: '09:00' }, trigger_label: 'Every day at 9:00 AM', last_run: { id: 'r1', status: 'failed', started_at: '2026-10-15T09:00:00+02:00' } })], answers: Record<string, [number, unknown]> = {}, { locale = 'en', path }: { locale?: 'en' | 'es'; path?: string } = {}) {
  const m = await mountFlow(FlowList, { props: { allTotal: rows.length }, answers, locale, path });
  await m.live();
  await m.result(OP, page(rows, rows.length));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const rowsShown = () => m.wrapper.findAll('[data-testid="flow-list-row"]');
  return { ...m, table, rowsShown };
}

/** The list after a search that finds nothing. */
async function nothingFound() {
  const s = await setup();
  s.table().vm.$emit('update:search', 'zzz');
  await flush();
  await s.reopen();
  await s.result(OP, page([], 0));
  return s;
}

describe('FlowList', () => {
  it('says once when its first page is painted, so a link can bring a card below into view (FLOW-F05)', async () => {
    const m = await mountFlow(FlowList, { props: { allTotal: 1 } });
    await m.live();
    expect(m.wrapper.emitted('ready')).toBeUndefined();
    await m.result(OP, page([flow('f1')], 1));
    await m.result(OP, page([flow('f1'), flow('f2')], 2));
    expect(m.wrapper.emitted('ready')).toHaveLength(1);
  });

  it('follows the list live, the last touched first, 50 a page', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: '-updated_at', limit: 50, offset: 0 }]);
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, selectable: true, testid: 'flow-list', total: 2 });
    // Three columns, like the Hub's other short lists: no column chooser, so the search, «Order» and the filters
    // button keep one line on a desk.
    expect((s.table().props() as Record<string, unknown>).columnPicker).toBe(false);
    expect((s.table().props() as Record<string, unknown>).searchPlaceholder).toBe('Search automation…');
  });

  it('each row says its name, when it starts, its last run and whether it is on', async () => {
    const s = await setup();
    const [first, second] = s.rowsShown();
    expect(first.text()).toContain('Flow f1');
    expect(first.text()).toContain('When a sale is charged');
    expect(first.text()).toContain('Never ran');
    expect(first.text()).toContain('Active');
    expect(second.text()).toContain('Every day at 9:00 AM');
    expect(second.text()).toContain('Stopped by an error');
    expect(second.text()).toContain('Paused');
  });

  it('says the state of each automation the server says, the one its downloaded file writes (hub#4939)', async () => {
    const s = await setup([flow('f1', { enabled: true, missing_grants: [], state: 'unfinished' })]);
    expect(s.rowsShown()[0].find('.flow-list__state').text()).toBe('Unfinished');
  });

  it('says when it starts in the server’s words, the ones its downloaded file writes (hub#4939)', async () => {
    const s = await setup([flow('f1', { trigger_label: 'Every Friday at 6:00 PM' })]);
    const [row] = s.rowsShown();
    expect(row.find('.flow-list__when').text()).toBe('Every Friday at 6:00 PM');
    expect(row.find('.flow-list__when').attributes('title')).toBe('Every Friday at 6:00 PM');
  });

  it('a long name and when it starts, cut with «…» where they do not fit, are read whole in their tooltip (FLOW-F02)', async () => {
    const long = 'Tell the customer by WhatsApp when their reservation changes and remind them the day before';
    const s = await setup([flow('f1', { name: long })]);
    const [row] = s.rowsShown();
    const titled = row.findAll('[title]').map((el) => [el.text(), el.attributes('title')]);
    expect(titled).toContainEqual([long, long]);
    expect(titled).toContainEqual(['When a sale is charged', 'When a sale is charged']);
  });

  it('«Showing» and «Starts with» are filters of the table, behind its filters button (FLOW-F02)', async () => {
    const s = await setup();
    const props = s.table().props() as Record<string, unknown>;
    expect(props.filterFields).toEqual([
      {
        key: 'state',
        label: 'Showing',
        type: 'select',
        options: [
          { value: 'active', label: 'Only the running ones' },
          { value: 'paused', label: 'Only the paused ones' },
        ],
      },
      {
        key: 'trigger_kind',
        label: 'Starts with',
        type: 'select',
        options: [
          { value: 'event', label: 'Something happening' },
          { value: 'schedule', label: 'The clock' },
          { value: 'at', label: 'A date' },
          { value: 'manual', label: 'You, by hand' },
        ],
      },
    ]);
    expect(s.find('flow-list-state').exists()).toBe(false);
    expect(s.find('flow-list-trigger').exists()).toBe(false);
  });

  it('hands its table the query of the list with its filters, its search and its order, never its page (BASE-F138)', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { state: 'active', trigger_kind: 'event' });
    s.table().vm.$emit('update:search', 'sale');
    await ionValue(s.find('flow-list-sort').element, 'name');
    await flush();
    expect(listQueryOf(s.wrapper)).toEqual({ operation: OP, params: { search: 'sale', sort: 'name', enabled: true, trigger_kind: 'event' } });
  });

  it('downloads when it last ran, and the state of each automation in the words of its row, «Unfinished» too', async () => {
    const s = await setup();
    const columns = (s.table().props() as { columns: { key: string; exportKey?: string; exportOptions?: unknown }[] }).columns;
    expect(columns.find((c) => c.key === 'last_run')?.exportKey).toBe('last_run.started_at');
    // When it starts, which its row says under its name, in a column of its own (hub#4939).
    expect(columns.find((c) => c.key === 'trigger_label')).toMatchObject({ label: 'Starts', exportOnly: true });
    // How its last run ended, which its row paints beside when, in a column of its own with the same words (hub#4939).
    expect(columns.map((c) => c.key)).toEqual(['name', 'trigger_label', 'last_run', 'last_run.status', 'enabled']);
    expect(columns.find((c) => c.key === 'last_run.status')).toMatchObject({
      label: 'Last result',
      exportOnly: true,
      exportOptions: [
        { value: 'running', label: 'Running' },
        { value: 'waiting', label: 'Waiting' },
        { value: 'calling', label: 'Calling another system' },
        { value: 'asking', label: 'Waiting for an answer' },
        { value: 'succeeded', label: 'Finished well' },
        { value: 'stopped', label: 'Finished: a condition did not hold' },
        { value: 'failed', label: 'Stopped by an error' },
        { value: 'cancelled', label: 'Cancelled' },
      ],
    });
    const state = columns.find((c) => c.key === 'enabled');
    expect(state?.exportKey).toBe('state');
    expect(state?.exportOptions).toEqual([
      { value: 'active', label: 'Active' },
      { value: 'paused', label: 'Paused' },
      { value: 'unfinished', label: 'Unfinished' },
    ]);
  });

  it('«Order» is a select of its own in the bar, named for assistive tech (FLOW-F02)', async () => {
    const s = await setup();
    const order = s.find('flow-list-sort');
    expect(order.attributes('aria-label')).toBe('Order');
    // Ionic Vue hands these to the element as properties, never as attributes.
    const select = order.element as HTMLElement & { label?: string; fill?: string };
    expect(select.label).toBeUndefined();
    expect(select.fill).toBeUndefined();
  });

  it('the filters and «Order» query the server again', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { state: 'paused', trigger_kind: 'schedule' });
    await ionValue(s.find('flow-list-sort').element, 'name');
    await s.reopen();
    expect(s.params(OP)).toEqual([{ sort: 'name', enabled: false, trigger_kind: 'schedule', limit: 50, offset: 0 }]);
    expect((s.table().props() as Record<string, unknown>).filters).toEqual({ state: 'paused', trigger_kind: 'schedule' });
    expect(s.find('flow-list-count').text()).toBe('Showing 2 of 2');
  });

  it('the order chosen goes to the address; «Last touched first», the one it opens with, is not written (FLOW-F02)', async () => {
    const s = await setup(undefined, {}, { path: '/flow/automations?search=cumple' });
    await ionValue(s.find('flow-list-sort').element, 'name');
    await settle();
    expect(s.router.currentRoute.value.query).toEqual({ search: 'cumple', sort: 'name', dir: 'asc' });
    await ionValue(s.find('flow-list-sort').element, 'updated');
    await settle();
    expect(s.router.currentRoute.value.query).toEqual({ search: 'cumple' });
  });

  it('a reload or a link with the order in its address opens the list in that order (FLOW-F02)', async () => {
    const s = await setup(undefined, {}, { path: '/flow/automations?search=cumple&trigger_kind=schedule&sort=name&dir=asc' });
    await s.reopen();
    expect(s.params(OP)).toEqual([{ search: 'cumple', sort: 'name', trigger_kind: 'schedule', limit: 50, offset: 0 }]);
    expect((s.find('flow-list-sort').element as HTMLElement & { value?: string }).value).toBe('name');
    expect(s.router.currentRoute.value.query).toEqual({ search: 'cumple', trigger_kind: 'schedule', sort: 'name', dir: 'asc' });
  });

  it('the «Name» header orders by name too, one way and the other, and «Order» follows it (FLOW-F02)', async () => {
    const s = await setup();
    const nameHeader = () => s.wrapper.find('th[data-column="name"]');
    expect(nameHeader().find('button').exists()).toBe(true);
    await click(nameHeader().find('button').element);
    await s.reopen();
    expect(s.params(OP)).toEqual([{ sort: 'name', limit: 50, offset: 0 }]);
    expect(nameHeader().attributes('aria-sort')).toBe('ascending');
    expect((s.find('flow-list-sort').element as HTMLElement & { value?: string }).value).toBe('name');
    await click(nameHeader().find('button').element);
    await s.reopen();
    expect(s.params(OP)).toEqual([{ sort: '-name', limit: 50, offset: 0 }]);
    expect(nameHeader().attributes('aria-sort')).toBe('descending');
    expect(s.router.currentRoute.value.query).toEqual({ sort: 'name' });
  });

  it('each switch says which automation it turns on or off', async () => {
    const s = await setup();
    expect(s.find('flow-list-toggle-f1').attributes('aria-label')).toBe('Turn “Flow f1” on or off');
  });

  it('the switch turns one on, and warns when it lacks its permissions', async () => {
    const s = await setup(undefined, { '/api/flow/flows/set_enabled': [200, flow('f2', { enabled: true, missing_grants: ['task.task.create'], state: 'unfinished' })] });
    await ionChecked(s.find('flow-list-toggle-f2').element, true);
    await settle();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/flow/flows/set_enabled', { id: 'f2', enabled: true }]]);
    expect(mocks.toastInfo).toHaveBeenCalledWith(
      'On, but it still lacks the permissions it asks for: it will do nothing until you allow them in its Permissions tab.',
    );
  });

  it('several chosen are turned on or paused, one after another', async () => {
    const s = await setup(undefined, { '/api/flow/flows/set_enabled': [200, flow('f1', { enabled: false })] });
    s.table().vm.$emit('update:selected', ['f1', 'f2']);
    await flush();
    await click(s.find('flow-list-bulk-pause').element);
    await settle();
    expect(s.sent().map((call) => call.body)).toEqual([
      { id: 'f1', enabled: false },
      { id: 'f2', enabled: false },
    ]);
    expect((s.table().props() as Record<string, unknown>).selected).toEqual([]);
  });

  it.each([
    { locale: 'en' as const, ids: ['f1'], enable: 'Turn it on', pause: 'Pause it' },
    { locale: 'en' as const, ids: ['f1', 'f2'], enable: 'Turn them on', pause: 'Pause them' },
    { locale: 'es' as const, ids: ['f1'], enable: 'Encenderla', pause: 'Ponerla en pausa' },
    { locale: 'es' as const, ids: ['f1', 'f2'], enable: 'Encenderlas', pause: 'Ponerlas en pausa' },
  ])('bulk actions: $enable / $pause ($locale, FLOW-F03)', async ({ locale, ids, enable, pause }) => {
    const s = await setup(undefined, {}, { locale });
    s.table().vm.$emit('update:selected', ids);
    await flush();
    expect(s.find('flow-list-bulk-enable').text()).toBe(enable);
    expect(s.find('flow-list-bulk-pause').text()).toBe(pause);
  });

  it('a copy says it is paused and has no permissions; deleting asks first', async () => {
    const s = await setup(undefined, {
      '/api/flow/flows/duplicate': [201, flow('f3')],
      '/api/flow/flows/delete': [200, { id: 'f1' }],
    });
    s.table().vm.$emit('action', { actionId: 'duplicate', row: flow('f1') });
    await settle();
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Copied, and the copy is paused. It has none of the original's permissions: allow what it needs before turning it on.",
    );
    mocks.confirm.mockResolvedValue(false);
    s.table().vm.$emit('action', { actionId: 'delete', row: flow('f1') });
    await settle();
    expect(mocks.confirm).toHaveBeenCalledWith({
      title: 'Delete “Flow f1”?',
      message: 'This cannot be undone. Its history stays.',
      tone: 'danger',
      confirmLabel: 'Yes, delete it',
      cancelLabel: 'Leave it',
    });
    expect(s.sent().map((call) => call.path)).toEqual(['/api/flow/flows/duplicate']);
    mocks.confirm.mockResolvedValue(true);
    s.table().vm.$emit('action', { actionId: 'delete', row: flow('f1') });
    await settle();
    expect(s.sent().map((call) => call.path)).toEqual(['/api/flow/flows/duplicate', '/api/flow/flows/delete']);
  });

  it('«Make a copy» tapped twice in a row copies once, its button waits with a spinner meanwhile; tapped again later, it copies again', async () => {
    const s = await setup();
    const held: Array<(response: Response) => void> = [];
    s.net.onApi(() => new Promise<Response>((resolve) => held.push(resolve)));
    const copies = () => s.sent().filter((call) => call.path === '/api/flow/flows/duplicate');
    const button = (id: string) => s.wrapper.find(`[data-testid="flow-list-row-${id}-duplicate"]`).element as HTMLElement & { disabled?: boolean };
    // Two taps before Vue or Ionic paint anything in between, the second one straight to the list (as from «⋮»).
    button('f1').dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    s.table().vm.$emit('action', { actionId: 'duplicate', row: flow('f1') });
    await settle();
    expect(copies()).toHaveLength(1);
    expect(button('f1').disabled).toBe(true);
    expect(button('f1').querySelector('ion-spinner')).not.toBeNull();
    expect(button('f2').querySelector('ion-spinner')).toBeNull();

    held.shift()?.(Response.json(flow('f3'), { status: 201 }));
    await settle();
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1);
    expect(button('f1').disabled).toBe(false);
    expect(button('f1').querySelector('ion-spinner')).toBeNull();

    s.table().vm.$emit('action', { actionId: 'duplicate', row: flow('f1') });
    await settle();
    const [first, again] = copies().map((call) => call.body as { id: string; attempt_key: string });
    const copyOfF1 = { id: 'f1', attempt_key: expect.stringMatching(/^flow-copy-[0-9a-f-]{36}$/) };
    expect([first, again]).toEqual([copyOfF1, copyOfF1]);
    // Copied once, the next copy is another one: its attempt is another.
    expect(again.attempt_key).not.toBe(first.attempt_key);
  });

  it('a row opens the editor', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', flow('f1'));
    expect(s.wrapper.emitted('open')).toEqual([[flow('f1')]]);
  });

  it('a refusal is said in a toast, which leaves the list where it is', async () => {
    const s = await setup(undefined, { '/api/flow/flows/set_enabled': [404, { error: { code: 'not_found', message: 'That automation does not exist in this business.' } }] });
    await ionChecked(s.find('flow-list-toggle-f1').element, false);
    await settle();
    expect(mocks.toastError).toHaveBeenCalledWith('That automation does not exist in this business.');
    expect(s.wrapper.find('[data-testid="flow-list-error"]').exists()).toBe(false);
  });

  it('a refused switch goes back to what the automation is', async () => {
    const s = await setup(undefined, { '/api/flow/flows/set_enabled': [404, { error: { code: 'not_found', message: 'That automation does not exist in this business.' } }] });
    await ionChecked(s.find('flow-list-toggle-f1').element, false);
    await settle();
    expect((s.find('flow-list-toggle-f1').element as HTMLElement & { checked?: boolean }).checked).toBe(true);
  });

  it('a search that finds nothing offers to show them all again', async () => {
    const s = await nothingFound();
    expect(s.find('flow-list-nomatch').text()).toContain('Nothing here matches that.');
    await click(s.find('flow-list-clear').element);
    await s.reopen();
    expect(s.params(OP)).toEqual([{ sort: '-updated_at', limit: 50, offset: 0 }]);
  });

  it('showing them all again also lets go of the filters', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { state: 'paused' });
    await flush();
    await s.reopen();
    await s.result(OP, page([], 0));
    await click(s.find('flow-list-clear').element);
    await s.reopen();
    expect(s.params(OP)).toEqual([{ sort: '-updated_at', limit: 50, offset: 0 }]);
    expect((s.table().props() as Record<string, unknown>).filters).toEqual({});
  });

  it('the button to show them all again sits inside the notice, so it is centred under its text (FLOW-F02)', async () => {
    const s = await nothingFound();
    const notice = s.wrapper.findComponent(EmptyState as unknown as Component);
    expect(notice.find('[data-testid="flow-list-clear"]').exists()).toBe(true);
    expect(notice.attributes('data-testid')).toBe('flow-list-nomatch');
  });
});
