<script setup lang="ts">
// Why the agent cannot answer by itself now (WHATSAPP_INBOX-F20): its plan has none, it is a demo, somebody removed it
// from WhatsApp or its replies of the month are spent; with the way to mend it. Nothing while it works.
import { InlineFeedback } from '@erplora/ui/components';
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { IonButton } from '@ionic/vue';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import PlanUpgradeLink from '../../../../base/frontend/components/PlanUpgradeLink.vue';
import { usePlanLink } from '../../../../base/frontend/lib/plan-link';
import type {} from '../../../../frontend/generated/operation-types/agent';

const router = useRouter();
const client = useLiveClient();
const { planUrl, offered } = usePlanLink();
const { data: plan } = useLive('agent.plan.get', {});
const { data: assignments } = useLive('agent.assignment.list', {});
const spent = ref(false);

client.api.call('agent.usage.get', {}).then(
  (month) => (spent.value = month.spent),
  (error: unknown) => console.warn('whatsapp_inbox: the replies of the agent could not be read', error),
);

const why = computed(() => {
  if (plan.value?.missing) return plan.value.missing;
  if (assignments.value?.rows.some((row) => row.app === 'whatsapp_inbox' && !row.assigned)) return 'removed';
  return plan.value && spent.value ? 'spent' : null;
});
const buys = computed(() => offered.value && (why.value === 'plan' || why.value === 'spent'));
</script>

<template>
  <InlineFeedback
    v-if="why"
    tone="warning"
    data-testid="whatsapp-inbox-no-agent"
    :heading="$t('whatsapp_inbox.autoReplies.noAgent.heading')"
  >
    {{ $t(`whatsapp_inbox.autoReplies.noAgent.${why}`) }} {{ $t(`whatsapp_inbox.autoReplies.noAgent.${why === 'spent' ? 'apology' : 'byHand'}`) }}
    <template
      v-if="buys || why === 'removed'"
      #actions
    >
      <PlanUpgradeLink
        v-if="buys"
        data-testid="whatsapp-inbox-no-agent-plans"
        :url="planUrl"
      >
        {{ $t('whatsapp_inbox.autoReplies.noAgent.seePlans') }}
      </PlanUpgradeLink>
      <ion-button
        v-else
        size="small"
        fill="outline"
        data-testid="whatsapp-inbox-no-agent-open"
        @click="router.push('/agent')"
      >
        {{ $t('whatsapp_inbox.autoReplies.noAgent.openAgent') }}
      </ion-button>
    </template>
  </InlineFeedback>
</template>
