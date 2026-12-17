<script setup lang="ts">
import { computed } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import { ownImageUrl } from '../lib/own-image';

const props = defineProps<{
  businessName: string;
  logoUrl: string;
  title?: string | null;
  message?: string | null;
  /** The logo's alternative text; by default, «<business> logo». */
  alt?: string;
  testid: string;
}>();

const { t } = useBaseI18n();
const logoAlt = computed(
  () => props.alt || t('base.publicHeader.logoAlt', { business: props.businessName || props.title || t('base.publicHeader.businessFallback') }),
);
const logo = computed(() => ownImageUrl(props.logoUrl));
</script>

<template>
  <header class="public-header">
    <img
      v-if="logo"
      class="public-header__logo"
      :data-testid="`${testid}-business-logo`"
      :src="logo"
      :alt="logoAlt"
      width="80"
      height="80"
    >
    <div class="public-header__copy">
      <p
        v-if="businessName"
        class="public-header__name"
        :data-testid="`${testid}-business-name`"
      >
        {{ businessName }}
      </p>
      <h3
        v-if="title"
        class="public-header__title"
        :data-testid="`${testid}-title`"
      >
        {{ title }}
      </h3>
      <p
        v-if="message"
        class="public-header__message"
        :data-testid="`${testid}-message`"
      >
        {{ message }}
      </p>
    </div>
  </header>
</template>

<style scoped>
.public-header {
  display: flex;
  align-items: center;
  gap: 16px;
}
.public-header__logo {
  width: 80px;
  height: 80px;
  flex: 0 0 auto;
  object-fit: contain;
  border-radius: var(--ep-radius-md);
  background: var(--ep-surface-muted);
  padding: 8px;
}
.public-header__copy {
  min-width: 0;
}
.public-header__name {
  margin: 0 0 4px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
/* The website's headings' family on a page that wears its look (PublicSitePage); the page's own otherwise. */
.public-header__name,
.public-header__title {
  font-family: var(--site-display-font, inherit);
}
.public-header__title {
  margin: 0;
}
.public-header__message {
  margin: 8px 0 0;
  color: var(--ep-text-muted);
  white-space: pre-line;
}
@media (max-width: 576px) {
  .public-header {
    align-items: flex-start;
    gap: 12px;
  }
  .public-header__logo {
    width: 64px;
    height: 64px;
  }
}
</style>
