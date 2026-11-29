<script setup lang="ts">
// «Notices on this device» in System › «Usage and plan» (BASE-F133, ERPlora/app HUB_APP-F08). The first question is
// asked once per device, so after a «Not now» this card is where the notices are turned back on: «Turn on notices» asks
// Android again, which shows its dialog only while it still allows it; if they stay off, «Open the settings» opens the
// app's page in the system settings, and coming back to the app reads them again. Nothing is painted until Android
// answers, so a browser, a computer or an Android with nothing to turn on never shows it, not even for a frame.
import { InlineFeedback, StatusPill } from '@erplora/ui/components';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

import { askForNotices, type NoticeState, noticesTurnedOn, openAppSettings, readNotices } from '../lib/device-notice-permission';
import { HEALTH_PILLS } from '../lib/home-health';
import { useBaseI18n } from '../lib/i18n';
import '../settings.css';

const { t } = useBaseI18n();
const PILLS = { on: HEALTH_PILLS.ok, off: HEALTH_PILLS.not_configured } as const;

const state = ref<NoticeState | null>(null);
/** Android was asked from this card and left them off: what is left is the system settings. */
const asked = ref(false);
const pending = ref(false);
const settingsMissing = ref(false);

/** A reading that does not answer keeps what the card already says. */
function show(next: NoticeState | null): void {
  if (state.value === 'off' && next === 'on') noticesTurnedOn.value += 1;
  state.value = next ?? state.value;
}

async function busy(work: () => Promise<void>): Promise<void> {
  if (pending.value) return;
  pending.value = true;
  try {
    await work();
  } finally {
    pending.value = false;
  }
}

const turnOn = () =>
  busy(async () => {
    show(await askForNotices());
    asked.value = true;
  });

const openSettings = () =>
  busy(async () => {
    settingsMissing.value = !(await openAppSettings());
  });

/** Asked from this card and still off, the button opens the system settings; before, it asks Android. */
const action = computed(() =>
  asked.value
    ? { id: 'open-settings', label: t('base.system.deviceNotices.openSettings'), run: openSettings }
    : { id: 'turn-on', label: t('base.system.deviceNotices.turnOn'), run: turnOn },
);

async function backInFront(): Promise<void> {
  if (document.visibilityState === 'visible') show(await readNotices());
}

onMounted(async () => {
  document.addEventListener('visibilitychange', backInFront);
  show(await readNotices());
});
onBeforeUnmount(() => document.removeEventListener('visibilitychange', backInFront));
</script>

<template>
  <section
    v-if="state"
    class="settings-card"
    data-testid="system-device-notices"
    aria-labelledby="system-device-notices-title"
  >
    <h2
      id="system-device-notices-title"
      class="settings-card__title"
    >
      {{ t('base.system.deviceNotices.title') }}
    </h2>
    <p
      class="settings-card__status"
      data-testid="system-device-notices-state"
    >
      <StatusPill
        :label="t(`base.system.deviceNotices.${state}.pill`)"
        :tone="PILLS[state].tone"
        :icon="PILLS[state].icon"
      />
      <span>{{ t(`base.system.deviceNotices.${state}.text`) }}</span>
    </p>
    <template v-if="state === 'off'">
      <p
        v-if="asked"
        class="settings-card__intro"
        data-testid="system-device-notices-still-off"
      >
        {{ t('base.system.deviceNotices.stillOff') }}
      </p>
      <div class="settings-card__actions">
        <IonButton
          :data-testid="`system-device-notices-${action.id}`"
          :disabled="pending"
          @click="action.run"
        >
          <IonSpinner
            v-if="pending"
            slot="start"
            name="crescent"
            data-testid="system-device-notices-pending"
          />
          {{ action.label }}
        </IonButton>
      </div>
      <InlineFeedback
        v-if="settingsMissing"
        tone="warning"
        data-testid="system-device-notices-no-settings"
        :heading="t('base.system.deviceNotices.noSettings')"
      />
    </template>
  </section>
</template>
