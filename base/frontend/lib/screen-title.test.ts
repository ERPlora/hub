// The name of the screen a list is on, as its menu entry says it («Categorías») or, for the platform's own screens the
// menu does not hold, as their name («Empleados»), for a list whose table has no title of its own: what its download is
// called and what a report opened from it calls its data.
import type { SessionMenuSection } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { screenTitle } from './screen-title';

const NAMES: Record<string, string> = { 'base.assistant.screens.employees': 'Empleados', 'base.assistant.screens.system': 'Sistema' };
const t = (key: string): string => NAMES[key] ?? key;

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
    expect(screenTitle(MENU, '/inventory/categories', t)).toBe('Categorías');
    expect(screenTitle(MENU, '/sale/sales/0190', t)).toBe('Ventas');
  });

  it('never takes an entry that only starts like the screen', () => {
    expect(screenTitle(MENU, '/inventory/products-old', t)).toBe('');
  });

  it('is the name of a screen of the platform the menu does not hold', () => {
    expect(screenTitle(MENU, '/employees', t)).toBe('Empleados');
    expect(screenTitle(MENU, '/system', t)).toBe('Sistema');
  });

  it('is empty where neither the menu nor the platform names the screen', () => {
    expect(screenTitle(MENU, '/employees/roles/hub_owner', t)).toBe('');
    expect(screenTitle(MENU, '/somewhere', t)).toBe('');
  });
});
