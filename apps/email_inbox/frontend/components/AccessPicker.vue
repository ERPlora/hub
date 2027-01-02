<script setup lang="ts">
// «Who sees it»: the business's team (up to 100 people, as a team is), asked once as the window opens (the team is no
// live list), each by their name with their switch; whoever connected the account is on and cannot be turned off.
import { InlineFeedback, UserAvatar } from '@erplora/ui/components';
import { type ApiError, useLiveClient } from '@erplora/ui/sdk';
import { IonButton, IonItem, IonLabel, IonList, IonNote, IonSkeletonText, IonToggle } from '@ionic/vue';
import { onMounted, ref } from 'vue';

import type { EmailAgentOut } from '../../../../frontend/generated/operation-types/email_inbox';

const chosen = defineModel<string[]>({ required: true });
defineProps<{ fixed: string }>();

const client = useLiveClient();
const team = ref<EmailAgentOut[] | null>(null);
const failure = ref<ApiError | null>(null);

async function load(): Promise<void> {
  failure.value = null;
  try {
    team.value = (await client.api.call('email_inbox.agent.list', { limit: 100 })).rows;
  } catch (error) {
    failure.value = error as ApiError;
  }
}
onMounted(load);

function turn(id: string, on: boolean): void {
  const others = chosen.value.filter((person) => person !== id);
  chosen.value = on ? [...others, id] : others;
}
</script>

<template>
  <section
    class="ei-access"
    data-testid="email-inbox-access"
  >
    <h3 class="ei-access__title">
      {{ $t('email_inbox.access.people') }}
    </h3>
    <InlineFeedback
      v-if="failure"
      tone="danger"
      data-testid="email-inbox-access-error"
      :heading="$t('email_inbox.access.loadError')"
    >
      {{ failure.message }}
      <template #actions>
        <ion-button
          size="small"
          data-testid="email-inbox-access-retry"
          @click="load"
        >
          {{ $t('email_inbox.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <ion-skeleton-text
      v-else-if="!team"
      animated
      class="ei-access__loading"
      data-testid="email-inbox-access-loading"
    />
    <ion-list
      v-else
      class="ei-access__list"
      lines="inset"
    >
      <ion-item
        v-for="person in team"
        :key="person.id"
        :data-testid="`email-inbox-access-person-${person.id}`"
      >
        <ion-label class="ei-access__person">
          <UserAvatar
            size="sm"
            decorative
            :name="person.name"
          />
          <span>
            {{ person.name }}
            <ion-note
              v-if="person.id === fixed"
              class="ei-access__note"
            >
              {{ $t('email_inbox.access.always') }}
            </ion-note>
          </span>
        </ion-label>
        <ion-toggle
          slot="end"
          :data-testid="`email-inbox-access-${person.id}`"
          :aria-label="person.name"
          :checked="person.id === fixed || chosen.includes(person.id)"
          :disabled="person.id === fixed"
          @ion-change="turn(person.id, $event.detail.checked)"
        />
      </ion-item>
    </ion-list>
  </section>
</template>

<style scoped>
.ei-access__title {
  margin: 0 0 8px;
  font-size: 0.9375rem;
  font-weight: 600;
}
.ei-access__list {
  border: 1px solid var(--ep-border);
  border-radius: var(--ep-radius-lg);
  overflow: hidden;
}
.ei-access__person {
  display: flex;
  align-items: center;
  gap: 12px;
}
.ei-access__note {
  display: block;
  font-size: 0.8125rem;
}
.ei-access__loading {
  height: 3rem;
}
</style>
