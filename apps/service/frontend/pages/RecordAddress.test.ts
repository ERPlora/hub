// Services → Services and Packages (SERVICE-F02, SERVICE-F10): a service or a package opens in its window over its list
// with an address of its own (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again, also when
// it is not on the page of the list, read by its id. Closing it takes it out of the address. Only who may change
// services or packages opens one, as a tap on its row. The window carries «Copy link» and fills a phone's screen;
// «New service» and «New package» are the usual sheet, empty and without an address.
import { afterEach, describe } from 'vitest';

import { EMPLOYEE, type MountOptions, mountService, page } from '../__tests__/mount-service';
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
