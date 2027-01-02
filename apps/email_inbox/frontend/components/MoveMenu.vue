<script setup lang="ts">
// The conversation's «⋮»: «Move to Other» / «Move to Important», asking whether only this conversation moves or every
// one of its sender, as Outlook asks when an email leaves the focused inbox.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonList, IonListHeader, IonPopover } from '@ionic/vue';
import { computed, ref } from 'vue';

import type { ConversationListIn } from '../../../../frontend/generated/operation-types/email_inbox';

const props = defineProps<{ view: NonNullable<ConversationListIn['view']>; busy?: boolean }>();
const emit = defineEmits<{ move: [change: { view: NonNullable<ConversationListIn['view']>; always: boolean }] }>();

const target = computed<NonNullable<ConversationListIn['view']>>(() => (props.view === 'important' ? 'other' : 'important'));
const label = computed(() => (target.value === 'other' ? 'email_inbox.conversation.moveToOther' : 'email_inbox.conversation.moveToImportant'));
const opened = ref<Event | null>(null);

function choose(always: boolean): void {
  opened.value = null;
  emit('move', { view: target.value, always });
}
</script>

<template>
  <ion-button
    fill="clear"
    class="ei-move"
    data-testid="email-inbox-move"
    :disabled="busy"
    :aria-label="$t('email_inbox.conversation.more')"
    :title="$t('email_inbox.conversation.more')"
    aria-haspopup="true"
    @click="opened = $event"
  >
    <HubIcon
      slot="icon-only"
      name="ion:ellipsis-vertical"
    />
  </ion-button>
  <ion-popover
    :is-open="opened !== null"
    :event="opened ?? undefined"
    alignment="end"
    @did-dismiss="opened = null"
  >
    <ion-list lines="none">
      <ion-list-header data-testid="email-inbox-move-heading">
        {{ $t(label) }}
      </ion-list-header>
      <ion-item
        button
        :detail="false"
        data-testid="email-inbox-move-once"
        @click="choose(false)"
      >
        <HubIcon
          slot="start"
          name="ion:mail-outline"
        />
        <ion-label>{{ $t('email_inbox.conversation.moveOnce') }}</ion-label>
      </ion-item>
      <ion-item
        button
        :detail="false"
        data-testid="email-inbox-move-always"
        @click="choose(true)"
      >
        <HubIcon
          slot="start"
          name="ion:person-outline"
        />
        <ion-label>{{ $t('email_inbox.conversation.moveAlways') }}</ion-label>
      </ion-item>
    </ion-list>
  </ion-popover>
</template>

<style scoped>
.ei-move {
  min-height: var(--ep-touch-min);
  margin: 0;
}
</style>
