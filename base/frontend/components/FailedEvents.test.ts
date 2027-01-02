// System › Failed events (BASE-F43 to F46): a server-side table of the events between apps that the relay gave up on,
// the most recent first, a page at a time: When, Event (and why one cannot be resent), Apps, Attempts, Last error and
// Internal name. Resend and Discard are the row's actions; «Resend all» sits above. A failed read is never «All in
// order».
import { DataTable, EmptyState } from '@erplora/ui/components';
import { clearLayout, columnHeaders, layOutBox, listQueryOf, offeredRowActions, openRow, pressRowAction, rowCells } from '@erplora/ui/testing/data-table';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import type { Component } from 'vue';

import { layOutPhone } from '../../../frontend/testing/table-box';

import { errorFrame, flush, mountBase, subId } from '../__tests__/mount-base';
import type { FailedEventOut } from '../../../frontend/generated/operation-types/base';
import FailedEvents from './FailedEvents.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));

const OP = 'base.failed_event.list';

function failed(id: string, over: Partial<FailedEventOut> = {}): FailedEventOut {
  return {
    id,
    event_id: `e-${id}`,
    label: 'A sale is charged',
    name: 'sale.sale.completed',
    source_app: 'sale',
    source_app_name: 'Sales & POS',
    target_app: 'invoice',
    target_app_name: 'Invoicing',
    route: 'From Sales & POS to Invoicing',
    attempts: 8,
    occurred_at: '2026-10-23T18:50:00Z',
    last_error: 'Conflict: Set up the issuer first.',
    retryable: true,
    ...over,
  };
}

async function open(options: Parameters<typeof mountBase>[1] = {}) {
  const m = await mountBase(FailedEvents, options);
  const call = await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  return { ...m, call, table, prop };
}

const WHEN = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date('2026-10-23T18:50:00Z'));

function inDoc(testid: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);
  if (!element) throw new Error(`no ${testid} in the document`);
  return element;
}

const posted = (m: Awaited<ReturnType<typeof open>>) =>
  m.net.api.map((c) => [c.url, JSON.parse(String(c.init.body ?? '{}')) as Record<string, unknown>]);

