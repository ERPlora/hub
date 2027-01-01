<script setup lang="ts">
// What the customer of the open conversation asked the agent for that waits for the yes of the team: a booking to cancel
// (WHATSAPP_INBOX-F22, F25). The yes makes it at once and the agent tells the customer; the no changes nothing.
import { InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';

const props = defineProps<{ conversationId: string }>();

const { data, error: loadError } = useLive('whatsapp_inbox.proposal.list', () => ({ conversation_id: props.conversationId }));
const { run, pending, error: refused } = useCommand('whatsapp_inbox.proposal.answer');

const answer = (id: string, approve: boolean) => run({ id, approve }).catch(() => undefined); // said below
</script>

<template>
  <InlineFeedback
    v-if="loadError"
    tone="danger"
    data-testid="whatsapp-inbox-proposal-error"
    :heading="$t('whatsapp_inbox.conversation.proposal.loadError')"
  >
    {{ loadError.message }}
  </InlineFeedback>
  <InlineFeedback
    v-for="change in data?.rows ?? []"
    :key="change.id"
    tone="warning"
    data-testid="whatsapp-inbox-proposal"
    :heading="change.about ? `${change.action}: ${change.about}` : change.action"
  >
    {{ $t(change.may_approve ? 'whatsapp_inbox.conversation.proposal.asks' : 'whatsapp_inbox.conversation.proposal.beyondYou') }}
    <template #actions>
      <ion-button
        v-if="change.may_approve"
        size="small"
        fill="clear"
        :disabled="pending"
        :aria-label="$t('whatsapp_inbox.conversation.proposal.yes')"
        :title="$t('whatsapp_inbox.conversation.proposal.yes')"
        data-testid="whatsapp-inbox-proposal-yes"
        @click="answer(change.id, true)"
      >
        <HubIcon
          slot="icon-only"
          name="ion:checkmark-outline"
        />
      </ion-button>
      <ion-button
        size="small"
        fill="clear"
        color="medium"
        :disabled="pending"
        :aria-label="$t('whatsapp_inbox.conversation.proposal.no')"
        :title="$t('whatsapp_inbox.conversation.proposal.no')"
        data-testid="whatsapp-inbox-proposal-no"
        @click="answer(change.id, false)"
      >
        <HubIcon
          slot="icon-only"
          name="ion:close-outline"
        />
      </ion-button>
    </template>
  </InlineFeedback>
  <InlineFeedback
    v-if="refused"
    tone="danger"
    answers
    data-testid="whatsapp-inbox-proposal-refused"
    :heading="$t('whatsapp_inbox.conversation.actionError')"
  >
    {{ refused.message }}
  </InlineFeedback>
</template>
