// A zone's dialog (WORKBOOK «Zonas», «Plano de sala»; TABLE-F01, F06): in Zones, Name, Description,
// Colour (Blue, Cyan, Purple, Green, Amber, Red, Grey) and Order, «Add zone»; editing adds «Active» and
// «Save changes». From the plan's pencil, «Edit zone» with Name and Description, «Delete zone» and «Save».
// A zone with tables cannot be deleted: «Delete zone» is off and says why.
import { describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import type { ApiHandler } from '../../../../packages/ui/src/sdk/__tests__/live-harness';
import { click, ionChecked, ionValue, mountTable, page, settle } from '../__tests__/mount-table';
import { zoneRow } from '../__tests__/tables';
import type { ZoneOut } from '../../../../frontend/generated/operation-types/table';
import ZoneFormModal from './ZoneFormModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; checked?: boolean; disabled?: boolean };

async function form(zone: ZoneOut | null, more: Record<string, unknown> = {}, answers: Record<string, [number, unknown]> = {}, locale: 'en' | 'es' = 'en', api?: ApiHandler) {
  const m = await mountTable(ZoneFormModal, { props: { open: false, zone, ...more }, answers, locale });
  if (api) m.net.onApi(api);
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`table-zone-form-${name}`) as Control;
  return { ...m, field, closed: () => m.wrapper.props('open') === false };
}

describe('ZoneFormModal', () => {
  it('a new zone asks Name, Description, Colour and Order, and comes back as created', async () => {
    const created = zoneRow({ id: 'z9', name: 'Terrace' });
    const f = await form(null, {}, { '/api/table/zones': [201, created] });
    expect(f.inDoc('table-zone-form')?.getAttribute('aria-label')).toBe('New zone');
    expect(await markedOnPress(f.field('submit'))).toEqual(['name']);
    await ionValue(f.field('name'), ' Terrace ', 'ionInput');
    await ionValue(f.field('color'), 'success');
    await ionValue(f.field('sort_order'), '3', 'ionInput');
    expect(f.field('active')).toBeNull();
    await click(f.field('submit'));
    expect(f.sent()).toEqual([
      { method: 'GET', path: '/api/table/zones', query: { sort: '-sort_order', limit: '1' }, body: undefined },
      { method: 'POST', path: '/api/table/zones', query: {}, body: { name: 'Terrace', description: '', color: 'success', sort_order: 3 } },
    ]);
    expect(f.wrapper.emitted('saved')?.[0]?.[0]).toEqual(created);
    expect(f.closed()).toBe(true);
  });

  it('a live repaint of the same zone keeps what is being typed; another zone starts over', async () => {
    // Zones is live: a table added to this zone by another device sends a new row with the same id.
    const f = await form(zoneRow({ name: 'Bar' }));
    await ionValue(f.field('name'), 'Bar and terrace', 'ionInput');
    await f.wrapper.setProps({ zone: zoneRow({ name: 'Bar', table_count: 1, available_count: 1 }) });
    await settle();
    expect(f.field('name').value).toBe('Bar and terrace');
    await f.wrapper.setProps({ zone: zoneRow({ id: 'z9', name: 'Garden' }) });
    await settle();
    expect(f.field('name').value).toBe('Garden');
  });

  it('editing sends only what changed, «Active» included', async () => {
    const f = await form(zoneRow({ name: 'Bar', color: 'warning' }), {}, { '/api/table/zones/update': [200, zoneRow()] });
    expect(f.inDoc('table-zone-form')?.getAttribute('aria-label')).toBe('Edit zone');
    expect(f.field('submit').textContent?.trim()).toBe('Save changes');
    await ionChecked(f.field('active'), false);
    await click(f.field('submit'));
    expect(f.sent().map((call) => call.body)).toEqual([{ id: 'z1', is_active: false }]);
  });

  it('from the plan: Name and Description, «Delete zone» and «Save»', async () => {
    const f = await form(zoneRow({ name: 'Bar' }), { variant: 'plan', canDelete: true }, { '/api/table/zones/delete': [200, { id: 'z1' }] });
    expect(f.field('color')).toBeNull();
    expect(f.field('sort_order')).toBeNull();
    expect(f.field('submit').textContent?.trim()).toBe('Save');
    await click(f.field('delete'));
    await click(f.inDoc('table-zone-form-delete-confirm-submit'));
    expect(f.sent().map((call) => [call.path, call.body])).toEqual([['/api/table/zones/delete', { id: 'z1' }]]);
    expect(f.closed()).toBe(true);
  });

  it('a zone with tables cannot be deleted, and says why', async () => {
    const f = await form(zoneRow({ table_count: 3 }), { variant: 'plan', canDelete: true });
    await click(f.field('delete'));
    expect(f.inDoc('table-zone-form-delete-confirm')?.textContent).toContain(
      '3 tables in this zone. A zone with tables cannot be deleted: move or delete its tables first.',
    );
    expect((f.inDoc('table-zone-form-delete-confirm-submit') as Control).disabled).toBe(true);
  });

  it('speaks Spanish: the colours of the old panel', async () => {
    const f = await form(null, {}, {}, 'es');
    const options = [...(f.field('color').querySelectorAll('ion-select-option') ?? [])].map((o) => o.textContent?.trim());
    expect(options).toEqual(['Azul', 'Cian', 'Morado', 'Verde', 'Ámbar', 'Rojo', 'Gris']);
  });
});