beforeEach(() => {
  mocks.confirm.mockReset();
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('FailedEvents', () => {
  it('lists the failed events from the server, the most recent first, a page at a time, loading meanwhile', async () => {
    const m = await open();
    expect(m.client.stream.subscriptions(OP).map((sub) => sub.params)).toEqual([{ limit: 50, offset: 0 }]);
    expect(m.prop('loading')).toBe(true);
    await m.result(m.call, OP, { items: [failed('d1'), failed('d2')], total: 130 });
    expect([m.prop('serverSide'), m.prop('total')]).toEqual([true, 130]);
    expect(m.prop<Array<{ sortable?: boolean }>>('columns').some((c) => c.sortable)).toBe(false);
    m.table().vm.$emit('pageChange', 2);
    await flush();
    expect(m.client.stream.subscriptions(OP).map((sub) => sub.params)).toEqual([{ limit: 50, offset: 100 }]);
    expect(listQueryOf(m.wrapper), '«Download» and «Analyze» read them all, never the page').toEqual({ operation: OP, params: {} });
  });

  it('the table carries the heading of the list, «Failed events», once, and «Download» names the file after it, not after System', async () => {
    const m = await open();
    await m.result(m.call, OP, { items: [failed('d1')], total: 1 });
    expect(m.prop('title')).toBe('Failed events');
    expect(m.wrapper.find('[data-testid="failed-events-retry-all"]').exists()).toBe(true);
    expect(m.wrapper.findAll('h2').map((heading) => heading.text())).toEqual(['Failed events']);
  });

  it('on a phone the rows grow at the end of the scroll past 100, in windows of the 100 the server gives at once', async () => {
    const m = await open();
    await m.result(m.call, OP, { items: [failed('d1')], total: 300 });
    for (let i = 0; i < 3; i++) {
      m.table().vm.$emit('loadMore');
      await flush();
    }
    expect(m.client.stream.subscriptions(OP).map((sub) => sub.params)).toEqual([
      { limit: 100, offset: 0 },
      { limit: 100, offset: 100 },
    ]);
  });

  it('with none: «All in order», and no «Resend all»', async () => {
    const m = await open();
    await m.result(m.call, OP, { items: [], total: 0 });
    const empty = m.wrapper.findComponent(EmptyState);
    expect([empty.props('heading'), empty.props('message')]).toEqual([
      'All in order',
      'No failed events. The queue of events lives in the database: a restart never loses it.',
    ]);
    expect(m.wrapper.find('[data-testid="failed-events-retry-all"]').exists()).toBe(false);
  });

  it('each one says when, the event, where it went, its attempts, its last error and its internal name', async () => {
    const m = await open();
    await m.result(m.call, OP, { items: [failed('d1')], total: 1 });
    expect(m.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual([
      'When',
      'Event',
      'Apps',
      'Attempts',
      'Last error',
      'Internal name',
      // Only the file writes them: the event's cell says them when it cannot be resent.
      'Can be resent',
      'App it is for',
    ]);
    expect(rowCells(m.wrapper, 'd1')).toEqual([
      WHEN,
      'A sale is charged',
      'From Sales & POS to Invoicing',
      '8',
      'Conflict: Set up the issuer first.',
      'sale.sale.completed',
    ]);
    expect(m.wrapper.text()).not.toContain('Fix the cause');
  });

  it('a long error keeps one line in the row, whole in its title, and shows whole when the row opens', async () => {
    const error = `Conflict: ${'the issuer is not set up yet, '.repeat(12)}try again`;
    const text = (m: Awaited<ReturnType<typeof open>>) => m.wrapper.get('tbody :is([data-column="last_error"], [data-field="last_error"])').get('.data-table__text');
    const desk = await open();
    await desk.result(desk.call, OP, { items: [failed('d1', { last_error: error })], total: 1 });
    expect([text(desk).attributes('title'), text(desk).classes('data-table__text--unfolded')]).toEqual([error, false]);
    layOutPhone();
    const phone = await open();
    await phone.result(phone.call, OP, { items: [failed('d1', { last_error: error })], total: 1 });
    expect(await openRow(phone.wrapper, 'd1')).toMatchObject({ 'Last error': error });
    expect(text(phone).classes('data-table__text--unfolded')).toBe(true);
  });

  it('on a phone, when and the event; the rest waits under the row', async () => {
    layOutPhone();
    const m = await open();
    await m.result(m.call, OP, { items: [failed('d1')], total: 1 });
    expect(columnHeaders(m.wrapper)).toEqual(['When', 'Event']);
    expect(await openRow(m.wrapper, 'd1')).toMatchObject({ Apps: 'From Sales & POS to Invoicing', Attempts: '8' });
  });

  it('on a tablet the last error keeps room to be read, and the internal name waits under the row', async () => {
    layOutBox(754, 820);
    onTestFinished(clearLayout);
    const m = await open();
    await m.result(m.call, OP, { items: [failed('d1')], total: 1 });
    expect(columnHeaders(m.wrapper)).toEqual(['When', 'Event', 'Apps', 'Attempts', 'Last error']);
  });

  it('on a desk, where it went and its attempts too', async () => {
    layOutBox(1000, 1280);
    onTestFinished(clearLayout);
    const m = await open();
    await m.result(m.call, OP, { items: [failed('d1')], total: 1 });
    expect(columnHeaders(m.wrapper).slice(0, 4)).toEqual(['When', 'Event', 'Apps', 'Attempts']);
  });

  it('offers Resend and Discard as icons named for the event', async () => {
    const m = await open();
    await m.result(m.call, OP, { items: [failed('d1')], total: 1 });
    expect(offeredRowActions(m.wrapper, 'd1')).toEqual(['retry', 'discard']);
    expect(m.prop<Array<{ icon?: string; showLabel?: boolean }>>('actions').map((a) => [Boolean(a.icon), a.showLabel ?? false])).toEqual([
      [true, false],
      [true, false],
    ]);
    expect(m.wrapper.find('[data-testid="failed-events-row-d1-retry"]').attributes('title')).toBe(`Resend: ${WHEN}`);
  });

  it('one that cannot be resent says why and has no «Resend», but can be discarded', async () => {
    const m = await open();
    await m.result(m.call, OP, { items: [failed('d1', { retryable: false })], total: 1 });
    expect(m.wrapper.find('[data-testid="failed-event-not-retryable"]').text()).toContain('Invoicing is no longer on in this business');
    expect(offeredRowActions(m.wrapper, 'd1')).toEqual(['discard']);
  });

  it('resends one: its button waits while it goes, then says so', async () => {
    let answer!: (response: Response) => void;
    const m = await open({ onApi: () => new Promise<Response>((resolve) => (answer = resolve)) });
    await m.result(m.call, OP, { items: [failed('d1'), failed('d2')], total: 2 });

    await pressRowAction(m.wrapper, 'd1', 'retry');
    await flush();

    expect(posted(m)).toEqual([['/api/system/failed-events/retry', { id: 'd1' }]]);
    const retry = m.prop<Array<{ id: string; loading?: (row: FailedEventOut) => boolean }>>('actions').find((a) => a.id === 'retry')!;
    expect([retry.loading?.(failed('d1')), retry.loading?.(failed('d2'))]).toEqual([true, false]);
    answer(Response.json({ id: 'd1' }));
    await flush();
    expect(toastSuccess).toHaveBeenCalledWith('Event resent.');
  });

  it('a resend refused says why from its code, never from the text of the Hub', async () => {
    const m = await open({
      onApi: () => Response.json({ error: { code: 'not_found', message: 'Gone (server words)' } }, { status: 404 }),
    });
    await m.result(m.call, OP, { items: [failed('d1')], total: 1 });

    await pressRowAction(m.wrapper, 'd1', 'retry');
    await flush();

    expect(toastError).toHaveBeenCalledWith('Could not resend: that event is no longer in the queue; refresh the list.');
  });

  it('«Resend all» asks first, then resends and says how many', async () => {
    const m = await open({ onApi: () => Response.json({ count: 3 }) });
    await m.result(m.call, OP, { items: [failed('d1'), failed('d2'), failed('d3')], total: 3 });

    mocks.confirm.mockResolvedValueOnce(false);
    await m.wrapper.find('[data-testid="failed-events-retry-all"]').trigger('click');
    await flush();
    expect(m.net.api).toEqual([]);

    mocks.confirm.mockResolvedValueOnce(true);
    await m.wrapper.find('[data-testid="failed-events-retry-all"]').trigger('click');
    await flush();
    expect(mocks.confirm).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'Resend every failed event?', confirmLabel: 'Resend all', tone: 'primary' }),
    );
    expect(posted(m)).toEqual([['/api/system/failed-events/retry_all', {}]]);
    expect(toastSuccess).toHaveBeenCalledWith('Events resent: 3.');
  });

  it('«Resend all» with nothing that could go says so', async () => {
    const m = await open({ onApi: () => Response.json({ count: 0 }) });
    await m.result(m.call, OP, { items: [failed('d1', { retryable: false })], total: 1 });
    mocks.confirm.mockResolvedValueOnce(true);

    await m.wrapper.find('[data-testid="failed-events-retry-all"]').trigger('click');
    await flush();

    expect(toastSuccess).toHaveBeenCalledWith('There was nothing to resend.');
  });

  it('discards in the product’s dialog, with what is lost and an optional reason', async () => {
    const m = await open({ onApi: () => Response.json({ id: 'd1' }) });
    await m.result(m.call, OP, { items: [failed('d1')], total: 1 });

    await pressRowAction(m.wrapper, 'd1', 'discard');
    await flush();
    const dialog = inDoc('failed-event-discard-dialog');
    expect(dialog.textContent).toContain('Discard this event for good?');
    expect(dialog.textContent).toContain('“A sale is charged” will never reach Invoicing again.');
    expect(dialog.textContent).toContain('that sale stays without its invoice');
    inDoc('failed-event-discard-reason').dispatchEvent(
      new CustomEvent('ionInput', { detail: { value: 'Invoiced by hand.' } }),
    );
    await flush();
    inDoc('failed-event-discard-dialog-submit').click();
    await flush();

    expect(posted(m)).toEqual([['/api/system/failed-events/discard', { id: 'd1', reason: 'Invoiced by hand.' }]]);
    expect(toastSuccess).toHaveBeenCalledWith('Event discarded (kept for the audit).');
  });

  it('a failed read is never «All in order»: it says so and keeps «Retry» in sight', async () => {
    const m = await open();
    m.call.push(errorFrame(subId(m.client, OP), 'internal_error'));
    await flush();
    const error = m.wrapper.find('.data-table__error');
    expect(error.text().startsWith('We could not read the system')).toBe(true);
    expect(error.text()).toContain('The queue of failed events could not be loaded.');
    expect(m.wrapper.findComponent(EmptyState).exists()).toBe(false);
    const retry = m.wrapper.find('[data-testid="failed-events-retry"]');
    expect(retry.isVisible()).toBe(true);
    const before = m.net.opened.length;
    await retry.trigger('click');
    await flush();
    await m.clock.advance(200);
    await flush();
    expect(m.net.opened.length).toBeGreaterThan(before);
  });

  it('speaks Spanish', async () => {
    const m = await open({ locale: 'es' });
    await m.result(m.call, OP, { items: [failed('d1', { route: 'De Ventas para Facturación' })], total: 1 });
    expect(m.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual([
      'Cuándo',
      'Evento',
      'Apps',
      'Intentos',
      'Último error',
      'Nombre interno',
      'Se puede reenviar',
      'App de destino',
    ]);
    expect(rowCells(m.wrapper, 'd1')[2]).toBe('De Ventas para Facturación');
    expect(m.prop<Array<{ label: string }>>('actions').map((a) => a.label)).toEqual(['Reenviar', 'Descartar']);
    expect(m.wrapper.find('[data-testid="failed-events-retry-all"]').text()).toBe('Reenviar todos');
  });
});

describe('FailedEvents: Android Back with unsaved changes (hub#1046, BASE-F05)', () => {
  it('the discard dialog as opened closes; a typed reason asks; emptied again it closes', async () => {
    const m = await open();
    await m.result(m.call, OP, { items: [failed('d1')], total: 1 });
    await pressRowAction(m.wrapper, 'd1', 'discard');
    await flush();
    const typed = async (value: string) => {
      inDoc('failed-event-discard-reason').dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
      await flush();
    };
    const { expectUnsavedFormAsksBeforeClosing } = await import('../__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => inDoc('failed-event-discard-dialog'),
      change: () => typed('Invoiced by hand.'),
      restore: () => typed(''),
      confirm: mocks.confirm,
    });
  });
});
