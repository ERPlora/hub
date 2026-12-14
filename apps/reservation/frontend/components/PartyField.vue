<script setup lang="ts">
// «Party» of a reservation (RESERVATION-F06, F08) and of a waitlist entry (RESERVATION-F14): how many people come, a
// whole number from 1 in an outlined md box, with its window's refusal under it. The host's hook, its name in the form
// (`name="party_size"`, hub#888) and `disabled` fall through to the field.
import { DecimalInput } from '@erplora/ui/components';

defineProps<{ errorText?: string }>();
/** What is typed, as text: the host reads it as the number it sends. */
const party = defineModel<string>({ required: true });
</script>

<template>
  <DecimalInput
    whole
    :model-value="party"
    :label="$t('reservation.form.party')"
    :error-text="errorText"
    @update:model-value="party = $event"
  />
</template>
