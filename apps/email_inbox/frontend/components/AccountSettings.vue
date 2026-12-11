<script setup lang="ts">
// Settings › the email accounts: every account with its state, who sees it and its last reading on the business clock;
// «+» connects one; per row «Who sees it», «Correct» and «Disconnect» (asked first: the Hub's copy goes, the mailbox
// stays). Microsoft's page comes back here (`useMicrosoftReturn`).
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
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { useMicrosoftReturn } from '../composables/useMicrosoftReturn';
import { useMicrosoftSignIn } from '../composables/useMicrosoftSignIn';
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
type Dialog = 'access' | 'fix' | 'disconnect';

const isMicrosoft = (row: AccountOut) => row.transport === 'graph';
/** A Microsoft account whose permission stopped working is signed in again, not given a password. */
const statusKey = (row: AccountOut) => (isMicrosoft(row) && row.status === 'password_rejected' ? 'signed_out' : row.status);

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const { data, status, error, refresh } = useLive('email_inbox.account.list', { settings: true });
const disconnect = useCommand('email_inbox.account.disconnect');

const connecting = ref(false);
const chosen = ref<AccountOut | null>(null);
const dialog = ref<Dialog | null>(null);
const failure = ref<ApiError | null>(null);
const signIn = useMicrosoftSignIn();
const signingIn = ref<string | null>(null);
const { back, done } = useMicrosoftReturn();

function closeConnect(): void {
  connecting.value = false;
  done();
}

// Back from Microsoft's page, «Connect an account» says it is connecting: an account signed in again then says so and
// closes it; anything else goes on there.
watch(
  back,
  (now) => {
    if (now?.state === 'connected' && now.account?.reconnected) {
      toastSuccess(t('email_inbox.microsoft.reconnected', { address: now.account.address }));
      closeConnect();
    } else if (now) connecting.value = true;
  },
  { immediate: true },
);


/** In the table, a signed-out Microsoft account's chip says it in two words; under the opened row, in full. */
function chipLabel(row: AccountOut, detail: boolean): string {
  const key = statusKey(row);
  return t(`email_inbox.settings.status.${key === 'signed_out' && !detail ? 'signedOutShort' : key}`);
}

const actions = computed<DataTableAction<AccountOut>[]>(() => [
  { id: 'access', label: t('email_inbox.settings.actions.access'), icon: 'ion:people-outline' },
  { id: 'fix', label: t('email_inbox.settings.actions.fix'), icon: 'ion:key-outline', hidden: isMicrosoft },
  {
    id: 'signInAgain',
    label: t('email_inbox.settings.actions.signInAgain'),
    icon: 'ion:log-in-outline',
    hidden: (row) => !isMicrosoft(row),
    loading: (row) => signingIn.value === row.id,
  },
  { id: 'disconnect', label: t('email_inbox.settings.actions.disconnect'), icon: 'ion:trash-outline', color: 'danger', menuOnly: true },
]);

const columns = computed<DataTableColumn<AccountOut>[]>(() => [
  { key: 'address', label: t('email_inbox.settings.columns.account'), cell: 'account' },
  { key: 'status', label: t('email_inbox.settings.columns.status'), priority: 2, cell: 'status', format: (_, row) => t(`email_inbox.settings.status.${statusKey(row)}`) },
  { key: 'people', label: t('email_inbox.settings.columns.people'), priority: 3, format: (_, row) => (row.people ?? []).map((person) => person.name).join(', ') },
  {
    key: 'synced_at',
    label: t('email_inbox.settings.columns.lastRead'),
    priority: 4,
    format: (value) => (value ? formatDateTime(String(value), locale.value, { timeZone: zone.value }) : '—'),
  },
]);

async function signInAgain(row: AccountOut): Promise<void> {
  signingIn.value = row.id;
  try {
    await signIn.start({ address: row.address, accountId: row.id });
  } catch (refused) {
    signingIn.value = null;
    toastError((refused as ApiError).message);
  }
}

function onAction(event: { actionId: string; row: AccountOut }): void {
  if (event.actionId === 'signInAgain') {
    void signInAgain(event.row);
    return;
  }
  chosen.value = event.row;
  failure.value = null;
  dialog.value = event.actionId as Dialog;
}

const dialogOpen = (name: Dialog) =>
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
    :entity-label="{ one: t('email_inbox.settings.entity.one'), many: t('email_inbox.settings.entity.many') }"
    :loading="status === 'loading'"
    :error="error ? t('email_inbox.settings.loadError') : undefined"
    :labels="{ add: t('email_inbox.accounts.connect'), loadError: t('email_inbox.settings.loadError'), retry: t('email_inbox.retry') }"
    :columns="columns"
    :actions="actions"
    route-query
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
    <template #status="{ row, detail }">
      <StatusPill
        size="sm"
        data-testid="email-inbox-settings-status"
        :tone="TONES[row.status as AccountStatus]"
        :busy="row.status === 'importing'"
        :label="chipLabel(row as AccountOut, detail)"
        :title="t(`email_inbox.settings.status.${statusKey(row as AccountOut)}`)"
        :aria-label="t(`email_inbox.settings.status.${statusKey(row as AccountOut)}`)"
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
    :returned="back"
    @close="closeConnect"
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
