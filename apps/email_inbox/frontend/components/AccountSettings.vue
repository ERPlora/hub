<script setup lang="ts">
// Settings › the email accounts: every account with its state, who sees it and its last reading on the business clock;
// «+» connects one; per row «Who sees it», «Correct» and «Disconnect» (asked first: the Hub's copy goes, the mailbox
// stays).
import {
  type DataTableAction,
  type DataTableColumn,
  ConfirmDialog,
  DataTable,
  EmptyState,
  formatDateTime,
  StatusPill,
} from '@erplora/ui/components';
import { type ApiError, useCommand, useLive } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref } from 'vue';

import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import type { AccountOut, AccountStatus } from '../operations/accounts';
import AccessModal from './AccessModal.vue';
import ConnectAccountModal from './ConnectAccountModal.vue';
import FixAccountModal from './FixAccountModal.vue';

const TONES: Record<AccountStatus, 'success' | 'info' | 'danger' | 'warning'> = {
  connected: 'success',
  importing: 'info',
  password_rejected: 'danger',
  unreachable: 'warning',
};

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const { data, status, error, refresh } = useLive('email_inbox.account.list', { settings: true });
const disconnect = useCommand('email_inbox.account.disconnect');

const connecting = ref(false);
const chosen = ref<AccountOut | null>(null);
const dialog = ref<'access' | 'fix' | 'disconnect' | null>(null);
const failure = ref<ApiError | null>(null);

const actions = computed<DataTableAction<AccountOut>[]>(() => [
  { id: 'access', label: t('email_inbox.settings.actions.access'), icon: 'ion:people-outline' },
  { id: 'fix', label: t('email_inbox.settings.actions.fix'), icon: 'ion:key-outline' },
  { id: 'disconnect', label: t('email_inbox.settings.actions.disconnect'), icon: 'ion:trash-outline', color: 'danger', menuOnly: true },
]);

const columns = computed<DataTableColumn<AccountOut>[]>(() => [
  { key: 'address', label: t('email_inbox.settings.columns.account'), priority: 'high', cell: 'account' },
  { key: 'status', label: t('email_inbox.settings.columns.status'), cell: 'status', format: (v) => t(`email_inbox.settings.status.${String(v)}`) },
  { key: 'people', label: t('email_inbox.settings.columns.people'), format: (_, row) => (row.people ?? []).map((person) => person.name).join(', ') },
  {
    key: 'synced_at',
    label: t('email_inbox.settings.columns.lastRead'),
    priority: 'low',
    format: (value) => (value ? formatDateTime(String(value), locale.value, { timeZone: zone.value }) : '—'),
  },
]);

function onAction(event: { actionId: string; row: AccountOut }): void {
  chosen.value = event.row;
  failure.value = null;
  dialog.value = event.actionId as 'access' | 'fix' | 'disconnect';
}

const dialogOpen = (name: 'access' | 'fix' | 'disconnect') =>
  computed({ get: () => dialog.value === name, set: (now: boolean) => (dialog.value = now ? name : null) });
const accessOpen = dialogOpen('access');
const fixOpen = dialogOpen('fix');
const disconnectOpen = dialogOpen('disconnect');

async function confirmDisconnect(): Promise<void> {
  if (!chosen.value) return;
  failure.value = null;
  try {
    await disconnect.run({ account_id: chosen.value.id });
    dialog.value = null;
    toastSuccess(t('email_inbox.settings.disconnected'));
  } catch (refused) {
    const reason = (refused as ApiError).message;
    failure.value = { ...(refused as ApiError), message: `${t('email_inbox.settings.disconnectError')}: ${reason}` } as ApiError;
  }
}
</script>

<template>
  <DataTable
    testid="email-inbox-settings"
    fill
    addable
    :rows="data?.rows ?? []"
    :row-key="(row: AccountOut) => row.id"
    :views="['table', 'cards']"
    :card-title="(row: AccountOut) => row.address"
    card-title-column="address"
    :entity-label="{ one: t('email_inbox.settings.entity.one'), many: t('email_inbox.settings.entity.many') }"
    :loading="status === 'loading'"
    :error="error ? t('email_inbox.settings.loadError') : undefined"
    :labels="{ add: t('email_inbox.accounts.connect'), loadError: t('email_inbox.settings.loadError'), retry: t('email_inbox.retry') }"
    :columns="columns"
    :actions="actions"
    @add="connecting = true"
    @action="onAction"
    @retry="refresh()"
  >
    <template #account="{ row }">
      <span
        class="ei-settings__account"
        :data-testid="`email-inbox-settings-account-${row.id}`"
      >
        <strong>{{ row.address }}</strong>
        <span
          v-if="row.is_chat"
          class="ei-settings__chat"
        >{{ t('email_inbox.accounts.chat') }}</span>
      </span>
    </template>
    <template #status="{ row }">
      <StatusPill
        size="sm"
        data-testid="email-inbox-settings-status"
        :tone="TONES[row.status as AccountStatus]"
        :busy="row.status === 'importing'"
        :label="t(`email_inbox.settings.status.${row.status}`)"
      />
    </template>
    <template #empty>
      <EmptyState
        icon="mail-outline"
        :heading="t('email_inbox.inbox.noAccounts')"
      >
        <template #action>
          <ion-button
            data-testid="email-inbox-settings-connect-first"
            @click="connecting = true"
          >
            {{ t('email_inbox.accounts.connect') }}
          </ion-button>
        </template>
      </EmptyState>
    </template>
  </DataTable>
  <ConnectAccountModal
    :is-open="connecting"
    @close="connecting = false"
  />
  <AccessModal
    v-model:open="accessOpen"
    :account="chosen"
  />
  <FixAccountModal
    v-model:open="fixOpen"
    :account="chosen"
  />
  <ConfirmDialog
    v-model:open="disconnectOpen"
    tone="danger"
    testid="email-inbox-disconnect"
    :title="t('email_inbox.settings.disconnectTitle', { address: chosen?.address ?? '' })"
    :message="t('email_inbox.settings.disconnectMessage')"
    :confirm-label="t('email_inbox.settings.actions.disconnect')"
    :pending="disconnect.pending.value"
    :error="failure"
    @confirm="confirmDisconnect"
  />
</template>

<style scoped>
.ei-settings__account {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.ei-settings__chat {
  padding: 0 8px;
  border-radius: var(--ep-radius-pill);
  background: var(--ep-primary-tint);
  color: var(--ep-primary-text);
  font-size: 0.75rem;
  font-weight: 600;
}
</style>
