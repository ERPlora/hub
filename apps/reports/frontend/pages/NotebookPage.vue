<script setup lang="ts">
import { EmptyState, FormModal, InlineFeedback, useAssistant, useConfirm } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { AppPage, HubIcon, toastError, toastSuccess, TopbarButton, useSession } from '@erplora/ui/shell';
import { IonButton, IonChip, IonInput, IonSkeletonText } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import { base64ToBlob } from '../../../../base/frontend/lib/data';
import { saveFile } from '../../../../base/frontend/lib/download';
import { usePlanLink } from '../../../../base/frontend/lib/plan-link';
import { useT } from '../../../../base/frontend/lib/translate';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import type { BlockOut, Output, ReportPeriodIn, SourceOut } from '../operations';
import NotebookComposer from '../components/NotebookComposer.vue';
import NotebookMenu from '../components/NotebookMenu.vue';
import NotebookNotices from '../components/NotebookNotices.vue';
import PeriodPicker from '../components/PeriodPicker.vue';
import ReportBlock from '../components/ReportBlock.vue';
import { useNotebook } from '../composables/useNotebook';
import { useNotebookTools } from '../composables/useNotebookTools';
import { REPORT_EXPORT_OPERATIONS, type ReportExportKind, saveReportExport } from '../lib/exports';

const props = defineProps<{ id: string }>();
const t = useT();
const client = useLiveClient();
const session = useSession();
const money = useBusinessMoney();
const assistant = useAssistant();
const { confirm } = useConfirm();
const notebook = useNotebook(props.id);
const canManage = computed(() => session.can('reports.manage'));
const cannot = shallowRef('');
const pendingRequest = shallowRef('');
const pendingBlockId = shallowRef<string | null>(null);
const acting = shallowRef(false);
const saving = shallowRef(false);
const saveOpen = shallowRef(false);
const saveTitle = shallowRef('');
const periodOpen = shallowRef(false);
const menuOpen = shallowRef(false);
const exporting = shallowRef<ReportExportKind | null>(null);
const { planUrl } = usePlanLink();

function onBlock(block: BlockOut): void {
  notebook.apply(block);
  pendingBlockId.value = block.id;
  cannot.value = '';
}

const tools = useNotebookTools({
  reportId: () => props.id,
  canManage: () => canManage.value,
  onBlock,
  onCannot: (request) => (cannot.value = request),
});
const blocks = computed(() => notebook.report.value?.blocks ?? []);
const title = computed({
  get: () => notebook.report.value?.title ?? '',
  set: (value: string) => notebook.setTitle(value),
});
const pageTitle = computed(() => t('reports.title'));
const lastError = computed(() => {
  const bubble = assistant.state.thread.bubbles.at(-1);
  return bubble?.error ?? '';
});
const suggestions = computed(() => {
  const keys = new Set((notebook.report.value?.sources ?? []).map((source) => source.key));
  const all = [
    ['sales', 'salesMonth'],
    ['sales', 'salesHours'],
    ['sale_lines', 'saleLines'],
    ['products', 'products'],
    ['customers', 'customers'],
    ['invoices', 'invoices'],
    ['cash_sessions', 'cash'],
  ] as const;
  return all.filter(([key]) => keys.has(key)).map(([, key]) => t(`reports.suggestions.${key}`));
});
const pendingBlock = computed<BlockOut | null>(() => {
  if (!pendingRequest.value || pendingBlockId.value || !assistant.state.busy) return null;
  return {
    id: 'pending',
    report_id: props.id,
    position: blocks.value.length + 1,
    request: pendingRequest.value,
    code: '',
    sources: notebook.report.value?.sources ?? [],
    chart: '',
    result: null,
  };
});

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function run(action: () => Promise<void>): Promise<void> {
  if (acting.value) return;
  acting.value = true;
  try {
    await action();
  } catch (failure) {
    toastError(t('reports.actionFailed', { reason: reason(failure) }));
  } finally {
    acting.value = false;
  }
}

async function ask(text: string, target: BlockOut | null = null): Promise<void> {
  if (assistant.state.busy) return;
  cannot.value = '';
  pendingRequest.value = text;
  pendingBlockId.value = target?.id ?? null;
  tools.setTarget(target?.id ?? null);
  try {
    await assistant.ask(text);
  } finally {
    tools.setTarget(null);
    pendingRequest.value = '';
    pendingBlockId.value = null;
  }
}

function calculating(block: BlockOut): boolean {
  return notebook.calculating(block.id) || (assistant.state.busy && pendingBlockId.value === block.id);
}

function correcting(block: BlockOut): boolean {
  return calculating(block) && ['code_error', 'timeout', 'output_too_large', 'bad_request'].includes(block.result?.error?.code ?? '');
}

async function save(): Promise<void> {
  if (!canManage.value || !notebook.report.value) return;
  if (notebook.report.value.saved) {
    await performSave(title.value.trim());
    return;
  }
  saveTitle.value = title.value.trim() || blocks.value[0]?.request || t('reports.notebook.untitled');
  saveOpen.value = true;
}

