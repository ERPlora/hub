<script setup lang="ts">
// Settings › General: whether the device in hand is shared (PIN pad, a session per shift) or personal (the session
// stays open). The mark moves only once the Hub confirms the change. A browser that never entered with an account is
// not a device of the business yet, so it is told how to become one instead of showing the Hub's refusal.
import { InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonItem, IonLabel, IonList, IonNote, IonRadio, IonRadioGroup } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import { useSavedSwitch } from '../lib/saved-switch';
import type { DeviceOut } from '../../../frontend/generated/operation-types/base';
import DeviceAutostart from './DeviceAutostart.vue';
import '../settings.css';
import { readFailed } from '../lib/live-read';

const { t } = useBaseI18n();
const session = useSession();
const canChange = computed(() => session.can('base.administer_hub'));
const { data, status, error } = useLive('base.device.current', {});
const { run, pending } = useCommand('base.device.mode_set');

const mode = ref<DeviceOut['mode'] | null>(null);
watch(
  data,
  (value) => {
    if (value && !pending.value) mode.value = value.mode;
  },
  { immediate: true },
);

const { change, failed, repaint } = useSavedSwitch<DeviceOut['mode'] | null>(mode, async (wanted) => {
  mode.value = (await run({ mode: wanted === 'personal' ? 'personal' : 'shared' })).mode;
});

const MODES: DeviceOut['mode'][] = ['shared', 'personal'];
</script>

<template>
  <section
    class="settings-card"
    data-testid="device-mode-card"
  >
    <h2 class="settings-card__title">
      {{ t('base.device.title') }}
    </h2>
    <InlineFeedback
      v-if="readFailed(status, error, data !== undefined) && !data"
      tone="danger"
      data-testid="device-mode-load-error"
      :heading="t('base.device.loadError')"
    />
    <p
      v-else-if="data && !data.known"
      class="settings-card__intro"
      data-testid="device-mode-unknown"
    >
      {{ t('base.device.unknown') }}
    </p>
    <ion-list
      v-else-if="data"
      lines="none"
    >
      <ion-radio-group
        :key="repaint"
        data-testid="device-mode"
        :value="mode"
        @ion-change="change($event.detail.value)"
      >
        <ion-item
          v-for="option in MODES"
          :key="option"
        >
          <ion-radio
            :value="option"
            :data-testid="`device-mode-${option}`"
            :disabled="!canChange || pending"
            label-placement="end"
            justify="start"
          >
            <ion-label class="ion-text-wrap">
              {{ t(`base.device.${option}`) }}
              <ion-note class="settings-card__help">
                {{ t(`base.device.${option}Help`) }}
              </ion-note>
            </ion-label>
          </ion-radio>
        </ion-item>
      </ion-radio-group>
    </ion-list>
    <p
      v-if="!canChange"
      class="settings-card__note"
    >
      {{ t('base.device.adminOnly') }}
    </p>
    <InlineFeedback
      v-if="failed"
      tone="danger"
      answers
      data-testid="device-mode-error"
      :heading="t('base.device.failed')"
    />
    <DeviceAutostart />
  </section>
</template>
