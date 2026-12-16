<script setup lang="ts">
// The conversation's «⋮» for the team: «Block» its visitor, or «Unblock» a blocked one, each with its icon and its words.
// What was picked is asked for once the menu has gone: blocking asks first, and a question opened while the menu still
// closes would lose the keyboard to it.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonList, IonPopover } from '@ionic/vue';
import { shallowRef } from 'vue';

const props = defineProps<{ blocked: boolean; pending?: boolean }>();
const emit = defineEmits<{ block: []; unblock: [] }>();

const opened = shallowRef<Event | null>(null);
let picked: (() => void) | undefined;

function pick(): void {
  picked = props.blocked ? () => emit('unblock') : () => emit('block');
  opened.value = null;
}

function dismissed(): void {
  const action = picked;
  picked = undefined;
  opened.value = null;
  action?.();
}
</script>

<template>
  <ion-button
    fill="clear"
    class="conversation-menu"
    data-testid="chat-team-menu"
    :disabled="pending"
    :aria-label="$t('chat.team.more')"
    :title="$t('chat.team.more')"
    aria-haspopup="menu"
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
    @will-dismiss="opened = null"
    @did-dismiss="dismissed"
  >
    <ion-list
      lines="none"
      role="menu"
    >
      <ion-item
        button
        role="menuitem"
        :detail="false"
        :data-testid="blocked ? 'chat-team-unblock' : 'chat-team-block'"
        @click="pick"
      >
        <HubIcon
          slot="start"
          :name="blocked ? 'ion:checkmark-circle-outline' : 'ion:ban-outline'"
        />
        <ion-label>{{ blocked ? $t('chat.team.unblock') : $t('chat.team.block') }}</ion-label>
      </ion-item>
    </ion-list>
  </ion-popover>
</template>

<style scoped>
.conversation-menu {
  min-height: var(--ep-touch-min);
  margin: 0;
}
</style>
