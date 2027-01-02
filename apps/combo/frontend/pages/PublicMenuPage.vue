<script setup lang="ts">
// The menus' page a customer opens without a session, at `/p/<slug>/menu` (COMBO-F17), whose HTML base's public door
// serves: «Our menus» and each published menu the till offers now, read through that door when the page opens. With
// more than one, a tab per menu shows one at a time and the address names the one open (`?menu=`), so that a link or a
// QR opens it. While the business publishes its website the page wears its look, whose bar says whose page it is;
// without one, the business's logo and name head the page. Without a published menu the page does not exist.
import { EmptyState, InlineFeedback, useViewQuery, ViewTabs } from '@erplora/ui/components';
import { ApiError, useLiveClient } from '@erplora/ui/sdk';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, shallowRef } from 'vue';
import { useRoute } from 'vue-router';

import PublicHeader from '../../../../base/frontend/components/PublicHeader.vue';
import PublicSitePage from '../../../../base/frontend/components/PublicSitePage.vue';
import PublicMenuCard from '../components/PublicMenuCard.vue';
import { openDoor } from '../lib/door';
import type { PublicPageOut } from '../../../../frontend/generated/operation-types/combo';
import '../components/public-menu.css';

const door = openDoor(useLiveClient().config, String(useRoute().params.slug));
const page = shallowRef<PublicPageOut | null>(null);
const failure = shallowRef<ApiError | null>(null);
const missing = computed(() => failure.value?.status === 404);

const menus = computed(() => page.value?.menus ?? []);
const tabs = computed(() => menus.value.map((menu) => ({ id: menu.id, label: menu.name })));
const { view: open } = useViewQuery(() => menus.value.map((menu) => menu.id), { param: 'menu' });
const shown = computed(() => (menus.value.length > 1 ? menus.value.filter((menu) => menu.id === open.value) : menus.value));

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
  <PublicSitePage
    :look="door.look"
    testid="combo-door"
  >
    <main class="combo-door">
      <PublicHeader
        v-if="page"
        :business-name="door.look ? '' : page.business_name"
        :logo-url="door.look ? '' : page.logo_url"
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
        v-else-if="!menus.length"
        icon="ion:layers-outline"
        data-testid="combo-door-empty"
        :heading="$t('combo.door.empty')"
      />
      <ViewTabs
        v-if="menus.length > 1"
        v-model="open"
        :views="tabs"
        :label="$t('combo.door.tabs')"
        testid="combo-door-tabs"
      />
      <PublicMenuCard
        v-for="menu in shown"
        :key="menu.id"
        :menu="menu"
        :money="door.money.value"
      />
    </main>
  </PublicSitePage>
</template>
