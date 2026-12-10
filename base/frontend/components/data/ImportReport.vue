<script setup lang="ts">
// How an import went, app by app and part by part; also the last import that did not go in whole (`unfinished`). A
// status this screen does not know is painted as «Failed» with its own text, never as a success. «Retry what is
// missing» is offered only when the server says it can; what waits for an app being set up comes in by itself, so
// there is nothing to press for it.
import { InlineFeedback, StatusPill } from '@erplora/ui/components';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { pendingApps, RETRY_BLOCKED_KEY, statusPill, stillLoading } from '../../lib/data';
import { useBaseI18n } from '../../lib/i18n';
import type { DatasetLoad, ImportRow } from '../../operations/blueprints';
import '../../data.css';

const props = withDefaults(
  defineProps<{ load: ImportRow; unfinished?: boolean; retrying?: boolean; retryError?: string }>(),
  { unfinished: false, retrying: false, retryError: '' },
);
const emit = defineEmits<{ retry: []; templates: [] }>();

const { t, locale } = useBaseI18n();
const router = useRouter();

const HEADLINE = {
  complete: { tone: 'success', key: 'base.data.report.complete' },
  partial: { tone: 'warning', key: 'base.data.report.partial' },
  failed: { tone: 'danger', key: 'base.data.report.failed' },
} as const;
const headline = computed(() => HEADLINE[props.load.report.status] ?? HEADLINE.failed);
const waiting = computed(() => stillLoading(props.load.report));
const failing = computed(() => pendingApps(props.load.report).failing);

const when = computed(() => {
  const date = new Date(props.load.created_at);
  return Number.isNaN(date.getTime())
    ? props.load.created_at
    : new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
});

/** A retry that cannot run for a reason the person can act on: the button stays, off, with why. */
const blockedReason = computed(() => {
  const blocked = props.load.retry_blocked;
  return blocked === 'file' || blocked === 'version_gone' ? t(RETRY_BLOCKED_KEY[blocked]) : '';
});

function pill(status: string): { tone: ReturnType<typeof statusPill>['tone']; label: string; raw: string } {
  const look = statusPill(status);
  return { tone: look.tone, label: t(look.key), raw: look.raw ?? '' };
}

/** Each figure with its own singular or plural, in words that fit any part: «1 new row · 2 were already there». */
function counts(dataset: DatasetLoad): string {
  return [
    t('base.data.report.counts.created', { n: dataset.created }),
    t('base.data.report.counts.already', { n: dataset.already }),
    t('base.data.report.counts.failed', { n: dataset.failed }),
  ].join(' · ');
}
</script>

<template>
  <section
    class="data-card"
    data-testid="report"
  >
    <h3 class="data-title">
      {{ t('base.data.report.title') }}
    </h3>

    <InlineFeedback
      v-if="waiting"
      tone="info"
      class="report-notice"
      data-testid="report-waiting"
    >
      {{ t('base.data.report.waiting') }}
    </InlineFeedback>
    <InlineFeedback
      v-else-if="unfinished && load.status !== 'complete'"
      tone="warning"
      class="report-notice"
      data-testid="report-unfinished"
    >
      {{ t('base.data.report.unfinished', { name: load.name, date: when }) }}
    </InlineFeedback>
    <InlineFeedback
      v-else
      :tone="headline.tone"
      class="report-notice"
      data-testid="report-status"
    >
      {{ t(headline.key) }}
    </InlineFeedback>
    <InlineFeedback
      v-if="failing.length"
      tone="danger"
      class="report-notice"
      data-testid="report-failing"
    >
      {{ t('base.data.report.failing', { apps: failing.join(', ') }) }}
    </InlineFeedback>

    <ul class="data-rows">
      <li
        v-for="app in load.report.apps"
        :key="app.id"
        class="data-row"
        data-testid="report-app"
        :data-id="app.id"
      >
        <div class="data-row-main">
          <span class="data-row-name">{{ app.label }}</span>
          <p
            v-if="app.reason"
            class="data-row-detail"
            data-testid="report-app-reason"
          >
            {{ app.reason }}
          </p>
          <p
            v-if="pill(app.status).raw"
            class="data-row-detail"
          >
            {{ pill(app.status).raw }}
          </p>
          <div
            v-for="dataset in app.datasets"
            :key="dataset.key"
            class="report-dataset"
          >
            <p class="data-row-detail">
              {{ dataset.label }} · {{ counts(dataset) }}
            </p>
            <ul
              v-if="dataset.problems.length"
              class="data-problems"
            >
              <li
                v-for="problem in dataset.problems"
                :key="problem"
              >
                {{ problem }}
              </li>
            </ul>
          </div>
        </div>
        <StatusPill
          :tone="pill(app.status).tone"
          :label="pill(app.status).label"
          :busy="app.status === 'waiting'"
          data-testid="report-app-status"
        />
      </li>
    </ul>

    <p
      v-if="load.report.dropped.length"
      class="data-hint"
      data-testid="report-dropped"
    >
      <strong>{{ t('base.data.report.dropped') }}:</strong>
      {{ load.report.dropped.join(' · ') }}
    </p>

    <InlineFeedback
      v-if="retryError"
      tone="danger"
      class="report-notice"
      data-testid="report-retry-error"
    >
      {{ t('base.data.report.retryError', { reason: retryError }) }}
    </InlineFeedback>
    <p
      v-if="blockedReason"
      class="data-hint"
      data-testid="report-retry-blocked"
    >
      {{ blockedReason }}
    </p>

    <div class="data-actions">
      <ion-button
        v-if="load.retry || blockedReason"
        data-testid="report-retry"
        :disabled="!load.retry || retrying"
        @click="emit('retry')"
      >
        <ion-spinner
          v-if="retrying"
          slot="start"
          name="crescent"
          aria-hidden="true"
        />
        {{ retrying ? t('base.data.report.retrying') : t('base.data.report.retry') }}
      </ion-button>
      <ion-button
        fill="outline"
        data-testid="report-templates"
        :disabled="retrying"
        @click="emit('templates')"
      >
        {{ t('base.data.report.templates') }}
      </ion-button>
      <ion-button
        fill="clear"
        data-testid="report-home"
        @click="router.push('/')"
      >
        {{ t('base.data.report.home') }}
      </ion-button>
    </div>
  </section>
</template>

<style scoped>
.report-notice {
  margin-top: 12px;
}

.report-dataset {
  margin-top: 2px;
}
</style>
