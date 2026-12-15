<script setup lang="ts">
// Chat → Settings: whether the chat page is open to customers, with its link and QR, and whether the website shows the
// chat's button, live. «Save» sends only what was touched. Its tab bar is the app's menu, with the conversations.
import { InlineFeedback, SettingsFormFooter, useSettingsForm } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { IonButton, IonSpinner, IonToggle } from '@ionic/vue';
import { computed } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import ChatPageCard from '../components/ChatPageCard.vue';
import type { SettingsOut } from '../operations';
import '../../../../base/frontend/settings.css';

interface Form {
  open: boolean;
  website_button: boolean;
}

/** The failures that replace the page with a notice, by the hook they paint. */
const BLOCKING: Record<string, 'inactive' | 'forbidden'> = { app_inactive: 'inactive', permission_denied: 'forbidden' };

const tabs = useAppTabs('chat');
const { data: saved, error: loadError, refresh: retry } = useLive('chat.settings.get', {});
const { data: business } = useLive('base.business.get', {});
const settingsForm = useSettingsForm(saved, useCommand('chat.settings.update'), { toForm });
const { form, set } = settingsForm;

const blocked = computed(() => BLOCKING[loadError.value?.code ?? ''] ?? null);

function toForm(settings: SettingsOut): Form {
  return { open: settings.open, website_button: settings.website_button };
}
</script>

<template>
  <AppPage
    :title="$t('chat.settings.title')"
    content-layout="detail"
    :tabs="tabs"
    :tabs-label="$t('chat.settings.title')"
  >
    <InlineFeedback
      v-if="blocked"
      tone="warning"
      :data-testid="`chat-settings-${blocked}`"
      :heading="blocked === 'inactive' ? $t('chat.settings.appInactive') : $t('chat.settings.forbidden')"
    />
    <InlineFeedback
      v-else-if="loadError && !form"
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
      v-else-if="!form || !saved"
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
      <ChatPageCard
        :open="form.open"
        :url="saved.page_url"
        :business-name="business?.name ?? ''"
        :logo-url="business?.logo_url ?? ''"
        @update:open="set('open', $event)"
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
    </form>
  </AppPage>
</template>
