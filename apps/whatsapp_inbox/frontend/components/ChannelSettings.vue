<script setup lang="ts">
// The body of «Channel settings» (WHATSAPP_INBOX-F01, F02, F27…F31), mounted only for whoever
// configures. The number lives in erplora.com (the WhatsApp Business account and Meta's permission): «Your
// number» shows what it reports — connected with the number and the name, not connected or to reconnect — and
// connects, reconnects or disconnects it through erplora.com (NumberConnection); «Meta templates» — the live
// `whatsapp_inbox.template.list` with
// Name, Language, Category, Status in Meta (Meta's reason, where it is on its way to Meta, and that one made in
// WhatsApp Manager the Hub cannot fill is not sent nor edited here) and Text;
// «Add template» and a row open the form (F29, F30), a template at its own address over the list, Delete asks first
// (F31), «Send to Meta again» hands over again what did not get there. Between the number and the templates, «Your
// messages» (MessageSettings, F40) and, only for a business with Citas or Reservas on, «What do you use it for?»
// (AutoReplyCards, F14–F18).
import {
  ConfirmDialog,
  type DataTableAction,
  type DataTableColumn,
  DataTable,
  EmptyState,
  InlineFeedback,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import AutoReplyCards from './AutoReplyCards.vue';
import MessageSettings from './MessageSettings.vue';
import NumberConnection from './NumberConnection.vue';
import TemplateFormModal from './TemplateFormModal.vue';

import { readFailed } from '../../../../base/frontend/lib/live-read';
import { sayRowChanged } from '../../../../base/frontend/lib/row-changed';
import { useT } from '../../../../base/frontend/lib/translate';
import type { TemplateListIn, TemplateOut } from '../operations/templates';
import { rejectedText } from '../lib/verdict';

const t = useT();
const session = useSession();
const { data: channel, error: channelError } = useLive('whatsapp_inbox.channel.get', {});
const canBook = computed(() =>
  (session.me.value?.apps ?? []).some((app) => ['appointment', 'reservation'].includes(app.label) && app.state === 'on'),
);

// The templates list takes a search, a sort (by name at first) and a page, all the server's.
const table = useServerTable({ sort: 'name', sortForm: 'split', maxSearch: 120 });
const { data: templates, status, pending, error, refresh } = useLiveList(
  'whatsapp_inbox.template.list',
  () => table.query.value as TemplateListIn,
  () => table.windows.value,
);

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
    // Drawn by its slot, over the lines it asks for: a touch cannot unfold a reason cut by «…» in a row that opens nothing.
    cell: 'status',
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
  if (row.rejected_reason) parts.push(rejectedText(row.rejected_reason, t));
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

async function sendAgain(row: TemplateOut): Promise<void> {
  try {
    const done = await retry.run({ id: row.id });
    sayRowChanged(done.name, statusText(done.status, done), t);
  } catch {
    // The notice under the list says why.
  }
}

function onAction({ actionId, row }: { actionId: string; row: TemplateOut }): void {
  if (actionId === 'edit') openForm(row);
  if (actionId === 'retry') void sendAgain(row);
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
      class="wa-settings__block"
      data-testid="whatsapp-inbox-settings-messages"
    >
      <h2>{{ $t('whatsapp_inbox.settings.messages.title') }}</h2>
      <MessageSettings />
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
        :loading="pending"
        :error="readFailed(status, error, templates !== undefined) ? $t('whatsapp_inbox.templates.loadError') : undefined"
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
        <template #status="{ row }">
          <span>{{ statusText(row.status, row) }}</span>
        </template>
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
        answers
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
</style>
