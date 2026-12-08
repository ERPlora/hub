// The name of the screen a list is on, as its menu entry says it («Categorías»), for a list whose table has no title of
// its own: what its download is called and what a report opened from it calls its data.
import type { SessionMenuSection } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { screenTitle } from './screen-title';

const MENU: SessionMenuSection[] = [
  {
    id: 'inventory',
    label: 'Inventario',
    items: [
      { path: '/inventory/products', label: 'Productos', icon: 'ion:cube-outline' },
      { path: '/inventory/categories', label: 'Categorías', icon: 'ion:pricetags-outline' },
    ],
  },
  { id: 'sale', label: 'Ventas y TPV', items: [{ path: '/sale/sales', label: 'Ventas', icon: 'ion:receipt-outline' }] },
] as SessionMenuSection[];

describe('screenTitle', () => {
  it('is the menu entry of the screen, also below it', () => {
    expect(screenTitle(MENU, '/inventory/categories')).toBe('Categorías');
    expect(screenTitle(MENU, '/sale/sales/0190')).toBe('Ventas');
  });

  it('never takes an entry that only starts like the screen', () => {
    expect(screenTitle(MENU, '/inventory/products-old')).toBe('');
  });

  it('is empty where no entry of the menu covers the screen', () => {
    expect(screenTitle(MENU, '/files')).toBe('');
  });
});
