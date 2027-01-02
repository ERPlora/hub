<script setup lang="ts">
// Whom a letter from ERPlora's address goes to: one, or several with `multiple`, of the business's people the server
// offers (`base.business_mail.recipients`), never an address typed freely. They forward it. `recipients` is null while
// the server has not said them yet.
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../lib/i18n';

export interface MailRecipient {
  name: string;
  email: string;
}

const props = withDefaults(
  defineProps<{
    recipients: MailRecipient[] | null;
    label: string;
    testid: string;
    name: string;
    multiple?: boolean;
    helperText?: string;
    errorText?: string;
    disabled?: boolean;
  }>(),
  { multiple: false, helperText: '', errorText: '', disabled: false },
);

const chosen = defineModel<string | string[]>({ required: true });

const { t } = useBaseI18n();
const offered = computed(() => props.recipients ?? []);
const nobody = computed(() => props.recipients !== null && props.recipients.length === 0);
const helper = computed(() => (nobody.value ? t('base.mailRecipient.nobody') : props.helperText));
</script>

<template>
  <ion-select
    :data-testid="testid"
    :name="name"
    :label="label"
    label-placement="floating"
    fill="outline"
    mode="md"
    interface="popover"
    :multiple="multiple"
    :disabled="disabled || offered.length === 0"
    :value="chosen"
    :helper-text="helper"
    :error-text="errorText"
    :class="{ 'ion-invalid': !!errorText, 'ion-touched': !!errorText }"
    @ion-change="chosen = $event.detail.value"
  >
    <ion-select-option
      v-for="person in offered"
      :key="person.email"
      :value="person.email"
    >
      {{ person.name }} · {{ person.email }}
    </ion-select-option>
  </ion-select>
</template>
