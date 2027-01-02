<script setup lang="ts">
// The pre-bill as the till holds it: PrebillModal values the check while it is in the page, so it is out while closed
// or with no check, and in from its opening until Ionic has closed it.
import { useWindowMount } from '../../../../../base/frontend/lib/window-mount';
import type { OrderOut } from '../../../../../frontend/generated/operation-types/sale';
import PrebillModal from './PrebillModal.vue';

defineProps<{ order: OrderOut | null; customerName: string | null }>();
const open = defineModel<boolean>('open', { default: false });
const { mounted, dismissed } = useWindowMount(open);
</script>

<template>
  <PrebillModal
    v-if="mounted && order"
    v-model:open="open"
    :order="order"
    :customer-name="customerName"
    @did-dismiss="dismissed"
  />
</template>
