<script lang="ts">
import type { PrinterOut } from '../operations/printers';

/** How the ERPlora app prints on a printer, as the printer window edits it. */
export type PrinterProfile = Pick<PrinterOut, 'print_mode' | 'graphic_command' | 'encoding' | 'code_table'>;
</script>

<script setup lang="ts">
// «Advanced» of the printer window (PRINTING-F03, F05). Every printer prints as an image out of the box, so its print
// profile is folded away here: when it is needed, the lettered test of a saved printer (to whoever may print) and the
// profile's own fields. A refusal of one of those fields unfolds it, so it is seen.
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useT } from '../composables/useT';
import type { Encoding, GraphicCommand, PrintMode } from '../operations/fields';
import EncodingProbe from './EncodingProbe.vue';

const props = defineProps<{ printer: PrinterOut | null; fieldErrors: Readonly<Record<string, string>> }>();
const emit = defineEmits<{ chosen: [printer: PrinterOut] }>();
const profile = defineModel<PrinterProfile>('profile', { required: true });

type ChoiceField = Exclude<keyof PrinterProfile, 'code_table'>;
const CHOICES: ReadonlyArray<{ field: ChoiceField; testid: string; label: string; options: readonly string[]; option: string }> = [
  { field: 'print_mode', testid: 'print-mode', label: 'printing.modal.printMode', options: ['graphic', 'text'] satisfies PrintMode[], option: 'printing.printMode' },
  {
    field: 'graphic_command',
    testid: 'graphic-command',
    label: 'printing.modal.graphicCommand',
    options: ['raster', 'graphics', 'column'] satisfies GraphicCommand[],
    option: 'printing.graphicCommand',
  },
  {
    field: 'encoding',
    testid: 'encoding',
    label: 'printing.modal.encoding',
    options: ['cp437', 'cp850', 'cp852', 'cp858', 'cp1252', 'utf8'] satisfies Encoding[],
    option: 'printing.encoding',
  },
];
const FIELDS: readonly (keyof PrinterProfile)[] = ['print_mode', 'graphic_command', 'encoding', 'code_table'];

const t = useT();
const session = useSession();
const canPrint = computed(() => session.can('printing.print'));

const open = shallowRef(false);
watch(
  () => props.fieldErrors,
  (errors) => {
    if (FIELDS.some((field) => errors[field])) open.value = true;
  },
  { immediate: true },
);

const invalid = (field: keyof PrinterProfile) => ({ 'ion-invalid': !!props.fieldErrors[field], 'ion-touched': !!props.fieldErrors[field] });

function choose(field: ChoiceField, value: string): void {
  profile.value = { ...profile.value, [field]: value };
}

/** Left empty, no table is selected; a number is sent as typed, and the server says if it is out of range. */
function typeCodeTable(typed: string): void {
  const table = Number.parseInt(typed, 10);
  profile.value = { ...profile.value, code_table: Number.isNaN(table) ? null : table };
}
</script>

<template>
  <details
    class="printing-advanced"
    data-testid="printing-printer-advanced"
    :open="open"
    @toggle="open = ($event.target as HTMLDetailsElement).open"
  >
    <summary data-testid="printing-printer-advanced-summary">
      <span>{{ $t('printing.modal.advanced') }}</span>
      <HubIcon
        class="printing-advanced__chevron"
        name="ion:chevron-down-outline"
      />
    </summary>
    <div class="printing-advanced__body">
      <p
        class="printing-advanced__hint"
        data-testid="printing-printer-advanced-hint"
      >
        {{ $t('printing.modal.advancedHint') }}
      </p>
      <template v-if="canPrint">
        <EncodingProbe
          v-if="printer"
          :printer="printer"
          @chosen="emit('chosen', $event)"
        />
        <p
          v-else
          class="printing-advanced__hint"
          data-testid="printing-printer-save-first"
        >
          {{ $t('printing.modal.probe.saveFirst') }}
        </p>
      </template>
      <div class="printing-advanced__fields">
        <ion-select
          v-for="choice in CHOICES"
          :key="choice.field"
          :data-testid="`printing-printer-${choice.testid}`"
          :name="choice.field"
          :label="t(choice.label)"
          label-placement="stacked"
          fill="outline"
          mode="md"
          interface="popover"
          :value="profile[choice.field]"
          :error-text="fieldErrors[choice.field]"
          :class="invalid(choice.field)"
          @ion-change="choose(choice.field, String($event.detail.value))"
        >
          <ion-select-option
            v-for="option in choice.options"
            :key="option"
            :value="option"
          >
            {{ $t(`${choice.option}.${option}`) }}
          </ion-select-option>
        </ion-select>
        <ion-input
          data-testid="printing-printer-code-table"
          name="code_table"
          type="number"
          inputmode="numeric"
          :min="0"
          :max="255"
          :label="$t('printing.modal.codeTable')"
          label-placement="stacked"
          fill="outline"
          mode="md"
          :value="profile.code_table === null ? '' : String(profile.code_table)"
          :error-text="fieldErrors.code_table"
          :class="invalid('code_table')"
          @ion-input="typeCodeTable(String($event.detail.value ?? ''))"
        />
      </div>
    </div>
  </details>
</template>

<style scoped>
.printing-advanced {
  border-top: 1px solid var(--ep-border, var(--ion-color-step-150, #e5e7eb));
}
.printing-advanced > summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: 44px;
  padding: 0.25rem;
  cursor: pointer;
  font-weight: 600;
  list-style: none;
}
.printing-advanced > summary::-webkit-details-marker {
  display: none;
}
.printing-advanced__chevron {
  flex: none;
  font-size: 1.15rem;
  transition: transform 0.2s ease;
}
.printing-advanced[open] .printing-advanced__chevron {
  transform: rotate(180deg);
}
.printing-advanced__body {
  display: grid;
  gap: 12px;
  padding: 4px 0 0;
}
.printing-advanced__hint {
  margin: 0;
  font-size: 0.875rem;
  color: var(--ep-text-muted, var(--ion-color-medium-shade, var(--ion-color-medium)));
}
.printing-advanced__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  gap: 12px;
}
</style>
