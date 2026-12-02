<script lang="ts">
import type { PrinterOut } from '../operations/printers';

/** How the ERPlora app prints on a printer, as the printer window edits it. */
export type PrinterProfile = Pick<PrinterOut, 'print_mode' | 'graphic_command' | 'encoding' | 'code_table'>;
</script>

<script setup lang="ts">
// «Advanced» of the printer window (PRINTING-F03, F05). Every printer prints as an image out of the box, so its print
// profile is folded away here: when it is needed, the lettered test of a saved printer (to whoever may print) and the
// profile's own fields. A refusal of one of those fields unfolds it, so it is seen.
import { useSession } from '@erplora/ui/shell';
import { IonAccordion, IonAccordionGroup, IonCol, IonGrid, IonInput, IonItem, IonLabel, IonNote, IonRow, IonSelect, IonSelectOption } from '@ionic/vue';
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

/** Ionic's accordion group names the open accordion by its value: this one is «advanced». */
const SECTION = 'advanced';
const open = shallowRef(false);
watch(
  () => props.fieldErrors,
  (errors) => {
    if (FIELDS.some((field) => errors[field])) open.value = true;
  },
  { immediate: true },
);

/** The group's own change: a field inside it speaks with an `ionChange` too, which bubbles up to it. */
function follow(event: CustomEvent<{ value: unknown }>): void {
  if (event.target === event.currentTarget) open.value = event.detail.value === SECTION;
}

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
  <ion-accordion-group
    data-testid="printing-printer-advanced"
    :value="open ? SECTION : undefined"
    @ion-change="follow"
  >
    <ion-accordion :value="SECTION">
      <ion-item
        slot="header"
        lines="none"
        data-testid="printing-printer-advanced-summary"
      >
        <ion-label>{{ $t('printing.modal.advanced') }}</ion-label>
      </ion-item>
      <ion-grid
        slot="content"
        class="ion-no-padding ion-padding-top"
      >
        <ion-row>
          <ion-col size="12">
            <ion-note
              class="ion-display-block"
              data-testid="printing-printer-advanced-hint"
            >
              {{ $t('printing.modal.advancedHint') }}
            </ion-note>
          </ion-col>
          <ion-col
            v-if="canPrint"
            size="12"
          >
            <EncodingProbe
              v-if="printer"
              :printer="printer"
              @chosen="emit('chosen', $event)"
            />
            <ion-note
              v-else
              class="ion-display-block"
              data-testid="printing-printer-save-first"
            >
              {{ $t('printing.modal.probe.saveFirst') }}
            </ion-note>
          </ion-col>
          <ion-col
            v-for="choice in CHOICES"
            :key="choice.field"
            size="12"
            size-sm="6"
          >
            <ion-select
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
          </ion-col>
          <ion-col
            size="12"
            size-sm="6"
          >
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
          </ion-col>
        </ion-row>
      </ion-grid>
    </ion-accordion>
  </ion-accordion-group>
</template>
