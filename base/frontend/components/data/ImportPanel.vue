<script setup lang="ts">
// Only for whoever administers the hub. It opens with the last import that did not go in whole, when there is one.
// Choosing a template or a file reads it without writing anything (`base.blueprint.inspect`), then it is reviewed and
// imported; the report follows the load live, so what waited for an app being set up comes in by itself.
import { EmptyState, InlineFeedback } from '@erplora/ui/components';
import { type ApiError, useCommand, useLive } from '@erplora/ui/sdk';
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { sessionChanged } from '../../lib/access';
import { BLUEPRINT_FILE, bytesToBase64, MAX_FILE_BYTES, somethingPending } from '../../lib/data';
import { useBaseI18n } from '../../lib/i18n';
import type { BlueprintSource, BlueprintSummary, ImportRow, Template } from '../../operations/blueprints';
import BlueprintReview from './BlueprintReview.vue';
import ImportReport from './ImportReport.vue';
import TemplateCatalog from './TemplateCatalog.vue';
import '../../data.css';

type Step =
  | { kind: 'choose' }
  | { kind: 'review'; source: BlueprintSource; summary: BlueprintSummary }
  | { kind: 'report'; load: ImportRow; last?: boolean };

const { t } = useBaseI18n();
const session = useSession();
const admin = session.can('base.administer_hub');
const imports = admin ? useLive('base.import.list', {}) : undefined;
const inspect = useCommand('base.blueprint.inspect');
const importer = useCommand('base.blueprint.import');

const step = ref<Step>({ kind: 'choose' });
/** The last unfinished import was seen through this visit: the catalogue comes next. */
const pastUnfinished = ref(false);
const reading = ref('');
const readError = ref('');
const importError = ref('');
const retryError = ref('');
const fileInput = ref<HTMLInputElement | null>(null);

const unfinished = computed(() =>
  step.value.kind === 'choose' && !pastUnfinished.value ? (imports?.data.value?.unfinished ?? null) : null,
);

// A last import that still has something coming stays on its report: when it comes in, it says so (hub#609). Without
// this it would stop being «unfinished» and the screen would jump to the catalogue with no word of how it ended.
watch(
  unfinished,
  (load) => {
    if (load && somethingPending(load.report)) {
      pastUnfinished.value = true;
      step.value = { kind: 'report', load, last: true };
    }
  },
  { immediate: true },
);

/** The load on the report, as the live list has it now; until the list has it, as the import answered. */
const reported = computed(() => {
  if (step.value.kind !== 'report') return null;
  const { load } = step.value;
  return imports?.data.value?.imports.find((row) => row.id === load.id) ?? load;
});

const reason = (error: unknown) => (error as ApiError | undefined)?.message ?? String(error);

async function open(source: BlueprintSource, label: string): Promise<void> {
  readError.value = '';
  reading.value = label;
  try {
    const summary = await inspect.run(source);
    importError.value = '';
    step.value = { kind: 'review', source, summary };
  } catch (error) {
    readError.value = t('base.data.import.readError', { reason: reason(error) });
  } finally {
    reading.value = '';
  }
}

function useTemplate(template: Template): void {
  void open({ template: template.key }, template.key);
}

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  // Emptied at once, so the same file can be chosen again after an error.
  input.value = '';
  if (!file) return;
  if (file.size > MAX_FILE_BYTES) {
    readError.value = t('base.data.import.fileTooBig');
    return;
  }
  reading.value = 'file';
  let content: string;
  try {
    content = bytesToBase64(new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    reading.value = '';
    readError.value = t('base.data.import.readError', { reason: reason(error) });
    return;
  }
  await open({ file_base64: content }, 'file');
}

async function load(apps: string[]): Promise<void> {
  // A second tap while the first load is on its way: the button is painted off a render late.
  if (step.value.kind !== 'review' || importer.pending.value) return;
  importError.value = '';
  try {
    const done = await importer.run({ ...step.value.source, apps });
    pastUnfinished.value = true;
    step.value = { kind: 'report', load: done };
    // A load turns on the apps it brings that were off: the menu is the session's, read it again.
    sessionChanged();
  } catch (error) {
    importError.value = reason(error);
  }
}

async function retry(of: ImportRow): Promise<void> {
  if (importer.pending.value) return;
  retryError.value = '';
  try {
    const done = await importer.run({ retry_of: of.id });
    pastUnfinished.value = true;
    step.value = { kind: 'report', load: done };
    sessionChanged();
  } catch (error) {
    retryError.value = reason(error);
  }
}

function toCatalogue(): void {
  pastUnfinished.value = true;
  retryError.value = '';
  step.value = { kind: 'choose' };
}
</script>

<template>
  <EmptyState
    v-if="!admin"
    icon="ion:file-tray-outline"
    :message="t('base.data.import.adminOnly')"
    data-testid="import-admin-only"
  />

  <ImportReport
    v-else-if="unfinished"
    :load="unfinished"
    unfinished
    :retrying="importer.pending.value"
    :retry-error="retryError"
    @retry="retry(unfinished)"
    @templates="toCatalogue"
  />

  <BlueprintReview
    v-else-if="step.kind === 'review'"
    :summary="step.summary"
    :pending="importer.pending.value"
    :error="importError"
    @import="load"
    @back="toCatalogue"
  />

  <ImportReport
    v-else-if="reported"
    :load="reported"
    :unfinished="step.kind === 'report' && step.last"
    :retrying="importer.pending.value"
    :retry-error="retryError"
    @retry="retry(reported)"
    @templates="toCatalogue"
  />

  <div
    v-else
    class="data-stack"
  >
    <div class="data-head">
      <div>
        <h3 class="data-title">
          {{ t('base.data.import.chooseTitle') }}
        </h3>
        <p class="data-hint">
          {{ t('base.data.import.chooseHint') }}
        </p>
      </div>
      <ion-button
        fill="outline"
        data-testid="import-upload"
        :disabled="reading !== ''"
        :aria-label="t('base.data.import.upload')"
        :title="t('base.data.import.upload')"
        @click="fileInput?.click()"
      >
        <ion-spinner
          v-if="reading === 'file'"
          slot="icon-only"
          name="crescent"
        />
        <HubIcon
          v-else
          slot="icon-only"
          name="ion:cloud-upload-outline"
        />
      </ion-button>
      <input
        ref="fileInput"
        class="import-file"
        type="file"
        :accept="`${BLUEPRINT_FILE.extension},${BLUEPRINT_FILE.mime}`"
        data-testid="import-file"
        :aria-label="t('base.data.import.upload')"
        @change="onFile"
      >
    </div>
    <InlineFeedback
      v-if="readError"
      tone="danger"
      data-testid="import-read-error"
    >
      {{ readError }}
    </InlineFeedback>
    <TemplateCatalog
      :busy="reading === 'file' ? '' : reading"
      @use="useTemplate"
    />
  </div>
</template>

<style scoped>
.import-file {
  display: none;
}
</style>
