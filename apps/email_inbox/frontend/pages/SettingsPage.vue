<script setup lang="ts">
// Email inbox › Settings, «Email accounts»: owner and administrator only. Its body is AccountSettings, mounted only for
// whoever configures, so nobody else asks for the accounts.
import { InlineFeedback } from '@erplora/ui/components';
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import AccountSettings from '../components/AccountSettings.vue';

const tabs = useAppTabs('email_inbox');
const session = useSession();
const canConfigure = computed(() => session.can('email_inbox.configure'));
</script>

<template>
  <AppPage
    :title="$t('email_inbox.settingsTitle')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('email_inbox.tabs.label')"
  >
    <AccountSettings v-if="canConfigure" />
    <InlineFeedback
      v-else
      tone="warning"
      data-testid="email-inbox-settings-forbidden"
      :heading="$t('email_inbox.noPermission')"
    />
  </AppPage>
</template>
