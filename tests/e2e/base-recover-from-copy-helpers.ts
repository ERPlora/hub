// What base-recover-from-copy.spec.ts makes in `a` before it takes a copy: through each app's own API, with the
// owner's session.
import type { BrowserContext } from '@playwright/test';

import { GENERIC } from './inventory-helpers';
import { post } from './service-helpers';

/** POST `path` of `a`'s API with the owner's session in `business`; the id of what it made, if it made one. */
export async function inA(business: BrowserContext, path: string, body: Record<string, unknown>, status = 200): Promise<string> {
  return (await post<{ id?: string }>(business, path, body, status)).id ?? '';
}

/** What `path` of `a`'s API makes (201) with `body`; its id. */
export const made = (business: BrowserContext, path: string, body: Record<string, unknown>): Promise<string> =>
  inA(business, path, body, 201);

/** A product of `a` made by Inventory's create, in `category`; its id. */
export function aProduct(business: BrowserContext, name: string, sku: string, category: string): Promise<string> {
  return made(business, '/inventory/products', { name, sku, price: 250, tax_category_key: GENERIC, category_ids: [category] });
}

/** A service of `a` made by Services' create, in `category`; its id. */
export function aService(business: BrowserContext, name: string, category: string): Promise<string> {
  const service = { name, price: 2500, duration_minutes: 45, category_id: category, tax_category_key: 'service.generic' };
  return made(business, '/service/services', service);
}
