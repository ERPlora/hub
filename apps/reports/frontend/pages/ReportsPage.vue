<script setup lang="ts">
import { EmptyState, FormModal, formatDateTime, InlineFeedback, syncSearchbarInputName, useConfirm } from '@erplora/ui/components';
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSearchbar, IonSkeletonText } from '@ionic/vue';
import { computed, shallowRef, useTemplateRef, watch } from 'vue';
import { useRouter } from 'vue-router';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import type { ReportRowOut, SourceInfoOut, SourceIn } from '../operations';
import ReportCard from '../components/ReportCard.vue';
import SourcePicker from '../components/SourcePicker.vue';

const t = useT();
const locale = useLocale();
const router = useRouter();
const session = useSession();
const client = useLiveClient();
const { confirm } = useConfirm();
const search = shallowRef('');
const searchbar = useTemplateRef<{ $el: ParentNode }>('searchbar');
watch([searchbar, locale], ([root]) => syncSearchbarInputName(root?.$el, () => t('reports.search')), { flush: 'post' });
const canManage = computed(() => session.can('reports.manage'));
const { data, status, error, refresh } = useLive('reports.report.list', () => ({
  search: search.value.trim() || undefined,
  limit: 50,
  offset: 0,
}));
const sources = shallowRef<SourceInfoOut[]>([]);
const pickerOpen = shallowRef(false);
const renaming = shallowRef<ReportRowOut | null>(null);
const renameOpen = shallowRef(false);
const renameTitle = shallowRef('');
const pending = shallowRef(false);
const rows = computed(() => data.value?.rows ?? []);
const filtered = computed(() => search.value.trim() !== '');
const showNew = computed(() => canManage.value && (rows.value.length > 0 || filtered.value));
const inactive = computed(() => error.value?.code === 'app_inactive');
const forbidden = computed(() => error.value?.code === 'permission_denied');

function reason(failure: unknown): string {
  return failure instanceof Error ? failure.message : String(failure);
}

async function run(action: () => Promise<void>): Promise<void> {
  if (pending.value) return;
  pending.value = true;
  try {
    await action();
  } catch (failure) {
    toastError(t('reports.actionFailed', { reason: reason(failure) }));
  } finally {
    pending.value = false;
  }
}

async function newReport(): Promise<void> {
  pickerOpen.value = true;
  try {
    sources.value = (await client.api.call('reports.source.list', {})).sources;
  } catch (failure) {
    pickerOpen.value = false;
    toastError(t('reports.actionFailed', { reason: reason(failure) }));
  }
}

async function create(source: SourceIn): Promise<void> {
  await run(async () => {
    const created = await client.api.call('reports.report.create', { sources: [source] });
    pickerOpen.value = false;
    await router.push(`/reports/reports/${created.id}`);
  });
}

function beginRename(report: ReportRowOut): void {
  renaming.value = report;
  renameTitle.value = report.title;
  renameOpen.value = true;
}

async function rename(): Promise<void> {
  const report = renaming.value;
  if (!report || !renameTitle.value.trim()) return;
  await run(async () => {
    await client.api.call('reports.report.rename', { id: report.id, title: renameTitle.value.trim() });
    renameOpen.value = false;
    toastSuccess(t('reports.rename.done'));
  });
}

async function duplicate(report: ReportRowOut): Promise<void> {
  await run(async () => {
    await client.api.call('reports.report.duplicate', { id: report.id });
    toastSuccess(t('reports.duplicate.done'));
  });
}

async function remove(report: ReportRowOut): Promise<void> {
  const accepted = await confirm({
    title: t('reports.delete.title', { title: report.title }),
    message: t('reports.delete.message'),
    tone: 'danger',
    confirmLabel: t('reports.delete.confirm'),
  });
  if (!accepted) return;
  await run(async () => {
    await client.api.call('reports.report.delete', { id: report.id });
    toastSuccess(t('reports.delete.done'));
  });
}

const open = (report: ReportRowOut) => router.push(`/reports/reports/${report.id}`);
const calculated = (report: ReportRowOut) => (report.calculated_at ? formatDateTime(report.calculated_at, locale.value) : '');
</script>

<template>
  <AppPage
    :title="$t('reports.title')"
    content-layout="fluid"
  >
    <template #actions>
      <ion-button
        v-if="showNew"
        data-testid="reports-new"
        :disabled="pending"
        @click="newReport"
      >
        {{ $t('reports.new') }}
      </ion-button>
    </template>
    <ion-searchbar
      ref="searchbar"
      data-testid="reports-search"
      :placeholder="$t('reports.search')"
      :aria-label="$t('reports.search')"
      :value="search"
      @ion-input="search = $event.detail.value ?? ''"
    />
    <div
      v-if="status === 'loading'"
      class="reports-grid"
      role="status"
      :aria-label="$t('reports.loading')"
      data-testid="reports-loading"
    >
      <ion-skeleton-text
        v-for="n in 3"
        :key="n"
        class="reports-skeleton"
        animated
      />
    </div>
    <InlineFeedback
      v-else-if="inactive || forbidden"
      tone="warning"
      :heading="inactive ? $t('reports.appInactive') : $t('reports.noPermission')"
      data-testid="reports-inactive"
    >
      {{ error?.message }}
    </InlineFeedback>
    <InlineFeedback
      v-else-if="status === 'error'"
      tone="danger"
      :heading="$t('reports.loadError')"
      data-testid="reports-error"
    >
      {{ error?.message }}
      <template #actions>
        <ion-button
          fill="outline"
          data-testid="reports-retry"
          @click="refresh()"
        >
          {{ $t('reports.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <EmptyState
      v-else-if="!rows.length"
      icon="ion:trending-up-outline"
      :heading="filtered ? $t('reports.noResults') : $t('reports.empty')"
      :message="filtered ? $t('reports.noResultsMessage') : $t('reports.emptyAction')"
      data-testid="reports-empty"
    >
      <template
        v-if="canManage && !filtered"
        #action
      >
        <ion-button
          data-testid="reports-empty-new"
          @click="newReport"
        >
          {{ $t('reports.new') }}
        </ion-button>
      </template>
    </EmptyState>
    <div
      v-else
      class="reports-grid"
      data-testid="reports-list"
    >
      <ReportCard
        v-for="report in rows"
        :key="report.id"
        :report="report"
        :can-manage="canManage"
        :calculated="calculated(report)"
        @open="open"
        @rename="beginRename"
        @duplicate="duplicate"
        @delete="remove"
      />
    </div>
    <SourcePicker
      v-model:open="pickerOpen"
      :sources="sources"
      :pending="pending"
      @submit="create"
    />
    <FormModal
      v-model:open="renameOpen"
      :title="$t('reports.rename.title')"
      :submit-label="$t('reports.rename.submit')"
      :submit-disabled="!renameTitle.trim()"
      :pending="pending"
      testid="report-rename-modal"
      @submit="rename"
    >
      <ion-input
        v-model="renameTitle"
        mode="md"
        fill="outline"
        data-testid="report-rename-input"
        :label="$t('reports.rename.label')"
        :maxlength="120"
      />
    </FormModal>
  </AppPage>
</template>

<style scoped>
.reports-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr));
  gap: 0.75rem;
}

.reports-skeleton {
  min-height: 9rem;
  margin: 0;
  border-radius: var(--ep-radius-lg);
}

ion-searchbar {
  max-width: 32rem;
  padding: 0 0 0.75rem;
}
</style>
