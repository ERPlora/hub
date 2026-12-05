// What the tests of the sessions share: the page mounted with its live list followed, and its table.
import { DataTable } from '@erplora/ui/components';
import type { Component } from 'vue';

import SessionsPage from '../pages/SessionsPage.vue';
import { mountCash, type MountOptions } from './mount-cash-register';

export async function mountSessions(options: MountOptions = {}) {
  const m = await mountCash(SessionsPage, { path: '/cash_register/sessions', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table };
}
