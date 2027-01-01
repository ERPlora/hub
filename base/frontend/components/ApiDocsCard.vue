<script setup lang="ts">
// Settings › General: whether the business shows its API documentation page, saved as soon as it is switched.
import { InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { IonButton, IonToggle } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import { useSavedSwitch } from '../lib/saved-switch';
import '../settings.css';
import { readFailed } from '../lib/live-read';

const { t } = useBaseI18n();
const { data, status, refresh, error } = useLive('base.api_doc.settings', {});
const { run, pending } = useCommand('base.api_doc.settings_update');

const loaded = computed(() => data.value !== undefined);
const failed = computed(() => readFailed(status.value, error.value, data.value !== undefined) && !loaded.value);
const enabled = computed(() => data.value?.docs_enabled === true);
const canChange = computed(() => data.value?.can_change === true);
const { change, failed: saveFailed, repaint } = useSavedSwitch(enabled, (checked) => run({ docs_enabled: checked }));
</script>

<template>
  <section
    class="settings-card"
    data-testid="api-docs-card"
  >
    <h2 class="settings-card__title">
      {{ t('base.apiDocs.card.title') }}
    </h2>
    <InlineFeedback
      v-if="failed"
      tone="danger"
      :heading="t('base.apiDocs.card.loadFailed')"
    >
      <template #actions>
        <IonButton
          size="small"
          fill="outline"
          data-testid="api-docs-retry"
          @click="refresh()"
        >
          {{ t('base.apiDocs.card.retry') }}
        </IonButton>
      </template>
    </InlineFeedback>
    <template v-else-if="loaded">
      <ion-toggle
        :key="`api-docs-${repaint}`"
        data-testid="api-docs-toggle"
        :checked="enabled"
        :disabled="!canChange || pending"
        label-placement="start"
        justify="space-between"
        @ion-change="change($event.detail.checked)"
      >
        {{ t('base.apiDocs.card.toggle') }}
      </ion-toggle>
      <p class="settings-card__intro">
        {{ t('base.apiDocs.card.note') }}
      </p>
      <p
        v-if="!canChange"
        class="settings-card__note"
      >
        {{ t('base.apiDocs.card.adminOnly') }}
      </p>
      <InlineFeedback
        v-if="saveFailed"
        tone="danger"
        data-testid="api-docs-save-failed"
        :heading="t('base.apiDocs.card.saveFailed')"
      />
      <RouterLink
        v-if="enabled"
        to="/api-docs"
        class="api-docs-card__link"
        data-testid="api-docs-open"
      >
        {{ t('base.apiDocs.card.open') }}
      </RouterLink>
    </template>
  </section>
</template>

<style scoped>
.api-docs-card__link {
  display: inline-block;
  margin-top: 8px;
  color: var(--ion-color-primary);
  font-weight: 600;
  text-decoration: none;
}

.api-docs-card__link:hover,
.api-docs-card__link:focus-visible {
  text-decoration: underline;
}
</style>
