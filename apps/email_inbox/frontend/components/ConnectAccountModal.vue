<script setup lang="ts">
// «Connect an account», the window Settings, the inbox and the business's chat open: the address and the password,
// with the servers the Hub found (or written by hand) in «Advanced settings», tried by «Connect»; once the server takes
// the account it says so (`connected`) and the same window goes on with «Who sees it». An address whose email is at
// Microsoft signs in with Microsoft instead (`returned`: back from Microsoft's page). It says `close` whenever it closes.
import { FormModal, InlineFeedback } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import {
  IonAccordion,
  IonAccordionGroup,
  IonButton,
  IonGrid,
  IonInput,
  IonInputPasswordToggle,
  IonItem,
  IonLabel,
  IonNote,
  IonSpinner,
} from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useUnsavedChanges } from '../../../../base/frontend/lib/unsaved-changes';
import { useDiscovery } from '../composables/useDiscovery';
import type { MicrosoftReturn } from '../composables/useMicrosoftReturn';
import { useT } from '../../../../base/frontend/lib/translate';
import { emptyServers } from '../lib/servers';
import type { AccountServers } from '../operations/accounts';
import AccessPicker from './AccessPicker.vue';
import GoogleAppPassword from './GoogleAppPassword.vue';
import MicrosoftSignIn from './MicrosoftSignIn.vue';
import ServerFields from './ServerFields.vue';

const TESTID = 'email-inbox-connect';
/** Ionic's accordion group names the open accordion by its value: this one is «advanced». */
const ADVANCED = 'advanced';
/** The refusals of «Connect» about the servers themselves: «Advanced settings» opens to correct them. */
const ABOUT_THE_SERVERS = new Set(['email_inbox.server_not_found', 'email_inbox.server_not_allowed', 'email_inbox.server_unreachable']);
/** Said beside the Microsoft button, with the link for the administrator, not at the top. */
const ADMIN_APPROVAL = 'email_inbox.microsoft_admin_approval';

const props = withDefaults(defineProps<{ isOpen: boolean; returned?: MicrosoftReturn | null }>(), { returned: null });
const emit = defineEmits<{ connected: [account: { id: string; address: string }]; close: [] }>();

const t = useT();
const session = useSession();
const connect = useCommand('email_inbox.account.connect');
const setAccess = useCommand('email_inbox.account.set_access');

const address = ref('');
const password = ref('');
const advanced = ref(false);
const servers = ref<AccountServers>(emptyServers(''));
const connected = ref<{ id: string; address: string } | null>(null);
const people = ref<string[]>([]);
const failure = ref<ApiError | null>(null);
const me = computed(() => session.user.value?.id ?? '');
const found = useDiscovery(() => address.value);
const connecting = computed(() => props.returned?.state === 'connecting');
const attempt = computed(() => props.returned?.attempt ?? null);
/** The account a failed sign-in with Microsoft was signing in again. */
const signingInAgain = computed(() => attempt.value?.accountId);
// A sign-in that came back for this very address says it is Microsoft's, whatever a new lookup answers.
const atMicrosoft = computed(() => found.signIn.value || (!!attempt.value && address.value.trim() === attempt.value.address));
const withMicrosoft = computed(() => !connected.value && (connecting.value || atMicrosoft.value));
const approvalMessage = computed(() => (failure.value?.code === ADMIN_APPROVAL ? failure.value.message : ''));

function reset(): void {
  address.value = '';
  password.value = '';
  advanced.value = false;
  servers.value = emptyServers('');
  connected.value = null;
  people.value = me.value ? [me.value] : [];
  failure.value = null;
}
watch(() => props.isOpen, (now) => now && reset(), { immediate: true });
// Back from Microsoft's page: the account connected goes on with «Who sees it»; a refusal comes back to its address.
watch(
  () => props.returned,
  (back) => {
    if (back?.attempt) address.value = back.attempt.address;
    if (back?.state === 'failed') failure.value = back.failure;
    if (back?.state === 'connected' && back.account && !back.account.reconnected) {
      connected.value = { id: back.account.id, address: back.account.address };
      emit('connected', connected.value);
    }
  },
  { immediate: true },
);
watch(address, (now, before) => {
  // The users of a server written by hand follow the address until they are changed.
  const users = { imap_username: servers.value.imap_username, smtp_username: servers.value.smtp_username };
  servers.value = {
    ...servers.value,
    imap_username: users.imap_username === before ? now : users.imap_username,
    smtp_username: users.smtp_username === before ? now : users.smtp_username,
  };
});
// What the Hub found is written in «Advanced settings», to correct it, and goes when the address changes unless it was
// corrected; nothing found, it opens by itself.
watch(found.servers, (now, before) => {
  if (now) servers.value = { ...now };
  else if (before && servers.value.imap_host === before.imap_host && servers.value.smtp_host === before.smtp_host) {
    servers.value = { ...emptyServers(''), imap_username: servers.value.imap_username, smtp_username: servers.value.smtp_username };
  }
});
watch(found.notFound, (now) => {
  if (now) advanced.value = true;
});

/** The group's own change: a field inside it speaks with an `ionChange` too, which bubbles up to it. */
function fold(event: CustomEvent<{ value: unknown }>): void {
  if (event.target === event.currentTarget) advanced.value = event.detail.value === ADVANCED;
}