async function performSave(name: string): Promise<void> {
  if (!name || saving.value) return;
  saving.value = true;
  try {
    await notebook.save(name);
    saveOpen.value = false;
    toastSuccess(t('reports.notebook.saved'));
  } catch (failure) {
    toastError(t('reports.notebook.saveFailed', { reason: reason(failure) }));
  } finally {
    saving.value = false;
  }
}

async function setPeriod(choice: Omit<ReportPeriodIn, 'id'>): Promise<void> {
  await run(async () => {
    await notebook.changePeriod(choice);
    periodOpen.value = false;
  });
}

const duplicate = (block: BlockOut) => run(() => notebook.duplicate(block));
const moveUp = (block: BlockOut) => run(() => notebook.move(block, block.position - 1));
const moveDown = (block: BlockOut) => run(() => notebook.move(block, block.position + 1));
const setChart = (block: BlockOut, chart: BlockOut['chart']) => run(() => notebook.setChart(block, chart));
const change = (value: { block: BlockOut; request: string }) => ask(value.request, value.block);

async function remove(block: BlockOut): Promise<void> {
  const accepted = await confirm({
    title: t('reports.notebook.deleteBlockTitle'),
    message: t('reports.notebook.deleteBlockMessage'),
    tone: 'danger',
    confirmLabel: t('reports.notebook.deleteBlockConfirm'),
  });
  if (accepted) await run(() => notebook.delete(block.id));
}

async function exportReport(kind: ReportExportKind): Promise<void> {
  if (exporting.value) return;
  exporting.value = kind;
  try {
    const file = await client.api.call(REPORT_EXPORT_OPERATIONS[kind], { id: props.id });
    await saveReportExport(file, t);
  } catch (failure) {
    toastError(t('reports.actionFailed', { reason: reason(failure) }));
  } finally {
    exporting.value = null;
  }
}

async function download(file: Extract<Output, { type: 'file' }>): Promise<void> {
  try {
    await saveFile(file.name, base64ToBlob(file.data, file.media_type), t);
  } catch (failure) {
    toastError(t('reports.actionFailed', { reason: reason(failure) }));
  }
}

function sourceValues(source: SourceOut): string {
  return Object.values(source.params).flatMap((value) => (Array.isArray(value) ? value : [value])).map(String).join(' · ');
}
</script>

