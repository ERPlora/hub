<script setup lang="ts">
// Settings › General: whether the business shows its API documentation page and whether AI programs may connect to it
// (MCP), each saved as soon as it is switched.
import { CopyField, InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonToggle } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import { mcpAddress } from '../lib/mcp-address';
import { useSavedSwitch } from '../lib/saved-switch';
import '../settings.css';

const { t } = useBaseI18n();
const { data, status, refresh } = useLive('base.api_doc.settings', {});
const { run, pending } = useCommand('base.api_doc.settings_update');

const loaded = computed(() => data.value !== undefined);
const failed = computed(() => status.value === 'error' && !loaded.value);
const enabled = computed(() => data.value?.docs_enabled === true);
const canChange = computed(() => data.value?.can_change === true);
const mcp = computed(() => data.value?.mcp_enabled === true);
const docsSwitch = useSavedSwitch(enabled, (checked) => run({ docs_enabled: checked }));
const mcpSwitch = useSavedSwitch(mcp, (checked) => run({ mcp_enabled: checked }));
const saveFailed = computed(() => docsSwitch.failed.value || mcpSwitch.failed.value);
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
        :key="`api-docs-${docsSwitch.repaint.value}`"
        data-testid="api-docs-toggle"
        :checked="enabled"
        :disabled="!canChange || pending"
        label-placement="start"
        justify="space-between"
        @ion-change="docsSwitch.change($event.detail.checked)"
      >
        {{ t('base.apiDocs.card.toggle') }}
      </ion-toggle>
      <p class="settings-card__intro">
        {{ t('base.apiDocs.card.note') }}
      </p>
      <ion-toggle
        :key="`mcp-${mcpSwitch.repaint.value}`"
        data-testid="mcp-toggle"
        :checked="mcp"
        :disabled="!canChange || pending"
        label-placement="start"
        justify="space-between"
        @ion-change="mcpSwitch.change($event.detail.checked)"
      >
        {{ t('base.apiDocs.card.mcp') }}
      </ion-toggle>
      <CopyField
        v-if="mcp"
        :value="mcpAddress()"
        testid="mcp-address"
        @copied="toastSuccess"
      />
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
