<script setup lang="ts">
// «Print queue» (PRINTING-F01): one card per role that has an active printer or jobs (a new business sees none), with
// its state — «Ready», «Waiting, no printer», «No device» (jobs no device set up here can print: where the bell's
// «Nothing is printing “…”» leads, it says why), «Device off» (jobs that waited a minute while the device set up for
// them gave no news for 90 s: the bell's too), «Session closed» (the same, because someone entered on another device
// and the plan's cap of devices closed that device's session: switching it on would not help), «With errors» —, «Waiting: N · the oldest has waited 3 min» or «Nothing
// waiting», the failed ones, the unknown ones (nobody knows whether they came out) and the printer it prints on now from this device (named, never counted; the server picks
// it). A role with jobs waiting for over a minute and no active printer raises the orange alert with its cause.
// Nothing waiting, sent unconfirmed, failed or unknown: «All clear». Live: every job that changes re-runs it; the ages and the
// alert move on by themselves every 30 s (`useNow`). «Device off» moves with the clock on the server (a job reaching
// its minute, a device quiet for 90 s) with no event: while something waits and the page is in sight, the summary is
// read once again every 30 s, the bell’s pace (base/frontend/lib/bell-counters.ts), without reopening the stream; a reading older than a live
// result that came meanwhile is dropped, and one that fails keeps the last. A failed read says so, with «Retry», and
// never «All clear».
import { InlineFeedback, StatusPill } from '@erplora/ui/components';
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, onScopeDispose, shallowRef, watch } from 'vue';

import { NOW_TICK_MS, useNow } from '../composables/useNow';
import { useT } from '../composables/useT';
import { waited } from '../lib/format';
import type { JobSummaryOut, UsageSummary } from '../operations/jobs';

/** A job waiting longer than this on a role nobody prints is worth an alert. */
const ALERT_AFTER_MS = 60_000;

const t = useT();
const client = useLiveClient();
const live = useLive('printing.job.summary', {});
const { data: liveData, status, refresh } = live;

/** The newest summary: the live result, or the clock's reading when it came after it. */
const data = shallowRef<JobSummaryOut | undefined>();
/** How many live results came: a reading that started before the last one is older than it. */
let pushes = 0;
const now = useNow();
watch(liveData, (value) => {
  pushes += 1;
  if (value !== undefined) data.value = value;
});
// A new result is measured against the moment it arrived.
watch(data, () => (now.value = new Date()));

async function readAgain(): Promise<void> {
  // Nothing waiting, nothing the clock can change; out of sight, nobody to tell.
  if (!data.value?.pending || document.visibilityState === 'hidden') return;
  const before = pushes;
  try {
    const result = await client.api.call('printing.job.summary', {});
    if (pushes === before) data.value = result;
  } catch (error) {
    console.warn('printing: the queue summary could not be read again', error);
  }
}
const clock = setInterval(() => void readAgain(), NOW_TICK_MS);
onScopeDispose(() => clearInterval(clock));

const cards = computed(() => (data.value?.usages ?? []).filter((u) => u.printers > 0 || u.pending > 0 || u.failed > 0 || u.unknown > 0));
const alerts = computed(() =>
  (data.value?.usages ?? []).filter(
    (u) => u.printers === 0 && u.pending > 0 && !!u.oldest_pending_at && now.value.getTime() - new Date(u.oldest_pending_at).getTime() >= ALERT_AFTER_MS,
  ),
);
// Nothing waiting, nothing a device has without confirming, nothing failed, nothing a person has to check.
const allClear = computed(() => {
  const d = data.value;
  return !!d && d.pending === 0 && d.sent === 0 && d.failed === 0 && d.unknown === 0 && status.value !== 'error';
});
const failed = computed(() => status.value === 'error');

/** Its jobs wait for nobody because the plan's cap of devices closed the session of the device that prints them. */
const signedOut = (u: UsageSummary) => u.unattended === 0 && u.stalled > 0 && u.signed_out;

function stateOf(u: UsageSummary): { tone: 'success' | 'warning' | 'danger'; label: string } {
  if (u.printers === 0) return { tone: 'warning', label: t('printing.summary.stalled') };
  if (u.unattended > 0) return { tone: 'warning', label: t('printing.summary.noDevice') };
  if (u.stalled > 0) return { tone: 'warning', label: t(signedOut(u) ? 'printing.summary.signedOut' : 'printing.summary.deviceOff') };
  if (u.failed > 0) return { tone: 'danger', label: t('printing.summary.failing') };
  return { tone: 'success', label: t('printing.summary.ready') };
}

