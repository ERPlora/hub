<script setup lang="ts">
// The counts of a session (CASH_REGISTER-F06, F11): a short list beside the session's summary, from the first to the
// last, with no search and no pages (a session has one to three). Each count with its icon, its type, when and its
// notes, and the total counted at the end of the row. They re-run by themselves when a count is recorded.
import { EmptyState, formatDateTime, InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonList, IonNote, IonSpinner } from '@ionic/vue';
import { computed, useId } from 'vue';

import { useLocale } from '../composables/useT';
import { formatMoney, useBusinessMoney } from '../lib/money';
import type { CountOut } from '../operations/counts';

const props = defineProps<{ sessionId: string }>();

const locale = useLocale();
const business = useBusinessMoney();
const headingId = useId();

/** The most a session's counts page holds: far above the one to three a session has, so one read brings them all. */
const ALL = 100;
const { data, status, refresh } = useLive('cash_register.count.list', () => ({
  session_id: props.sessionId,
  sort: 'counted_at',
  dir: 'asc',
  limit: ALL,
}));

const counts = computed(() => data.value?.rows ?? []);
const failed = computed(() => status.value === 'error');
const loading = computed(() => !data.value && !failed.value);

const ICONS: Record<CountOut['type'], string> = { opening: 'ion:log-in-outline', closing: 'ion:log-out-outline' };
const detail = (count: CountOut): string => [formatDateTime(count.counted_at, locale.value), count.notes].filter(Boolean).join(' · ');
const total = (count: CountOut): string => formatMoney(count.total, locale.value, business.value);
</script>

<template>
  <section
    class="ep-surface cash-counts"
    :aria-labelledby="headingId"
  >
    <h3
      :id="headingId"
      data-testid="cash-register-session-counts-heading"
    >
      {{ $t('cash_register.detail.counts') }}
    </h3>
    <p
      v-if="loading"
      class="cash-counts__state"
      data-testid="cash-register-session-counts-loading"
    >
      <ion-spinner
        name="crescent"
        aria-hidden="true"
      />
      {{ $t('cash_register.detail.loading') }}
    </p>
    <InlineFeedback
      v-else-if="failed"
      class="cash-counts__feedback"
      tone="danger"
      icon="cloud-offline-outline"
      data-testid="cash-register-session-counts-error"
      :heading="$t('cash_register.counts.loadError')"
    >
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="cash-register-session-counts-retry"
          @click="refresh()"
        >
          {{ $t('cash_register.live.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <EmptyState
      v-else-if="!counts.length"
      data-testid="cash-register-session-counts-empty"
      icon="keypad-outline"
      :heading="$t('cash_register.detail.noCounts')"
    />
    <ion-list
      v-else
      class="cash-counts__list"
      lines="inset"
      data-testid="cash-register-session-counts"
    >
      <ion-item
        v-for="count in counts"
        :key="count.id"
        data-testid="cash-register-session-counts-item"
      >
        <HubIcon
          slot="start"
          class="cash-counts__icon"
          :name="ICONS[count.type]"
          aria-hidden="true"
        />
        <ion-label>
          <h3>{{ $t(`cash_register.countTypes.${count.type}`) }}</h3>
          <p>{{ detail(count) }}</p>
        </ion-label>
        <ion-note
          slot="end"
          class="cash-counts__total"
        >
          {{ total(count) }}
        </ion-note>
      </ion-item>
    </ion-list>
  </section>
</template>

<style scoped>
.cash-counts {
  min-width: 0;
  padding: 0.875rem 0 0.375rem;
}
.cash-counts > h3 {
  margin: 0 1rem 0.625rem;
  font-size: 0.95rem;
  font-weight: 700;
}
.cash-counts__state {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  padding: 1rem;
  color: var(--ep-text-muted);
}
.cash-counts__feedback {
  margin: 0 1rem 0.625rem;
}
.cash-counts__list {
  padding: 0;
  background: transparent;
}
.cash-counts__list ion-item {
  --background: transparent;
  --min-height: 3.5rem;
}
.cash-counts__icon {
  margin-inline-end: 0.75rem;
  color: var(--ep-text-muted);
  font-size: 1.25rem;
}
.cash-counts__list ion-label h3 {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 650;
}
.cash-counts__list ion-label p {
  margin: 0.125rem 0 0;
  color: var(--ep-text-muted);
  font-size: 0.75rem;
  white-space: normal;
}
.cash-counts__total {
  color: var(--ion-text-color);
  font-size: 0.875rem;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
</style>
