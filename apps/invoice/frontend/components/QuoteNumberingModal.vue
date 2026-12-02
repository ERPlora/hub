<script setup lang="ts">
// «Quote numbering» (INVOICE-F32): the prefix and the format of this year's quote numbers as the server keeps them
// (`invoice.quote_numbering.get`, live), written as an invoice series' are, and the number the next quote will carry.
// Save stays grey until something changes; it runs `invoice.quote_numbering.update`, which numbers the quotes made
// from now on, says the next number and closes. A refusal stays in the window, under its field when it is one.
import { FormModal, type FormModalError, InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonInput } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';
import { useT } from '../composables/useT';
import { refusal } from '../lib/refusal';

const open = defineModel<boolean>('open', { required: true });

const t = useT();
const numbering = useLive('invoice.quote_numbering.get', () => ({}));
const command = useCommand('invoice.quote_numbering.update');
/** What the person typed; `null` follows what the server keeps. */
const typedPrefix = shallowRef<string | null>(null);
const typedFormat = shallowRef<string | null>(null);
const prefix = computed(() => typedPrefix.value ?? numbering.data.value?.prefix ?? '');
const format = computed(() => typedFormat.value ?? numbering.data.value?.format ?? '');

watch(
  open,
  (now) => {
    if (!now) return;
    typedPrefix.value = null;
    typedFormat.value = null;
    command.error.value = null;
  },
  { immediate: true },
);

const kept = () => [numbering.data.value?.prefix ?? '', numbering.data.value?.format ?? ''];
const written = () => [prefix.value.trim(), format.value.trim()];
const canDismiss = useUnsavedForm('quote-numbering', written, kept);
const changed = computed(() => JSON.stringify(written()) !== JSON.stringify(kept()));
const ready = computed(() => !!numbering.data.value && changed.value && prefix.value.trim() !== '');
const error = computed<FormModalError | null>(() => {
  const unread = numbering.error.value ? { message: t('invoice.quotes.numbering.loadError') } : null;
  return refusal(command.error.value, t('invoice.quotes.numbering.failed')) ?? unread;
});
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });

async function save(): Promise<void> {
  if (!ready.value || command.pending.value) return;
  let saved;
  try {
    saved = await command.run({ prefix: prefix.value.trim(), format: format.value.trim() });
  } catch {
    return; // The window shows the command's error.
  }
  toastSuccess(t('invoice.quotes.numbering.saved', { number: saved.next_number }));
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="quote-numbering"
    :title="$t('invoice.quotes.numbering.title')"
    :submit-label="$t('invoice.series.form.save')"
    :cancel-label="$t('invoice.cancel')"
    :pending="command.pending.value"
    :error="error"
    :submit-disabled="!ready"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <ion-input
        data-testid="quote-numbering-prefix"
        name="prefix"
        :label="$t('invoice.series.form.prefix')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :maxlength="20"
        :value="prefix"
        :error-text="fieldErrors.prefix"
        :class="invalid(fieldErrors.prefix)"
        @ion-input="typedPrefix = String($event.detail.value ?? '')"
      />
      <ion-input
        data-testid="quote-numbering-format"
        name="format"
        :label="$t('invoice.series.form.format')"
        :helper-text="$t('invoice.series.form.formatHint')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :maxlength="60"
        :value="format"
        :error-text="fieldErrors.format"
        :class="invalid(fieldErrors.format)"
        @ion-input="typedFormat = String($event.detail.value ?? '')"
      />
      <InlineFeedback
        v-if="numbering.data.value"
        tone="info"
        data-testid="quote-numbering-next"
      >
        {{ $t('invoice.series.form.preview') }}: {{ numbering.data.value.next_number }}
      </InlineFeedback>
    </template>
  </FormModal>
</template>
