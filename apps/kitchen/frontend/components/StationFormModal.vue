<script setup lang="ts">
// A station's dialog (WORKBOOK «Pantallas · Estaciones»; KITCHEN-F01, F02, F04): Name («e.g. Grill»), Colour (the
// chip of the display), Destination (screen and paper, screen only, paper only), Printer function (Kitchen,
// Bar), Printer (the printer of its function, or one of the business's printers, read from Printing as it opens), the
// categories and single products it receives (Inventory's catalogue, read as it opens) and Active. «Create station»;
// editing, «Save» with only what changed. The station is saved first and then what it receives, so a station switched
// off in the same window refuses what is new. A refusal shows in the dialog and what was typed stays; one of what a
// new station receives leaves the window editing the station just created.
import { FormModal, missingOf } from '@erplora/ui/components';
import { ApiError, useCommand, useLiveClient } from '@erplora/ui/sdk';
import { IonInput, IonSelect, IonSelectOption, IonToggle } from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';

import { useUnsavedChanges } from '../../../../base/frontend/lib/unsaved-changes';

import { useStationRouting } from '../composables/useStationRouting';
import { useT } from '../composables/useT';
import type { StationOut, StationPatchIn } from '../../../../frontend/generated/operation-types/kitchen';
import StationRoutingFields from './StationRoutingFields.vue';

const props = defineProps<{
  /** The station being edited; `null` = «Add station». */
  station: StationOut | null;
}>();

const open = defineModel<boolean>('open', { default: false });

/** The fields as opened, or as last saved: what is left to lose is what differs from them and what it receives. */
const savedForm = ref('');
const dirty = computed(() => open.value && (JSON.stringify(form.value) !== savedForm.value || routing.edits.value !== null));
const canDismiss = useUnsavedChanges('kitchen-station-form', dirty);
const emit = defineEmits<{ saved: [station: StationOut] }>();

/** The palette of the old module's chips; the first is the factory colour. */
const PALETTE: ReadonlyArray<[string, string]> = [
  ['#F97316', 'orange'],
  ['#E03131', 'red'],
  ['#F59F00', 'amber'],
  ['#2F9E44', 'green'],
  ['#0C8599', 'teal'],
  ['#1971C2', 'blue'],
  ['#7048E8', 'violet'],
  ['#868E96', 'grey'],
];
const DESTINATIONS: readonly StationOut['destination'][] = ['both', 'display', 'printer'];
const USAGES: readonly StationOut['printer_usage'][] = ['kitchen', 'bar'];

interface Form {
  name: string;
  color: string;
  destination: StationOut['destination'];
  printer_usage: StationOut['printer_usage'];
  printer_name: string;
  is_active: boolean;
}

const t = useT();
const client = useLiveClient();
const creation = useCommand('kitchen.station.create');
const update = useCommand('kitchen.station.update');
/** The station the window saves: the one being edited, or the one it has just created. */
const current = ref<StationOut | null>(props.station);
const routing = useStationRouting(() => current.value?.id ?? null);
const pending = computed(() => creation.pending.value || update.pending.value || routing.pending.value);
/** Whether this save already saved the station: a refusal of what it receives then says so. */
const stationSaved = ref(false);
/** What the window refuses itself, before any call: something new for a station switched off. */
const refusal = shallowRef<ApiError | null>(null);
const routingRefusal = computed(() => {
  const refused = routing.error.value;
  if (!refused || !stationSaved.value) return refused;
  return new ApiError(refused.status, refused.code, t('kitchen.stations.form.savedNotReceiving', { reason: refused.message }), refused.fields);
});
const error = computed(() => refusal.value ?? routingRefusal.value ?? (current.value ? update.error.value : creation.error.value));

function fromStation(station: StationOut | null): Form {
  if (!station) return { name: '', color: PALETTE[0][0], destination: 'both', printer_usage: 'kitchen', printer_name: '', is_active: true };
  const { name, color, destination, printer_usage, printer_name, is_active } = station;
  return { name, color, destination, printer_usage, printer_name, is_active };
}

const form = ref<Form>(fromStation(props.station));
/** The business's printers; `null` until read, `'failed'` when they could not be. */
const printers = shallowRef<string[] | 'failed' | null>(null);

async function readPrinters(): Promise<void> {
  printers.value = null;
  try {
    printers.value = (await client.api.call('kitchen.station.printers', {})).names;
  } catch {
    printers.value = 'failed';
  }
}

watch(
  () => [open.value, props.station?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return;
    current.value = props.station;
    form.value = fromStation(props.station);
    savedForm.value = JSON.stringify(form.value);
    refusal.value = null;
    creation.error.value = null;
    update.error.value = null;
    routing.error.value = null;
    void readPrinters();
    void routing.read();
  },
  { immediate: true },
);

const colors = computed(() => {
  const known = PALETTE.map(([hex, name]) => ({ hex, label: t(`kitchen.colors.${name}`) }));
  const current = form.value.color.toUpperCase();
  return known.some((color) => color.hex === current) ? known : [...known, { hex: form.value.color, label: t('kitchen.colors.custom', { hex: form.value.color }) }];
});
/** The printer of its function first, then the business's; the station's own stays offered while Printing lacks it. */
const printerOptions = computed(() => {
  const known = Array.isArray(printers.value) ? printers.value : [];
  const own = props.station?.printer_name ?? '';
  const options = [{ value: '', label: t('kitchen.stations.form.printerOfFunction') }, ...known.map((name) => ({ value: name, label: name }))];
  return !own || known.includes(own) ? options : [...options, { value: own, label: t('kitchen.stations.form.printerMissing', { name: own }) }];
});
const printersHint = computed(() => {
  if (printers.value === 'failed') return t('kitchen.stations.form.printersFailed');
  return printers.value?.length === 0 ? t('kitchen.stations.form.printersNone') : undefined;
});
const title = computed(() => (current.value ? t('kitchen.stations.form.editTitle', { name: current.value.name }) : t('kitchen.stations.form.createTitle')));
const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });

