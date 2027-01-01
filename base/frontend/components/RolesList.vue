<script setup lang="ts">
// Employees › Roles: erplora.com's roles and, after them, the business's own. A basic role is given when a person is
// invited on erplora.com and changed there; who manages the roles makes one of the business's own from any, and adjusts
// or deletes it. A row opens what the role allows. The link leaves the Hub by `openExternalLink` (the installed app opens
// nothing on a `_blank` link) and is never offered in the Google Play copy (`managementOffered`).
import { ConfirmDialog, DataTable, type DataTableAction, type DataTableColumn, StatusPill } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { openExternalLink, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { browserListQuery } from '../lib/browser-list-query';
import { type HubHome, readJsonBlock } from '../lib/embedded';
import { useBaseI18n } from '../lib/i18n';
import { managementOffered } from '../lib/management';
import { roleName } from '../lib/people';
import type { RoleRowOut } from '../../../frontend/generated/operation-types/base';
import NewRoleModal from './NewRoleModal.vue';
import ReconnectingNotice from './ReconnectingNotice.vue';
import { readFailed } from '../lib/live-read';

const { t, locale } = useBaseI18n();
const session = useSession();
const router = useRouter();
const admin = computed(() => session.can('base.administer_hub'));
const manages = computed(() => session.can('base.manage_roles'));
const membersUrl = readJsonBlock<HubHome>('hub-home')?.members_url ?? '';
const offered = managementOffered();

const { data, status, error: readError, refresh } = useLive('base.role.list', {});
/** What the table's «Download» and «Analyze» read: the roles with the search on screen. */
const list = browserListQuery('base.role.list');

const rows = computed<RoleRowOut[]>(() => data.value?.roles ?? []);
const failed = computed(() => readFailed(status.value, readError.value, data.value !== undefined) && data.value === undefined);
const number = (n: number) => new Intl.NumberFormat(locale.value).format(n);
const openRole = (key: string) => void router.push(`/employees/roles/${key}`);

const columns = computed<DataTableColumn<RoleRowOut>[]>(() => [
  { key: 'key', label: t('base.roles.columns.role'), format: (_, row) => roleName(row, t), exportKey: 'label' },
  {
    key: 'origin',
    label: t('base.roles.columns.origin'),
    cell: 'origin',
    priority: 2,
    minWidth: '12rem',
    sortable: false,
    exportOptions: (['basic', 'own'] as const).map((value) => ({ value, label: t(`base.roles.${value}`) })),
  },
  // A count: narrow enough to stay beside the role on a phone.
  { key: 'members', label: t('base.roles.columns.members'), cell: 'members', align: 'right', priority: 1, minWidth: '4.5rem' },
  { key: 'permissions', label: t('base.roles.columns.permissions'), cell: 'permissions', align: 'right', priority: 3, minWidth: '7rem' },
]);

const basic = (row: RoleRowOut) => row.origin === 'basic';
const actions = computed<DataTableAction<RoleRowOut>[]>(() =>
  manages.value
    ? [
        { id: 'duplicate', label: t('base.roles.duplicate'), icon: 'ion:copy-outline', pinned: true },
        { id: 'edit', label: t('base.roles.edit'), icon: 'ion:create-outline', menuOnly: true, hidden: (row) => basic(row) || row.mine },
        { id: 'delete', label: t('base.roles.delete'), icon: 'ion:trash-outline', color: 'danger', menuOnly: true, hidden: basic },
      ]
    : [],
);

function onAction({ actionId, row }: { actionId: string; row: RoleRowOut }): void {
  if (actionId === 'duplicate') startFrom(row.key);
  if (actionId === 'edit') openRole(row.key);
  if (actionId === 'delete') ask(row);
}

// ── A new role, from another ──
const creating = ref(false);
const from = ref('');

function startFrom(key: string): void {
  from.value = key;
  creating.value = true;
}

// ── Deleting one of the business's own ──
const remove = useCommand('base.role.delete');
const asking = ref(false);
const deleting = ref<RoleRowOut>();

function ask(row: RoleRowOut): void {
  remove.error.value = null;
  deleting.value = row;
  asking.value = true;
}

async function confirmDelete(): Promise<void> {
  const row = deleting.value;
  if (!row) return;
  try {
    await remove.run({ role: row.key });
  } catch {
    return; // The question shows the refusal.
  }
  asking.value = false;
  toastSuccess(t('base.roles.remove.done', { name: row.label }));
}
</script>

<template>
  <section class="roles">
    <ReconnectingNotice :status="status" />
    <header
      v-if="admin && membersUrl && offered"
      class="roles-head"
    >
      <a
        class="roles-change"
        data-testid="roles-change"
        :href="membersUrl"
        target="_blank"
        rel="noopener"
        @click="openExternalLink(membersUrl, $event)"
      >{{ t('base.roles.change') }}</a>
    </header>
    <DataTable
      testid="roles"
      :title="t('base.employees.tabs.roles')"
      row-key="key"
      :table="list"
      :columns="columns"
      :rows="rows"
      :page-size="10"
      :page-size-options="[]"
      :search-keys="['label']"
      :search-placeholder="t('base.roles.search')"
      :empty-message="t('base.roles.empty')"
      :loading="data === undefined && !failed"
      :error="failed ? t('base.roles.error') : undefined"
      :addable="manages"
      :labels="{ add: t('base.roles.new') }"
      :actions="actions"
      row-clickable
      route-query="roles"
      @update:search="list.searched"
      @row-click="(row: RoleRowOut) => openRole(row.key)"
      @add="startFrom('hub_employee')"
      @action="onAction"
      @retry="refresh()"
    >
      <template #origin="{ row }">
        <StatusPill
          size="sm"
          tone="neutral"
          :label="t(`base.roles.${(row as RoleRowOut).origin}`)"
        />
        <StatusPill
          v-if="(row as RoleRowOut).to_review"
          size="sm"
          tone="warning"
          data-testid="roles-to-review"
          :label="t('base.roles.toReview')"
        />
      </template>
      <template #members="{ row }">
        <span data-testid="roles-members">{{ number((row as RoleRowOut).members) }}</span>
      </template>
      <template #permissions="{ row }">
        <span data-testid="roles-permissions">{{ number((row as RoleRowOut).permissions) }}</span>
      </template>
    </DataTable>
    <NewRoleModal
      v-if="manages"
      v-model:open="creating"
      :roles="rows"
      :from="from"
      @created="openRole"
    />
    <ConfirmDialog
      v-model:open="asking"
      testid="role-delete"
      tone="danger"
      :title="t('base.roles.remove.title')"
      :message="t('base.roles.remove.message', { name: deleting?.label ?? '' })"
      :confirm-label="t('base.roles.delete')"
      confirm-icon="ion:trash-outline"
      :pending="remove.pending.value"
      :error="remove.error.value"
      @confirm="confirmDelete"
    />
  </section>
</template>

<style scoped>
.roles {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.roles-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.roles-change {
  padding: 8px 14px;
  border: 1px solid var(--ion-color-primary);
  border-radius: var(--ep-radius, 12px);
  color: var(--ion-color-primary);
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
}
</style>
