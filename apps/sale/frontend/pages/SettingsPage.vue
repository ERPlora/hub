<script setup lang="ts">
// Sales & POS → Settings (SALE-F34; WORKBOOK «Pantallas · Ajustes»): the till settings form, in the reading
// width of a settings page. The menu offers the tab to everyone (no permission per menu entry yet:
// UI-REQUESTS.md), so whoever lacks `sale.manage_settings` gets the business's values blocked with the
// reason, never a refused read. The form is remounted when the person changes with the tab open (a PIN
// switch), so it reads what the new person may read, and once the page is left with its changes discarded, so it opens
// again as saved.
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import SettingsForm from '../components/backoffice/SettingsForm.vue';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { onLeftUnsaved } from '../../../../base/frontend/lib/left-unsaved';

const tabs = useAppTabs('sale');

const session = useSession();
const canManage = computed(() => session.can('sale.manage_settings'));
const released = ref(0);
onLeftUnsaved(() => (released.value += 1));
</script>

<template>
  <AppPage
    :title="$t('sale.title')"
    :tabs="tabs"
    :tabs-label="$t('sale.tabs.label')"
    content-layout="detail"
  >
    <SettingsForm
      :key="`${canManage ? 'manage' : 'read'}:${released}`"
      :editable="canManage"
    />
  </AppPage>
</template>
