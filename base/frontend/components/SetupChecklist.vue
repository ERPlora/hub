<script setup lang="ts">
// One live read of `base.setup.status`: the platform's and the apps' steps, already ordered and filtered by country,
// vertical and permission on the server, painted as they come. «Set up» shows only where the step's screen exists and
// the person can do it. Folded, ⛔ goes first, then 🔴, at most 5 rows (2 on a phone); «Your apps» is left to the
// «My apps» card, so the fold does not repeat it.
import { InlineFeedback, StatusPill, type StatusPillTone } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { HubIcon, useNarrowPage } from '@erplora/ui/shell';
import { IonButton, IonProgressBar, IonSkeletonText } from '@ionic/vue';
import { computed, ref } from 'vue';

import { useRouter } from 'vue-router';

import type { SetupItemOut } from '../../../frontend/generated/operation-types/base';
import { useAssistant } from '@erplora/ui/components';
import { checklistView, MAX_VISIBLE_ROWS, PHONE_MAX_VISIBLE_ROWS } from '../lib/home';
import { useBaseI18n } from '../lib/i18n';
import '../home.css';
import { readFailed } from '../lib/live-read';

/** What the «My apps» card above already offers. */
const ALREADY_ON_SCREEN = ['base.apps'];

const { t } = useBaseI18n();
const router = useRouter();
const phone = useNarrowPage();
const expanded = ref(false);
const assistant = useAssistant();
const { data, status, refresh, error } = useLive('base.setup.status', {});

const view = computed(() =>
  checklistView(data.value, {
    expanded: expanded.value,
    maxRows: phone.value ? PHONE_MAX_VISIBLE_ROWS : MAX_VISIBLE_ROWS,
    alreadyOnScreen: ALREADY_ON_SCREEN,
  }),
);
const loading = computed(() => data.value === undefined && !readFailed(status.value, error.value, data.value !== undefined));
const failed = computed(() => data.value === undefined && readFailed(status.value, error.value, data.value !== undefined));

/** A route the router has: one that falls on the 404 offers nothing. */
const reachable = (route: string) => route !== '' && router.resolve(route).name !== 'not-found';
const canConfigure = (item: SetupItemOut) => item.state === 'pending' && item.actionable && reachable(item.route);

function pill(item: SetupItemOut): { tone: StatusPillTone; label: string } {
  if (item.state === 'done') return { tone: 'success', label: t('base.setup.done') };
  if (item.state === 'unavailable') return { tone: 'neutral', label: t('base.setup.unavailable') };
  if (item.level === 'legal') return { tone: 'danger', label: t('base.setup.level.legal') };
  if (item.level === 'recommended') return { tone: 'info', label: t('base.setup.level.recommended') };
  return { tone: 'warning', label: t('base.setup.level.functional') };
}

function note(item: SetupItemOut): string {
  if (item.state === 'unavailable') return t('base.setup.unavailableHint');
  if (item.state === 'pending' && !item.actionable) return t('base.setup.delegatedHint');
  return '';
}
</script>

