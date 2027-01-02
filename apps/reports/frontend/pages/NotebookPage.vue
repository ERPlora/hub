<script setup lang="ts">
import {
  AssistantWriting,
  CopyLinkButton,
  EmptyState,
  InlineFeedback,
  useConfirm,
  usePageAssistant,
} from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { AppPage, HubIcon, toastError, toastInfo, toastSuccess, TopbarButton, useSession } from '@erplora/ui/shell';
import { IonButton, IonChip, IonFooter, IonInput, IonSkeletonText } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import HelpMarkdown from '../../../../base/frontend/components/HelpMarkdown.vue';
import NameModal from '../../../../base/frontend/components/NameModal.vue';
import { base64ToBlob } from '../../../../base/frontend/lib/data';
import { saveFile } from '../../../../base/frontend/lib/download';
import { usePlanLink } from '../../../../base/frontend/lib/plan-link';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useT } from '../../../../base/frontend/lib/translate';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import type { BlockOut, BlockResultOut, BlockRunOut, ReportPeriodIn } from '../../../../frontend/generated/operation-types/reports';
import NotebookComposer from '../components/NotebookComposer.vue';
import NotebookMenu from '../components/NotebookMenu.vue';
import NotebookNotices from '../components/NotebookNotices.vue';
import PeriodPicker from '../components/PeriodPicker.vue';
import ReportBlock from '../components/ReportBlock.vue';
import { useNotebook } from '../composables/useNotebook';
import { useNotebookAsk } from '../composables/useNotebookAsk';
import { useNotebookSuggestions } from '../composables/useNotebookSuggestions';
import { useNotebookTools } from '../composables/useNotebookTools';
import { actionFailed } from '../lib/action-failed';
import { REPORT_EXPORT_OPERATIONS, type ReportExportKind, saveReportExport } from '../lib/exports';
import { periodText } from '../lib/periods';
import { sourceFilters } from '../lib/sources';
import '../components/notebook.css';

const props = defineProps<{ id: string }>();
const t = useT();
const { locale } = useBaseI18n();
const client = useLiveClient();
const session = useSession();
const money = useBusinessMoney();
/** The notebook's own conversation with the assistant: not the panel's, nor another report's. */
const chat = usePageAssistant(`reports.notebook.${props.id}`);
const { confirm } = useConfirm();
const notebook = useNotebook(props.id);
const canManage = computed(() => session.can('reports.manage'));
const asking = useNotebookAsk({ assistant: chat, offer: (id) => tools.offer(id), withdraw: () => tools.withdraw() });
const { cannot, missed, pendingRequest, pendingBlockId, lastError, ask } = asking;
/** The notebook's assistant as the notebook shows it: «Retry» asks again a request that got no block. */
const assistant = { state: chat.state, retry: asking.retry };
/** The person's words and the assistant's answers: an answer without words yet (its block shows the steps) is none. */
const bubbles = computed(() => assistant.state.thread.bubbles.filter((bubble) => bubble.role === 'user' || bubble.text));
const acting = shallowRef(false);
const saving = shallowRef(false);
const saveOpen = shallowRef(false);
const saveTitle = shallowRef('');
const mayCloseSave = useUnsavedFormOnOpen('notebook-save-modal', saveTitle, saveOpen);
const periodOpen = shallowRef(false);
const menuOpen = shallowRef(false);
const exporting = shallowRef<ReportExportKind | null>(null);
const { planUrl } = usePlanLink();

function onBlock(block: BlockRunOut): void {
  notebook.apply(block);
  asking.onBlock(block.id);
  if (notebook.followPeriod(block.report_period, block.id) > 0) toastInfo(t('reports.notebook.periodFollowed', { period: period.value }));
}

