<script setup lang="ts">
// Online orders → Settings (ONLINE_ORDER-F07): whether the tables' orders go in on their own and whether the tables
// order only within the opening hours of Schedules, live (the factory ones until the business saves). «Save» sends only
// what was touched, so it never undoes someone else's change. With the hours on and the week of Schedules not
// confirmed, the page says the tables will only order in its factory week.
import { InlineFeedback, SettingsFormFooter, useSettingsForm } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { IonButton, IonSpinner, IonToggle } from '@ionic/vue';
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import type { SettingsOut } from '../operations';
import '../../../../base/frontend/settings.css';

const SWITCHES = [
  ['auto_accept', 'online_order.settings.autoAccept', 'online_order.settings.autoAcceptHint'],
  ['only_when_open', 'online_order.settings.onlyWhenOpen', 'online_order.settings.onlyWhenOpenHint'],
] as const;
const SCHEDULE_HOURS = '/schedule/hours';

type Form = Pick<SettingsOut, 'auto_accept' | 'only_when_open'>;

const session = useSession();
const router = useRouter();
const canManage = computed(() => session.can('online_order.manage_settings'));

const { data, status } = useLive('online_order.settings.get', {});
const settingsForm = useSettingsForm(data, useCommand('online_order.settings.update'), { toForm });
const { form, set } = settingsForm;
const factoryHours = computed(() => !!form.value?.only_when_open && data.value?.hours_confirmed === false);

function toForm(settings: SettingsOut): Form {
  return { auto_accept: settings.auto_accept, only_when_open: settings.only_when_open };
}
</script>

<template>
  <AppPage
    :title="$t('online_order.settings.title')"
    content-layout="detail"
  >
    <InlineFeedback
      v-if="!canManage"
      tone="warning"
      data-testid="online-order-settings-forbidden"
      :heading="$t('online_order.settings.forbidden')"
    />
    <InlineFeedback
      v-else-if="status === 'error' && !form"
      tone="danger"
      data-testid="online-order-settings-load-error"
      :heading="$t('online_order.settings.loadError')"
    />
    <p
      v-else-if="!form"
      data-testid="online-order-settings-loading"
    >
      <ion-spinner
        name="crescent"
        aria-hidden="true"
      />
      {{ $t('online_order.settings.loading') }}
    </p>
    <form
      v-else
      class="settings-card"
      data-testid="online-order-settings"
      novalidate
      @submit.prevent="settingsForm.save()"
    >
      <div
        v-for="[field, label, hint] in SWITCHES"
        :key="field"
        class="settings-card__field"
      >
        <ion-toggle
          :data-testid="`online-order-settings-${field}`"
          label-placement="end"
          justify="start"
          :checked="form[field]"
          @ion-change="set(field, $event.detail.checked)"
        >
          {{ $t(label) }}
        </ion-toggle>
        <p
          class="settings-card__help"
          :data-testid="`online-order-settings-${field}-hint`"
        >
          {{ $t(hint) }}
        </p>
      </div>
      <InlineFeedback
        v-if="factoryHours"
        tone="warning"
        data-testid="online-order-settings-hours"
      >
        {{ $t('online_order.settings.hoursNotConfirmed') }}
        <template
          v-if="session.can('schedule.change')"
          #actions
        >
          <ion-button
            fill="clear"
            data-testid="online-order-settings-to-schedule"
            @click="router.push(SCHEDULE_HOURS)"
          >
            {{ $t('online_order.settings.toSchedule') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <SettingsFormFooter
        :settings="settingsForm"
        testid="online-order-settings"
        :save-label="$t('online_order.settings.save')"
        :saved-label="$t('online_order.settings.saved')"
        :error-heading="$t('online_order.settings.saveError')"
      />
    </form>
  </AppPage>
</template>
