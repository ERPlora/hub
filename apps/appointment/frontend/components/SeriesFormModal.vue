<script setup lang="ts">
// APPOINTMENT-F12, F14: the repeating appointment's panel. «New repeating appointment»: Customer, Services,
// Professional (only who does them all), Repeats, Day of the week (weekly and fortnightly only), Starts on,
// Time, «Duration (min)» (the services' sum unless typed), «Ends on (optional)» and «Number of appointments
// (optional)»; «Create repeating appointment» creates it and books its window (the page shows what was
// booked and skipped). «Edit repeating appointment»: the change applies from a date on («From») — the
// panel says how many booked appointments it reaches and how many charged ones it leaves alone — and
// «Save from this occurrence on» sends only what changed.
import { type ComboOption, DateField, DecimalInput, FormModal, isoTime, missingOf, serverWhole, TimeField } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { useGroupChange } from '../../../../base/frontend/lib/group-change';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import CustomerSearch from '../../../customer/frontend/components/CustomerSearch.vue';
import { useCustomerChoice } from '../composables/useCustomerChoice';
import { useT } from '../composables/useT';
import { ownTerms, type ServiceFacts } from '../lib/pickers';
import type { Frequency, MaterializeOut, RecurringCreateIn, RecurringOut, RecurringUpdatedOut, RecurringUpdateIn } from '../operations/series';
import SeriesScopeHint from './SeriesScopeHint.vue';
import ServicesField from './ServicesField.vue';
import StaffField from './StaffField.vue';

const FREQUENCIES: readonly Frequency[] = ['daily', 'weekly', 'biweekly', 'monthly'];
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

const props = withDefaults(
  defineProps<{
    series: RecurringOut | null;
    businessToday: string;
    /** Edit: the occurrence the change applies from (today by default). */
    fromDate?: string | null;
    ownStaff?: { id: string; name: string } | null;
  }>(),
  { fromDate: null, ownStaff: null },
);

const emit = defineEmits<{
  outcome: [outcome: MaterializeOut];
  updated: [outcome: RecurringUpdatedOut, change: RecurringUpdateIn];
}>();
const open = defineModel<boolean>('open', { default: false });

const canDismiss = useUnsavedFormOnOpen('series-form', () => ({ customer: customer.value, services: services.value, staff: staff.value, frequency: frequency.value, weekday: weekday.value, startDate: startDate.value, from: from.value, time: time.value, minutes: minutesTouched.value ? minutes.value : openedMinutes.value, endDate: endDate.value, occurrences: occurrences.value }), open);

const t = useT();
const client = useLiveClient();
const facts = new Map<string, ServiceFacts>();

const { customer, chooseCustomer } = useCustomerChoice(useGroupChange('customerGroup'));
const services = ref<ComboOption[]>([]);
const staff = ref<ComboOption | null>(null);
const frequency = ref<Frequency>('weekly');
const weekday = ref<number | null>(null);
const startDate = ref('');
const from = ref('');
const time = ref('');
const minutes = ref('');
const minutesTouched = ref(false);
const openedMinutes = ref('');
const endDate = ref('');
const occurrences = ref('');

const create = useCommand('appointment.recurring.create');
const update = useCommand('appointment.recurring.update');
const pending = computed(() => create.pending.value || update.pending.value);
const error = computed(() => (props.series ? update.error.value : create.error.value));
const editing = computed(() => props.series !== null);
const weekly = computed(() => frequency.value === 'weekly' || frequency.value === 'biweekly');
const serviceIds = computed(() => services.value.map((option) => option.id));

/** A typed count as the server takes it: a whole number, or what was typed for the server to refuse; `null` empty. */
const whole = (value: string): number | null => serverWhole(value) as number | null;