describe('ZoneFormModal: a new zone comes with the next Order (TABLE-F01)', () => {
  const LAST = zoneRow({ id: 'z2', name: 'Terrace', sort_order: 2, is_active: false });
  /** The list answers `rows`; the creation, the zone made. */
  const api = (rows: ZoneOut[]) => (call: { init: RequestInit }) =>
    call.init.method === 'POST' ? Response.json(zoneRow(), { status: 201 }) : Response.json(page(rows));
  const created = (f: Awaited<ReturnType<typeof form>>) => f.sent().filter((call) => call.method === 'POST').map((call) => call.body);

  it('the one after the last zone, in service or not, and it is what «Add zone» saves', async () => {
    const f = await form(null, {}, {}, 'en', api([LAST]));
    expect(f.sent()).toEqual([{ method: 'GET', path: '/api/table/zones', query: { sort: '-sort_order', limit: '1' }, body: undefined }]);
    expect(f.field('sort_order').value).toBe('3');
    await ionValue(f.field('name'), 'Bar', 'ionInput');
    await click(f.field('submit'));
    expect(created(f)).toEqual([{ name: 'Bar', description: '', color: 'primary', sort_order: 3 }]);
  });

  it('the first zone of the room is the 0', async () => {
    const f = await form(null, {}, {}, 'en', api([]));
    expect(f.field('sort_order').value).toBe('0');
  });

  it('one typed before the zones arrive stays', async () => {
    let arrive!: (answer: Response) => void;
    const f = await form(null, {}, {}, 'en', () => new Promise<Response>((resolve) => (arrive = resolve)));
    await ionValue(f.field('sort_order'), '7', 'ionInput');
    arrive(Response.json(page([LAST])));
    await settle();
    expect(f.field('sort_order').value).toBe('7');
  });

  it('is asked again each time the window opens', async () => {
    let last = LAST;
    const f = await form(null, {}, {}, 'en', () => Response.json(page([last])));
    await f.wrapper.setProps({ open: false });
    last = { ...LAST, sort_order: 3 };
    await f.wrapper.setProps({ open: true });
    await settle();
    expect(f.field('sort_order').value).toBe('4');
  });

  it('opened again with the zones not read, the number of the time before is gone', async () => {
    let answer = () => Response.json(page([LAST]));
    const f = await form(null, {}, {}, 'en', () => answer());
    expect(f.field('sort_order').value).toBe('3');
    await f.wrapper.setProps({ open: false });
    answer = () => Response.json({}, { status: 500 });
    await f.wrapper.setProps({ open: true });
    await settle();
    expect(f.field('sort_order').value).toBe('');
  });

  it('left blank, or with the zones not read, the server puts the zone last', async () => {
    const cleared = await form(null, {}, {}, 'en', api([LAST]));
    await ionValue(cleared.field('name'), 'Bar', 'ionInput');
    await ionValue(cleared.field('sort_order'), '', 'ionInput');
    expect(cleared.field('sort_order').value).toBe('');
    await click(cleared.field('submit'));
    expect(created(cleared)).toEqual([{ name: 'Bar', description: '', color: 'primary' }]);

    const unread = await form(null, {}, {}, 'en', (call) =>
      call.init.method === 'POST' ? Response.json(zoneRow(), { status: 201 }) : Response.json({}, { status: 500 }),
    );
    expect(unread.field('sort_order').value).toBe('');
    await ionValue(unread.field('name'), 'Bar', 'ionInput');
    await click(unread.field('submit'));
    expect(created(unread)).toEqual([{ name: 'Bar', description: '', color: 'primary' }]);
  });

  it('it is not something typed: untouched, or typed back, the window closes without asking', async () => {
    const f = await form(null, {}, {}, 'en', api([LAST]));
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => f.inDoc('table-zone-form'),
      change: () => ionValue(f.field('sort_order'), '5', 'ionInput'),
      restore: () => ionValue(f.field('sort_order'), '3', 'ionInput'),
    });
  });

  it('editing a zone keeps its own and asks for nothing', async () => {
    const f = await form(zoneRow({ sort_order: 1 }), {}, {}, 'en', api([LAST]));
    expect(f.field('sort_order').value).toBe('1');
    expect(f.sent()).toEqual([]);
  });
});

describe('ZoneFormModal: fields refused with the same words (hub#888)', () => {
  // A new zone from Zones: Name, Description and Order paint a refusal, each under its own key.
  itTellsTheCorrectedFieldApart(['name', 'description', 'sort_order'], async (locale, refusal) => {
    const f = await form(null, {}, { '/api/table/zones': [422, refusal] }, locale);
    await ionValue(f.field('name'), 'Terrace', 'ionInput');
    return { field: f.field, send: () => click(f.field('submit')), settle };
  }, 'sort_order');
});

describe('ZoneFormModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const f = await form(null);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => f.inDoc('table-zone-form'),
      change: () => ionValue(f.field('name'), 'Terrace', 'ionInput'),
      restore: () => ionValue(f.field('name'), '', 'ionInput'),
    });
  });
});
