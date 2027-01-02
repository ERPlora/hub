<script setup lang="ts">
// The counts of a session (CASH_REGISTER-F06, F11): a short list beside the session's summary, from the first to the
// last, with no search and no pages (a session has one to three). Each count with its icon, its type, when, who made it
// and its notes, and the total counted at the end of the row. They re-run by themselves when a count is recorded.
import { EmptyState, formatDateTime, InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonList, IonNote, IonSpinner } from '@ionic/vue';
import { computed, useId } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { formatMoney, useBusinessMoney } from '../lib/money';
import type { CountOut } from '../../../../frontend/generated/operation-types/cash_register';
import { whoDidIt } from '../../../../base/frontend/lib/who-acted';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ sessionId: string }>();

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const business = useBusinessMoney();
const headingId = useId();

/** The most a session's counts page holds: far above the one to three a session has, so one read brings them all. */
const ALL = 100;
const { data, status, refresh, error } = useLive('cash_register.count.list', () => ({
  session_id: props.sessionId,
  sort: 'counted_at',
  dir: 'asc',
  limit: ALL,
}));

const counts = computed(() => data.value?.rows ?? []);
const failed = computed(() => readFailed(status.value, error.value, data.value !== undefined));
const loading = computed(() => !data.value && !failed.value);

const ICONS: Record<CountOut['type'], string> = { opening: 'ion:log-in-outline', closing: 'ion:log-out-outline' };
const detail = (count: CountOut): string =>
  [formatDateTime(count.counted_at, locale.value, { timeZone: zone.value }), whoDidIt(t, count.counted_by, count.by_platform), count.notes].filter(Boolean).join(' · ');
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
      class="cash-counts__state ep-text-muted"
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
          class="ep-text-muted"
          :name="ICONS[count.type]"
          aria-hidden="true"
        />
        <ion-label class="ion-text-wrap">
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
/* A summary-list card: the library has no shared piece for this card type yet, and only this screen uses it. */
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
}
.cash-counts__feedback {
  margin: 0 1rem 0.625rem;
}
.cash-counts__list ion-item {
  --background: transparent;
}
.cash-counts__total {
  color: var(--ion-text-color);
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
</style>