function reset(): void {
  const series = props.series;
  create.error.value = null;
  update.error.value = null;
  minutesTouched.value = false;
  customer.value = null;
  if (series) {
    for (const line of series.services) facts.set(line.service_id, { name: line.name, minutes: 0, price: 0, free: false });
    services.value = series.services.map((line) => ({ id: line.service_id, label: line.name }));
    staff.value = series.staff_id ? { id: series.staff_id, label: series.staff_name } : null;
    frequency.value = series.frequency;
    weekday.value = series.day_of_week;
    startDate.value = series.start_date;
    from.value = props.fromDate ?? (series.start_date > props.businessToday ? series.start_date : props.businessToday);
    time.value = isoTime(series.time);
    minutes.value = String(series.duration_minutes);
    openedMinutes.value = minutes.value;
    endDate.value = series.end_date ?? '';
    occurrences.value = series.max_occurrences ? String(series.max_occurrences) : '';
    return;
  }
  services.value = [];
  staff.value = props.ownStaff ? { id: props.ownStaff.id, label: props.ownStaff.name } : null;
  frequency.value = 'weekly';
  weekday.value = null;
  startDate.value = props.businessToday;
  from.value = '';
  time.value = '';
  minutes.value = '';
  endDate.value = '';
  occurrences.value = '';
  openedMinutes.value = '';
}

watch(
  () => [open.value, props.series?.id] as const,
  ([isOpen]) => {
    if (isOpen) reset();
  },
  { immediate: true },
);

/** Number of the last question for the professional's terms: an older answer is dropped. */
let asked = 0;

// A new series proposes the services' minutes as its professional does them (her own, else the
// catalog's), unless typed: what the server books.
watch(
  () => `${staff.value?.id ?? ''}|${serviceIds.value.join()}`,
  async () => {
    if (minutesTouched.value || editing.value) return;
    const mine = ++asked;
    const catalog = (id: string) => facts.get(id)?.minutes ?? 0;
    let own = new Map<string, { minutes: number }>();
    if (staff.value && serviceIds.value.length) {
      try {
        own = await ownTerms(client, staff.value.id, serviceIds.value);
      } catch {
        // The catalog's stay; the server books her own anyway.
      }
    }
    if (mine !== asked || minutesTouched.value || editing.value) return;
    const sum = serviceIds.value.reduce((acc, id) => acc + (own.get(id)?.minutes ?? catalog(id)), 0);
    minutes.value = sum ? String(sum) : '';
  },
);

function newSeries(): RecurringCreateIn {
  const out: RecurringCreateIn = {
    customer_id: customer.value?.customer_id ?? null,
    services: serviceIds.value.map((id) => ({ service_id: id })),
    staff_id: staff.value?.id ?? null,
    frequency: frequency.value,
    start_date: startDate.value,
    time: isoTime(time.value),
  };
  if (weekly.value && weekday.value !== null) out.day_of_week = weekday.value;
  if (minutesTouched.value && whole(minutes.value)) out.duration_minutes = whole(minutes.value);
  if (endDate.value) out.end_date = endDate.value;
  if (whole(occurrences.value)) out.max_occurrences = whole(occurrences.value);
  return out;
}

function changes(series: RecurringOut): RecurringUpdateIn {
  const out: RecurringUpdateIn = { id: series.id, from_date: from.value || props.businessToday };
  if (frequency.value !== series.frequency) out.frequency = frequency.value;
  if (weekly.value && weekday.value !== series.day_of_week && weekday.value !== null) out.day_of_week = weekday.value;
  if (isoTime(time.value) !== isoTime(series.time)) out.time = isoTime(time.value);
  if (whole(minutes.value) && whole(minutes.value) !== series.duration_minutes) out.duration_minutes = whole(minutes.value);
  if (staff.value && staff.value.id !== series.staff_id) out.staff_id = staff.value.id;
  if (serviceIds.value.join() !== series.services.map((line) => line.service_id).join()) {
    out.services = serviceIds.value.map((id) => ({ service_id: id }));
  }
  if ((endDate.value || null) !== series.end_date) out.end_date = endDate.value || null;
  if ((whole(occurrences.value) ?? null) !== series.max_occurrences && whole(occurrences.value)) {
    out.max_occurrences = whole(occurrences.value);
  }
  return out;
}

