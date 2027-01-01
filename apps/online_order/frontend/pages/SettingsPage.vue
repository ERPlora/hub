<script setup lang="ts">
// Online orders → Settings: whether the tables' orders go in on their own, whether the tables order only within the
// opening hours of Schedules and whether the business takes orders ahead for pickup and for delivery, live (the factory
// ones until the business saves). «Save» sends only what was touched, so it never undoes someone else's change. With
// the week of Schedules not confirmed, the page says what only happens in its factory week. Below, the delivery zones
// and the order-ahead address to share.
import { InlineFeedback, SettingsFormFooter, useSettingsForm } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { IonButton, IonSpinner, IonToggle } from '@ionic/vue';
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import DeliveryZones from '../components/DeliveryZones.vue';
import PickupShare from '../components/PickupShare.vue';
import type { SettingsOut } from '../../../../frontend/generated/operation-types/online_order';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import '../../../../base/frontend/settings.css';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('online_order');

const SWITCHES = [
  ['auto_accept', 'online_order.settings.autoAccept', 'online_order.settings.autoAcceptHint'],
  ['only_when_open', 'online_order.settings.onlyWhenOpen', 'online_order.settings.onlyWhenOpenHint'],
  ['pickup_orders', 'online_order.settings.pickupOrders', 'online_order.settings.pickupOrdersHint'],
  ['delivery_orders', 'online_order.settings.deliveryOrders', 'online_order.settings.deliveryOrdersHint'],
] as const;
/** What the factory week of Schedules limits, by which of the tables' hours, pickup and delivery are on, said once. */
const FACTORY_HOURS: Record<string, string> = {
  '100': 'online_order.settings.hoursNotConfirmed',
  '010': 'online_order.settings.pickupHoursNotConfirmed',
  '001': 'online_order.settings.deliveryHoursNotConfirmed',
  '011': 'online_order.settings.aheadHoursNotConfirmed',
  '110': 'online_order.settings.bothHoursNotConfirmed',
  '101': 'online_order.settings.tablesDeliveryHoursNotConfirmed',
  '111': 'online_order.settings.allHoursNotConfirmed',
};
const SCHEDULE_HOURS = '/schedule/hours';

type Form = Pick<SettingsOut, 'auto_accept' | 'only_when_open' | 'pickup_orders' | 'delivery_orders'>;

const session = useSession();
const router = useRouter();
const canManage = computed(() => session.can('online_order.manage_settings'));

const { data, status, error } = useLive('online_order.settings.get', {});
const settingsForm = useSettingsForm(data, useCommand('online_order.settings.update'), { toForm });
const { form, set } = settingsForm;
const factoryHours = computed(() => {
  if (data.value?.hours_confirmed !== false || !form.value) return null;
  const { only_when_open: tables, pickup_orders: pickup, delivery_orders: delivery } = form.value;
  return FACTORY_HOURS[[tables, pickup, delivery].map(Number).join('')] ?? null;
});

function toForm(settings: SettingsOut): Form {
  const { auto_accept, only_when_open, pickup_orders, delivery_orders } = settings;
  return { auto_accept, only_when_open, pickup_orders, delivery_orders };
}
</script>

<template>
  <AppPage
    :title="$t('online_order.title')"
    :tabs="tabs"
    :tabs-label="$t('online_order.tabs.label')"
    content-layout="detail"
  >
    <InlineFeedback
      v-if="!canManage"
      tone="warning"
      data-testid="online-order-settings-forbidden"
      :heading="$t('online_order.settings.forbidden')"
    />
    <InlineFeedback
      v-else-if="readFailed(status, error, data !== undefined) && !form"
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
        {{ $t(factoryHours) }}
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
    <DeliveryZones
      v-if="canManage && form"
      :delivery-on="form.delivery_orders"
    />
    <PickupShare
      v-if="canManage && data"
      :url="data.pickup_url"
    />
  </AppPage>
</template>
