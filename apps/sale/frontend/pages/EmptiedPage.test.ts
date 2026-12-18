// Sales & POS → Sales, Sections and Quick notes: a page of the list emptied elsewhere steps back.
import { afterEach, describe } from 'vitest';

import { mountSale } from '../__tests__/mount-sale';
import DepartmentsPage from './DepartmentsPage.vue';
import QuickNotesPage from './QuickNotesPage.vue';
import SalesPage from './SalesPage.vue';
import { itStepsBackFromAnEmptiedPage } from '../../../../frontend/testing/emptied-page';

afterEach(() => {
  document.body.innerHTML = '';
});

const SCREENS = [
  { name: 'Sales', page: SalesPage, path: '/sale/sales', list: 'sale.sale.list' },
  { name: 'Sections', page: DepartmentsPage, path: '/sale/departments', list: 'sale.department.list' },
  { name: 'Quick notes', page: QuickNotesPage, path: '/sale/quick-notes', list: 'sale.quick_note.list' },
] as const;

describe.each(SCREENS)('$name', (screen) => {
  itStepsBackFromAnEmptiedPage({ ...screen, mount: (path) => mountSale(screen.page, { path }) });
});
