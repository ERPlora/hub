<script setup lang="ts">
// What is painted stays while the stream recovers; the person is told the connection is being recovered, so a screen
// still loading does not look hung. Every live read of a screen shares the stream, so the status of any of them says it.
import { InlineFeedback } from '@erplora/ui/components';
import type { LiveStatus } from '@erplora/ui/sdk';

import { useBaseI18n } from '../lib/i18n';

defineProps<{ status: LiveStatus | undefined }>();

const { t } = useBaseI18n();
</script>

<template>
  <InlineFeedback
    v-if="status === 'reconnecting'"
    tone="warning"
    data-testid="base-reconnecting"
  >
    {{ t('base.live.reconnecting') }}
  </InlineFeedback>
</template>
