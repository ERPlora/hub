<script setup lang="ts">
// The agent's replies of the month: used and how many there are, as erplora.com counts them.
import { StatCard } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { computed, ref } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { AgentUsageOut } from '../../../../frontend/generated/operation-types/agent';

const props = defineProps<{
  /** The page itself could not be read: the card says so, and its Retry is the page's too. */
  unread?: boolean;
}>();
const emit = defineEmits<{ retry: [] }>();

const client = useLiveClient();
const { t, locale } = useBaseI18n();
const usage = ref<AgentUsageOut | null>(null);
const failed = ref(false);

const figure = computed(() => {
  if (!usage.value) return null;
  const format = new Intl.NumberFormat(locale.value);
  return t('agent.quota.figure', { used: format.format(usage.value.used), limit: format.format(usage.value.limit) });
});
const status = computed(() => {
  if (!usage.value?.spent) return undefined;
  const none = usage.value.used >= usage.value.limit;
  return { tone: 'danger' as const, label: t(none ? 'agent.quota.spent' : 'agent.quota.oneNormal') };
});

function read(): void {
  failed.value = false;
  client.api.call('agent.usage.get', {}).then(
    (month) => {
      usage.value = month;
    },
    (error: unknown) => {
      console.warn('agent: the replies of the month could not be read', error);
      failed.value = true;
    },
  );
}

function retry(): void {
  read();
  if (props.unread) emit('retry');
}

read();
</script>

<template>
  <StatCard
    icon="ion:chatbubbles-outline"
    testid="agent-quota"
    :label="$t('agent.quota.label')"
    :note="$t('agent.quota.note')"
    :value="figure"
    :status="status"
    :loading="!usage && !failed && !unread"
    :error="failed || unread"
    @retry="retry"
  />
</template>
