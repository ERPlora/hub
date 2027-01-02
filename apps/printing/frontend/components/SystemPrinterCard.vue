<script setup lang="ts">
// «Your printer», Printing's card in System › «Usage and plan» (hub#683),
// which base mounts while Printing is on, for everybody with Printing (`system_cards` in apps.py). It says
// who prints — the ERPlora app on the device next to the printer, PRINTING-F18 — and leads to Printing with «Set up
// printing». In a browser it says where to get that app (`AppDownloadButtons`); inside the installed app there is no
// download, which would be the app offering itself. It says whether the receipt printer answers right now with
// Printing's own reading (`printing.device.health`), the one the Home's health row reads too, in its colours (base's
// `HEALTH_PILLS`); a reading that fails says it could not check, never ready. With the device on but the printer not
// answering, it says what the device said instead of blaming the device. It wears Settings' cards
// (`base/frontend/settings.css`).
import { StatusPill } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { IonButton, IonSkeletonText } from '@ionic/vue';
import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { useAppDownloads } from '../../../../base/frontend/lib/app-downloads';
import { HEALTH_PILLS } from '../../../../base/frontend/lib/home-health';
import '../../../../base/frontend/settings.css';
import { useT } from '../composables/useT';
import type { DeviceHealthOut } from '../../../../frontend/generated/operation-types/printing';
import AppDownloadButtons from './AppDownloadButtons.vue';

const t = useT();
const router = useRouter();
const client = useLiveClient();
const { offered } = useAppDownloads();

const health = ref<DeviceHealthOut['state'] | 'unknown'>();
const printerError = ref<string | null>(null);
client.api.call('printing.device.health', { usage: 'receipt' }).then(
  (answer) => {
    health.value = answer.state;
    printerError.value = answer.printer_error ?? null;
  },
  (error: unknown) => {
    console.warn('printing: «Your printer» could not check the receipt printer', error);
    health.value = 'unknown';
  },
);
</script>

<template>
  <section
    class="settings-card"
    data-testid="printing-system-card"
    aria-labelledby="printing-system-card-title"
  >
    <h2
      id="printing-system-card-title"
      class="settings-card__title"
      data-testid="printing-system-card-title"
    >
      {{ t('printing.systemCard.title') }}
    </h2>
    <p
      class="settings-card__status"
      data-testid="printing-system-card-state"
      :aria-busy="health === undefined"
    >
      <ion-skeleton-text
        v-if="health === undefined"
        animated
        class="settings-card__status-loading"
        data-testid="printing-system-card-state-loading"
      />
      <template v-else>
        <StatusPill
          :label="t(`printing.systemCard.state.${health}.title`)"
          :tone="HEALTH_PILLS[health].tone"
          :icon="HEALTH_PILLS[health].icon"
        />
        <span data-testid="printing-system-card-state-text">{{ printerError ?? t(`printing.systemCard.state.${health}.text`) }}</span>
      </template>
    </p>
    <div class="settings-card__actions">
      <IonButton
        fill="outline"
        data-testid="printing-system-card-setup"
        @click="router.push('/printing/printers')"
      >
        {{ t('printing.systemCard.setup') }}
      </IonButton>
    </div>
    <template v-if="offered">
      <h3
        class="settings-card__label"
        data-testid="printing-system-card-download-title"
      >
        {{ t('printing.systemCard.downloadTitle') }}
      </h3>
      <p
        class="settings-card__note"
        data-testid="printing-system-card-download-intro"
      >
        {{ t('printing.systemCard.downloadIntro') }}
      </p>
      <AppDownloadButtons testid="printing-system-card-download" />
    </template>
  </section>
</template>
