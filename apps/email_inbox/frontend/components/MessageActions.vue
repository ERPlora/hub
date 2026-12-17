<script setup lang="ts">
// The actions of one email of the thread: Reply, Reply all and Forward, each an icon alone with its name and title, and
// its «⋮» with «Move to a new conversation» while it is not the conversation's only email.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonList, IonPopover } from '@ionic/vue';
import { ref } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';

defineProps<{ testid: string; canMove: boolean; busy?: boolean }>();
const emit = defineEmits<{ answer: [mode: 'reply' | 'replyAll' | 'forward']; move: [] }>();

const t = useT();
const ANSWERS = [
  { mode: 'reply', key: 'reply', icon: 'ion:arrow-undo-outline', label: 'email_inbox.thread.reply' },
  { mode: 'replyAll', key: 'reply-all', icon: 'mdi:reply-all-outline', label: 'email_inbox.thread.replyAll' },
  { mode: 'forward', key: 'forward', icon: 'ion:arrow-redo-outline', label: 'email_inbox.thread.forward' },
] as const;
const opened = ref<Event | null>(null);
/** «Move» was chosen: told once its menu has left the screen, since the email's conversation closes after it and
 *  would leave the menu behind it, catching every tap. */
let moving = false;

function move(): void {
  moving = true;
  opened.value = null;
}

function closed(): void {
  opened.value = null;
  if (!moving) return;
  moving = false;
  emit('move');
}
</script>

<template>
  <span class="ei-message-actions">
    <ion-button
      v-for="one in ANSWERS"
      :key="one.key"
      fill="clear"
      size="small"
      :disabled="busy"
      :aria-label="t(one.label)"
      :title="t(one.label)"
      :data-testid="`${testid}-${one.key}`"
      @click.stop="emit('answer', one.mode)"
    >
      <HubIcon
        slot="icon-only"
        :name="one.icon"
      />
    </ion-button>
    <template v-if="canMove">
      <ion-button
        fill="clear"
        size="small"
        aria-haspopup="true"
        :disabled="busy"
        :aria-label="t('email_inbox.thread.more')"
        :title="t('email_inbox.thread.more')"
        :data-testid="`${testid}-more`"
        @click.stop="opened = $event"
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
        @did-dismiss="closed"
      >
        <ion-list lines="none">
          <ion-item
            button
            :detail="false"
            :data-testid="`${testid}-move-to-new`"
            @click="move"
          >
            <HubIcon
              slot="start"
              name="ion:git-branch-outline"
            />
            <ion-label>{{ t('email_inbox.thread.moveToNew') }}</ion-label>
          </ion-item>
        </ion-list>
      </ion-popover>
    </template>
  </span>
</template>

<style scoped>
.ei-message-actions {
  display: inline-flex;
  align-items: center;
  flex: none;
}
</style>