function waiting(u: UsageSummary): string {
  if (u.pending === 0) return t('printing.summary.nothing');
  const count = t('printing.summary.waiting', { n: u.pending });
  return u.oldest_pending_at ? `${count} · ${t('printing.summary.oldest', { age: waited(u.oldest_pending_at, now.value, t) })}` : count;
}

function alertText(u: UsageSummary): string {
  return t('printing.summary.alert', { n: u.pending, usage: t(`printing.usage.${u.usage}`), age: waited(u.oldest_pending_at ?? '', now.value, t) });
}
</script>

<template>
  <section
    class="printing-summary"
    data-testid="printing-summary"
  >
    <h2
      class="printing-summary__heading"
      data-testid="printing-summary-heading"
    >
      {{ $t('printing.summary.heading') }}
    </h2>

    <p
      v-if="!data && status === 'loading'"
      class="printing-summary__state"
      data-testid="printing-summary-loading"
    >
      <ion-spinner
        name="crescent"
        aria-hidden="true"
      />
    </p>

    <InlineFeedback
      v-if="failed"
      tone="danger"
      icon="cloud-offline-outline"
      data-testid="printing-summary-error"
      :heading="$t('printing.summary.loadError')"
    >
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="printing-summary-retry"
          @click="refresh()"
        >
          {{ $t('printing.live.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>

    <InlineFeedback
      v-for="u in alerts"
      :key="`alert-${u.usage}`"
      tone="warning"
      icon="warning-outline"
      :data-testid="`printing-summary-alert-${u.usage}`"
      :heading="alertText(u)"
    >
      {{ $t('printing.summary.alertCause') }}
    </InlineFeedback>

    <div
      v-if="cards.length"
      class="printing-summary__cards"
    >
      <article
        v-for="u in cards"
        :key="u.usage"
        class="printing-summary__card"
        :data-testid="`printing-summary-card-${u.usage}`"
      >
        <header class="printing-summary__card-head">
          <strong>{{ $t(`printing.usage.${u.usage}`) }}</strong>
          <StatusPill
            size="sm"
            v-bind="stateOf(u)"
          />
        </header>
        <p>{{ waiting(u) }}</p>
        <p v-if="u.failed > 0">
          {{ $t('printing.summary.failed', { n: u.failed }) }}
        </p>
        <p
          v-if="u.unknown > 0"
          :data-testid="`printing-summary-unknown-${u.usage}`"
        >
          {{ $t('printing.summary.unknown', { n: u.unknown }) }}
        </p>
        <p
          v-if="u.printers > 0 && u.unattended > 0"
          :data-testid="`printing-summary-no-device-${u.usage}`"
        >
          {{ $t('printing.summary.noDeviceHint') }}
        </p>
        <p
          v-if="u.printers > 0 && signedOut(u)"
          :data-testid="`printing-summary-signed-out-${u.usage}`"
        >
          {{ $t('printing.summary.signedOutHint') }}
        </p>
        <p
          v-else-if="u.printers > 0 && u.unattended === 0 && u.stalled > 0"
          :data-testid="`printing-summary-device-off-${u.usage}`"
        >
          {{ $t('printing.summary.deviceOffHint') }}
        </p>
        <p
          v-if="u.prints_on"
          class="printing-summary__muted"
          :data-testid="`printing-summary-prints-on-${u.usage}`"
        >
          {{ $t('printing.summary.printsOn', { name: u.prints_on }) }}
        </p>
      </article>
    </div>

    <p
      v-if="allClear"
      class="printing-summary__clear"
      data-testid="printing-summary-all-clear"
    >
      {{ $t('printing.summary.allClear') }}
    </p>
  </section>
</template>

<style scoped>
.printing-summary {
  display: grid;
  gap: 8px;
}
.printing-summary__heading {
  margin: 0;
  padding-inline: 0.25rem;
  font-size: 1.05rem;
  font-weight: 600;
}
.printing-summary__state {
  display: flex;
  padding: 0.5rem 0.25rem;
  margin: 0;
}
.printing-summary__cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
  gap: 8px;
}
.printing-summary__card {
  display: grid;
  /* A card as tall as its row keeps its lines at the top instead of spreading them. */
  align-content: start;
  gap: 4px;
  padding: 0.75rem 1rem;
  border: 1px solid var(--ion-color-step-150, var(--ion-border-color, #e5e7eb));
  border-radius: 12px;
  background: var(--ion-card-background, var(--ion-background-color));
}
.printing-summary__card p {
  margin: 0;
  font-size: 0.875rem;
}
.printing-summary__card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.printing-summary__muted,
.printing-summary__clear {
  color: var(--ion-color-medium-shade, var(--ion-color-medium));
}
.printing-summary__clear {
  margin: 0;
  padding-inline: 0.25rem;
  font-size: 0.875rem;
}
</style>
