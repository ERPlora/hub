<script setup lang="ts">
// The box under the thread, as the team inboxes put it: «Reply» writes to the other side, «Internal note» writes for
// the team (its box is the shared notes piece, given by the window).
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';
import { ref } from 'vue';

import type { ConversationOut } from '../operations/conversations';
import ReplyBox from './ReplyBox.vue';

defineProps<{ conversation: ConversationOut }>();
const emit = defineEmits<{ dirty: [holding: boolean]; assist: []; sending: [now: boolean] }>();
defineSlots<{ note?: () => unknown }>();

const tab = ref<'reply' | 'note'>('reply');

function choose(value: unknown): void {
  if (value === 'reply' || value === 'note') tab.value = value;
}
</script>

<template>
  <div
    class="ei-composer"
    data-testid="email-inbox-composer"
    :aria-label="$t('email_inbox.composer.label')"
    role="group"
  >
    <ion-segment
      class="ei-composer__tabs"
      mode="md"
      data-testid="email-inbox-composer-tabs"
      :value="tab"
      @ion-change="choose($event.detail.value)"
    >
      <ion-segment-button
        value="reply"
        data-testid="email-inbox-composer-tab-reply"
      >
        <ion-label>{{ $t('email_inbox.composer.reply') }}</ion-label>
      </ion-segment-button>
      <ion-segment-button
        value="note"
        data-testid="email-inbox-composer-tab-note"
      >
        <ion-label>{{ $t('email_inbox.composer.note') }}</ion-label>
      </ion-segment-button>
    </ion-segment>
    <!-- Both stay mounted: what was typed in one is kept while the other is open. -->
    <ReplyBox
      v-show="tab === 'reply'"
      :conversation="conversation"
      @dirty="(holding) => emit('dirty', holding)"
      @assist="emit('assist')"
      @sending="(now) => emit('sending', now)"
    />
    <div
      v-show="tab === 'note'"
      data-testid="email-inbox-composer-note"
    >
      <slot name="note" />
    </div>
  </div>
</template>

<style scoped>
.ei-composer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}
.ei-composer__tabs {
  max-width: 24rem;
}
</style>
