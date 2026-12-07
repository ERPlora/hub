<script setup lang="ts">
// The top bar's logo in the editor: the business's, uploaded once in Settings › Business and shown here, never uploaded
// again for the website. A site that had a logo of its own keeps showing it until the business uploads its own.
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
    lines="none"
    data-testid="website-logo"
  >
    <ion-thumbnail
      slot="start"
      class="me-4"
    >
      <img
        v-if="url"
        class="object-contain"
        :src="url"
        :alt="$t('website.fields.logo')"
        data-testid="website-logo-image"
      >
      <div
        v-else
        class="flex h-full items-center justify-center text-2xl"
        aria-hidden="true"
        data-testid="website-logo-empty"
      >
        <HubIcon
          name="ion:image-outline"
          color="medium"
        />
      </div>
    </ion-thumbnail>
    <ion-label class="ion-text-wrap">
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
