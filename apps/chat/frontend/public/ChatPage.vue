<script setup lang="ts">
// The chat page a customer opens without a session, at `/chat` or with an email's link at `/chat/<key>`: one Bootstrap
// card with one header, every call through base's public door. Its HTML wears the business's published website (base's
// `public_page`): its colours, letters and mode, and around the card its bar and footer, or nothing around it inside the
// website's own window. Alone, the header has the business's logo and name with «Chat»; under the website's bar, which
// names the business, the way back to the website and «Chat»; in the website's window, the name and logo of its bar,
// «Chat» and the close button, which asks the website to close it, as Escape does. The heading wears the website's
// display letters (site.css's `ws-display`). Closed, the page says so and leads to
// the website, and an email's link to stop the emails still works; a message that finds it closed turns it to say so.
import { ApiError } from '@erplora/ui/sdk';
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { ownImageUrl } from '../../../../base/frontend/lib/own-image';
import { closeTheWindow, pageShown } from '../../../../base/frontend/lib/public-window';
import type { ConversationLink } from '../composables/useConversationKey';
import { useTopAfterKeyboard } from '../composables/useTopAfterKeyboard';
import type { ChatDoor } from '../lib/door';
import type { PublicPageOut } from '../../../../frontend/generated/operation-types/chat';
import ChatClosedEmails from './ChatClosedEmails.vue';
import ChatConversation from './ChatConversation.vue';

const props = defineProps<{
  door: ChatDoor;
  /** What the page's address brings: an email's key, and whether it is the link to stop the emails. */
  link: ConversationLink;
  /** The page is the frame of the website's chat window. */
  framed: boolean;
}>();

const { t } = useBaseI18n();
const { api, slug, look, recaptchaSiteKey } = props.door;
const page = shallowRef<PublicPageOut | null>(null);
const loadError = shallowRef<ApiError | null>(null);
/** Where the card is: the website's window, under the website's bar, or alone. */
const place = props.framed ? 'window' : look ? 'site' : 'alone';
const business = computed(() => page.value?.business_name || t('chat.door.businessFallback'));
/** Who the header says the chat is of: nobody under the website's bar, which says it; in its window, as its bar does. */
const named = computed(() => {
  if (place === 'site') return { name: '', logo: '' };
  if (place === 'window' && look) return { name: look.name, logo: ownImageUrl(look.logo_url) };
  return { name: page.value?.business_name ?? '', logo: ownImageUrl(page.value?.logo_url ?? '') };
});
const back = computed(() => (props.framed ? '' : (page.value?.website_url ?? '')));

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

function escape(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeTheWindow();
}

watch(page, (loaded) => {
  if (loaded) document.title = t('chat.door.conversation', { business: business.value });
});
onMounted(() => {
  if (!props.framed) return;
  document.addEventListener('keydown', escape);
  // Its header, with the close button, is on screen: the website's window may drop its own.
  pageShown();
});
onBeforeUnmount(() => document.removeEventListener('keydown', escape));
useTopAfterKeyboard();

void load();
</script>

<template>
  <section
    :class="['card chat-card', `chat-card--${place}`]"
    data-testid="chat-door"
  >
    <header class="card-header bg-body d-flex align-items-center gap-2 px-3 py-2">
      <a
        v-if="back"
        class="btn btn-link text-body p-1 lh-1"
        data-testid="chat-door-back"
        :href="back"
        :aria-label="$t('chat.door.backToWebsite')"
        :title="$t('chat.door.backToWebsite')"
      >
        <span
          class="ws-icon chat-icon-back fs-4"
          aria-hidden="true"
        />
      </a>
      <img
        v-if="named.logo"
        class="chat-card__logo rounded"
        data-testid="chat-door-business-logo"
        :src="named.logo"
        alt=""
      >
      <div class="flex-grow-1 overflow-hidden">
        <template v-if="named.name">
          <h1
            class="h6 mb-0 text-truncate ws-display"
            data-testid="chat-door-business-name"
          >
            {{ named.name }}
          </h1>
          <p
            class="small text-body-secondary mb-0"
            data-testid="chat-door-title"
          >
            {{ $t('chat.door.title') }}
          </p>
        </template>
        <h1
          v-else
          class="h5 mb-0 ws-display"
          data-testid="chat-door-title"
        >
          {{ $t('chat.door.title') }}
        </h1>
      </div>
      <button
        v-if="framed"
        type="button"
        class="btn-close"
        data-testid="chat-door-close"
        :aria-label="$t('chat.door.close')"
        :title="$t('chat.door.close')"
        @click="closeTheWindow()"
      />
    </header>
    <div
      v-if="loadError"
      class="card-body"
    >
      <div
        class="alert alert-danger"
        role="alert"
        data-testid="chat-door-error"
      >
        <p class="fw-semibold mb-1">
          {{ $t('chat.door.loadError') }}
        </p>
        <p class="mb-2">
          {{ loadError.message }}
        </p>
        <button
          type="button"
          class="btn btn-sm btn-outline-danger"
          data-testid="chat-door-retry"
          @click="load"
        >
          {{ $t('chat.door.retry') }}
        </button>
      </div>
    </div>
    <p
      v-else-if="!page"
      class="card-body text-center text-body-secondary my-auto"
      role="status"
      data-testid="chat-door-loading"
    >
      <span
        class="spinner-border spinner-border-sm me-2"
        aria-hidden="true"
      />{{ $t('chat.door.loading') }}
    </p>
    <div
      v-else-if="!page.open"
      class="card-body chat-card__closed"
    >
      <div
        class="text-center my-4"
        data-testid="chat-door-closed"
      >
        <span
          class="ws-icon ws-icon-chat display-6 d-block mx-auto mb-2 text-body-secondary"
          aria-hidden="true"
        />
        <p class="h5">
          {{ $t('chat.door.closed', { business }) }}
        </p>
        <a
          v-if="page.website_url"
          class="btn btn-outline-primary mt-2"
          data-testid="chat-door-to-website"
          :href="page.website_url"
          target="_top"
        >
          {{ $t('chat.door.toWebsite') }}
        </a>
      </div>
      <ChatClosedEmails
        :api="api"
        :slug="slug"
        :link="link"
      />
    </div>
    <ChatConversation
      v-else
      :api="api"
      :slug="slug"
      :link="link"
      :business-name="business"
      :privacy-policy-url="page.privacy_policy_url"
      :recaptcha-site-key="recaptchaSiteKey"
      @closed="closed"
    />
  </section>
</template>
