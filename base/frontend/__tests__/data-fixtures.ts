// Rows of Settings › Data for its tests, shaped as base/schemas/ answers them.
import type { AppDatasetsOut, BlueprintSummaryOut, ImportOut, TemplateOut } from '../../../frontend/generated/operation-types/base';

export function template(key: string, fields: Partial<TemplateOut> = {}): TemplateOut {
  return {
    key,
    name: key.startsWith('hair') ? 'Hair salon' : 'Restaurant',
    description: `A ${key} ready to use`,
    language: key.endsWith('.en') ? 'en' : 'es',
    country: 'ES',
    vertical: key.split('.')[0],
    version: '1',
    apps: [{ id: 'inventory', label: 'Inventory' }],
    contents: [{ key: 'inventory.product', label: 'Products', rows: 12 }],
    ...fields,
  };
}

export function summary(fields: Partial<BlueprintSummaryOut> = {}): BlueprintSummaryOut {
  return {
    name: 'Restaurant',
    language: 'es',
    country: 'ES',
    purpose: 'template',
    created_at: '',
    version: '1',
    source: 'catalog',
    apps: [
      {
        id: 'inventory',
        label: 'Inventory',
        status: 'on',
        datasets: [{ key: 'inventory.product', label: 'Products', rows: 12, personal: false, travels: true }],
      },
      {
        id: 'customer',
        label: 'Customers',
        status: 'on',
        datasets: [{ key: 'customer.customer', label: 'Customers', rows: 3, personal: true, travels: false }],
      },
      { id: 'kitchen', label: 'Kitchen', status: 'inactive', datasets: [] },
      { id: 'mystery', label: 'mystery', status: 'unknown', datasets: [] },
    ],
    dropped: [],
    ...fields,
  };
}

export function load(fields: Partial<ImportOut> = {}): ImportOut {
  return {
    id: '0192f0aa-0000-7000-8000-000000000001',
    name: 'Restaurant',
    source: 'catalog',
    template_key: 'restaurant.es',
    status: 'complete',
    created_at: '2026-10-24T08:00:00Z',
    created_by: 'Ana',
    by_platform: false,
    rows: 14,
    undone: false,
    undoable: true,
    retry: false,
    retry_blocked: 'complete',
    report: {
      status: 'complete',
      dropped: [],
      apps: [
        {
          id: 'inventory',
          label: 'Inventory',
          status: 'applied',
          reason: '',
          datasets: [
            { key: 'inventory.product', label: 'Products', rows: 12, status: 'applied', created: 12, already: 0, failed: 0, problems: [] },
          ],
        },
      ],
    },
    ...fields,
  };
}

/** A load that still waits for an app (hub#609): being set up, or whose setup failed and keeps trying. */
export function waitingLoad(status: 'waiting' | 'setup_failed' = 'waiting'): ImportOut {
  const retry = status === 'setup_failed';
  return load({
    status: 'partial',
    retry,
    retry_blocked: retry ? '' : 'waiting',
    report: {
      status: 'partial',
      dropped: [],
      apps: [{ id: 'service', label: 'Services', status, reason: 'Why, in words.', datasets: [] }],
    },
  });
}

/** The apps on as Export lists them: two with data that travels (one of it personal) and one with nothing of its own. */
export const EXPORT_APPS: AppDatasetsOut[] = [
  {
    id: 'inventory',
    label: 'Inventory',
    icon: 'ion:cube-outline',
    datasets: [
      { key: 'inventory.category', label: 'Categories', rows: 2, personal: false },
      { key: 'inventory.product', label: 'Products', rows: 12, personal: false },
    ],
    keeps_data: true,
  },
  {
    id: 'customer',
    label: 'Customers',
    icon: 'ion:people-outline',
    datasets: [{ key: 'customer.customer', label: 'Customers', rows: 3, personal: true }],
    keeps_data: true,
  },
  { id: 'kitchen', label: 'Kitchen', icon: 'ion:flame-outline', datasets: [], keeps_data: false },
];
