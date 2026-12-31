<script setup lang="ts">
// The tab goes in the hash, replaced, so a link opens it and Back leaves the page instead of walking its tabs. Each tab
// is only for whoever holds its permission (lib/settings-tabs.ts), followed live. The list of devices is an
// administrator's: whoever does not run the hub reads why instead, and no list is asked for.
import { AppPage, type ShellTab, useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import ApiDocsCard from '../components/ApiDocsCard.vue';
import DeviceModeCard from '../components/DeviceModeCard.vue';
import DevicesCard from '../components/DevicesCard.vue';
import PinPolicyCard from '../components/PinPolicyCard.vue';
import SupportAccessCard from '../components/SupportAccessCard.vue';
import BusinessPanel from '../components/settings/BusinessPanel.vue';
import CustomFieldsPanel from '../components/settings/CustomFieldsPanel.vue';
import TicketsPanel from '../components/settings/TicketsPanel.vue';
import DataPanel from '../components/data/DataPanel.vue';
import { useBaseI18n } from '../lib/i18n';
import { onLeftUnsaved } from '../lib/left-unsaved';
import { type SettingsTab, settingsTab, settingsTabsOf } from '../lib/settings-tabs';
import '../settings.css';

const { t } = useBaseI18n();
const route = useRoute();
const router = useRouter();
const session = useSession();
const canManage = computed(() => session.can('base.administer_hub'));

const open = computed(() => settingsTabsOf((permission) => session.can(permission)));
const tabs = computed<ShellTab[]>(() => open.value.map(({ id, labelKey, icon }) => ({ id, label: t(labelKey), icon })));
const tab = computed<SettingsTab | undefined>({
  get: () => settingsTab(route.hash, open.value.map((entry) => entry.id)),
  set: (next) => void router.replace({ path: route.path, query: route.query, hash: `#${next}` }),
});
/** How many times a device's name changed and discarded on the way out was let go: each time, the list starts again as saved. */
const released = ref(0);
onLeftUnsaved(() => (released.value += 1));
</script>

<template>
  <AppPage
    v-model:tab="tab"
    :title="t('base.settings.title')"
    :tabs="tabs"
    :tabs-label="t('base.settings.tabs.label')"
    content-layout="detail"
  >
    <template v-if="tab === 'general'">
      <DeviceModeCard />
      <PinPolicyCard />
      <DevicesCard
        v-if="canManage"
        :key="released"
      />
      <section
        v-else
        class="settings-card"
        data-testid="devices-admin-only"
      >
        <h2 class="settings-card__title">
          {{ t('base.devices.title') }}
        </h2>
        <p class="settings-card__note">
          {{ t('base.devices.adminOnly') }}
        </p>
      </section>
      <ApiDocsCard />
      <SupportAccessCard />
    </template>
    <BusinessPanel v-else-if="tab === 'business'" />
    <TicketsPanel v-else-if="tab === 'tickets'" />
    <CustomFieldsPanel v-else-if="tab === 'fields'" />
    <DataPanel v-else-if="tab === 'data'" />
  </AppPage>
</template>