async function save(): Promise<void> {
  try {
    if (props.series) {
      const change = changes(props.series);
      emit('updated', await update.run(change), change);
    }
    else emit('outcome', await create.run(newSeries()));
  } catch {
    return; // The panel says why; what was typed stays.
  }
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="series-form"
    :title="editing ? $t('appointment.series.form.titleEdit') : $t('appointment.series.form.titleNew')"
    :submit-label="editing ? $t('appointment.series.form.save') : $t('appointment.series.form.create')"
    :pending="pending"
    :error="error"
    :ranges="[['start_date', 'end_date']]"
    :missing="missingOf({ customer: editing || customer, services: editing || services.length > 0, staff: editing || staff, start_date: editing || startDate, time })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        class="series-form"
      >
        <p
          v-if="series"
          class="series-form__who"
        >
          {{ series.customer_name || $t('appointment.list.erasedCustomer') }}
        </p>
        <FieldGroup
          v-else
          ref="customerGroup"
          name="customer"
        >
          <span class="series-form__label">{{ $t('appointment.form.customer') }}</span>
          <CustomerSearch
            :model-value="customer"
            @update:model-value="chooseCustomer"
          />
          <small
            v-if="fieldErrors.customer"
            class="series-form__error"
          >{{ fieldErrors.customer }}</small>
        </FieldGroup>
        <ServicesField
          v-model="services"
          :facts="facts"
          testid="series-form"
          name="services"
          :error-text="fieldErrors.services"
        />
        <StaffField
          v-model="staff"
          :service-ids="serviceIds"
          testid="series-form"
          name="staff"
          :error-text="fieldErrors.staff"
          :own="!!ownStaff"
        />
        <DateField
          v-if="series"
          v-model="from"
          testid="series-form-from_date"
          :label="$t('appointment.series.form.fromDate')"
          name="from_date"
          :error-text="fieldErrors.from_date"
        />
        <SeriesScopeHint
          v-if="series"
          :series-id="series.id"
          :from-date="from || businessToday"
        />
        <div class="series-form__grid">
          <ion-select
            class="series-form__repeat"
            data-testid="series-form-frequency"
            :value="frequency"
            :label="$t('appointment.series.form.frequency')"
            label-placement="floating"
            fill="outline"
            mode="md"
            interface="popover"
            @ion-change="frequency = $event.detail.value as Frequency"
          >
            <ion-select-option
              v-for="option in FREQUENCIES"
              :key="option"
              :value="option"
            >
              {{ t(`appointment.series.frequency.${option}`) }}
            </ion-select-option>
          </ion-select>
          <ion-select
            v-if="weekly"
            class="series-form__repeat"
            data-testid="series-form-weekday"
            :value="weekday"
            :label="$t('appointment.series.form.weekday')"
            label-placement="floating"
            fill="outline"
            mode="md"
            interface="popover"
            @ion-change="weekday = Number($event.detail.value)"
          >
            <ion-select-option
              v-for="day in WEEKDAYS"
              :key="day"
              :value="day"
            >
              {{ t(`appointment.weekday.${day}`) }}
            </ion-select-option>
          </ion-select>
          <DateField
            v-if="!series"
            v-model="startDate"
            testid="series-form-start_date"
            :label="$t('appointment.series.form.startDate')"
            required
            name="start_date"
            :error-text="fieldErrors.start_date"
          />
          <TimeField
            v-model="time"
            testid="series-form-time"
            :label="$t('appointment.series.form.time')"
            required
            name="time"
            :error-text="fieldErrors.time"
          />
          <DecimalInput
            whole
            testid="series-form-minutes"
            :model-value="minutes"
            :label="$t('appointment.series.form.minutes')"
            name="duration_minutes"
            :error-text="fieldErrors.duration_minutes"
            @update:model-value="(minutes = $event), (minutesTouched = true)"
          />
          <DateField
            v-model="endDate"
            testid="series-form-end_date"
            :label="$t('appointment.series.form.endDate')"
            name="end_date"
            :error-text="fieldErrors.end_date"
          />
          <DecimalInput
            whole
            testid="series-form-max_occurrences"
            class="series-form__wide"
            :model-value="occurrences"
            :label="$t('appointment.series.form.occurrences')"
            name="max_occurrences"
            :error-text="fieldErrors.max_occurrences"
            @update:model-value="occurrences = $event"
          />
        </div>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.series-form {
  display: grid;
  gap: 14px;
}
.series-form__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
/* Its label is the longest of the form: on a row of its own it is never cut. */
.series-form__wide {
  grid-column: 1 / -1;
}
/* On a phone, half a row leaves «Day of the week» no room before the select's arrow. */
@media (max-width: 575px) {
  .series-form__repeat {
    grid-column: 1 / -1;
  }
}
.series-form__label {
  display: block;
  font-size: 0.85rem;
  color: var(--ion-color-medium, #6b7280);
  margin-bottom: 4px;
}
.series-form__error {
  color: var(--ion-color-danger, #c5000f);
}
.series-form__who {
  margin: 0;
  font-weight: 600;
}
</style>
