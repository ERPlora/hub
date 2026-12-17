<script setup lang="ts">
// The frame of the chat page: the business's logo and name with «Chat» on top and the page's content under it, taking
// the rest of the height, with the way back to the business's website before them when it has one. On a phone it is the
// whole screen; on a computer, a reading column in the middle.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';

import PublicHeader from '../../../../base/frontend/components/PublicHeader.vue';

defineProps<{
  businessName: string;
  logoUrl: string;
  /** Where the business's published website is; '' without a way back to it. */
  websiteUrl?: string;
  /** The website's bar above names the business: «Chat» is the column's heading, not a line under a name. */
  underSiteBar?: boolean;
}>();
</script>

<template>
  <div
    class="chat-column"
    data-testid="chat-column"
  >
    <div class="chat-column__frame">
      <div :class="['chat-column__header', { 'chat-column__header--heading': underSiteBar }]">
        <ion-button
          v-if="websiteUrl"
          fill="clear"
          :href="websiteUrl"
          :aria-label="$t('chat.door.backToWebsite')"
          :title="$t('chat.door.backToWebsite')"
          data-testid="chat-door-back"
        >
          <HubIcon
            slot="icon-only"
            name="ion:arrow-back-outline"
          />
        </ion-button>
        <PublicHeader
          :business-name="businessName"
          :logo-url="logoUrl"
          :title="$t('chat.door.title')"
          testid="chat-door"
        />
      </div>
      <main class="chat-column__body">
        <slot />
      </main>
    </div>
  </div>
</template>

<style scoped>
.chat-column {
  display: flex;
  flex: 1 1 auto;
  justify-content: center;
  min-height: 0;
  height: 100%;
  background: var(--ion-background-color);
}
.chat-column__frame {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  background: var(--ion-card-background, var(--ion-item-background, var(--ion-background-color)));
  border-top: 4px solid var(--ion-color-primary);
}
.chat-column__header {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--ep-border);
}
.chat-column__header :deep(.public-header__logo) {
  width: 44px;
  height: 44px;
  padding: 4px;
}
.chat-column__header :deep(.public-header__name) {
  margin: 0;
}
.chat-column__header :deep(.public-header__title) {
  font-size: 0.8125rem;
  font-weight: 400;
  color: var(--ep-text-muted);
}
.chat-column__header--heading :deep(.public-header__title) {
  font-size: 1.125rem;
  font-weight: 500;
  color: inherit;
}
.chat-column__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: safe center;
  min-height: 0;
  overflow-y: auto;
}
@media (min-width: 768px) {
  .chat-column {
    padding: 24px;
    box-sizing: border-box;
  }
  .chat-column__frame {
    max-width: 760px;
    border: 1px solid var(--ep-border);
    border-top: 4px solid var(--ion-color-primary);
    border-radius: var(--ep-radius-lg);
    box-shadow: var(--ep-shadow-sm);
    overflow: hidden;
  }
}
</style>
