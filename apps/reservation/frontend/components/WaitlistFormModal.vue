<script setup lang="ts">
// RESERVATION-F14: «Add guest» puts somebody on the waitlist — the Customer (Customers' own search) or the
// guest's Name and, if given, Phone (the server links the card with that phone, or makes one), the Date
// (the day the list is on), the preferred Time, the Party and notes. No contact is required (market, duda
// 7). A refusal goes on top, a bad field under it, and what was typed stays. When the answer is lost, the dialog says
// so, and adding again is the same attempt, which puts nobody on the list twice.
import { DateField, FormModal, isoTime, missingOf, serverWhole, TimeField } from '@erplora/ui/components';
import { IonInput, IonTextarea } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import CustomerSearch, { type CustomerSnapshot, personName } from '../../../customer/frontend/components/CustomerSearch.vue';
import { useT } from '../composables/useT';
import type { WaitlistOut } from '../../../../frontend/generated/operation-types/reservation';
import PartyField from './PartyField.vue';

const props = defineProps<{ day: string }>();
const emit = defineEmits<{ saved: [entry: WaitlistOut] }>();
const open = defineModel<boolean>('open', { default: false });

const canDismiss = useUnsavedFormOnOpen('reservation-waitlist-form', () => ({ customer: customer.value, name: name.value, phone: phone.value, date: date.value, time: time.value, party: party.value, notes: notes.value }), open);

const t = useT();
const create = useAttemptedWrite('reservation.waitlist.create', 'reservation-waitlist', () => t('reservation.waitlist.form.unknown'));
const customer = ref<CustomerSnapshot | null>(null);
const name = ref('');
const phone = ref('');
const date = ref('');
const time = ref('');
const party = ref('2');
const notes = ref('');

/** The party as the server takes it: a whole number, or what was typed for it to refuse. */
const partySize = computed(() => serverWhole(party.value) as number | null);

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    customer.value = null;
    name.value = '';
    phone.value = '';
    date.value = props.day;
    time.value = '';
    party.value = '2';
    notes.value = '';
    create.start();
  },
  { immediate: true },
);

watch(customer, (picked) => {
  if (picked) name.value = personName(picked);
});

async function save(): Promise<void> {
  try {
    const saved = await create.run({
      ...(customer.value ? { customer_id: customer.value.customer_id } : {}),
      guest_name: name.value.trim(),
      guest_phone: phone.value.trim(),
      date: date.value,
      preferred_time: isoTime(time.value),
      party_size: partySize.value ?? 0,
      notes: notes.value,
    });
    emit('saved', saved);
    open.value = false;
  } catch {
    // The dialog paints the error; what was typed stays.
  }
}

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="reservation-waitlist-form"
    :title="$t('reservation.waitlist.form.title')"
    :submit-label="$t('reservation.waitlist.form.submit')"
    :pending="create.pending.value"
    :error="create.error.value"
    :missing="missingOf({ guest_name: !!customer || name, date, preferred_time: time, party_size: partySize })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        class="reservation-waitlist-form"
      >
        <div class="reservation-waitlist-form__customer">
          <span class="reservation-waitlist-form__label">{{ $t('reservation.form.customer') }}</span>
          <CustomerSearch v-model="customer" />
        </div>
        <ion-input
          data-testid="reservation-waitlist-form-guest_name"
          name="guest_name"
          :value="name"
          :label="$t('reservation.form.name')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="200"
          :error-text="fieldErrors.guest_name"
          :class="invalid(fieldErrors.guest_name)"
          @ion-input="name = text($event.detail.value)"
        />
        <ion-input
          data-testid="reservation-waitlist-form-guest_phone"
          name="guest_phone"
          type="tel"
          :value="phone"
          :label="$t('reservation.form.phone')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="60"
          :error-text="fieldErrors.guest_phone"
          :class="invalid(fieldErrors.guest_phone)"
          @ion-input="phone = text($event.detail.value)"
        />
        <div class="reservation-waitlist-form__when">
          <DateField
            v-model="date"
            testid="reservation-waitlist-form-date"
            name="date"
            :label="$t('reservation.form.date')"
            required
            :error-text="fieldErrors.date"
          />
          <TimeField
            v-model="time"
            testid="reservation-waitlist-form-preferred_time"
            name="preferred_time"
            :label="$t('reservation.form.time')"
            required
            :error-text="fieldErrors.preferred_time"
          />
          <PartyField
            v-model="party"
            data-testid="reservation-waitlist-form-party_size"
            name="party_size"
            :error-text="fieldErrors.party_size"
          />
        </div>
        <ion-textarea
          data-testid="reservation-waitlist-form-notes"
          :value="notes"
          :label="$t('reservation.form.notes')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :auto-grow="true"
          :maxlength="2000"
          @ion-input="notes = text($event.detail.value)"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.reservation-waitlist-form {
  display: grid;
  gap: 14px;
  container-type: inline-size;
}
.reservation-waitlist-form__customer {
  display: grid;
  gap: 6px;
}
.reservation-waitlist-form__label {
  font-size: 0.85rem;
  color: var(--ion-color-medium, #8b897f);
}
.reservation-waitlist-form__when {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 0.7fr);
  gap: 12px;
}
@container (max-width: 22rem) {
  .reservation-waitlist-form__when {
    grid-template-columns: 1fr 1fr;
  }
  .reservation-waitlist-form__when > :first-child {
    grid-column: 1 / -1;
  }
}
</style>
