<script setup lang="ts">
// The chat page a customer opens without a session, at `/chat` or with an email's link at `/chat/<key>`, whose HTML
// base's public door serves: the business's logo and name with «Chat» on top, then the conversation, every call through
// that door. With the business's website published, a way back to it goes first, save in the website's own window (the
// page as its frame), whose close button is there. Closed, it says so and leads to the website, and an email's link to
// stop the emails still works; a message that finds it closed turns it to say so.
import { EmptyState, InlineFeedback } from '@erplora/ui/components';
import { ApiError, useLiveClient } from '@erplora/ui/sdk';
import { IonButton, IonPage, IonSpinner } from '@ionic/vue';
import { shallowRef } from 'vue';
import { useRoute } from 'vue-router';

import ChatClosedEmails from '../components/ChatClosedEmails.vue';
import ChatColumn from '../components/ChatColumn.vue';
import ChatConversation from '../components/ChatConversation.vue';
import { linkOf } from '../composables/useConversationKey';
import { openDoor } from '../lib/door';
import type { PublicPageOut } from '../operations';

const link = linkOf(useRoute());
const { api, recaptchaSiteKey, slug } = openDoor(useLiveClient().config);
/** The page is the frame of the website's chat window (its own host frames it). */
const framed = !!window.frameElement;
const page = shallowRef<PublicPageOut | null>(null);
const loadError = shallowRef<ApiError | null>(null);

async function load(): Promise<void> {
  loadError.value = null;
  try {
    page.value = await api.call('chat.public.page', {});
  } catch (failure) {
    loadError.value = failure instanceof ApiError ? failure : new ApiError(0, 'client_error', String(failure));
  }
}

function closed(): void {
  if (page.value) page.value = { ...page.value, open: false };
}

void load();
</script>

<template>
  <ion-page data-testid="chat-door">
    <ChatColumn
      :business-name="page?.business_name ?? ''"
      :logo-url="page?.logo_url ?? ''"
      :website-url="framed ? '' : page?.website_url"
    >
      <InlineFeedback
        v-if="loadError"
        class="ion-margin"
        tone="danger"
        role="alert"
        data-testid="chat-door-error"
        :heading="$t('chat.door.loadError')"
      >
        {{ loadError.message }}
        <template #actions>
          <ion-button
            fill="clear"
            data-testid="chat-door-retry"
            @click="load"
          >
            {{ $t('chat.door.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <p
        v-else-if="!page"
        class="ion-text-center ion-padding"
        role="status"
        data-testid="chat-door-loading"
      >
        <ion-spinner
          name="crescent"
          aria-hidden="true"
        />
        {{ $t('chat.door.loading') }}
      </p>
      <template v-else-if="!page.open">
        <EmptyState
          icon="ion:chatbubbles-outline"
          data-testid="chat-door-closed"
          :heading="$t('chat.door.closed', { business: page.business_name || $t('chat.door.businessFallback') })"
        >
          <template
            v-if="page.website_url"
            #action
          >
            <ion-button
              fill="outline"
              data-testid="chat-door-to-website"
              :href="page.website_url"
              target="_top"
            >
              {{ $t('chat.door.toWebsite') }}
            </ion-button>
          </template>
        </EmptyState>
        <ChatClosedEmails
          :api="api"
          :slug="slug"
          :link="link"
        />
      </template>
      <ChatConversation
        v-else
        :api="api"
        :slug="slug"
        :link="link"
        :business-name="page.business_name || $t('chat.door.businessFallback')"
        :privacy-policy-url="page.privacy_policy_url"
        :recaptcha-site-key="recaptchaSiteKey"
        @closed="closed"
      />
    </ChatColumn>
  </ion-page>
</template>