<template>
  <section
    v-if="loading"
    class="home-card setup-card ep-surface"
    data-testid="setup-card"
    aria-busy="true"
  >
    <h2 class="home-card-title">
      {{ $t('base.setup.title') }}
    </h2>
    <ion-skeleton-text
      v-for="n in 3"
      :key="n"
      animated
      class="setup-skeleton"
    />
  </section>

  <InlineFeedback
    v-else-if="failed"
    class="home-card"
    tone="warning"
    data-testid="setup-error"
    :heading="$t('base.setup.loadError')"
  >
    {{ $t('base.setup.loadErrorBody') }}
    <template #actions>
      <ion-button
        size="small"
        fill="outline"
        data-testid="setup-retry"
        @click="refresh"
      >
        {{ $t('base.setup.retry') }}
      </ion-button>
    </template>
  </InlineFeedback>

  <section
    v-else-if="!view.empty"
    class="home-card setup-card ep-surface"
    data-testid="setup-card"
    aria-busy="false"
  >
    <header class="setup-head">
      <h2 class="home-card-title">
        {{ view.complete ? $t('base.setup.completeTitle') : $t('base.setup.title') }}
      </h2>
      <span
        class="setup-progress"
        data-testid="setup-progress"
      >{{ $t('base.setup.progress', { done: view.done, total: view.total, n: view.total }) }}</span>
    </header>
    <ion-progress-bar
      class="setup-bar"
      :value="view.total > 0 ? view.done / view.total : 0"
    />
    <p
      v-if="view.complete"
      class="setup-complete"
      data-testid="setup-complete"
    >
      {{ $t('base.setup.completeBody') }}
    </p>

    <ul
      v-if="view.rows.length"
      class="setup-rows"
    >
      <li
        v-for="item in view.rows"
        :key="item.key"
        class="setup-row"
        data-testid="setup-row"
        :data-key="item.key"
      >
        <HubIcon
          class="setup-row-icon"
          :name="item.icon"
        />
        <div class="setup-row-body">
          <p class="setup-row-title">
            {{ item.title }}
          </p>
          <p
            v-if="item.description"
            class="setup-row-desc"
          >
            {{ item.description }}
          </p>
          <p
            v-if="note(item)"
            class="setup-row-note"
            :data-testid="`setup-note-${item.key}`"
          >
            {{ note(item) }}
          </p>
        </div>
        <div class="setup-row-end">
          <StatusPill
            v-bind="pill(item)"
            data-testid="setup-pill"
          />
          <ion-button
            v-if="canConfigure(item)"
            size="small"
            fill="outline"
            :data-testid="`setup-configure-${item.key}`"
            @click="router.push(item.route)"
          >
            {{ $t('base.setup.configure') }}
          </ion-button>
        </div>
      </li>
    </ul>

    <footer
      v-if="view.hidden > 0 || expanded || !view.complete"
      class="setup-foot"
    >
      <ion-button
        v-if="view.hidden > 0 || expanded"
        size="small"
        fill="clear"
        class="setup-toggle"
        data-testid="setup-toggle"
        @click="expanded = !expanded"
      >
        {{ expanded ? $t('base.setup.viewLess') : $t('base.setup.viewAll') }}
      </ion-button>
      <ion-button
        v-if="!view.complete"
        size="small"
        class="setup-review"
        data-testid="setup-review"
        :aria-label="$t('base.assistant.setup.ask')"
        :title="$t('base.assistant.setup.ask')"
        @click="assistant.openForSetup()"
      >
        <HubIcon
          slot="icon-only"
          name="ion:sparkles-outline"
        />
      </ion-button>
    </footer>
  </section>
</template>

<style scoped>
.setup-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
}

.setup-review {
  margin-inline-start: auto;
}

.setup-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
}

.setup-progress {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--ion-color-medium);
}

.setup-bar {
  height: 6px;
  margin: 4px 0 8px;
  border-radius: 3px;
}

.setup-complete {
  margin: 8px 0 0;
  color: var(--ion-color-medium);
}

.setup-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.setup-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--ion-color-step-100, #eaecf0);
}

.setup-row:last-child {
  border-bottom: 0;
}

.setup-row-icon {
  box-sizing: content-box;
  width: 18px;
  height: 18px;
  padding: 7px;
  font-size: 18px;
  color: var(--ep-primary-text);
  background: var(--ep-primary-tint);
  border-radius: 10px;
}

.setup-row-title {
  margin: 0;
  font-weight: 600;
}

.setup-row-desc,
.setup-row-note {
  margin: 2px 0 0;
  font-size: 0.875rem;
  color: var(--ion-color-medium);
}

.setup-row-note {
  font-style: italic;
}

.setup-row-end {
  display: flex;
  align-items: center;
  gap: 8px;
}

.setup-skeleton {
  height: 40px;
  margin: 8px 0;
}

/* On a narrow page (a phone, or a tablet beside the assistant) the pill and the button go under the text. */
@container (max-width: 767px) {
  .setup-row {
    grid-template-columns: auto minmax(0, 1fr);
    align-items: start;
  }

  .setup-row-end {
    grid-column: 2;
    flex-wrap: wrap;
  }
}
</style>
