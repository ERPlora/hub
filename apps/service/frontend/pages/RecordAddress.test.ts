// Services → Services and Packages (SERVICE-F02, SERVICE-F10): a service or a package opens in its window over its list
// with an address of its own (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again, also when
// it is not on the page of the list, read by its id. Closing it takes it out of the address. Only who may change
// services or packages opens one, as a tap on its row. The window carries «Copy link» and fills a phone's screen;
// «New service» and «New package» are the usual sheet, empty and without an address.
import { DataTable } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { EMPLOYEE, flush, type MountOptions, mountService, page } from '../__tests__/mount-service';
import { pkg } from '../__tests__/package';
import { service } from '../__tests__/service';
import PackageFormModal from '../components/PackageFormModal.vue';
import ServiceFormModal from '../components/ServiceFormModal.vue';
import PackagesPage from './PackagesPage.vue';
import ServicesPage from './ServicesPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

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
  itOpensItsRecordAtItsAddress<{ id: string }>({
    ...screen,
    mount: async (options: MountOptions) => {
      const m = await mountService(screen.page, { path: screen.path, ...options });
      await m.live();
      await m.result(screen.list as never, page([...screen.rows]));
      return m;
    },
    link: (id) => `${screen.path}?open=${id}&modal=record`,
    reader: EMPLOYEE,
  });
});

// The archived services and the deleted packages are views of the same lists whose row opens no form: a link there
// opens none either.
describe.each([
  { name: 'an archived service', page: ServicesPage, path: '/service/services?status=archived', list: 'service.service.list', row: SERVICES[0], window: ServiceFormModal },
  { name: 'a deleted package', page: PackagesPage, path: '/service/packages?status=deleted', list: 'service.package.list', row: PACKAGES[0], window: PackageFormModal },
] as const)('a link to $name, in its view, opens no form', (screen) => {
  it('leaves the list as it is and reads nothing', async () => {
    const m = await mountService(screen.page, { path: `${screen.path}&open=${screen.row.id}&modal=record` });
    await m.live();
    await m.result(screen.list as never, page([screen.row]));
    await flush();
    expect((m.wrapper.findComponent(screen.window as Component).props() as Record<string, unknown>).open).toBe(false);
    expect(m.sent().filter((call) => call.path.endsWith('/detail'))).toEqual([]);
  });
});

// A link copied while the service was offered, or the package was on the list, and opened after it was archived or
// deleted: the list no longer shows it and its row would open no form, so the link opens none either and says why.
describe.each([
  { name: 'a service archived since', page: ServicesPage, path: '/service/services', list: 'service.service.list', rows: SERVICES, gone: service('s9', { status: 'archived', is_active: false }), detail: '/api/service/services/detail', window: ServiceFormModal, said: 'This service is archived. Restore it to edit it.' },
  { name: 'a package deleted since', page: PackagesPage, path: '/service/packages', list: 'service.package.list', rows: PACKAGES, gone: pkg({ id: 'p9', status: 'deleted' }), detail: '/api/service/packages/detail', window: PackageFormModal, said: 'This package was deleted.' },
] as const)('a link to $name, outside its view, opens no form', (screen) => {
  it('reads it, says why and leaves the list', async () => {
    const m = await mountService(screen.page, { path: `${screen.path}?open=${screen.gone.id}&modal=record`, answers: { [screen.detail]: [200, screen.gone] } });
    await m.live();
    await m.result(screen.list as never, page([...screen.rows]));
    await flush();
    expect((m.wrapper.findComponent(screen.window as Component).props() as Record<string, unknown>).open).toBe(false);
    expect((m.wrapper.findComponent(DataTable as unknown as Component).props() as Record<string, unknown>).record).toBeNull();
    expect(vi.mocked(toastError)).toHaveBeenCalledWith(screen.said);
  });
});
