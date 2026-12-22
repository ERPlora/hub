// A choice a list makes beside its table's filters (its status, its segment) kept in the address under its own parameter,
// as the table keeps the rest: the first value is the one the list begins with, and leaves the address clean. It goes
// there before the list asks again, so the table writes its page over an address that already says it.
import { useViewQuery } from '@erplora/ui/components';
import type { WritableComputedRef } from 'vue';
import { useRoute } from 'vue-router';

export function useAddressChoice<V extends string>(param: string, values: readonly V[]): WritableComputedRef<V> {
  const route = useRoute();
  return useViewQuery(values, {
    param,
    // Read on every pick: all the address says then stays.
    get keep() {
      return Object.keys(route.query).filter((name) => name !== param);
    },
  }).view;
}