const open = computed({ get: () => props.isOpen, set: (now: boolean) => !now && emit('close') });
const holding = computed(() => !connected.value && !connecting.value && (address.value !== '' || password.value !== ''));
const title = computed(() => {
  if (connected.value) return t('email_inbox.access.title');
  return signingInAgain.value ? t('email_inbox.microsoft.signInAgain') : t('email_inbox.connect.title');
});
const canDismiss = useUnsavedChanges(TESTID, holding);

async function tryAccount(): Promise<void> {
  const typed = { address: address.value.trim(), password: password.value };
  const account = await connect.run(advanced.value ? { ...typed, ...servers.value } : typed);
  connected.value = { id: account.id, address: account.address };
  emit('connected', connected.value);
}

async function saveAccess(): Promise<void> {
  if (!connected.value) return;
  await setAccess.run({ account_id: connected.value.id, people: [...new Set([me.value, ...people.value].filter(Boolean))] });
  emit('close');
}

async function submit(): Promise<void> {
  if (withMicrosoft.value) return;
  failure.value = null;
  try {
    await (connected.value ? saveAccess() : tryAccount());
  } catch (error) {
    failure.value = error as ApiError;
    if (ABOUT_THE_SERVERS.has(failure.value.code)) advanced.value = true;
  }
}
</script>

<template>
  <FormModal
    v-model:open="open"
    size="md"
    phone-layout="fullscreen"
    :testid="TESTID"
    :title="title"
    :submit-label="connected ? t('email_inbox.save') : t('email_inbox.connect.submit')"
    :submit-disabled="!connected && found.microsoft.value"
    :pending="connect.pending.value || setAccess.pending.value"
    :error="approvalMessage ? null : failure"
    :can-dismiss="canDismiss"
    @submit="submit"
  >
    <template #default="{ fieldErrors }">
      <AccessPicker
        v-if="connected"
        v-model="people"
        :fixed="me"
      />
      <ion-note
        v-else-if="connecting"
        role="status"
        class="ei-connect__looking"
        data-testid="email-inbox-connect-microsoft-connecting"
      >
        <ion-spinner
          name="crescent"
          aria-hidden="true"
        />
        <span>{{ t('email_inbox.microsoft.connecting') }}</span>
      </ion-note>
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
          :readonly="Boolean(signingInAgain)"
          :label="t('email_inbox.connect.address')"
          :error-text="fieldErrors.address"
          :class="{ 'ion-invalid ion-touched': fieldErrors.address }"
        />
        <ion-note
          v-if="found.looking.value"
          role="status"
          class="ei-connect__looking"
          data-testid="email-inbox-connect-looking"
        >
          <ion-spinner
            name="crescent"
            aria-hidden="true"
          />
          <span>{{ t('email_inbox.connect.looking') }}</span>
        </ion-note>
        <GoogleAppPassword v-if="found.gmail.value" />
        <MicrosoftSignIn
          v-if="atMicrosoft"
          :address="address.trim()"
          :account-id="signingInAgain"
          :approval-message="approvalMessage"
          :admin-consent-url="attempt?.adminConsentUrl"
        />
        <ion-input
          v-if="!atMicrosoft"
          v-model="password"
          mode="md"
          fill="outline"
          label-placement="floating"
          type="password"
          autocomplete="current-password"
          name="password"
          data-testid="email-inbox-connect-password"
          :label="found.gmail.value ? t('email_inbox.connect.appPassword') : t('email_inbox.connect.password')"
          :error-text="fieldErrors.password"
          :class="{ 'ion-invalid ion-touched': fieldErrors.password }"
        >
          <ion-input-password-toggle
            slot="end"
            :show-label="t('email_inbox.connect.showPassword')"
            :hide-label="t('email_inbox.connect.hidePassword')"
          />
        </ion-input>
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
        <ion-accordion-group
          v-if="!atMicrosoft"
          data-testid="email-inbox-connect-advanced"
          :value="advanced ? ADVANCED : undefined"
          @ion-change="fold"
        >
          <ion-accordion :value="ADVANCED">
            <ion-item
              slot="header"
              lines="none"
              class="ei-connect__advanced"
              data-testid="email-inbox-connect-advanced-toggle"
            >
              <ion-label>{{ t('email_inbox.connect.advanced') }}</ion-label>
            </ion-item>
            <ion-grid
              slot="content"
              class="ion-no-padding ei-connect__servers"
            >
              <ServerFields
                v-model="servers"
                :errors="fieldErrors"
              />
            </ion-grid>
          </ion-accordion>
        </ion-accordion-group>
      </div>
    </template>
    <template
      v-if="withMicrosoft"
      #footer="{ cancel }"
    >
      <ion-button
        fill="clear"
        data-testid="email-inbox-connect-cancel"
        @click="cancel"
      >
        {{ t('email_inbox.cancel') }}
      </ion-button>
    </template>
  </FormModal>
</template>

<style scoped>
.ei-connect {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ei-connect__looking {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ei-connect__looking ion-spinner {
  width: 18px;
  height: 18px;
}
.ei-connect__advanced {
  --padding-start: 0;
  --inner-padding-end: 0;
  --background: transparent;
  --min-height: var(--ep-touch-min);
}
.ei-connect__servers {
  padding-top: 8px;
}
</style>
