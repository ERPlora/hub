<script setup lang="ts">
// Settings → «Automatic answers» (WHATSAPP_INBOX-F14 to F17): the agent answers what the customers write, or people do.
// While it answers, why it could not now (NoAgent) and how what it books confirms (AutoReplyRule, F16); and, with
// Automatizaciones, the notices of a booking the business confirms (ConfirmationNotices).
import { InlineFeedback } from '@erplora/ui/components';
import { useSession } from '@erplora/ui/shell';
import { IonNote, IonToggle } from '@ionic/vue';

import { useInboxSetting } from '../composables/useInboxSetting';
import AutoReplyRule from './AutoReplyRule.vue';
import ConfirmationNotices from './ConfirmationNotices.vue';
import NoAgent from './NoAgent.vue';

const session = useSession();
const { on, ready, loadError, failed, save } = useInboxSetting('auto_reply');

const appOn = (label: string) => (session.me.value?.apps ?? []).some((app) => app.label === label && app.state === 'on');
</script>

<template>
  <section
    class="wa-settings__block wa-autoreply"
    data-testid="whatsapp-inbox-autoreply"
  >
    <h2 data-testid="whatsapp-inbox-autoreply-title">
      {{ $t('whatsapp_inbox.autoReplies.title') }}
    </h2>
    <InlineFeedback
      v-if="loadError"
      tone="danger"
      data-testid="whatsapp-inbox-autoreply-error"
      :heading="$t('whatsapp_inbox.autoReplies.loadError')"
    >
      {{ loadError.message }}
    </InlineFeedback>
    <ion-note
      v-else-if="!ready"
      data-testid="whatsapp-inbox-autoreply-loading"
    >
      {{ $t('whatsapp_inbox.loading') }}
    </ion-note>
    <template v-if="ready">
      <ion-toggle
        label-placement="end"
        justify="start"
        data-testid="whatsapp-inbox-autoreply-on"
        :checked="on"
        @ion-change="save($event.detail.checked)"
      >
        {{ $t('whatsapp_inbox.autoReplies.answers') }}
      </ion-toggle>
      <InlineFeedback
        v-if="failed"
        tone="danger"
        answers
        data-testid="whatsapp-inbox-autoreply-save-error"
        :heading="$t('whatsapp_inbox.autoReplies.saveError')"
      />
      <template v-if="on">
        <NoAgent />
        <AutoReplyRule
          v-if="appOn('appointment')"
          which="appointments"
        />
        <AutoReplyRule
          v-if="appOn('reservation')"
          which="tables"
        />
      </template>
    </template>
    <ConfirmationNotices v-if="appOn('flow')" />
  </section>
</template>

<style scoped>
.wa-autoreply {
  display: grid;
  gap: 0.75rem;
}

.wa-autoreply h2 {
  margin: 0;
  font-size: 1.05rem;
}
</style>
