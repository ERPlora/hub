// What a customer can order (SALES_ORDER-F02, F03): what they usually order, with their last order, and the catalog by
// category or search, both priced for them by the server. They are read once when the customer is chosen, from the
// whole catalog, not followed live: prices are read again with the next customer, a category or a search.
import { ApiError, useLiveClient } from '@erplora/ui/sdk';
import { computed, type Ref, ref, shallowRef, watch } from 'vue';

import type { CatalogIn, CatalogOut, UsualOut } from '../../../../frontend/generated/operation-types/sales_order';

const PAGE = 100;

export interface CatalogQuery {
  category?: string;
  search?: string;
}

function inputOf(customer: string, query: CatalogQuery, offset: number): CatalogIn {
  const { category, search } = query;
  return { customer_id: customer, ...(category ? { category_id: category } : {}), ...(search ? { search } : {}), limit: PAGE, offset };
}

export function useProducts(customerId: Ref<string | null>) {
  const client = useLiveClient();
  const usual = shallowRef<UsualOut | null>(null);
  const catalog = shallowRef<CatalogOut | null>(null);
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const error = shallowRef<ApiError | null>(null);
  const query = ref<CatalogQuery>({});
  /** The price list of the customer, as the first of their products priced by one said it: it is theirs, so a search or
   *  a category that shows none of those products does not take it away. */
  const priceList = ref<string | null>(null);

  /** What `reading` answers, or `null` once it failed and said why. */
  async function read<T>(reading: () => Promise<T>): Promise<T | null> {
    return reading().catch((failure: unknown) => {
      error.value = failure instanceof ApiError ? failure : new ApiError(0, 'client_error', String(failure));
      status.value = 'error';
      return null;
    });
  }
  const page = (customer: string, offset: number) => read(() => client.api.call('sales_order.order.catalog', inputOf(customer, query.value, offset)));

  /** The customer's products, with their catalog on `from`: the whole catalog unless told otherwise. */
  async function load(from: CatalogQuery = {}): Promise<void> {
    const customer = customerId.value;
    query.value = from;
    usual.value = null;
    catalog.value = null;
    priceList.value = null;
    status.value = customer ? 'loading' : 'idle';
    error.value = null;
    if (!customer) return;
    const found = await read(() => client.api.call('sales_order.order.usual', { customer_id: customer }));
    const first = found && (await page(customer, 0));
    if (customer !== customerId.value || !found || !first) return;
    usual.value = found;
    catalog.value = first;
    priceList.value = found.price_list ?? first.price_list;
    status.value = 'ready';
  }

  /** The catalog of a category or a search, from its first page; with `more`, the next page after the rows shown. */
  async function find(next: CatalogQuery, more = false): Promise<void> {
    const customer = customerId.value;
    const shown = catalog.value;
    if (!more) query.value = next;
    const asked = query.value;
    if (!customer || (more && !shown)) return;
    const found = await page(customer, more && shown ? shown.rows.length : 0);
    // Only the answer to the last list asked for counts: one asked before it and arriving later would show another list.
    if (!found || customer !== customerId.value || asked !== query.value) return;
    priceList.value ??= found.price_list;
    catalog.value = more && shown ? { ...found, rows: [...shown.rows, ...found.rows] } : found;
  }

  watch(customerId, () => void load(), { immediate: true });

  const hasMore = computed(() => !!catalog.value && catalog.value.rows.length < catalog.value.total);

  return { usual, catalog, status, error, query, priceList, hasMore, find, more: () => find(query.value, true), retry: () => load(query.value) };
}

export type Products = ReturnType<typeof useProducts>;
