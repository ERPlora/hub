// What a customer can order (SALES_ORDER-F02, F03): what they usually order, with their last order, and the catalog by
// category or search, both priced for them by the server. They are read once when the customer is chosen, not
// followed live: prices are read again with the next customer, a category or a search.
import { ApiError, useLiveClient } from '@erplora/ui/sdk';
import { computed, type Ref, ref, shallowRef, watch } from 'vue';

import type { CatalogIn, CatalogOut, UsualOut } from '../operations';

const PAGE = 100;

export interface CatalogQuery {
  category?: string;
  search?: string;
}

export function useProducts(customerId: Ref<string | null>) {
  const client = useLiveClient();
  const usual = shallowRef<UsualOut | null>(null);
  const catalog = shallowRef<CatalogOut | null>(null);
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const error = shallowRef<ApiError | null>(null);
  const query = ref<CatalogQuery>({});

  function catalogInput(customer: string, offset: number): CatalogIn {
    const { category, search } = query.value;
    return { customer_id: customer, ...(category ? { category_id: category } : {}), ...(search ? { search } : {}), limit: PAGE, offset };
  }

  async function read<T>(reading: () => Promise<T>): Promise<T | null> {
    try {
      return await reading();
    } catch (failure) {
      error.value = failure instanceof ApiError ? failure : new ApiError(0, 'client_error', String(failure));
      status.value = 'error';
      return null;
    }
  }

  async function load(): Promise<void> {
    const customer = customerId.value;
    usual.value = null;
    catalog.value = null;
    if (!customer) {
      status.value = 'idle';
      return;
    }
    status.value = 'loading';
    error.value = null;
    const found = await read(() => client.api.call('sales_order.order.usual', { customer_id: customer }));
    const page = found && (await read(() => client.api.call('sales_order.order.catalog', catalogInput(customer, 0))));
    if (customer !== customerId.value || !found || !page) return;
    usual.value = found;
    catalog.value = page;
    status.value = 'ready';
  }

  /** The catalog of a category or a search, from its first page. */
  async function find(next: CatalogQuery): Promise<void> {
    const customer = customerId.value;
    query.value = next;
    if (!customer) return;
    const page = await read(() => client.api.call('sales_order.order.catalog', catalogInput(customer, 0)));
    if (page && customer === customerId.value) catalog.value = page;
  }

  /** The next page of the catalog, after the rows shown. */
  async function more(): Promise<void> {
    const customer = customerId.value;
    const shown = catalog.value;
    if (!customer || !shown) return;
    const page = await read(() => client.api.call('sales_order.order.catalog', catalogInput(customer, shown.rows.length)));
    if (page && customer === customerId.value) catalog.value = { ...page, rows: [...shown.rows, ...page.rows] };
  }

  watch(customerId, () => void load(), { immediate: true });

  const priceList = computed(() => usual.value?.price_list ?? catalog.value?.price_list ?? null);
  const hasMore = computed(() => !!catalog.value && catalog.value.rows.length < catalog.value.total);

  return { usual, catalog, status, error, query, priceList, hasMore, find, more, retry: load };
}

export type Products = ReturnType<typeof useProducts>;
