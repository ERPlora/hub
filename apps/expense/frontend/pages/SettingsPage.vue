<script setup lang="ts">
// Expenses → Settings (EXPENSE-F18, EXPENSE-F19), only for whoever may change them (`expense.manage_settings`): the
// sending to the accountant and the payment reminders, side by side when both fit, with one «Save». The values come
// live (the factory ones until the business saves); the form is every settings page's (`useSettingsForm`): «Save»
// sends only the fields touched and changed, the emails as the list the server takes, and a refusal goes under its
// field.
import { InlineFeedback, SettingsFormFooter, useSettingsForm } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import SettingsReminders from '../components/SettingsReminders.vue';
import SettingsSending from '../components/SettingsSending.vue';
import { type SettingsChanges, toForm, toServer } from '../lib/expenseSettings';
import type { SettingsOut } from '../../../../frontend/generated/operation-types/expense';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('expense');
const session = useSession();
const canManage = computed(() => session.can('expense.manage_settings'));

const { data, status, error, refresh } = useLive('expense.settings.get', {});
const update = useCommand('expense.settings.update');
const command = {
  run: (changes: SettingsChanges): Promise<SettingsOut> => update.run(toServer(changes)),
  pending: update.pending,
  error: update.error,
};
const settingsForm = useSettingsForm(data, command, { toForm, numbers: ['remind_days'] });
const failed = computed(() => readFailed(status.value, error.value, data.value !== undefined) && !data.value);
</script>

<template>
  <AppPage
    :title="$t('expense.title')"
    :tabs="tabs"
    :tabs-label="$t('expense.tabs.label')"
  >
    <InlineFeedback
      v-if="!canManage"
      tone="warning"
      data-testid="expense-settings-forbidden"
      :heading="$t('expense.settings.forbidden')"
    />
    <InlineFeedback
      v-else-if="failed"
      tone="danger"
      icon="cloud-offline-outline"
      data-testid="expense-settings-load-error"
      :heading="error?.code === 'app_inactive' ? $t('expense.live.appInactive') : $t('expense.settings.loadError')"
    >
      {{ error?.message }}
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="expense-settings-retry"
          @click="refresh()"
        >
          {{ $t('expense.live.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <p
      v-else-if="!data || !settingsForm.form.value"
      class="expense-settings__loading"
      data-testid="expense-settings-loading"
    >
      <ion-spinner name="crescent" />
      {{ $t('expense.settings.loading') }}
    </p>
    <form
      v-else
      class="expense-settings"
      data-testid="expense-settings"
      novalidate
      @submit.prevent="settingsForm.save()"
    >
      <div class="expense-settings__sections">
        <SettingsSending
          :settings="settingsForm"
          :data="data"
        />
        <SettingsReminders
          :settings="settingsForm"
          :data="data"
        />
      </div>
      <SettingsFormFooter
        :settings="settingsForm"
        testid="expense-settings"
        :save-label="$t('expense.settings.save')"
        :saved-label="$t('expense.settings.saved')"
        :error-heading="$t('expense.settings.saveError')"
      />
    </form>
  </AppPage>
</template>

<style scoped>
.expense-settings {
  display: grid;
  gap: 16px;
}
/* The two sections share the width when both fit, so neither stretches a field across a wide screen. */
.expense-settings__sections {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr));
  gap: 16px 20px;
  align-items: stretch;
}
.expense-settings__loading {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
