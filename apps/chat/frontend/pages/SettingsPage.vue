<script setup lang="ts">
// Chat → Settings: the account of the Email inbox the chat uses, its page's state with its link and QR, and whether the
// website shows the chat's button, live. «Save» sends only what was touched, the account by its address. Without any
// account in the inbox, only the first card, which opens the inbox's own window to connect one.
import { InlineFeedback, SettingsFormFooter, useSettingsForm } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { IonButton, IonSpinner, IonToggle } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import ConnectAccountModal from '../../../email_inbox/frontend/components/ConnectAccountModal.vue';
import AccountCard from '../components/AccountCard.vue';
import ChatPageCard from '../components/ChatPageCard.vue';
import type { SettingsOut } from '../operations';
import '../../../../base/frontend/settings.css';

interface Form {
  account: string;
  website_button: boolean;
}

/** The failures that replace the page with a notice, by the hook they paint. */
const BLOCKING: Record<string, 'inactive' | 'forbidden'> = { app_inactive: 'inactive', permission_denied: 'forbidden' };

const { data: saved, error: settingsError, refresh: reloadSettings } = useLive('chat.settings.get', {});
const { data: inbox, error: inboxError, refresh: reloadInbox } = useLive('email_inbox.account.list', { settings: true });
const { data: business } = useLive('base.business.get', {});
const settingsForm = useSettingsForm(saved, useCommand('chat.settings.update'), { toForm });
const { form, set } = settingsForm;
const connecting = shallowRef(false);

const accounts = computed(() => inbox.value?.rows ?? []);
const loadError = computed(() => settingsError.value ?? inboxError.value);
const blocked = computed(() => BLOCKING[loadError.value?.code ?? ''] ?? null);
const ready = computed(() => !!form.value && !!inbox.value);

function toForm(settings: SettingsOut): Form {
  return { account: settings.account_address, website_button: settings.website_button };
}

function retry(): void {
  reloadSettings();
  reloadInbox();
}
</script>

<template>
  <AppPage
    :title="$t('chat.settings.title')"
    content-layout="detail"
  >
    <InlineFeedback
      v-if="blocked"
      tone="warning"
      :data-testid="`chat-settings-${blocked}`"
      :heading="blocked === 'inactive' ? $t('chat.settings.appInactive') : $t('chat.settings.forbidden')"
    />
    <InlineFeedback
      v-else-if="loadError && !ready"
      tone="danger"
      role="alert"
      data-testid="chat-settings-load-error"
      :heading="$t('chat.settings.loadError')"
    >
      {{ loadError.message }}
      <template #actions>
        <ion-button
          fill="clear"
          data-testid="chat-settings-retry"
          @click="retry"
        >
          {{ $t('chat.settings.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <p
      v-else-if="!form || !ready"
      role="status"
      data-testid="chat-settings-loading"
    >
      <ion-spinner
        name="crescent"
        aria-hidden="true"
      />
      {{ $t('chat.settings.loading') }}
    </p>
    <form
      v-else
      data-testid="chat-settings"
      novalidate
      @submit.prevent="settingsForm.save()"
    >
      <AccountCard
        :accounts="accounts"
        :account="form.account"
        @update:account="set('account', $event)"
        @connect="connecting = true"
      />
      <template v-if="accounts.length && saved">
        <ChatPageCard
          :open="saved.open"
          :url="saved.page_url"
          :business-name="business?.name ?? ''"
          :logo-url="business?.logo_url ?? ''"
        />
        <section
          class="settings-card"
          data-testid="chat-website"
        >
          <ion-toggle
            data-testid="chat-website-toggle"
            justify="space-between"
            :checked="form.website_button"
            @ion-change="set('website_button', $event.detail.checked)"
          >
            {{ $t('chat.website.title') }}
          </ion-toggle>
          <p
            class="settings-card__help"
            data-testid="chat-website-state"
          >
            {{ form.website_button ? $t('chat.website.visible') : $t('chat.website.hidden') }}
          </p>
        </section>
        <SettingsFormFooter
          :settings="settingsForm"
          testid="chat-settings"
          :save-label="$t('chat.settings.save')"
          :saved-label="$t('chat.settings.saved')"
          :error-heading="$t('chat.settings.saveError')"
        />
      </template>
    </form>
    <ConnectAccountModal
      :is-open="connecting"
      @connected="set('account', $event.address)"
      @close="connecting = false"
    />
  </AppPage>
</template>
