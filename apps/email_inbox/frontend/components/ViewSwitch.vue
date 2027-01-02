<script setup lang="ts">
// «Important» and «Other», each with its unread conversations.
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';

import type { ConversationListIn } from '../../../../frontend/generated/operation-types/email_inbox';

const props = defineProps<{ view: NonNullable<ConversationListIn['view']>; important: number; other: number }>();
const emit = defineEmits<{ 'update:view': [view: NonNullable<ConversationListIn['view']>] }>();

const VIEWS: readonly NonNullable<ConversationListIn['view']>[] = ['important', 'other'];

function choose(value: unknown): void {
  if ((value === 'important' || value === 'other') && value !== props.view) emit('update:view', value);
}
</script>

<template>
  <ion-segment
    class="ei-views"
    mode="md"
    data-testid="email-inbox-views"
    :aria-label="$t('email_inbox.views.label')"
    :value="view"
    @ion-change="choose($event.detail.value)"
  >
    <ion-segment-button
      v-for="name in VIEWS"
      :key="name"
      :value="name"
      :data-testid="`email-inbox-view-${name}`"
    >
      <ion-label class="ei-views__label">
        {{ $t(`email_inbox.views.${name}`) }}
        <span
          v-if="props[name] > 0"
          class="ei-views__count"
        >{{ props[name] }}</span>
      </ion-label>
    </ion-segment-button>
  </ion-segment>
</template>

<style scoped>
.ei-views {
  flex: none;
  max-width: 24rem;
}
.ei-views__label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.ei-views__count {
  min-width: 1.25rem;
  padding: 0 6px;
  border-radius: var(--ep-radius-pill);
  background: var(--ep-primary-tint);
  color: var(--ep-primary-text);
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.25rem;
}
</style>
