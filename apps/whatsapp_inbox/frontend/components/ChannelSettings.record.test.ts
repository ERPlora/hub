// Settings › Meta templates (WHATSAPP_INBOX-F30): a template opens in its window over the list with an address of its
// own (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again, also when it is not on the page
// of the list, read by its id. Closing it takes it out of the address. The window carries «Copy link» and fills a
// phone's screen; «Add template» is the usual sheet, empty and without an address. Settings is only for whoever
// configures, who opens every template the Hub can change; one it no longer changes (under Meta's review, made in
// WhatsApp Manager, being deleted) opens no window from a link either, as its row, and the link says why.
import { DataTable } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { approved } from '../__tests__/template-form';
import { ADMIN, flush, type MountOptions, mountInbox } from '../__tests__/mount-inbox';
import type { TemplateOut } from '../../../../frontend/generated/operation-types/whatsapp_inbox';
import ChannelSettings from './ChannelSettings.vue';
import TemplateFormModal from './TemplateFormModal.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

const PATH = '/whatsapp_inbox/settings';
const DETAIL = '/api/whatsapp_inbox/templates/detail';
const ROWS = [approved(), approved({ id: 't2', name: 'promo', category: 'MARKETING' })];
const page = (rows: TemplateOut[]) => ({ rows, total: rows.length, limit: 50, offset: 0 });

async function mount(options: MountOptions, rows: TemplateOut[] = ROWS) {
  const m = await mountInbox(ChannelSettings, { path: PATH, session: ADMIN, ...options });
  await m.live();
  await m.result('whatsapp_inbox.template.list', page([...rows]));
  return m;
}

describe('Settings › Meta templates: the template open in its window has its own address', () => {
  itOpensItsRecordAtItsAddress<TemplateOut>({
    mount: (options) => mount(options as MountOptions),
    rows: ROWS,
    elsewhere: approved({ id: 't9', name: 'bienvenida' }),
    detail: DETAIL,
    link: (id) => `${PATH}?open=${id}&modal=record`,
    window: TemplateFormModal,
    prop: 'template',
  });
});

describe.each([
  { name: 'under Meta’s review', row: approved({ id: 't5', status: 'PENDING', editable: false }) },
  { name: 'made in WhatsApp Manager', row: approved({ id: 't6', supported: false, editable: false }) },
  { name: 'being deleted', row: approved({ id: 't7', deleting: true }) },
])('a template $name opens no window', ({ row }) => {
  const shut = (m: Awaited<ReturnType<typeof mount>>) => [
    (m.wrapper.findComponent(TemplateFormModal as Component).props() as Record<string, unknown>).open,
    (m.wrapper.findComponent(DataTable as unknown as Component).props() as Record<string, unknown>).record,
  ];

  it('on the page of the list, as its row, and says why', async () => {
    const m = await mount({ path: `${PATH}?open=${row.id}&modal=record`, answers: { [DETAIL]: [200, row] } }, [...ROWS, row]);
    await flush();
    expect(shut(m)).toEqual([false, null]);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith("This template can't be edited now.");
  });

  it('a tap on its row does nothing: no window, no read and no notice', async () => {
    const m = await mount({}, [...ROWS, row]);
    m.wrapper.findComponent(DataTable as unknown as Component).vm.$emit('rowClick', row);
    await flush();
    expect(shut(m)).toEqual([false, null]);
    expect(m.sent().filter((call) => call.path === DETAIL)).toEqual([]);
    expect(vi.mocked(toastError)).not.toHaveBeenCalled();
  });

  it('reached from the address with the list already on screen (Back, Forward), it opens no window either', async () => {
    const m = await mount({ answers: { [DETAIL]: [200, row] } }, [...ROWS, row]);
    await m.router.push(`${PATH}?open=${row.id}&modal=record`);
    await flush();
    expect(shut(m)).toEqual([false, null]);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith("This template can't be edited now.");
  });

  it('read by its id when the list does not show it, and says why in Spanish', async () => {
    const m = await mount({ path: `${PATH}?open=${row.id}&modal=record`, answers: { [DETAIL]: [200, row] }, locale: 'es' });
    await flush();
    expect(shut(m)).toEqual([false, null]);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('Esta plantilla no se puede editar ahora.');
  });
});
