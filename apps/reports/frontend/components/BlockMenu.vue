<script setup lang="ts">
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonList, IonPopover } from '@ionic/vue';
import { shallowRef } from 'vue';

import type { BlockOut } from '../operations';

const props = defineProps<{ block: BlockOut; first: boolean; last: boolean }>();
const emit = defineEmits<{
  edit: [];
  duplicate: [block: BlockOut];
  up: [block: BlockOut];
  down: [block: BlockOut];
  delete: [block: BlockOut];
}>();
const open = shallowRef(false);

function choose(action: 'edit' | 'duplicate' | 'up' | 'down' | 'delete'): void {
  open.value = false;
  switch (action) {
    case 'edit':
      emit('edit');
      break;
    case 'duplicate':
      emit('duplicate', props.block);
      break;
    case 'up':
      emit('up', props.block);
      break;
    case 'down':
      emit('down', props.block);
      break;
    case 'delete':
      emit('delete', props.block);
  }
}
</script>

<template>
  <ion-button
    fill="clear"
    :data-testid="`block-${block.id}-menu`"
    :aria-label="$t('reports.block.menu')"
    :title="$t('reports.block.menu')"
    aria-haspopup="menu"
    :aria-expanded="open"
    @click="open = !open"
  >
    <HubIcon
      slot="icon-only"
      name="ion:ellipsis-vertical"
    />
  </ion-button>
  <ion-popover
    :is-open="open"
    :aria-label="$t('reports.block.menu')"
    @did-dismiss="open = false"
  >
    <ion-list role="menu">
      <ion-item
        button
        role="menuitem"
        :data-testid="`block-${block.id}-edit`"
        @click="choose('edit')"
      >
        <HubIcon
          slot="start"
          name="ion:create-outline"
        />
        <ion-label>{{ $t('reports.block.change') }}</ion-label>
      </ion-item>
      <ion-item
        button
        role="menuitem"
        :data-testid="`block-${block.id}-duplicate`"
        @click="choose('duplicate')"
      >
        <HubIcon
          slot="start"
          name="ion:copy-outline"
        />
        <ion-label>{{ $t('reports.block.duplicate') }}</ion-label>
      </ion-item>
      <ion-item
        button
        role="menuitem"
        :disabled="first"
        :data-testid="`block-${block.id}-up`"
        @click="choose('up')"
      >
        <HubIcon
          slot="start"
          name="ion:chevron-up-outline"
        />
        <ion-label>{{ $t('reports.block.up') }}</ion-label>
      </ion-item>
      <ion-item
        button
        role="menuitem"
        :disabled="last"
        :data-testid="`block-${block.id}-down`"
        @click="choose('down')"
      >
        <HubIcon
          slot="start"
          name="ion:chevron-down-outline"
        />
        <ion-label>{{ $t('reports.block.down') }}</ion-label>
      </ion-item>
      <ion-item
        button
        role="menuitem"
        color="danger"
        :data-testid="`block-${block.id}-delete`"
        @click="choose('delete')"
      >
        <HubIcon
          slot="start"
          name="ion:trash-outline"
        />
        <ion-label>{{ $t('reports.block.delete') }}</ion-label>
      </ion-item>
    </ion-list>
  </ion-popover>
</template>

<style scoped>
ion-button {
  min-width: 44px;
  min-height: 44px;
  margin: 0;
}

ion-item {
  --min-height: 44px;
}
</style>
