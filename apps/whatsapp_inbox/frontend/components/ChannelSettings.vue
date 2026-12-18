<script setup lang="ts">
// The body of «Channel settings» (WHATSAPP_INBOX-F01, F02, F13, F27…F31), mounted only for whoever
// configures. The number lives in erplora.com (the WhatsApp Business account and Meta's permission): «Your
// number» shows what it reports — connected with the number and the name, not connected or to reconnect — and
// connects, reconnects or disconnects it through erplora.com (NumberConnection); «This month» — messages sent against the plan's,
// the cap when reached, that the plan includes none (0), or that erplora.com has not said it yet, and
// «Upgrade plan» (erplora.com's plans) at the cap —; «Meta templates» — the live `whatsapp_inbox.template.list` with
// Name, Language, Category, Status in Meta (Meta's reason, where it is on its way to Meta, and that one made in
// WhatsApp Manager the Hub cannot fill is not sent nor edited here) and Text;
// «Add template» and a row open the form (F29, F30), a template at its own address over the list, Delete asks first
// (F31), «Send to Meta again» hands over again what did not get there. Between the month and the templates, «What do you use it for?» (AutoReplyCards,
// F14–F18), only for a business with Citas or Reservas on. «Upgrade plan» sells, so only to the owner and on the web
// (`useMayBuy`), and goes with the pass (`PlanUpgradeLink`).
import {
  ConfirmDialog,
  type DataTableAction,
  type DataTableColumn,
  DataTable,
  EmptyState,
  InlineFeedback,
  UsageMeter,
  useRecordWindow,
} from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import PlanUpgradeLink from '../../../../base/frontend/components/PlanUpgradeLink.vue';
import { useMayBuy } from '../../../../base/frontend/lib/plan-link';
import AutoReplyCards from './AutoReplyCards.vue';
import NumberConnection from './NumberConnection.vue';
import TemplateFormModal from './TemplateFormModal.vue';

import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { useServerTable } from '../../../../base/frontend/lib/server-table';
import { useT } from '../../../../base/frontend/lib/translate';
import { nearCap, noAllowance } from '../lib/plan';
import type { TemplateListIn, TemplateOut } from '../operations/templates';

const t = useT();
const session = useSession();
const mayBuy = useMayBuy();
const { data: channel, error: channelError } = useLive('whatsapp_inbox.channel.get', {});
// From 80 % of the month's messages, how many are left (WHATSAPP_INBOX-F13).
const left = computed(() => nearCap(channel.value));
const canBook = computed(() =>
  (session.me.value?.apps ?? []).some((app) => ['appointment', 'reservation'].includes(app.label) && app.state === 'on'),
);

// The templates list takes a search, a sort (by name at first) and a page, all the server's.
const table = useServerTable({ sort: 'name', sortForm: 'split', maxSearch: 120 });
const { data: templates, status, refresh } = useLiveList(
  'whatsapp_inbox.template.list',
  () => table.query.value as TemplateListIn,
  () => table.windows.value,
);
table.followResult(templates);

const columns = computed<DataTableColumn<TemplateOut>[]>(() => [
  { key: 'name', label: t('whatsapp_inbox.templates.columns.name'), sortable: true },
  { key: 'language', label: t('whatsapp_inbox.templates.columns.language'), priority: 4, sortable: true },
  {
    key: 'category',
    label: t('whatsapp_inbox.templates.columns.category'),
    priority: 3,
    sortable: true,
    format: (value) => t(`whatsapp_inbox.templates.categories.${String(value)}`),
  },
  {
    key: 'status',
    label: t('whatsapp_inbox.templates.columns.status'),
    priority: 2,
    sortable: true,
    format: (value, row) => statusText(String(value), row),
  },
  { key: 'body', label: t('whatsapp_inbox.templates.columns.body'), priority: 5, format: (value, row) => bodyText(String(value), row) },
]);

const FILE_HEADERS: readonly string[] = ['IMAGE', 'VIDEO', 'DOCUMENT'];

/** The text, after the file of a photo, video or document header chosen here (F29). */
function bodyText(body: string, row: TemplateOut): string {
  const sample = row.header_sample;
  if (!sample) return body;
  const kind = t(`whatsapp_inbox.templates.editor.headerFormats.${sample.header_format}`);
  return `${t('whatsapp_inbox.templates.state.headerFile', { kind, name: sample.name })} · ${body}`;
}

