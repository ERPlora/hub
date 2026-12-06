<script setup lang="ts">
// The top bar's logo in the editor: the business's, uploaded once in Settings › Business and shown here, never uploaded
// again for the website. A site that had a logo of its own keeps showing it while the business has none.
import { HubIcon } from '@erplora/ui/shell';
import { IonItem, IonLabel, IonThumbnail } from '@ionic/vue';
import { RouterLink } from 'vue-router';

import type { LogoFrom } from '../operations';

/** Where the business's logo is uploaded: Settings › Business. */
const BUSINESS_LOGO = '/settings#business';

defineProps<{ url: string; from: LogoFrom }>();
</script>

<template>
  <ion-item
    class="header-logo"
    lines="none"
    data-testid="website-logo"
  >
    <ion-thumbnail
      slot="start"
      class="header-logo__thumb"
    >
      <img
        v-if="url"
        class="header-logo__image"
        :src="url"
        :alt="$t('website.fields.logo')"
        data-testid="website-logo-image"
      >
      <div
        v-else
        class="header-logo__empty"
        aria-hidden="true"
        data-testid="website-logo-empty"
      >
        <HubIcon name="ion:image-outline" />
      </div>
    </ion-thumbnail>
    <ion-label class="header-logo__text">
      <h3>{{ $t('website.fields.logo') }}</h3>
      <p data-testid="website-logo-note">
        {{ $t(`website.logo.${from}`) }}
      </p>
      <p>
        <RouterLink
          :to="BUSINESS_LOGO"
          data-testid="website-logo-link"
        >
          {{ from === 'business' ? $t('website.logo.change') : $t('website.logo.upload') }}
        </RouterLink>
      </p>
    </ion-label>
  </ion-item>
</template>

<style scoped>
.header-logo {
  --inner-padding-end: 0;
}
.header-logo__thumb {
  --size: 64px;
  --border-radius: var(--ep-radius-sm, 6px);
  margin-inline-end: var(--ep-spacing, var(--ion-padding, 16px));
  background: var(--ep-surface-muted, var(--ion-color-step-50, #f2f2f2));
}
/* A logo is shown whole, not cropped. */
.header-logo__image {
  object-fit: contain;
}
.header-logo__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--ep-text-muted, var(--ion-color-medium));
  font-size: 1.75rem;
}
.header-logo__text {
  white-space: normal;
}
</style>
