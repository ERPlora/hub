<script setup lang="ts">
// The fields of an email over the composer's text: «From» (a reply's account and the person, said; the accounts a new
// email may go from, chosen), «To» in chips with the customers that match as suggestions, «Cc» and «Bcc» each behind its
// button unless it already has someone, and «Subject» for a new email.
import { useLiveClient } from '@erplora/ui/sdk';
import { IonButton, IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { ref, watch } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import { noneRefused, type Refused } from '../lib/draftForm';
import type { EmailAccountOut, RecipientOut } from '../../../../frontend/generated/operation-types/email_inbox';
import RecipientChips from './RecipientChips.vue';

withDefaults(
  defineProps<{
    testid: string;
    /** A reply's account and the person, as said; without it, a new email chooses among ``accounts``. */
    from?: string;
    accounts?: readonly EmailAccountOut[];
    disabled?: boolean;
    /** Whom it goes to, said without the address, to whoever may not see the customers' addresses. */
    hiddenTo?: string;
    refused?: Refused;
  }>(),
  { from: undefined, accounts: () => [], disabled: false, hiddenTo: undefined, refused: noneRefused },
);
const to = defineModel<RecipientOut[]>('to', { required: true });
const cc = defineModel<RecipientOut[]>('cc', { required: true });
const bcc = defineModel<RecipientOut[]>('bcc', { required: true });
const subject = defineModel<string>('subject', { required: true });
const account = defineModel<string>('account', { required: true });

/** How many customers are suggested at a time. */
const SUGGESTED = 8;

const t = useT();
const client = useLiveClient();
// Each line opens with its button, and on its own once someone is in it (a reply to all, a draft read back).
const copying = ref(cc.value.length > 0);
const blind = ref(bcc.value.length > 0);
watch(cc, (now) => now.length > 0 && (copying.value = true));
watch(bcc, (now) => now.length > 0 && (blind.value = true));

async function suggest(text: string): Promise<RecipientOut[]> {
  const page = await client.api.call('customer.customer.list', { search: text, limit: SUGGESTED });
  return page.rows.filter((row) => !!row.email).map((row) => ({ address: row.email as string, name: row.name }));
}
</script>

<template>
  <div class="ei-fields">
    <p
      v-if="from"
      class="ei-fields__row ei-fields__from"
      :data-testid="`${testid}-from`"
    >
      <span class="ei-fields__label">{{ t('email_inbox.composer.fromLabel') }}</span>
      <span>{{ from }}</span>
    </p>
    <ion-select
      v-else
      v-model="account"
      class="ei-fields__account"
      mode="md"
      interface="popover"
      label-placement="start"
      :label="t('email_inbox.composer.fromLabel')"
      :disabled="disabled"
      :data-testid="`${testid}-from`"
    >
      <ion-select-option
        v-for="row in accounts"
        :key="row.id"
        :value="row.id"
      >
        {{ row.address }}
      </ion-select-option>
    </ion-select>
    <p
      v-if="hiddenTo"
      class="ei-fields__row ei-fields__from"
      :data-testid="`${testid}-to-hidden`"
    >
      <span class="ei-fields__label">{{ t('email_inbox.composer.toLabel') }}</span>
      <span>{{ hiddenTo }}</span>
    </p>
    <div
      v-else
      class="ei-fields__row"
    >
      <RecipientChips
        v-model="to"
        :label="t('email_inbox.composer.toLabel')"
        :testid="`${testid}-to`"
        :disabled="disabled"
        :suggest="suggest"
        :refused="refused.to"
      />
      <ion-button
        v-if="!copying && !disabled"
        fill="clear"
        size="small"
        :data-testid="`${testid}-cc-toggle`"
        @click="copying = true"
      >
        {{ t('email_inbox.composer.cc') }}
      </ion-button>
      <ion-button
        v-if="!blind && !disabled"
        fill="clear"
        size="small"
        :data-testid="`${testid}-bcc-toggle`"
        @click="blind = true"
      >
        {{ t('email_inbox.composer.bcc') }}
      </ion-button>
    </div>
    <div
      v-if="copying && !hiddenTo"
      class="ei-fields__row"
      :data-testid="`${testid}-cc`"
    >
      <RecipientChips
        v-model="cc"
        :label="t('email_inbox.composer.cc')"
        :testid="`${testid}-cc-chips`"
        :disabled="disabled"
        :suggest="suggest"
        :refused="refused.cc"
      />
    </div>
    <div
      v-if="blind && !hiddenTo"
      class="ei-fields__row"
      :data-testid="`${testid}-bcc`"
    >
      <RecipientChips
        v-model="bcc"
        :label="t('email_inbox.composer.bcc')"
        :testid="`${testid}-bcc-chips`"
        :disabled="disabled"
        :suggest="suggest"
        :refused="refused.bcc"
      />
    </div>
    <ion-input
      v-if="!from"
      v-model="subject"
      class="ei-fields__subject"
      mode="md"
      label-placement="start"
      :label="t('email_inbox.compose.subject')"
      :disabled="disabled"
      :data-testid="`${testid}-subject`"
    />
  </div>
</template>

<style scoped>
.ei-fields {
  display: flex;
  flex-direction: column;
}
.ei-fields > * + * {
  border-top: 1px solid var(--ep-border);
}
.ei-fields__row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: var(--ep-touch-min);
  margin: 0;
  padding: 2px 10px 2px 14px;
}
.ei-fields__from > :last-child {
  min-width: 0;
}
.ei-fields__from {
  font-size: 0.875rem;
}
.ei-fields__label {
  flex: none;
  min-width: 3rem;
  color: var(--ep-text-muted);
}
.ei-fields__account,
.ei-fields__subject {
  --padding-start: 14px;
  --padding-end: 10px;
  min-height: var(--ep-touch-min);
  font-size: 0.875rem;
}
</style>