/** Meta's verdict and its reason, and where the template is on its way to Meta (or why it did not get there). */
function statusText(status: string, row: TemplateOut): string {
  if (row.deleting) {
    const deleting = t('whatsapp_inbox.templates.state.deleting');
    return row.submit_error ? `${deleting} · ${row.submit_error}` : deleting;
  }
  const parts = [t(`whatsapp_inbox.templates.statuses.${status}`)];
  if (row.rejected_reason) parts.push(t('whatsapp_inbox.templates.rejectedReason', { reason: row.rejected_reason }));
  if (row.submit_state === 'failed') parts.push(t('whatsapp_inbox.templates.state.notAccepted', { reason: row.submit_error }));
  else if (row.submit_state === 'sending' && row.submit_error)
    parts.push(row.status === 'DRAFT' ? row.submit_error : t('whatsapp_inbox.templates.state.notSent', { reason: row.submit_error }));
  else if (row.submit_state === 'queued' || row.submit_state === 'sending') parts.push(t('whatsapp_inbox.templates.state.sending'));
  // One the Hub cannot fill (F28: a place header, named variables, a code…) is only seen here; one with a photo, video
  // or document header made in WhatsApp Manager is sent here with a file chosen (F33) and changed there.
  if (!row.supported) parts.push(t('whatsapp_inbox.templates.state.unfillable'));
  else if (FILE_HEADERS.includes(row.header_format) && !row.header_sample) parts.push(t('whatsapp_inbox.templates.state.editedInManager'));
  return parts.join(' · ');
}

/** It did not reach Meta (refused, or no answer): it can be handed over again. */
const retryable = (row: TemplateOut): boolean =>
  row.deleting ? !!row.submit_error : row.submit_state === 'failed' || (row.submit_state === 'sending' && !!row.submit_error_code);

const actions = computed<DataTableAction<TemplateOut>[]>(() => [
  { id: 'edit', label: t('whatsapp_inbox.templates.actions.edit'), icon: 'create-outline', hidden: (row) => !row.editable || row.deleting },
  { id: 'retry', label: t('whatsapp_inbox.templates.actions.retry'), icon: 'refresh-outline', hidden: (row) => !retryable(row) },
  { id: 'delete', label: t('whatsapp_inbox.templates.actions.delete'), icon: 'trash-outline', color: 'danger', hidden: (row) => row.deleting },
]);

/** What the Hub can change now opens in the form; a link to anything else opens nothing and says why. */
const opens = (row: TemplateOut): boolean => row.editable && !row.deleting;
function changeable(found: TemplateOut): TemplateOut {
  if (!opens(found)) throw new Error(t('whatsapp_inbox.templates.notEditableLink'));
  return found;
}
const client = useLiveClient();
const { record, shown: editing, open: formOpen, show: openForm, create } = useRecordWindow<TemplateOut>({
  rows: () => (templates.value?.rows ?? []).filter(opens),
  read: async (id) => changeable(await client.api.call('whatsapp_inbox.template.detail', { id })),
  readError: () => t('whatsapp_inbox.templates.readError'),
});

const remove = useCommand('whatsapp_inbox.template.delete');
const retry = useCommand('whatsapp_inbox.template.retry');
const deleting = ref<TemplateOut | null>(null);
const deleteOpen = ref(false);

async function confirmDelete(): Promise<void> {
  if (!deleting.value) return;
  try {
    await remove.run({ id: deleting.value.id });
  } catch {
    return; // The dialog says why.
  }
  deleteOpen.value = false;
}

function onAction({ actionId, row }: { actionId: string; row: TemplateOut }): void {
  if (actionId === 'edit') openForm(row);
  if (actionId === 'retry') void retry.run({ id: row.id }).catch(() => undefined);
  if (actionId === 'delete') {
    remove.error.value = null;
    deleting.value = row;
    deleteOpen.value = true;
  }
}
</script>

