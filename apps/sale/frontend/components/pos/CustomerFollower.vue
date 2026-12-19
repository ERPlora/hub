<script setup lang="ts">
// The customer of the check on screen (TABLE-F32, CUSTOMER-F19): Customers' `customer.order.customer`, followed live, so
// a customer put on the check or taken off it elsewhere (the floor plan, another device) reaches the till. Renderless:
// the page mounts it only while there is a check and the person may read customers (`useLive` has no «skip»).
import { type OutputOf, useLive } from '@erplora/ui/sdk';
import { watch } from 'vue';

const props = defineProps<{ orderId: string }>();
const emit = defineEmits<{ linked: [answer: OutputOf<'customer.order.customer'>] }>();

const { data } = useLive('customer.order.customer', () => ({ order_id: props.orderId }));

watch(data, (answer) => answer && emit('linked', answer), { immediate: true });
</script>

<template>
  <slot />
</template>
