<script setup lang="ts">
// After «Not now» to our first question, or a refusal in Android's dialog, nothing asks again by itself: this card is
// the way back. It shows only where something here would notify this person (the sources of `base.notice.list`), so
// a business without such apps is not told about notices it would never get. Android does not say whether it will
// still show its dialog: «Turn on notices» asks, and a refusal still standing afterwards means it no longer does.
// Coming back from the device settings is no navigation, so the page reads Android again when it is visible again.
import { useLive } from '@erplora/ui/sdk';
import { askNoticesAgain, type NativeBridge, noticesAllowed, openAppSettings, toastSuccess } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import '../settings.css';

const props = defineProps<{ bridge: NativeBridge }>();

const { t } = useBaseI18n();
const { data } = useLive('base.notice.list', {});

const allowed = ref<boolean | null>();
const step = ref<'ask' | 'settings' | 'nowhere'>('ask');
const asking = ref(false);

const shown = computed(() => allowed.value === false && (data.value?.sources.length ?? 0) > 0);

function settle(now: boolean | null): void {
  if (now === true && allowed.value === false) toastSuccess(t('base.system.deviceNotices.turnedOn'));
  allowed.value = now;
}

async function turnOn(): Promise<void> {
  asking.value = true;
  const now = await askNoticesAgain(props.bridge);
  asking.value = false;
  if (now === true) settle(now);
  else step.value = 'settings';
}

async function openSettings(): Promise<void> {
  if (!(await openAppSettings(props.bridge))) step.value = 'nowhere';
}

async function readAgain(): Promise<void> {
  if (document.visibilityState === 'visible') settle(await noticesAllowed(props.bridge));
}

onMounted(() => {
  document.addEventListener('visibilitychange', readAgain);
  void noticesAllowed(props.bridge).then(settle);
});
onBeforeUnmount(() => document.removeEventListener('visibilitychange', readAgain));
</script>

<template>
  <section
    v-if="shown"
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
    <p class="settings-card__intro">
      {{ t('base.system.deviceNotices.intro') }}
    </p>
    <p
      v-if="step !== 'ask'"
      class="settings-card__note"
      role="status"
      data-testid="system-device-notices-hint"
    >
      {{ t(`base.system.deviceNotices.${step}`) }}
    </p>
    <div
      v-if="step !== 'nowhere'"
      class="settings-card__actions"
    >
      <IonButton
        v-if="step === 'ask'"
        fill="outline"
        :disabled="asking"
        data-testid="system-device-notices-turn-on"
        @click="turnOn"
      >
        {{ t('base.system.deviceNotices.turnOn') }}
      </IonButton>
      <IonButton
        v-else
        fill="outline"
        data-testid="system-device-notices-open-settings"
        @click="openSettings"
      >
        {{ t('base.system.deviceNotices.openSettings') }}
      </IonButton>
    </div>
  </section>
</template>
