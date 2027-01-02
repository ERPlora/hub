<script setup lang="ts">
// «New printer» / «Edit printer» (PRINTING-F03, F04, F05; the old «Add printer by IP», widened to every
// connection the app reaches): «Name», «Connection» (Network, USB, Bluetooth, System printer (A4)), its
// address — «IP address or name» and «Port» (9100) for a network one, «Bluetooth MAC», «USB queue name»,
// none for the system printer —, «Paper width» (80 or 58 mm: the app fits each line to it), «Automatic cut»,
// «Role» (the system printer prints receipts and A4 documents only), «Active» and, folded, «Advanced»: the print
// profile and the lettered test (none of them for the system printer). «Save» adds it or saves it and says so; a
// refusal is said at its field in the server's words (an address no printer can have, a taken name) until the person
// changes that field.
import { DecimalInput, FormModal, type FormModalError, serverWhole } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonInput, IonItem, IonLabel, IonSelect, IonSelectOption, IonToggle } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import { useT } from '../composables/useT';
import type { PrinterDraft } from '../lib/discovery';
import { refusal } from '../lib/refusal';
import type { PrinterOut } from '../../../../frontend/generated/operation-types/printing';
import type { PrinterProfile } from './PrinterAdvanced.vue';
import PrinterAdvanced from './PrinterAdvanced.vue';
import PrintingNameField from './PrintingNameField.vue';

// `draft`: a printer «Search printers» found (PRINTING-F02), for a new one: its name, connection, address
// and paper come filled in; the person still checks them and gives it a role.
const props = withDefaults(defineProps<{ printer: PrinterOut | null; draft?: PrinterDraft | null }>(), { draft: null });

const open = defineModel<boolean>('open', { required: true });

const KINDS: readonly PrinterOut['kind'][] = ['network', 'usb', 'bluetooth', 'system'];
const USAGES: readonly PrinterOut['usage'][] = ['receipt', 'kitchen', 'bar', 'label'];
const PAPERS: readonly PrinterOut['paper_width'][] = [80, 58];
const DEFAULT_PORT = '9100';
/** What a printer prints with out of the box: every letter comes out as an image. */
const AS_IMAGE: PrinterProfile = { print_mode: 'graphic', graphic_command: 'raster', encoding: 'cp858', code_table: 19 };
const PROFILE_FIELDS: readonly (keyof PrinterProfile)[] = ['print_mode', 'graphic_command', 'encoding', 'code_table'];
const profileOf = (p: PrinterOut): PrinterProfile => ({
  print_mode: p.print_mode,
  graphic_command: p.graphic_command,
  encoding: p.encoding,
  code_table: p.code_table,
});
const ADDRESS_LABEL: Record<Exclude<PrinterOut['kind'], 'system'>, string> = {
  network: 'printing.modal.host',
  bluetooth: 'printing.modal.mac',
  usb: 'printing.modal.queue',
};

const t = useT();
const create = useCommand('printing.printer.create');
const update = useCommand('printing.printer.update');

const name = shallowRef('');
const kind = shallowRef<PrinterOut['kind']>('network');
const address = shallowRef('');
const port = shallowRef(DEFAULT_PORT);
const paper = shallowRef<PrinterOut['paper_width']>(80);
const usage = shallowRef<PrinterOut['usage']>('receipt');
const active = shallowRef(true);
const autoCut = shallowRef(true);
const profile = shallowRef<PrinterProfile>(AS_IMAGE);
/** The profile as the server has it: what the window opened with, or the line the lettered test chose. */
const savedProfile = shallowRef<PrinterProfile>(AS_IMAGE);
const missing = shallowRef(false);

