<script setup lang="ts">
// The lettered test of a printer (PRINTING-F05), for one whose paper comes out wrong as an image: it prints one line
// per character set the printer may know and asks which one shows «€» right. The line chosen leaves the printer in
// text with that line's set and table, so nobody needs to know what a code page is; «None of them» leaves it as an image.
import { ChoiceButton, ChoiceGroup, InlineFeedback } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonNote, IonSpinner } from '@ionic/vue';
import { shallowRef } from 'vue';

import { useT } from '../composables/useT';
import { refusal } from '../lib/refusal';
import type { EncodingCandidate } from '../operations/jobs';
import type { PrinterOut, PrinterUpdateIn } from '../operations/printers';

const props = defineProps<{ printer: PrinterOut }>();
const emit = defineEmits<{ chosen: [printer: PrinterOut] }>();

const t = useT();
const print = useCommand('printing.printer.test');
const save = useCommand('printing.printer.update');
const printing = print.pending;

/** The lines on the paper, in the order the server printed them; null while nothing is asked. */
const lines = shallowRef<EncodingCandidate[] | null>(null);
/** The answer being saved, a line's label or {@link NONE}: one answer at a time. */
const choosing = shallowRef<string | null>(null);
const NONE = 'none';
const failure = shallowRef<{ heading: string; reason: string } | null>(null);

/** The server's own words for a refusal; nothing for a failure it did not word. */
const reasonOf = (error: unknown): string => refusal(error, '')?.message ?? '';

async function printProbe(): Promise<void> {
  if (printing.value) return;
  failure.value = null;
  lines.value = null;
  try {
    const job = await print.run({ printer_id: props.printer.id, encoding_probe: true });
    toastSuccess(t('printing.modal.probe.sent', { name: props.printer.name }));
    lines.value = job.encoding_probe ?? [];
  } catch {
    failure.value = { heading: t('printing.modal.probe.failed'), reason: reasonOf(print.error.value) };
  }
}

async function answer(label: string, profile: Omit<PrinterUpdateIn, 'printer_id'>, said: string): Promise<void> {
  if (choosing.value) return;
  failure.value = null;
  choosing.value = label;
  try {
    const saved = await save.run({ printer_id: props.printer.id, ...profile });
    lines.value = null;
    toastSuccess(said);
    emit('chosen', saved);
  } catch {
    failure.value = { heading: t('printing.modal.failed'), reason: reasonOf(save.error.value) };
  } finally {
    choosing.value = null;
  }
}

const choose = (line: EncodingCandidate) =>
  answer(
    line.label,
    { print_mode: 'text', encoding: line.encoding, code_table: line.code_table },
    t('printing.modal.probe.chosen', { label: line.label }),
  );
const chooseNone = () => answer(NONE, { print_mode: 'graphic' }, t('printing.modal.probe.graphic'));
</script>

<template>
  <div>
    <ion-button
      fill="outline"
      class="ion-no-margin"
      data-testid="printing-probe-run"
      :disabled="printing"
      @click="printProbe"
    >
      <ion-spinner
        v-if="printing"
        slot="start"
        name="crescent"
        aria-hidden="true"
      />
      {{ $t('printing.modal.probe.run') }}
    </ion-button>
    <InlineFeedback
      v-if="failure"
      tone="danger"
      answers
      role="alert"
      class="ion-margin-top"
      data-testid="printing-probe-error"
      :heading="failure.heading"
    >
      {{ failure.reason }}
    </InlineFeedback>
    <div
      v-if="lines"
      class="ion-margin-top"
      data-testid="printing-probe-question"
    >
      <p class="ion-margin-bottom">
        <strong>{{ $t('printing.modal.probe.question') }}</strong>
      </p>
      <ChoiceGroup :label="$t('printing.modal.probe.question')">
        <ChoiceButton
          v-for="line in lines"
          :key="line.label"
          :pressed="choosing === line.label"
          :disabled="!!choosing"
          :data-testid="`printing-probe-line-${line.label}`"
          @click="choose(line)"
        >
          {{ $t('printing.modal.probe.line', { label: line.label }) }}
        </ChoiceButton>
        <ChoiceButton
          :pressed="choosing === NONE"
          :disabled="!!choosing"
          data-testid="printing-probe-none"
          @click="chooseNone"
        >
          {{ $t('printing.modal.probe.none') }}
        </ChoiceButton>
        <template #below>
          <ion-note>{{ $t('printing.modal.probe.noneHint') }}</ion-note>
        </template>
      </ChoiceGroup>
    </div>
  </div>
</template>
