<script setup lang="ts">
// «Sending to the accountant» (EXPENSE-F18), painted from the page's form; below, the next and the last sending.
import { HubIcon } from '@erplora/ui/shell';
import { IonCard, IonCardContent, IonItem, IonLabel, IonList, IonSelect, IonSelectOption, IonToggle } from '@ionic/vue';
import { computed } from 'vue';

import MailAddressFields from '../../../../base/frontend/components/MailAddressFields.vue';
import { fieldError } from '../../../../base/frontend/lib/addresses';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { dayLabel, emailsOf, periodLabel, type SettingsState } from '../lib/expenseSettings';
import type { ExpenseSettings, SendEvery } from '../operations/settings';

const props = defineProps<{ settings: SettingsState; data: ExpenseSettings }>();

const { t, locale } = useBaseI18n();
const form = computed(() => props.settings.form.value);
const sendToError = computed(() => fieldError(props.settings.fieldErrors.value, 'send_to'));
const sendFromError = computed(() => fieldError(props.settings.fieldErrors.value, 'send_from'));
const sendToHint = computed(() => {
  const from = form.value?.send_from;
  return from ? t('expense.settings.sending.sendToFromHint', { from }) : t('expense.settings.sending.sendToHint');
});
const members = computed(() => new Set(props.data.recipients.map((person) => person.email.toLowerCase())));

function sendFrom(from: string): void {
  props.settings.set('send_from', from);
  // From ERPlora's address it goes to people of the business only: whoever else was written is dropped.
  const to = form.value?.send_to ?? [];
  if (!from) props.settings.set('send_to', to.filter((address) => members.value.has(address.toLowerCase())));
}
const next = computed(() => {
  const next = props.data.next_send;
  if (!next) return null;
  return { on: dayLabel(next.on, locale.value), period: periodLabel(next.period_from, next.period_to, locale.value) };
});
const last = computed(() => {
  const last = props.data.last_send;
  return last ? { period: periodLabel(last.period_from, last.period_to, locale.value), ...emailsOf(last) } : null;
});
</script>

<template>
  <section
    v-if="form"
    class="settings-section"
    data-testid="expense-settings-sending"
  >
    <h2 class="settings-section__heading">
      <HubIcon name="ion:mail-outline" />
      {{ $t('expense.settings.sending.heading') }}
    </h2>
    <ion-card class="settings-section__card">
      <ion-card-content class="settings-section__content">
        <ion-list lines="full">
          <ion-item lines="full">
            <ion-label>
              <h2>{{ $t('expense.settings.sending.enabled') }}</h2>
              <p>{{ $t('expense.settings.sending.enabledHint') }}</p>
            </ion-label>
            <ion-toggle
              slot="end"
              data-testid="expense-settings-send_enabled"
              :checked="form.send_enabled"
              :aria-label="$t('expense.settings.sending.enabled')"
              @ion-change="settings.set('send_enabled', !!$event.detail.checked)"
            />
          </ion-item>
        </ion-list>
        <!-- Outside the list's items: an ion-item clips the outline's floating label, which sits on its top border. -->
        <div class="settings-section__fields">
          <MailAddressFields
            :from="form.send_from"
            :to="form.send_to"
            :senders="data.senders"
            :recipients="data.recipients"
            :address-label="$t('expense.settings.sending.sendToAddress')"
            :member-label="$t('expense.settings.sending.sendTo')"
            :helper-text="sendToHint"
            :from-error="sendFromError"
            :to-error="sendToError"
            multiple
            to-name="send_to"
            testid="expense-settings-send"
            @update:from="sendFrom"
            @update:to="settings.set('send_to', [...($event as string[])])"
          />
          <ion-select
            data-testid="expense-settings-send_every"
            mode="md"
            fill="outline"
            label-placement="floating"
            interface="popover"
            :label="$t('expense.settings.sending.every')"
            :value="form.send_every"
            @ion-change="settings.set('send_every', $event.detail.value as SendEvery)"
          >
            <ion-select-option value="month">
              {{ $t('expense.settings.sending.month') }}
            </ion-select-option>
            <ion-select-option value="quarter">
              {{ $t('expense.settings.sending.quarter') }}
            </ion-select-option>
          </ion-select>
        </div>
        <div
          v-if="next || last"
          class="settings-section__status"
        >
          <p
            v-if="next"
            data-testid="expense-settings-next"
          >
            <HubIcon name="ion:calendar-outline" />
            <span>{{ $t('expense.settings.sending.next', next) }}</span>
          </p>
          <template v-if="last">
            <p
              v-if="last.sent"
              data-testid="expense-settings-last"
            >
              <HubIcon name="ion:checkmark-circle-outline" />
              <span>{{ $t('expense.settings.sending.last', { period: last.period, n: last.sent }) }}</span>
            </p>
            <p
              v-if="last.going"
              data-testid="expense-settings-going"
            >
              <HubIcon name="ion:time-outline" />
              <span>{{ $t('expense.settings.sending.going', { n: last.going }) }}</span>
            </p>
            <p
              v-for="email in last.failed"
              :key="email.to_address"
              data-testid="expense-settings-failed"
            >
              <HubIcon name="ion:alert-circle-outline" />
              <span>{{ $t('expense.settings.sending.failed', { address: email.to_address, reason: $t(`expense.settings.sending.reasons.${email.failure || 'unavailable'}`) }) }}</span>
            </p>
          </template>
        </div>
      </ion-card-content>
    </ion-card>
  </section>
</template>

<style scoped src="./settings-section.css"></style>