const blocks = computed(() => notebook.report.value?.blocks ?? []);
const tools = useNotebookTools({
  reportId: () => props.id,
  canManage: () => canManage.value,
  onBlock,
  onCannot: asking.onCannot,
});
const title = computed({
  get: () => notebook.report.value?.title ?? '',
  set: (value: string) => notebook.setTitle(value),
});
const pageTitle = computed(() => t('reports.title'));
const suggestions = useNotebookSuggestions(
  () => notebook.report.value?.sources,
  () => canManage.value,
);
const pendingBlock = computed<BlockOut | null>(() => {
  if (!pendingRequest.value || pendingBlockId.value || tools.computing.value !== null) return null;
  return {
    id: 'pending',
    report_id: props.id,
    position: blocks.value.length + 1,
    request: pendingRequest.value,
    code: '',
    sources: notebook.report.value?.sources ?? [],
    chart: '',
    pinned: false,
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
    toastError(actionFailed(t, failure));
  } finally {
    acting.value = false;
  }
}

function calculating(block: BlockOut): boolean {
  return notebook.calculating(block.id) || tools.computing.value === block.id;
}

/** A request of the notebook is in flight and no block is being calculated yet: the assistant is still deciding. */
const waiting = computed(() => Boolean(pendingRequest.value) && !pendingBlockId.value && tools.computing.value === undefined);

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
const setHome = (block: BlockOut, pinned: boolean) =>
  run(async () => {
    await notebook.setPinned(block, pinned);
    toastSuccess(t(pinned ? 'reports.block.pinnedDone' : 'reports.block.unpinnedDone'));
  });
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
    toastError(actionFailed(t, failure));
  } finally {
    exporting.value = null;
  }
}

async function download(file: Extract<BlockResultOut['outputs'][number], { type: 'file' }>): Promise<void> {
  try {
    await saveFile(file.name, base64ToBlob(file.data, file.media_type), t);
  } catch (failure) {
    toastError(actionFailed(t, failure));
  }
}

const period = computed(() => (notebook.report.value ? periodText(notebook.report.value, t, locale.value) : ''));
</script>

<template>
  <AppPage
    :title="pageTitle"
    back-href="/reports/reports"
    content-layout="detail-fill"
  >
    <template #actions>
      <!-- A saved report is at its own address; a notebook not saved yet is only its own person's. -->
      <CopyLinkButton
        v-if="notebook.report.value?.saved"
        data-testid="notebook-copy-link"
      />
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
    <template
      v-if="notebook.report.value"
      #footer
    >
      <ion-footer class="notebook__ask">
        <NotebookNotices
          :cannot="cannot"
          :missed="missed"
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
      </ion-footer>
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
            :key="`${source.key}-${sourceFilters(source)}`"
            outline
          >
            <HubIcon name="ion:receipt-outline" />
            <ion-label>
              {{ source.label }}<template v-if="sourceFilters(source)">
                · {{ sourceFilters(source) }}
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
            <ion-label>{{ period }}</ion-label>
          </ion-chip>
        </div>
      </header>
      <div class="notebook__layout">
        <aside
          class="notebook__side"
          :aria-label="$t('reports.notebook.conversation')"
        >
          <div class="notebook__conversation">
            <div
              v-for="bubble in bubbles"
              :key="bubble.id"
              class="notebook__bubble"
              :class="`is-${bubble.role}`"
            >
              <HelpMarkdown
                v-if="bubble.role === 'assistant'"
                :text="bubble.text"
                @go="$router.push($event)"
              />
              <template v-else>
                {{ bubble.text }}
              </template>
            </div>
          </div>
        </aside>
        <section
          class="notebook__blocks"
          :aria-label="pageTitle"
        >
          <EmptyState
            v-if="!blocks.length && !pendingBlock && !waiting"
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
              :first="index === 0"
              :last="index === blocks.length - 1"
              :saved="notebook.report.value?.saved"
              @recalculate="notebook.recalculate(block.id)"
              @again="notebook.again"
              @chart="setChart"
              @change="change"
              @duplicate="duplicate"
              @up="moveUp"
              @down="moveDown"
              @home="setHome"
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
          <AssistantWriting
            v-if="waiting"
            data-testid="notebook-writing"
          />
        </section>
      </div>
    </div>
    <NotebookMenu
      v-model:open="menuOpen"
      :pending="exporting"
      @recalculate="notebook.recalculateAll()"
      @download="exportReport"
    />
    <NameModal
      v-model:open="saveOpen"
      v-model:name="saveTitle"
      :title="$t('reports.notebook.saveTitle')"
      :submit-label="$t('reports.notebook.save')"
      :label="$t('reports.notebook.saveName')"
      :maxlength="120"
      :pending="saving"
      testid="notebook-save-modal"
      :can-dismiss="mayCloseSave"
      @submit="performSave(saveTitle.trim())"
    />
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
