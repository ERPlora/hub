import { ref } from 'vue';

import type { CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';

/** The customer of a form. She is chosen in a window of her search, where no field of the form is typed in: choosing
 *  another one takes her refusal away, as `changed` (`useGroupChange`) says it on her group. */
export function useCustomerChoice(changed: () => void) {
  const customer = ref<CustomerSnapshot | null>(null);
  function chooseCustomer(chosen: CustomerSnapshot | null): void {
    customer.value = chosen;
    changed();
  }
  return { customer, chooseCustomer };
}