watch(
  open,
  (now) => {
    if (!now) return;
    const p = props.printer ?? props.draft;
    name.value = p?.name ?? '';
    kind.value = p?.kind ?? 'network';
    address.value = p?.address ?? '';
    port.value = p?.port != null ? String(p.port) : DEFAULT_PORT;
    paper.value = p?.paper_width ?? 80;
    usage.value = props.printer?.usage ?? 'receipt';
    active.value = props.printer?.is_active ?? true;
    autoCut.value = props.printer?.auto_cut ?? true;
    profile.value = savedProfile.value = props.printer ? profileOf(props.printer) : AS_IMAGE;
    missing.value = false;
    create.error.value = null;
    update.error.value = null;
  },
  { immediate: true },
);
watch(name, () => {
  missing.value = false;
});

const isSystem = computed(() => kind.value === 'system');
const isNetwork = computed(() => kind.value === 'network');
// The computer's own printer prints A4 pages: the receipt role only (the server says so too).
watch(isSystem, (system) => {
  if (system) usage.value = 'receipt';
});

const pending = computed(() => create.pending.value || update.pending.value);
const error = computed<FormModalError | null>(() => refusal(create.error.value ?? update.error.value, t('printing.modal.failed')));
const nameError = (fieldErrors: Readonly<Record<string, string>>): string | undefined =>
  missing.value ? t('printing.modal.required') : fieldErrors.name;

function body() {
  return {
    name: name.value.trim(),
    kind: kind.value,
    address: isSystem.value ? '' : address.value.trim(),
    // A whole number, or what is typed («91,5») for the server to refuse at the field.
    port: isNetwork.value ? (serverWhole(port.value) as number | null) : null,
    paper_width: paper.value,
    usage: usage.value,
    is_active: active.value,
    auto_cut: autoCut.value,
    ...profile.value,
  };
}

/** The lettered test saved a line: it is the printer's profile now, not a change of the window. */
function chosen(printer: PrinterOut): void {
  profile.value = savedProfile.value = profileOf(printer);
}
const profileChanged = computed(() => PROFILE_FIELDS.some((field) => profile.value[field] !== savedProfile.value[field]));

async function confirm(): Promise<void> {
  missing.value = !name.value.trim();
  if (missing.value) return;
  try {
    if (props.printer) await update.run({ printer_id: props.printer.id, ...body() });
    else await create.run(body());
  } catch {
    return; // The window shows the refusal.
  }
  toastSuccess(t(props.printer ? 'printing.modal.saved' : 'printing.modal.created'));
  open.value = false;
}

