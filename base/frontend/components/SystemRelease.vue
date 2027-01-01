<script setup lang="ts">
// The head of Updates: its title, the version running and when it was published, or that it is not known: never a
// made-up date. A deploy reconnects the live stream, so the new version shows by itself. Every app ships in one
// deployment, so there is no per-app list of changes. A failed read goes under the head, across the tab: beside the
// title it would have no room.
import { formatDateTime, InlineFeedback, StatusPill } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import { useBusinessZone } from '../lib/zone';
import { readFailed } from '../lib/live-read';

const { t, locale } = useBaseI18n();
const zone = useBusinessZone();

const { data, status, refresh, error } = useLive('base.system.status', {});

const failed = computed(() => readFailed(status.value, error.value, data.value !== undefined) && data.value === undefined);
const released = computed(() =>
  data.value?.released_at ? formatDateTime(data.value.released_at, locale.value, { timeZone: zone.value }) : null,
);
</script>

<template>
  <div class="system-release">
    <header class="system-release-head">
      <h2 class="system-release-title">
        {{ t('base.system.updates.heading') }}
      </h2>
      <p
        v-if="data === undefined && !failed"
        class="system-release-date"
        data-testid="system-release-loading"
        role="status"
      >
        {{ t('base.system.updates.loading') }}
      </p>
      <div
        v-else-if="data"
        class="system-release-version"
      >
        <StatusPill
          tone="info"
          :dot="false"
          data-testid="system-release-version"
          :label="t('base.system.updates.version', { version: data.version })"
        />
        <p
          class="system-release-date"
          data-testid="system-release-date"
        >
          {{ released ? t('base.system.updates.releasedAt', { date: released }) : t('base.system.updates.unknownDate') }}
        </p>
      </div>
    </header>
    <InlineFeedback
      v-if="failed"
      tone="danger"
      data-testid="system-release-error"
      :heading="t('base.system.error.heading')"
    >
      {{ t('base.system.error.body') }}
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="system-release-retry"
          @click="refresh()"
        >
          {{ t('base.system.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
  </div>
</template>

<style scoped>
.system-release {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.system-release-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.system-release-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
}

.system-release-version {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.system-release-date {
  margin: 0;
  color: var(--ion-color-medium-shade, #555);
  font-size: 0.875rem;
}
</style>