<template>
  <div class="wa-settings">
    <InlineFeedback
      v-if="channelError"
      tone="danger"
      data-testid="whatsapp-inbox-settings-error"
      :heading="t('whatsapp_inbox.settings.loadError')"
    >
      {{ channelError.message }}
    </InlineFeedback>
    <section
      class="wa-settings__block"
      data-testid="whatsapp-inbox-settings-number"
    >
      <h2>{{ $t('whatsapp_inbox.settings.number') }}</h2>
      <NumberConnection
        v-if="channel"
        :channel="channel"
      />
      <p
        v-else
        class="wa-settings__hint"
      >
        {{ $t('whatsapp_inbox.loading') }}
      </p>
    </section>

    <section
      v-if="channel"
      class="wa-settings__block"
      data-testid="whatsapp-inbox-settings-month"
    >
      <h2>{{ $t('whatsapp_inbox.settings.month') }}</h2>
      <p
        v-if="channel.synced_at === null"
        class="wa-settings__hint"
      >
        {{ $t('whatsapp_inbox.settings.notReported') }}
      </p>
      <p
        v-else-if="noAllowance(channel)"
        class="wa-settings__warning"
      >
        {{ $t('whatsapp_inbox.settings.notIncluded') }}
      </p>
      <template v-else>
        <UsageMeter
          :label="t('whatsapp_inbox.settings.sent')"
          :value="channel.monthly_usage"
          :max="channel.monthly_limit"
          :hint="t('whatsapp_inbox.settings.usage', { used: channel.monthly_usage, count: channel.monthly_limit })"
        />
        <p
          v-if="channel.cap_reached"
          class="wa-settings__warning"
        >
          {{ $t('whatsapp_inbox.settings.capReached') }}
        </p>
        <p
          v-else-if="left"
          class="wa-settings__warning"
          data-testid="whatsapp-inbox-settings-near-cap"
        >
          {{ $t('whatsapp_inbox.settings.nearCap', { left: left.left, limit: left.limit }, left.left) }}
        </p>
      </template>
      <PlanUpgradeLink
        v-if="mayBuy && (channel.cap_reached || left) && channel.plans_url"
        class="wa-settings__upgrade"
        data-testid="whatsapp-inbox-settings-upgrade"
        :url="channel.plans_url"
      >
        {{ $t('whatsapp_inbox.upgradePlan') }}
      </PlanUpgradeLink>
    </section>

    <!-- «What do you use it for?» (F14–F18): only where an answer can book, so nobody else asks Automatizaciones. -->
    <AutoReplyCards v-if="canBook" />

    <section class="wa-settings__block wa-settings__block--templates">
      <h2 data-testid="whatsapp-inbox-templates-title">
        {{ $t('whatsapp_inbox.settings.templatesTitle') }}
      </h2>
      <DataTable
        v-model:search="table.search.value"
        v-model:record="record"
        testid="whatsapp-inbox-templates"
        server-side
        searchable
        :rows="templates?.rows ?? []"
        :total="templates?.total ?? 0"
        :page="table.page.value"
        :page-size="table.pageSize.value"
        :sort="table.sort.value"
        :sort-dir="table.dir.value"
        :entity-label="{ one: $t('whatsapp_inbox.templates.entity.one'), many: $t('whatsapp_inbox.templates.entity.many') }"
        :loading="status === 'loading'"
        :error="status === 'error' ? $t('whatsapp_inbox.templates.loadError') : undefined"
        :search-placeholder="$t('whatsapp_inbox.templates.search')"
        :labels="{ add: $t('whatsapp_inbox.templates.add'), loadError: $t('whatsapp_inbox.templates.loadError'), retry: $t('whatsapp_inbox.live.retry') }"
        :columns="columns"
        addable
        row-clickable
        :actions="actions"
        route-query
        @page-change="table.goToPage"
        @load-more="table.loadMore"
        @page-size-change="table.setPageSize"
        @sort-change="table.setSort"
        @retry="refresh()"
        @add="create"
        @row-click="(row: TemplateOut) => opens(row) && openForm(row)"
        @action="onAction"
      >
        <template #empty>
          <EmptyState
            data-testid="whatsapp-inbox-templates-empty"
            icon="file-tray-outline"
            :heading="table.filtered.value ? $t('whatsapp_inbox.noResults') : $t('whatsapp_inbox.templates.empty')"
            :message="table.filtered.value ? $t('whatsapp_inbox.noResultsMessage') : $t('whatsapp_inbox.templates.emptyHint')"
          />
        </template>
      </DataTable>
      <InlineFeedback
        v-if="retry.error.value"
        tone="danger"
        data-testid="whatsapp-inbox-templates-retry-error"
        :heading="retry.error.value.message"
      />
    </section>
    <!-- Its FormModal takes «Copy link» and the whole phone screen for a template open at its own address. -->
    <TemplateFormModal
      v-model:open="formOpen"
      :template="editing"
      :copy-link="!!editing"
      :phone-layout="editing ? 'fullscreen' : 'sheet'"
    />
    <ConfirmDialog
      v-model:open="deleteOpen"
      testid="whatsapp-inbox-template-delete"
      tone="danger"
      :title="t('whatsapp_inbox.templates.delete.title')"
      :message="deleting ? t('whatsapp_inbox.templates.delete.message', { name: deleting.name, language: deleting.language }) : ''"
      :consequences="[t('whatsapp_inbox.templates.delete.impact')]"
      :confirm-label="t('whatsapp_inbox.templates.delete.confirm')"
      :cancel-label="t('whatsapp_inbox.cancel')"
      :pending="remove.pending.value"
      :error="remove.error.value"
      @confirm="confirmDelete"
      @cancel="deleteOpen = false"
    />
  </div>
</template>

<style scoped>
.wa-settings {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.wa-settings__block {
  border: 1px solid var(--ion-border-color, #e7e2d6);
  border-radius: 12px;
  padding: 1rem;
}
.wa-settings__block h2 {
  margin: 0 0 0.5rem;
  font-size: 1.05rem;
}
.wa-settings__hint {
  color: var(--ion-color-medium-shade);
  margin: 0 0 0.5rem;
}
.wa-settings__warning {
  color: var(--ion-color-warning-shade);
  font-weight: 600;
}
.wa-settings__upgrade {
  display: inline-block;
  margin-top: 0.25rem;
  color: var(--ion-color-primary);
  font-weight: 600;
}
</style>
