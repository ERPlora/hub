<script setup lang="ts">
// The menus' page a customer opens without a session, at `/p/<slug>/menu` (COMBO-F17), whose HTML base's public door
// serves: the business's logo and name with «Our menus», then each published menu the till offers now, read through
// that door when the page opens. Without a published menu the page does not exist.
import { EmptyState, InlineFeedback } from '@erplora/ui/components';
import { ApiError, useLiveClient } from '@erplora/ui/sdk';
import { IonButton, IonContent, IonPage, IonSpinner } from '@ionic/vue';
import { computed, shallowRef } from 'vue';
import { useRoute } from 'vue-router';

import PublicHeader from '../../../../base/frontend/components/PublicHeader.vue';
import PublicMenuCard from '../components/PublicMenuCard.vue';
import { openDoor } from '../lib/door';
import type { PublicPageOut } from '../operations-public';

const door = openDoor(useLiveClient().config, String(useRoute().params.slug));
const page = shallowRef<PublicPageOut | null>(null);
const failure = shallowRef<ApiError | null>(null);
const missing = computed(() => failure.value?.status === 404);

async function load(): Promise<void> {
  failure.value = null;
  try {
    page.value = await door.api.call('combo.public.menu', {});
  } catch (error) {
    failure.value = error instanceof ApiError ? error : new ApiError(0, 'client_error', String(error));
  }
}

void load();
</script>

<template>
  <ion-page data-testid="combo-door">
    <ion-content>
      <main class="combo-door">
        <PublicHeader
          v-if="page"
          :business-name="page.business_name"
          :logo-url="page.logo_url"
          :title="$t('combo.door.title')"
          testid="combo-door"
        />
        <EmptyState
          v-if="missing"
          icon="ion:help-circle-outline"
          data-testid="combo-door-not-found"
          :heading="$t('combo.door.notFound')"
        />
        <InlineFeedback
          v-else-if="failure"
          tone="danger"
          role="alert"
          data-testid="combo-door-error"
          :heading="$t('combo.door.loadError')"
        >
          {{ failure.message }}
          <template #actions>
            <ion-button
              fill="clear"
              data-testid="combo-door-retry"
              @click="load"
            >
              {{ $t('combo.door.retry') }}
            </ion-button>
          </template>
        </InlineFeedback>
        <p
          v-else-if="!page"
          class="combo-door__loading"
          role="status"
          data-testid="combo-door-loading"
        >
          <ion-spinner
            name="crescent"
            aria-hidden="true"
          />
          {{ $t('combo.door.loading') }}
        </p>
        <EmptyState
          v-else-if="!page.menus.length"
          icon="ion:layers-outline"
          data-testid="combo-door-empty"
          :heading="$t('combo.door.empty')"
        />
        <PublicMenuCard
          v-for="menu in page?.menus ?? []"
          :key="menu.id"
          :menu="menu"
          :money="door.money.value"
        />
      </main>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.combo-door {
  display: grid;
  gap: 1rem;
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
  padding: 1rem;
  box-sizing: border-box;
}
.combo-door__loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  margin: 2rem 0;
}
@media (min-width: 768px) {
  .combo-door {
    padding: 1.5rem;
  }
}
</style>
