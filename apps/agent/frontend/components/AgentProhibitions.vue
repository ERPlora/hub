<script setup lang="ts">
// What the agent never does and why (AGENT-F04): the platform's list, only to read. The server writes it in the
// person's language, so a change of language asks again.
import { EmptyState, InlineFeedback } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonSkeletonText } from '@ionic/vue';
import { shallowRef, useId, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import '../../../../base/frontend/settings.css';
import type { ProhibitionGroupOut } from '../../../../frontend/generated/operation-types/agent';

const headingId = useId();
const client = useLiveClient();
const { locale } = useBaseI18n();
const groups = shallowRef<ProhibitionGroupOut[]>();
const failed = shallowRef(false);

async function load(): Promise<void> {
  failed.value = false;
  try {
    groups.value = (await client.api.call('agent.prohibition.list', {})).groups;
  } catch {
    failed.value = true;
  }
}
watch(locale, load, { immediate: true });
</script>

<template>
  <section
    class="settings-card"
    data-testid="agent-never"
    :aria-labelledby="headingId"
    :aria-busy="!groups && !failed"
  >
    <h2
      :id="headingId"
      class="settings-card__title"
    >
      {{ $t('agent.never.title') }}
    </h2>
    <InlineFeedback
      v-if="failed"
      tone="danger"
      data-testid="agent-never-error"
      :heading="$t('agent.never.loadError')"
    >
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="agent-never-retry"
          @click="load()"
        >
          {{ $t('agent.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <div
      v-else-if="!groups"
      data-testid="agent-never-loading"
    >
      <ion-skeleton-text
        v-for="line in 4"
        :key="line"
        animated
        class="agent-never__bone"
      />
    </div>
    <EmptyState
      v-else-if="groups.length === 0"
      icon="ion:lock-closed-outline"
      data-testid="agent-never-empty"
      :message="$t('agent.never.empty')"
    />
    <div
      v-else
      class="agent-never"
    >
      <div
        v-for="group in groups"
        :key="group.key"
        :data-testid="`agent-never-${group.key}`"
      >
        <h3 class="settings-card__label">
          {{ group.title }}
        </h3>
        <ul class="agent-never__list">
          <li
            v-for="entry in group.entries"
            :key="entry.title"
            class="agent-never__entry"
          >
            <HubIcon
              class="agent-never__lock"
              name="ion:lock-closed-outline"
            />
            <div>
              <p class="agent-never__what">
                {{ entry.title }}
              </p>
              <p class="settings-card__note">
                {{ entry.reason }}
              </p>
            </div>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.agent-never {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
  gap: 20px 32px;
}

.agent-never__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.agent-never__entry {
  display: flex;
  gap: 10px;
  padding: 10px 0;
}

.agent-never__entry + .agent-never__entry {
  border-top: 1px solid var(--ep-border);
}

.agent-never__lock {
  flex: none;
  margin-top: 2px;
  font-size: 1.125rem;
  color: var(--ep-text-muted);
}

.agent-never__what {
  margin: 0;
}

.agent-never__bone {
  height: 32px;
  margin: 8px 0;
}
</style>
