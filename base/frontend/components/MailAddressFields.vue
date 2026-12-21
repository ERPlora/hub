<script setup lang="ts">
// «Send from» and «To» of a letter of the business. From ERPlora's address (an empty `from`) it only goes to the
// business's people: an address typed freely would let anyone send as ERPlora to strangers.
import { IonInput, IonSelect, IonSelectOption, IonTextarea } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { addressList, fieldError } from '../lib/addresses';
import { useBaseI18n } from '../lib/i18n';
import type { MailRecipient } from '../operations/people';
import MailRecipientSelect from './MailRecipientSelect.vue';

const props = withDefaults(
  defineProps<{
    senders: string[];
    /** null while the server has not said them yet. */
    recipients: MailRecipient[] | null;
    testid: string;
    addressLabel: string;
    toName?: string;
    multiple?: boolean;
    helperText?: string;
    /** The form's refusals by field, as the server names them. */
    errors?: Readonly<Record<string, string>>;
    disabled?: boolean;
  }>(),
  { toName: 'to', multiple: false, helperText: '', errors: () => ({}), disabled: false },
);

const from = defineModel<string>('from', { required: true });
const to = defineModel<string | string[]>('to', { required: true });

const { t } = useBaseI18n();
// Someone else may have chosen an address this reader cannot send from: it is still shown.
const offered = computed(() => (from.value && !props.senders.includes(from.value) ? [...props.senders, from.value] : props.senders));
const single = computed(() => (Array.isArray(to.value) ? to.value.join(', ') : to.value));
// Keeps what is written, which the list given back would lose (a comma just typed).
const typed = shallowRef('');

watch(
  to,
  (now) => {
    const list = Array.isArray(now) ? now : [];
    if (addressList(typed.value).join() !== list.join()) typed.value = list.join(', ');
  },
  { immediate: true },
);

function write(value: unknown): void {
  const text = String(value ?? '');
  if (!props.multiple) {
    to.value = text;
    return;
  }
  typed.value = text;
  to.value = addressList(text);
}

const fromError = computed(() => fieldError(props.errors, 'send_from'));
const toError = computed(() => fieldError(props.errors, props.toName));
const invalid = (error: string) => ({ 'ion-invalid': !!error, 'ion-touched': !!error });
</script>

<template>
  <ion-select
    v-if="offered.length"
    name="send_from"
    :data-testid="`${testid}-from`"
    :label="t('base.mailSender.from')"
    label-placement="floating"
    fill="outline"
    mode="md"
    interface="popover"
    :value="from"
    :disabled="disabled"
    :error-text="fromError"
    :class="invalid(fromError)"
    @ion-change="from = String($event.detail.value ?? '')"
  >
    <ion-select-option value="">
      {{ t('base.mailSender.fromErplora') }}
    </ion-select-option>
    <ion-select-option
      v-for="sender in offered"
      :key="sender"
      :value="sender"
    >
      {{ sender }}
    </ion-select-option>
  </ion-select>
  <ion-textarea
    v-if="from && multiple"
    :data-testid="`${testid}-to`"
    :name="toName"
    inputmode="email"
    autocomplete="off"
    auto-grow
    :rows="1"
    :label="addressLabel"
    :helper-text="helperText"
    label-placement="floating"
    fill="outline"
    mode="md"
    :value="typed"
    :disabled="disabled"
    :error-text="toError"
    :class="invalid(toError)"
    @ion-input="write($event.detail.value)"
  />
  <ion-input
    v-else-if="from"
    :data-testid="`${testid}-to`"
    :name="toName"
    type="email"
    inputmode="email"
    autocomplete="off"
    :label="addressLabel"
    :helper-text="helperText"
    label-placement="floating"
    fill="outline"
    mode="md"
    :maxlength="254"
    :value="single"
    :disabled="disabled"
    :error-text="toError"
    :class="invalid(toError)"
    @ion-input="write($event.detail.value)"
  />
  <MailRecipientSelect
    v-else
    v-model="to"
    :recipients="recipients"
    :label="t('base.mailSender.to')"
    :helper-text="helperText"
    :error-text="toError"
    :multiple="multiple"
    :disabled="disabled"
    :testid="`${testid}-to`"
    :name="toName"
  />
</template>
