<script setup lang="ts">
// Schedules → Settings (SCHEDULE-F08, F09; WORKBOOK «Pantallas · Ajustes»): on top, read only, «Business
// timezone», named as erplora.com names it, and the note (it is the Hub's); below, «Week starts»
// (Monday or Sunday; another stored day is offered too) and «Save» (`schedule.settings.update`) for
// whoever may change the settings. «Week starts» only shows once the settings were read: a value never
// read would be the default dressed as the business's choice.
import { formatTimeZone, InlineFeedback, SettingsFormFooter, useSettingsForm } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { IonButton, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed } from 'vue';

import PageNotices, { blockingError } from '../components/PageNotices.vue';
import { useLocale } from '../composables/useT';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import type { SettingsOut } from '../../../../frontend/generated/operation-types/schedule';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('schedule');

const session = useSession();
const canManage = computed(() => session.can('schedule.manage_settings'));

const { data: settings, status, error, refresh } = useLive('schedule.settings.get', {});
const locale = useLocale();
const zoneName = computed(() => (settings.value ? formatTimeZone(settings.value.timezone, locale.value) : ''));

const blocked = computed(() => blockingError(error.value));
const loadFailed = computed(() => readFailed(status.value, error.value, settings.value !== undefined) && !blocked.value && !settings.value);

const form = useSettingsForm(settings, useCommand('schedule.settings.update'), {
  toForm: (now: SettingsOut) => ({ week_starts_on: now.week_starts_on }),
});
const { form: chosen, fieldErrors } = form;

/** Monday and Sunday, as the old screen; another stored day (from the API) stays offered. */
const options = computed(() => {
  const days: SettingsOut['week_starts_on'][] = [1, 7];
  const stored = settings.value?.week_starts_on;
  if (stored && !days.includes(stored)) days.push(stored);
  return days;
});

/** The day's name: ISO 1 = Monday … 7 = Sunday, the catalogue counts Monday = 0. */
const dayKey = (iso: number): string => `schedule.days.${iso - 1}`;
</script>

<template>
  <AppPage
    :title="$t('schedule.title')"
    :tabs="tabs"
    :tabs-label="$t('schedule.tabs.label')"
  >
    <PageNotices
      testid="schedule-settings"
      :status="status"
      :error="error"
    />
    <template v-if="!blocked">
      <InlineFeedback
        v-if="loadFailed"
        tone="danger"
        data-testid="schedule-settings-load-error"
        :heading="$t('schedule.settings.loadError')"
      >
        {{ error?.message }}
        <template #actions>
          <ion-button
            size="small"
            fill="outline"
            data-testid="schedule-settings-retry"
            @click="refresh()"
          >
            {{ $t('schedule.live.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <p
        v-else-if="!settings"
        class="schedule-settings__hint"
        data-testid="schedule-settings-loading"
      >
        {{ $t('schedule.loading') }}
      </p>
      <template v-else>
        <section
          class="schedule-settings__zone"
          data-testid="schedule-settings-timezone"
        >
          <div class="schedule-settings__kv">
            <span class="schedule-settings__key">{{ $t('schedule.settings.timezone') }}</span>
            <span>{{ zoneName }}</span>
          </div>
          <p class="schedule-settings__hint">
            {{ $t('schedule.settings.timezoneNote') }}
          </p>
        </section>
        <form
          v-if="chosen"
          class="schedule-settings__form"
          novalidate
          @submit.prevent="form.save()"
        >
          <ion-select
            data-testid="schedule-settings-week-start"
            :value="chosen.week_starts_on"
            :label="$t('schedule.settings.weekStarts')"
            label-placement="floating"
            fill="outline"
            mode="md"
            interface="popover"
            :disabled="!canManage"
            :error-text="fieldErrors.week_starts_on"
            :class="{ 'ion-invalid ion-touched': fieldErrors.week_starts_on }"
            @ion-change="form.set('week_starts_on', Number($event.detail.value) as SettingsOut['week_starts_on'])"
          >
            <ion-select-option
              v-for="day in options"
              :key="day"
              :value="day"
            >
              {{ $t(dayKey(day)) }}
            </ion-select-option>
          </ion-select>
          <SettingsFormFooter
            :settings="form"
            testid="schedule-settings"
            :save-label="$t('schedule.save')"
            :saved-label="$t('schedule.settings.saved')"
            :readonly="!canManage"
          />
        </form>
      </template>
    </template>
  </AppPage>
</template>

<style scoped>
.schedule-settings__zone {
  display: grid;
  gap: 0.5rem;
  margin-bottom: 1rem;
}
.schedule-settings__kv {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: baseline;
}
.schedule-settings__key {
  font-weight: 600;
}
.schedule-settings__hint {
  margin: 0;
  color: var(--ion-color-medium-shade, #5f5f5f);
  font-size: 0.85rem;
}
.schedule-settings__form {
  display: grid;
  gap: 0.75rem;
  max-width: 32rem;
}
</style>