<template>
  <AppPage
    :title="pageTitle"
    back-href="/reports/reports"
    content-layout="detail-fill"
  >
    <template #actions>
      <TopbarButton
        v-if="canManage"
        icon="ion:checkmark-outline"
        :label="$t('reports.notebook.save')"
        :disabled="saving || acting"
        data-testid="notebook-save"
        @press="save"
      />
      <TopbarButton
        icon="ion:ellipsis-vertical"
        :label="$t('reports.card.actions')"
        data-testid="notebook-menu"
        @press="menuOpen = true"
      />
    </template>
    <div
      v-if="notebook.status.value === 'loading'"
      class="notebook-loading"
      role="status"
    >
      <ion-skeleton-text animated />
    </div>
    <InlineFeedback
      v-else-if="notebook.status.value === 'error'"
      tone="danger"
      :heading="notebook.loadError.value"
      data-testid="notebook-load-error"
    >
      <template #actions>
        <ion-button
          fill="outline"
          data-testid="notebook-reload"
          @click="notebook.open"
        >
          {{ $t('reports.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <div
      v-else-if="notebook.report.value"
      class="notebook"
    >
      <header class="notebook__header">
        <ion-input
          v-model="title"
          class="notebook__title"
          data-testid="notebook-title"
          :aria-label="$t('reports.notebook.title')"
          :placeholder="$t('reports.notebook.untitled')"
          :readonly="!canManage"
          :maxlength="120"
        />
        <div class="notebook__chips">
          <ion-chip
            v-for="source in notebook.report.value.sources"
            :key="`${source.key}-${sourceValues(source)}`"
            outline
          >
            <HubIcon name="ion:receipt-outline" />
            <ion-label>
              {{ source.label }}<template v-if="sourceValues(source)">
                · {{ sourceValues(source) }}
              </template>
            </ion-label>
          </ion-chip>
          <ion-chip
            outline
            :button="canManage"
            data-testid="notebook-period"
            @click="canManage && (periodOpen = true)"
          >
            <HubIcon name="ion:calendar-outline" />
            <ion-label>{{ $t(`reports.periods.${notebook.report.value.period || 'all'}`) }}</ion-label>
          </ion-chip>
        </div>
      </header>
      <div class="notebook__layout">
        <aside
          class="notebook__side"
          :aria-label="$t('reports.notebook.conversation')"
        >
          <div class="notebook__conversation">
            <p
              v-for="bubble in assistant.state.thread.bubbles"
              :key="bubble.id"
              :class="`is-${bubble.role}`"
            >
              {{ bubble.text || bubble.question }}
            </p>
          </div>
        </aside>
        <section
          class="notebook__blocks"
          :aria-label="pageTitle"
        >
          <EmptyState
            v-if="!blocks.length && !pendingBlock"
            icon="ion:trending-up-outline"
            :heading="$t('reports.notebook.empty')"
            :message="$t('reports.notebook.emptyMessage')"
            data-testid="notebook-empty"
          />
          <template
            v-for="(block, index) in blocks"
            :key="block.id"
          >
            <ReportBlock
              :block="block"
              :can-manage="canManage"
              :money="money"
              :calculating="calculating(block)"
              :correcting="correcting(block)"
              :first="index === 0"
              :last="index === blocks.length - 1"
              @recalculate="notebook.recalculate(block.id)"
              @chart="setChart"
              @change="change"
              @duplicate="duplicate"
              @up="moveUp"
              @down="moveDown"
              @delete="remove"
              @download="download"
            />
            <InlineFeedback
              v-if="notebook.errors.value[block.id]"
              tone="danger"
              :heading="notebook.errors.value[block.id]"
              :data-testid="`notebook-block-error-${block.id}`"
            >
              <template #actions>
                <ion-button
                  fill="outline"
                  :data-testid="`notebook-block-retry-${block.id}`"
                  @click="notebook.recalculate(block.id)"
                >
                  {{ $t('reports.retry') }}
                </ion-button>
              </template>
            </InlineFeedback>
          </template>
          <ReportBlock
            v-if="pendingBlock"
            :block="pendingBlock"
            :can-manage="false"
            calculating
            data-testid="notebook-pending"
          />
        </section>
        <footer class="notebook__ask">
          <NotebookNotices
            :cannot="cannot"
            :suggestions="suggestions"
            :error="lastError"
            :plan-url="planUrl"
            @ask="ask"
            @retry="assistant.retry"
          />
          <NotebookComposer
            v-if="canManage"
            :suggestions="suggestions"
            :empty="blocks.length === 0 && !pendingBlock"
            :busy="assistant.state.busy"
            @ask="ask"
          />
        </footer>
      </div>
    </div>
    <NotebookMenu
      v-model:open="menuOpen"
      :pending="exporting"
      @recalculate="notebook.recalculateAll()"
      @download="exportReport"
    />
    <FormModal
      v-model:open="saveOpen"
      :title="$t('reports.notebook.saveTitle')"
      :submit-label="$t('reports.notebook.save')"
      :submit-disabled="!saveTitle.trim()"
      :pending="saving"
      testid="notebook-save-modal"
      @submit="performSave(saveTitle.trim())"
    >
      <ion-input
        v-model="saveTitle"
        mode="md"
        fill="outline"
        :label="$t('reports.notebook.saveName')"
        :maxlength="120"
      />
    </FormModal>
    <PeriodPicker
      v-if="notebook.report.value"
      v-model:open="periodOpen"
      :period="notebook.report.value.period"
      :period-from="notebook.report.value.period_from"
      :period-to="notebook.report.value.period_to"
      :pending="acting"
      @submit="setPeriod"
    />
  </AppPage>
</template>

<style scoped>
.notebook {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
}

.notebook__header {
  flex: none;
  border-block-end: 1px solid var(--ion-border-color);
}

.notebook__title {
  min-height: 44px;
  font-size: 1.1rem;
  font-weight: 650;
}

.notebook__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  padding-block-end: 0.625rem;
}

.notebook__chips ion-chip {
  min-height: 44px;
  margin: 0;
}

.notebook__layout {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  container-type: inline-size;
}

.notebook__side {
  display: flex;
  flex: none;
  flex-direction: column;
  background: var(--ion-card-background);
}

.notebook__ask {
  flex: none;
  border-block-start: 1px solid var(--ion-border-color);
  background: var(--ion-card-background);
}

.notebook__conversation {
  display: none;
}

.notebook__blocks {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.75rem;
  overflow: auto;
  overscroll-behavior: contain;
}

.notebook-loading {
  min-height: 12rem;
}

.notebook-loading ion-skeleton-text {
  height: 12rem;
  margin: 0;
}

@container (min-width: 1000px) {
  .notebook__layout {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    grid-template-columns: 340px minmax(0, 1fr);
  }

  .notebook__side {
    min-height: 0;
    border-block-start: 0;
    border-inline-end: 1px solid var(--ion-border-color);
  }

  .notebook__ask {
    grid-column: 1 / -1;
  }

  .notebook__conversation {
    display: flex;
    min-height: 0;
    flex: 1;
    flex-direction: column;
    gap: 0.625rem;
    padding: 1rem 0.75rem;
    overflow: auto;
  }

  .notebook__conversation p {
    max-width: 92%;
    margin: 0;
    padding: 0.5rem 0.75rem;
    border-radius: var(--ep-radius-md);
    background: var(--ep-surface-muted);
    white-space: pre-wrap;
  }

  .notebook__conversation p.is-user {
    align-self: flex-end;
    color: var(--ion-color-primary-contrast);
    background: var(--ion-color-primary);
  }

  .notebook__blocks {
    padding: 1rem;
  }
}
</style>
