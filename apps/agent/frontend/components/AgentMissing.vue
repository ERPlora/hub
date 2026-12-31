<script setup lang="ts">
// A business without the agent (AGENT-F03): what it does and, to who buys for the business, the plans. A demo buys none.
import { EmptyState } from '@erplora/ui/components';

import PlanUpgradeLink from '../../../../base/frontend/components/PlanUpgradeLink.vue';
import { usePlanLink } from '../../../../base/frontend/lib/plan-link';

defineProps<{ demo: boolean }>();
const { planUrl, offered } = usePlanLink();
</script>

<template>
  <EmptyState
    icon="lucide:bot"
    data-testid="agent-missing"
    :heading="demo ? $t('agent.missing.demo') : $t('agent.missing.plan')"
    :message="$t('agent.missing.does')"
  >
    <template
      v-if="offered && !demo"
      #action
    >
      <PlanUpgradeLink
        class="agent-see-plans"
        data-testid="agent-see-plans"
        :url="planUrl"
      >
        {{ $t('agent.missing.seePlans') }}
      </PlanUpgradeLink>
    </template>
  </EmptyState>
</template>

<style scoped>
.agent-see-plans {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 18px;
  border-radius: var(--ep-radius, 12px);
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast, #fff);
  font-weight: 600;
  text-decoration: none;
}
</style>
