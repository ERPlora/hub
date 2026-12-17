// Services → Services and Packages (SERVICE-F02, SERVICE-F10): a service or a package opens in its window over its list
// with an address of its own (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again, also when
// it is not on the page of the list, read by its id. Closing it takes it out of the address. Only who may change
// services or packages opens one, as a tap on its row. The window carries «Copy link» and fills a phone's screen;
// «New service» and «New package» are the usual sheet, empty and without an address.
import { DataTable, FormModal } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { EMPLOYEE, flush, type MountOptions, mountService, page } from '../__tests__/mount-service';
import { pkg } from '../__tests__/package';
import { service } from '../__tests__/service';
import PackageFormModal from '../components/PackageFormModal.vue';
import ServiceFormModal from '../components/ServiceFormModal.vue';
import PackagesPage from './PackagesPage.vue';
import ServicesPage from './ServicesPage.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const SERVICES = [service('s1'), service('s2', { name: 'Beard' })];
const PACKAGES = [pkg(), pkg({ id: 'p2', name: 'Bono 10 cortes' })];

const SCREENS = [
  {
    name: 'Services',
    page: ServicesPage,
    path: '/service/services',
    list: 'service.service.list',
    rows: SERVICES,
    elsewhere: service('s9', { name: 'Colour' }),
    detail: '/api/service/services/detail',
    window: ServiceFormModal,
    prop: 'service',
  },
  {
    name: 'Packages',
    page: PackagesPage,
    path: '/service/packages',
    list: 'service.package.list',
    rows: PACKAGES,
    elsewhere: pkg({ id: 'p9', name: 'Bono color' }),
    detail: '/api/service/packages/detail',
    window: PackageFormModal,
    prop: 'pkg',
  },
] as const;

describe.each(SCREENS)('$name: the record open in its window has its own address', (screen) => {
  async function setup(options: MountOptions = {}) {
    const m = await mountService(screen.page, { path: screen.path, ...options });
    await m.live();
    await m.result(screen.list as never, page([...screen.rows]));
    const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
    const window = () => m.wrapper.findComponent(screen.window as Component);
    const said = (name: string) => (window().props() as Record<string, unknown>)[name];
    const form = () => window().findComponent(FormModal);
    /** The record the table keeps in the address. */
    const record = () => (table().props() as Record<string, unknown>).record;
    const reads = () => m.sent().filter((call) => call.path === screen.detail);
    return { ...m, table, window, said, form, record, reads };
  }

  it('a tap on a row opens it in its window and names it to the table, which keeps it in the address; closing it takes it out', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', screen.rows[1]);
    await flush();
    expect([s.record(), s.said('open'), s.said(screen.prop)]).toEqual([screen.rows[1].id, true, screen.rows[1]]);
    expect(s.reads()).toEqual([]);
    s.window().vm.$emit('update:open', false);
    await flush();
    expect([s.record(), s.said('open')]).toEqual([null, false]);
  });

  it('its «Edit» opens the same window at the same address', async () => {
    const s = await setup();
    s.table().vm.$emit('action', { actionId: 'edit', row: screen.rows[0] });
    await flush();
    expect([s.record(), s.said('open'), s.said(screen.prop)]).toEqual([screen.rows[0].id, true, screen.rows[0]]);
  });

  it('a link to one that is not on the page of the list reads it by its id and opens it', async () => {
    const s = await setup({ path: `${screen.path}?open=${screen.elsewhere.id}&modal=record`, answers: { [screen.detail]: [200, screen.elsewhere] } });
    await flush();
    expect(s.reads().map((call) => call.query)).toEqual([{ id: screen.elsewhere.id }]);
    expect([s.record(), s.said('open'), s.said(screen.prop)]).toEqual([screen.elsewhere.id, true, screen.elsewhere]);
  });

  it('who may not change them gets no window from a link, and nothing is read', async () => {
    const s = await setup({ session: EMPLOYEE, path: `${screen.path}?open=${screen.rows[0].id}&modal=record` });
    await flush();
    expect([s.record(), s.said('open'), s.reads()]).toEqual([null, false, []]);
  });

  it('the window carries «Copy link» and fills a phone; «New» is the sheet without it and without an address', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', screen.rows[0]);
    await flush();
    expect([s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([true, 'fullscreen']);
    s.window().vm.$emit('update:open', false);
    await flush();
    s.table().vm.$emit('add');
    await flush();
    expect([s.said(screen.prop), s.said('open'), s.form().props('copyLink'), s.form().props('phoneLayout'), s.record()]).toEqual([
      null,
      true,
      false,
      'sheet',
      null,
    ]);
  });
});
