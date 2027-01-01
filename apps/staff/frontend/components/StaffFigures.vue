<script setup lang="ts">
// The old Home panels «Active staff», «On leave today» and «Pending time off»
// (STAFF-F20, F23) above the staff list, as Customers shows its figures above its own, while the Hub's
// Home has no panels. Followed live from `staff.member.stats`: a write anywhere re-runs it on the server.
// The cards are the product's `ok-kpi` (label over a big value), not the library's `StatCard`, which lays three out
// two to a row on a phone: here the three share one line so the list still shows below them.
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const { data, status, error } = useLive('staff.member.stats', {});

const loading = computed(() => data.value === undefined);

const figures = computed(() => {
  const stats = data.value;
  const text = (value: number | undefined) => (value === undefined ? '…' : String(value));
  return [
    { id: 'active', label: 'staff.figures.active', raw: stats?.active, text: text(stats?.active) },
    { id: 'away', label: 'staff.figures.away', raw: stats?.absent_today, text: text(stats?.absent_today) },
    { id: 'pending', label: 'staff.figures.pending', raw: stats?.pending_time_off, text: text(stats?.pending_time_off) },
  ];
});
</script>

<template>
  <div
    class="staff-figures"
    data-testid="staff-figures"
    role="group"
    :aria-label="$t('staff.figures.label')"
    :aria-busy="loading ? 'true' : 'false'"
  >
    <p
      v-if="readFailed(status, error, data !== undefined) && !data"
      class="staff-figures__error"
      data-testid="staff-figures-error"
      role="alert"
    >
      {{ $t('staff.figures.loadError') }}
    </p>
    <template v-else>
      <div
        v-for="figure in figures"
        :key="figure.id"
        class="staff-figure"
        :data-testid="`staff-figures-${figure.id}`"
        :data-value="figure.raw"
      >
        <p class="staff-figure__label">
          {{ $t(figure.label) }}
        </p>
        <p class="staff-figure__value">
          {{ figure.text }}
        </p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.staff-figures {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
  gap: 0.5rem;
  margin: 0 0 1rem;
}

/* The product's `ok-kpi`: a card with the label (muted, uppercase) over the value (big, bold). */
.staff-figure {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 1rem 1.125rem;
  background: var(--ion-card-background);
  color: var(--ion-text-color, #1f2933);
  border: 1px solid var(--ep-border);
  border-radius: var(--ep-radius, 12px);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.04);
}

.staff-figure__label {
  margin: 0;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--ep-text-muted);
}

.staff-figure__value {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 700;
  line-height: 1.1;
}

/* On a phone the three share one line (smaller), so the list still shows below them. 8 px each side: with 12, a 360 px
   phone with the interface at 120 % left «PENDIENTES» 58 px of the 62 it takes. */
@media (max-width: 575px) {
  .staff-figures {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .staff-figure {
    padding: 0.75rem 0.5rem;
  }
  .staff-figure__label {
    font-size: 0.625rem;
    letter-spacing: 0.03em;
  }
  .staff-figure__value {
    font-size: 1.375rem;
  }
}

.staff-figures__error {
  margin: 0;
  color: var(--ion-color-danger);
  font-size: 0.875rem;
}
</style>