function set<K extends keyof Form>(field: K, value: Form[K]): void {
  form.value = { ...form.value, [field]: value };
}

function patch(station: StationOut): StationPatchIn {
  const out: StationPatchIn = { station_id: station.id };
  const now = { ...form.value, name: form.value.name.trim(), printer_name: form.value.printer_name.trim() };
  for (const key of Object.keys(now) as (keyof Form)[]) {
    if (now[key] !== station[key]) (out as Record<string, unknown>)[key] = now[key];
  }
  return out;
}

const unchanged = (station: StationOut): boolean => Object.keys(patch(station)).length === 1;
const created = () => ({ ...form.value, name: form.value.name.trim(), printer_name: form.value.printer_name.trim() });

/** Creates or changes the station; one whose fields are as they were is left alone when only what it receives changed. */
async function saveStation(station: StationOut | null): Promise<StationOut> {
  if (station && unchanged(station) && routing.changed.value) return station;
  const saved = station ? await update.run(patch(station)) : await creation.run(created());
  stationSaved.value = true;
  return saved;
}

async function save(): Promise<void> {
  stationSaved.value = false;
  routing.error.value = null;
  // The server refuses it too; said here, nothing is saved halfway.
  refusal.value = !form.value.is_active && routing.adds.value ? new ApiError(409, 'kitchen.station_inactive', t('kitchen.stations.form.inactive')) : null;
  if (refusal.value) return;
  let saved: StationOut | null = null;
  try {
    saved = await saveStation(current.value);
    if (routing.changed.value) saved = await routing.save(saved.id);
  } catch {
    // What it receives refused once the station saved: the window starts again from the station as saved. Closed, it
    // closes as it was (Ionic paints it while it leaves).
    if (saved) {
      current.value = saved;
      savedForm.value = JSON.stringify(form.value);
    }
    return; // The dialog paints the error; what was typed stays.
  }
  emit('saved', saved);
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="kitchen-station-form"
    :copy-link="!!station"
    :phone-layout="station ? 'fullscreen' : 'sheet'"
    :title="title"
    :submit-label="current ? t('kitchen.stations.form.save') : t('kitchen.stations.form.create')"
    :pending="pending"
    :error="error"
    :missing="missingOf({ name: form.name })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        class="kitchen-station-form"
      >
        <ion-input
          data-testid="kitchen-station-form-name"
          :value="form.name"
          :label="t('kitchen.stations.form.name')"
          :placeholder="t('kitchen.stations.form.namePlaceholder')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="80"
          name="name"
          :error-text="fieldErrors.name"
          :class="invalid(fieldErrors.name)"
          @ion-input="set('name', text($event.detail.value))"
        />
        <ion-select
          data-testid="kitchen-station-form-color"
          :value="form.color"
          :label="t('kitchen.stations.form.color')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          @ion-change="set('color', text($event.detail.value))"
        >
          <ion-select-option
            v-for="color in colors"
            :key="color.hex"
            :value="color.hex"
          >
            {{ color.label }}
          </ion-select-option>
        </ion-select>
        <ion-select
          data-testid="kitchen-station-form-destination"
          :value="form.destination"
          :label="t('kitchen.stations.form.destination')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          @ion-change="set('destination', $event.detail.value as StationOut['destination'])"
        >
          <ion-select-option
            v-for="value in DESTINATIONS"
            :key="value"
            :value="value"
          >
            {{ t(`kitchen.destination.${value}`) }}
          </ion-select-option>
        </ion-select>
        <ion-select
          data-testid="kitchen-station-form-printer_usage"
          :value="form.printer_usage"
          :label="t('kitchen.stations.form.printerUsage')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          @ion-change="set('printer_usage', $event.detail.value as StationOut['printer_usage'])"
        >
          <ion-select-option
            v-for="value in USAGES"
            :key="value"
            :value="value"
          >
            {{ t(`kitchen.printerUsage.${value}`) }}
          </ion-select-option>
        </ion-select>
        <ion-select
          data-testid="kitchen-station-form-printer_name"
          :value="form.printer_name"
          :label="t('kitchen.stations.form.printerName')"
          :helper-text="printersHint"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          name="printer_name"
          :error-text="fieldErrors.printer_name"
          :class="invalid(fieldErrors.printer_name)"
          @ion-change="set('printer_name', text($event.detail.value))"
        >
          <ion-select-option
            v-for="printer in printerOptions"
            :key="printer.value"
            :value="printer.value"
          >
            {{ printer.label }}
          </ion-select-option>
        </ion-select>
        <StationRoutingFields
          :options="routing.options.value"
          :picked="routing.picked.value"
          :state="routing.state.value"
          :notices="routing.notices.value"
          @pick="routing.pick"
        />
        <ion-toggle
          data-testid="kitchen-station-form-is_active"
          label-placement="end"
          justify="start"
          :checked="form.is_active"
          @ion-change="set('is_active', $event.detail.checked)"
        >
          {{ t('kitchen.stations.form.active') }}
        </ion-toggle>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.kitchen-station-form {
  display: grid;
  gap: 12px;
}
</style>
