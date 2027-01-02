<script setup lang="ts">
// The customer card of a conversation: its name, «View card» and «Unlink»; without one, «Link to a card» (Customers'
// own search, in a window) and «Create card». What to do goes up: the conversation runs it and says a refusal.
import { FormModal } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';
import { ref } from 'vue';
import { RouterLink } from 'vue-router';

import CustomerPicker from '../../../customer/frontend/components/CustomerPicker.vue';
import type { ConversationOut, LinkCustomerIn } from '../../../../frontend/generated/operation-types/email_inbox';

defineProps<{ conversation: ConversationOut; busy?: boolean }>();
const emit = defineEmits<{ link: [change: Omit<LinkCustomerIn, 'id' | 'conversation'>] }>();

const choosing = ref(false);

function pick(card: { id: string }): void {
  choosing.value = false;
  emit('link', { customer_id: card.id });
}
</script>

<template>
  <div
    class="ei-card"
    data-testid="email-inbox-customer-link"
  >
    <!-- First: Ionic moves a presented window out of its place, so nothing that changes is mounted before it. -->
    <FormModal
      v-model:open="choosing"
      readonly
      size="md"
      phone-layout="fullscreen"
      testid="email-inbox-customer-picker"
      :title="$t('email_inbox.conversation.linkCard')"
    >
      <CustomerPicker @pick="pick" />
    </FormModal>
    <template v-if="conversation.customer_id">
      <strong data-testid="email-inbox-customer">{{ conversation.customer_name }}</strong>
      <RouterLink
        class="ei-card__link"
        data-testid="email-inbox-view-card"
        :to="`/customer/customers/${conversation.customer_id}`"
      >
        {{ $t('email_inbox.conversation.viewCard') }}
      </RouterLink>
      <ion-button
        size="small"
        fill="clear"
        data-testid="email-inbox-unlink"
        :disabled="busy"
        @click="emit('link', { unlink: true })"
      >
        {{ $t('email_inbox.conversation.unlink') }}
      </ion-button>
    </template>
    <template v-else>
      <span
        class="ei-card__none"
        data-testid="email-inbox-no-customer"
      >{{ $t('email_inbox.conversation.noCustomer') }}</span>
      <ion-button
        size="small"
        fill="outline"
        data-testid="email-inbox-link-card"
        :disabled="busy"
        @click="choosing = true"
      >
        {{ $t('email_inbox.conversation.linkCard') }}
      </ion-button>
      <ion-button
        size="small"
        fill="clear"
        data-testid="email-inbox-create-card"
        :disabled="busy"
        @click="emit('link', { create: true })"
      >
        {{ $t('email_inbox.conversation.createCard') }}
      </ion-button>
    </template>
  </div>
</template>

<style scoped>
.ei-card {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
}
.ei-card strong {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ei-card__none {
  color: var(--ep-text-muted);
  white-space: nowrap;
}
.ei-card__link {
  flex: none;
  color: var(--ion-color-primary);
  font-weight: 600;
  white-space: nowrap;
}
.ei-card ion-button {
  flex: none;
  min-height: var(--ep-touch-min);
  margin: 0;
}
</style>