const canDismiss = useUnsavedFormOnOpen(
  'printing-printer',
  () => ({
    name: name.value,
    kind: kind.value,
    address: address.value,
    port: port.value,
    paper: paper.value,
    usage: usage.value,
    active: active.value,
    autoCut: autoCut.value,
    profile: profileChanged.value ? profile.value : null,
  }),
  open,
);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="printing-printer"
    :title="printer ? $t('printing.modal.edit') : $t('printing.modal.create')"
    :submit-label="$t('printing.modal.save')"
    :cancel-label="$t('printing.modal.cancel')"
    :pending="pending"
    :error="error"
    @submit="confirm"
  >
    <template #default="{ fieldErrors }">
      <div class="printing-printer">
        <PrintingNameField
          v-model="name"
          data-testid="printing-printer-name"
          name="name"
          :label="$t('printing.modal.name')"
          :error-text="nameError(fieldErrors)"
        />
        <ion-select
          data-testid="printing-printer-kind"
          :label="$t('printing.modal.kind')"
          label-placement="stacked"
          fill="outline"
          mode="md"
          interface="popover"
          :value="kind"
          @ion-change="kind = $event.detail.value as PrinterOut['kind']"
        >
          <ion-select-option
            v-for="option in KINDS"
            :key="option"
            :value="option"
          >
            {{ $t(`printing.kind.${option}`) }}
          </ion-select-option>
        </ion-select>
        <p
          v-if="isSystem"
          class="printing-printer__hint"
          data-testid="printing-printer-system-hint"
        >
          {{ $t('printing.modal.systemHint') }}
        </p>
        <div
          v-else
          class="printing-printer__address"
        >
          <ion-input
            data-testid="printing-printer-address"
            name="address"
            :label="t(ADDRESS_LABEL[kind as Exclude<PrinterOut['kind'], 'system'>])"
            label-placement="stacked"
            fill="outline"
            mode="md"
            :maxlength="255"
            :value="address"
            :helper-text="isNetwork ? $t('printing.modal.ipHint') : undefined"
            :error-text="fieldErrors.address"
            :class="{ 'ion-invalid': !!fieldErrors.address, 'ion-touched': !!fieldErrors.address }"
            @ion-input="address = String($event.detail.value ?? '')"
          />
          <DecimalInput
            v-if="isNetwork"
            whole
            testid="printing-printer-port"
            name="port"
            class="printing-printer__port"
            :label="$t('printing.modal.port')"
            :model-value="port"
            :error-text="fieldErrors.port"
            @update:model-value="port = $event"
          />
        </div>
        <ion-select
          v-if="!isSystem"
          data-testid="printing-printer-paper"
          :label="$t('printing.modal.paper')"
          label-placement="stacked"
          fill="outline"
          mode="md"
          interface="popover"
          :value="paper"
          @ion-change="paper = Number($event.detail.value) as PrinterOut['paper_width']"
        >
          <ion-select-option
            v-for="option in PAPERS"
            :key="option"
            :value="option"
          >
            {{ $t('printing.printers.paper', { n: option }) }}
          </ion-select-option>
        </ion-select>
        <p
          v-if="!isSystem"
          class="printing-printer__hint"
          data-testid="printing-printer-paper-hint"
        >
          {{ $t('printing.modal.paperHint') }}
        </p>
        <ion-item
          v-if="!isSystem"
          lines="none"
        >
          <ion-label>{{ $t('printing.modal.autoCut') }}</ion-label>
          <ion-toggle
            slot="end"
            data-testid="printing-printer-auto-cut"
            :checked="autoCut"
            :aria-label="$t('printing.modal.autoCut')"
            @ion-change="autoCut = !!$event.detail.checked"
          />
        </ion-item>
        <ion-select
          data-testid="printing-printer-usage"
          name="usage"
          :label="$t('printing.modal.usage')"
          label-placement="stacked"
          fill="outline"
          mode="md"
          interface="popover"
          :value="usage"
          :disabled="isSystem"
          :error-text="fieldErrors.usage"
          :class="{ 'ion-invalid': !!fieldErrors.usage, 'ion-touched': !!fieldErrors.usage }"
          @ion-change="usage = $event.detail.value as PrinterOut['usage']"
        >
          <ion-select-option
            v-for="option in USAGES"
            :key="option"
            :value="option"
          >
            {{ $t(`printing.usage.${option}`) }}
          </ion-select-option>
        </ion-select>
        <ion-item lines="none">
          <ion-label>{{ $t('printing.modal.active') }}</ion-label>
          <ion-toggle
            slot="end"
            data-testid="printing-printer-active"
            :checked="active"
            :aria-label="$t('printing.modal.active')"
            @ion-change="active = !!$event.detail.checked"
          />
        </ion-item>
        <PrinterAdvanced
          v-if="!isSystem"
          v-model:profile="profile"
          :printer="printer"
          :field-errors="fieldErrors"
          @chosen="chosen"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.printing-printer {
  display: grid;
  gap: 12px;
  /* Measured by its own width: «Interface size» zooms the page, which a rule by the screen's width does not see. */
  container-type: inline-size;
}
.printing-printer__address {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
}
.printing-printer__port {
  width: 7rem;
}
/* Narrower, the address keeps less room than its label beside the port: the port goes under it. */
@container (width < 20rem) {
  .printing-printer__address {
    grid-template-columns: minmax(0, 1fr);
  }
}
.printing-printer__hint {
  margin: 0;
  font-size: 0.875rem;
  color: var(--ion-color-medium-shade, var(--ion-color-medium));
}
</style>
