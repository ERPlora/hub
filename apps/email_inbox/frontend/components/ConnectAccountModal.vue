<script setup lang="ts">
// «Connect an account», the window Settings, the inbox and the business's chat open: the address and the password (the
// servers found by the Hub, or written by hand), tried by «Connect»; once the server takes the account it says so
// (`connected`) and the same window goes on with «Who sees it». It says `close` whenever it closes.
import { FormModal, InlineFeedback } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { openExternalLink, useSession } from '@erplora/ui/shell';
import { IonButton, IonInput, IonInputPasswordToggle } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useUnsavedChanges } from '../../../../base/frontend/lib/unsaved-changes';
import { useDiscovery } from '../composables/useDiscovery';
import { useT } from '../../../../base/frontend/lib/translate';
import { emptyServers } from '../lib/servers';
import type { AccountServers } from '../operations/accounts';
import AccessPicker from './AccessPicker.vue';
import ServerFields from './ServerFields.vue';

const TESTID = 'email-inbox-connect';
const GMAIL_HELP = 'https://support.google.com/accounts/answer/185833';

const props = defineProps<{ isOpen: boolean }>();
const emit = defineEmits<{ connected: [account: { id: string; address: string }]; close: [] }>();

const t = useT();
const session = useSession();
const connect = useCommand('email_inbox.account.connect');
const setAccess = useCommand('email_inbox.account.set_access');

const address = ref('');
const password = ref('');
const byHand = ref(false);
const servers = ref<AccountServers>(emptyServers(''));
const connected = ref<{ id: string; address: string } | null>(null);
const people = ref<string[]>([]);
const failure = ref<ApiError | null>(null);
const me = computed(() => session.user.value?.id ?? '');
const found = useDiscovery(() => address.value);

function reset(): void {
  address.value = '';
  password.value = '';
  byHand.value = false;
  servers.value = emptyServers('');
  connected.value = null;
  people.value = me.value ? [me.value] : [];
  failure.value = null;
}
watch(() => props.isOpen, (now) => now && reset(), { immediate: true });
watch(address, (now, before) => {
  // The users of a server written by hand follow the address until they are changed.
  const users = { imap_username: servers.value.imap_username, smtp_username: servers.value.smtp_username };
  servers.value = {
    ...servers.value,
    imap_username: users.imap_username === before ? now : users.imap_username,
    smtp_username: users.smtp_username === before ? now : users.smtp_username,
  };
});
const manual = computed(() => byHand.value || found.notFound.value);

const open = computed({ get: () => props.isOpen, set: (now: boolean) => !now && emit('close') });
const holding = computed(() => !connected.value && (address.value !== '' || password.value !== ''));
const canDismiss = useUnsavedChanges(TESTID, holding);

async function tryAccount(): Promise<void> {
  const typed = { address: address.value.trim(), password: password.value };
  const account = await connect.run(manual.value ? { ...typed, ...servers.value } : typed);
  connected.value = { id: account.id, address: account.address };
  emit('connected', connected.value);
}

async function saveAccess(): Promise<void> {
  if (!connected.value) return;
  await setAccess.run({ account_id: connected.value.id, people: [...new Set([me.value, ...people.value].filter(Boolean))] });
  emit('close');
}

async function submit(): Promise<void> {
  failure.value = null;
  try {
    await (connected.value ? saveAccess() : tryAccount());
  } catch (error) {
    failure.value = error as ApiError;
    if (failure.value.code === 'email_inbox.server_not_found') byHand.value = true;
  }
}
</script>

<template>
  <FormModal
    v-model:open="open"
    size="md"
    phone-layout="fullscreen"
    :testid="TESTID"
    :title="connected ? t('email_inbox.access.title') : t('email_inbox.connect.title')"
    :submit-label="connected ? t('email_inbox.save') : t('email_inbox.connect.submit')"
    :submit-disabled="!connected && found.microsoft.value"
    :pending="connect.pending.value || setAccess.pending.value"
    :error="failure"
    :can-dismiss="canDismiss"
    @submit="submit"
  >
    <template #default="{ fieldErrors }">
      <AccessPicker
        v-if="connected"
        v-model="people"
        :fixed="me"
      />
      <div
        v-else
        class="ei-connect"
      >
        <ion-input
          v-model="address"
          mode="md"
          fill="outline"
          label-placement="floating"
          type="email"
          inputmode="email"
          autocomplete="email"
          name="address"
          data-testid="email-inbox-connect-address"
          :label="t('email_inbox.connect.address')"
          :error-text="fieldErrors.address"
          :class="{ 'ion-invalid ion-touched': fieldErrors.address }"
        />
        <ion-input
          v-model="password"
          mode="md"
          fill="outline"
          label-placement="floating"
          type="password"
          autocomplete="current-password"
          name="password"
          data-testid="email-inbox-connect-password"
          :label="t('email_inbox.connect.password')"
        >
          <ion-input-password-toggle
            slot="end"
            :show-label="t('email_inbox.connect.showPassword')"
            :hide-label="t('email_inbox.connect.hidePassword')"
          />
        </ion-input>
        <InlineFeedback
          v-if="found.gmail.value"
          tone="info"
          data-testid="email-inbox-connect-gmail"
        >
          {{ t('email_inbox.connect.gmail') }}
          <template #actions>
            <a
              class="ei-connect__link"
              data-testid="email-inbox-connect-gmail-help"
              :href="GMAIL_HELP"
              target="_blank"
              rel="noopener noreferrer"
              @click="openExternalLink(GMAIL_HELP, $event)"
            >{{ t('email_inbox.connect.gmailLink') }}</a>
          </template>
        </InlineFeedback>
        <InlineFeedback
          v-if="found.microsoft.value"
          tone="warning"
          data-testid="email-inbox-connect-microsoft"
        >
          {{ t('email_inbox.connect.microsoft') }}
        </InlineFeedback>
        <InlineFeedback
          v-if="found.notFound.value"
          tone="info"
          data-testid="email-inbox-connect-not-found"
        >
          {{ t('email_inbox.connect.notFound') }}
        </InlineFeedback>
        <ServerFields
          v-if="manual"
          v-model="servers"
          :errors="fieldErrors"
        />
        <ion-button
          v-else
          fill="clear"
          size="small"
          class="ei-connect__manual"
          data-testid="email-inbox-connect-manual"
          @click="byHand = true"
        >
          {{ t('email_inbox.connect.manual') }}
        </ion-button>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.ei-connect {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ei-connect__link {
  color: var(--ion-color-primary);
  font-weight: 600;
}
.ei-connect__manual {
  align-self: flex-start;
  min-height: var(--ep-touch-min);
  margin: 0;
}
</style>
