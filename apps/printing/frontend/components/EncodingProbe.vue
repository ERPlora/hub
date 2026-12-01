<script setup lang="ts">
// The lettered test of a printer (PRINTING-F05), for one whose paper comes out wrong as an image: it prints one line
// per character set the printer may know and asks which one shows «€» right. The line chosen leaves the printer in
// text with that line's set and table, so nobody needs to know what a code page is; «None of them» changes nothing.
import { InlineFeedback } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { shallowRef } from 'vue';

import { useT } from '../composables/useT';
import { refusal } from '../lib/refusal';
import type { EncodingCandidate } from '../operations/jobs';
import type { PrinterOut } from '../operations/printers';

const props = defineProps<{ printer: PrinterOut }>();
const emit = defineEmits<{ chosen: [printer: PrinterOut] }>();

const t = useT();
const print = useCommand('printing.printer.test');
const save = useCommand('printing.printer.update');
const printing = print.pending;

/** The lines on the paper, in the order the server printed them; null while nothing is asked. */
const lines = shallowRef<EncodingCandidate[] | null>(null);
/** The line being saved: one answer at a time. */
const choosing = shallowRef<string | null>(null);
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

async function choose(line: EncodingCandidate): Promise<void> {
  if (choosing.value) return;
  failure.value = null;
  choosing.value = line.label;
  try {
    const saved = await save.run({ printer_id: props.printer.id, print_mode: 'text', encoding: line.encoding, code_table: line.code_table });
    lines.value = null;
    toastSuccess(t('printing.modal.probe.chosen', { label: line.label }));
    emit('chosen', saved);
  } catch {
    failure.value = { heading: t('printing.modal.failed'), reason: reasonOf(save.error.value) };
  } finally {
    choosing.value = null;
  }
}
</script>

<template>
  <div class="printing-probe">
    <ion-button
      fill="outline"
      class="printing-probe__run"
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
      role="alert"
      data-testid="printing-probe-error"
      :heading="failure.heading"
    >
      {{ failure.reason }}
    </InlineFeedback>
    <InlineFeedback
      v-if="lines"
      tone="info"
      icon="help-circle-outline"
      data-testid="printing-probe-question"
      :heading="$t('printing.modal.probe.question')"
    >
      <div
        class="printing-probe__lines"
        role="group"
        :aria-label="$t('printing.modal.probe.question')"
      >
        <ion-button
          v-for="line in lines"
          :key="line.label"
          fill="outline"
          :data-testid="`printing-probe-line-${line.label}`"
          :disabled="!!choosing"
          @click="choose(line)"
        >
          <ion-spinner
            v-if="choosing === line.label"
            slot="start"
            name="crescent"
            aria-hidden="true"
          />
          {{ $t('printing.modal.probe.line', { label: line.label }) }}
        </ion-button>
      </div>
      <div class="printing-probe__none">
        <ion-button
          fill="clear"
          data-testid="printing-probe-none"
          :disabled="!!choosing"
          @click="lines = null"
        >
          {{ $t('printing.modal.probe.none') }}
        </ion-button>
        <span>{{ $t('printing.modal.probe.noneHint') }}</span>
      </div>
    </InlineFeedback>
  </div>
</template>

<style scoped>
.printing-probe {
  display: grid;
  gap: 12px;
}
.printing-probe ion-button {
  margin: 0;
}
.printing-probe__run {
  justify-self: start;
}
.printing-probe__lines {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.printing-probe__none {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin-top: 8px;
}
.printing-probe__none span {
  font-size: 0.875rem;
  color: var(--ion-color-medium-shade, var(--ion-color-medium));
}
</style>
