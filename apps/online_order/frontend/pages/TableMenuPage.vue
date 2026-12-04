<script setup lang="ts">
// The table's page a customer opens without a session by scanning its QR, at `/p/<slug>/order/<code>`, whose HTML
// base's public door serves: the table's menu, its calls and its prices through that door, and at its top the table's
// check to pay by card. Without a code (`/p/<slug>/order`), the same page orders ahead for pickup.
import { useLiveClient } from '@erplora/ui/sdk';
import { useRoute } from 'vue-router';

import { openPublicDoor } from '../../../../base/frontend/lib/public-door';
import TableCheck from '../components/TableCheck.vue';
import TableMenu from '../components/TableMenu.vue';

const route = useRoute();
const code = route.params.code ? String(route.params.code) : undefined;
const door = openPublicDoor(useLiveClient().config, {
  slug: String(route.params.slug),
  operations: [
    'online_order.public.menu',
    'online_order.public.options',
    'online_order.public.send',
    'online_order.public.orders',
    'online_order.public.check',
    'online_order.public.pay',
    'online_order.public.payment',
  ],
});
</script>

<template>
  <TableMenu
    :api="door.api"
    :money="door.money.value"
    :code="code"
  >
    <template
      v-if="code"
      #check="{ orders }"
    >
      <TableCheck
        :api="door.api"
        :money="door.money.value"
        :code="code"
        :orders="orders"
      />
    </template>
  </TableMenu>
</template>
