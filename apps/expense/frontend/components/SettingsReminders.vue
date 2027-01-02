<script setup lang="ts">
// «Payment reminders» (EXPENSE-F19): the switch and the days before the due date, painted from the page's form; below,
// how many expenses the bell counts now, as the business saved it.
import { SettingsNumberField } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonCard, IonCardContent, IonItem, IonLabel, IonList, IonToggle } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { SettingsState } from '../lib/expenseSettings';
import type { SettingsOut } from '../../../../frontend/generated/operation-types/expense';

const props = defineProps<{ settings: SettingsState; data: Pick<SettingsOut, 'remind_days' | 'due'> }>();

const { t } = useBaseI18n();
const form = computed(() => props.settings.form.value);
const now = computed(() => {
  const due = props.data.due;
  if (!due) return '';
  const days = props.data.remind_days;
  const soon = due.count - due.overdue;
  const within = t('expense.settings.reminders.within', { n: days });
  return t('expense.settings.reminders.now', {
    overdue: t('expense.settings.reminders.overdue', { n: due.overdue }),
    soon: t('expense.settings.reminders.soon', { n: soon, within }),
  });
});
</script>

<template>
  <section
    v-if="form"
    class="settings-section"
    data-testid="expense-settings-reminders"
  >
    <h2 class="settings-section__heading">
      <HubIcon name="ion:notifications-outline" />
      {{ $t('expense.settings.reminders.heading') }}
    </h2>
    <ion-card class="settings-section__card">
      <ion-card-content class="settings-section__content">
        <ion-list lines="full">
          <ion-item lines="full">
            <ion-label>
              <h2>{{ $t('expense.settings.reminders.enabled') }}</h2>
              <p>{{ $t('expense.settings.reminders.enabledHint') }}</p>
            </ion-label>
            <ion-toggle
              slot="end"
              data-testid="expense-settings-remind_enabled"
              :checked="form.remind_enabled"
              :aria-label="$t('expense.settings.reminders.enabled')"
              @ion-change="settings.set('remind_enabled', !!$event.detail.checked)"
            />
          </ion-item>
        </ion-list>
        <div class="settings-section__fields">
          <SettingsNumberField
            :settings="settings"
            field="remind_days"
            testid="expense-settings-remind_days"
            :label="$t('expense.settings.reminders.days')"
          />
        </div>
        <div
          v-if="now"
          class="settings-section__status"
        >
          <p data-testid="expense-settings-due">
            <HubIcon name="ion:alert-circle-outline" />
            <span>{{ now }}</span>
          </p>
        </div>
      </ion-card-content>
    </ion-card>
  </section>
</template>

<style scoped src="./settings-section.css"></style>
