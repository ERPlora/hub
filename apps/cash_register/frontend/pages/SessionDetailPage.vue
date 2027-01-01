<script setup lang="ts">
// Cash register → the detail of a session (CASH_REGISTER-F11, F16; the old `erp-cashregister-session-
// detail`): «Session detail · S-…» with Back to the sessions, the summary in its card (who opened and closed it, the
// drawer, the figures by payment method, expected, counted, difference and the notes) with the session's «Counts»
// beside it, the one table below, its «Movements», scrolling with the page, and «Print»: the X report of an open
// session or the Z of a closed one, to the receipt printer's queue (Printing's PRINTING-F17), or on the device when no
// receipt printer takes it (the browser's dialog; inside the installed app, its print screen, hub#455; a refusal says
// why). A blind count hides «Print» on an open session from whoever may not see the expected cash. Read-only;
// everything re-runs by itself (a sale, a movement, a count, the close). The session is at its own address, which
// «Copy link» copies.
import { CopyLinkButton, InlineFeedback, TextWithCodes } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, HubIcon, toastError } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, nextTick, shallowRef, useId, useTemplateRef } from 'vue';

import ClosingReport from '../components/ClosingReport.vue';
import SessionCounts from '../components/SessionCounts.vue';
import SessionLines from '../components/SessionLines.vue';
import SessionSummary from '../components/SessionSummary.vue';
import { useT } from '../composables/useT';
import { printRefusal, withReason } from '../../../../base/frontend/lib/print-paper';
import { sayQueued } from '../../../../base/frontend/lib/print-queued';
import * as paper from '../lib/print';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('cash_register');

/** The session of the address (the route hands it once: `props: true`). */
const props = defineProps<{ id: string }>();

const t = useT();
const summaryHeading = useId();
const detail = useLive('cash_register.session.get', () => ({ session_id: props.id }));
const { data: session, status, pending, error, refresh } = detail;

const notFound = computed(() => !session.value && error.value?.code === 'cash_register.session_not_found');
const failed = computed(() => !session.value && readFailed(status.value, error.value, session.value !== undefined) && !notFound.value);
const report = useTemplateRef<InstanceType<typeof ClosingReport>>('report');
/** When the paper is printed: set at each «Print», never when the page opened. */
const printedAt = shallowRef<Date | null>(null);
const printing = useCommand('cash_register.session.print');
/** A blind count keeps an open session's report from whoever may not see its expected cash. */
const printable = computed(() => !!session.value && !(session.value.status === 'open' && session.value.expected_hidden));

/** The device's dialog, with the paper alone (inside the installed app, its print screen, hub#455): the way out
 *  when no receipt printer takes the report. Titled with the report and the session, as the paper heads them. */
async function printHere(): Promise<void> {
  printedAt.value = new Date();
  await nextTick();
  const element = report.value?.$el as HTMLElement | undefined;
  const shown = session.value;
  if (!element || !shown) return;
  const kind = t(shown.status === 'closed' ? 'cash_register.report.z' : 'cash_register.report.x');
  try {
    await paper.printPaper(element, { title: `${kind} · ${shown.number}` });
  } catch (failure) {
    toastError(withReason(t('cash_register.detail.printFailed'), printRefusal(failure, t)));
  }
}

async function printReport(): Promise<void> {
  let sent;
  try {
    sent = await printing.run({ session_id: props.id });
  } catch (refused) {
    const { code, message } = refused as { code?: string; message?: string };
    if (code === 'cash_register.no_printer') return printHere();
    toastError(message ? `${t('cash_register.detail.printFailed')} ${message}` : t('cash_register.detail.printFailed'));
    return;
  }
  sayQueued(sent, t);
}
</script>

<template>
  <AppPage
    :title="$t('cash_register.title')"
    back-href="/cash_register/sessions"
    :tabs="tabs"
    :tabs-label="$t('cash_register.tabs.label')"
  >
    <template
      v-if="session"
      #actions
    >
      <CopyLinkButton data-testid="cash-register-detail-copy-link" />
    </template>
    <InlineFeedback
      v-if="status === 'reconnecting'"
      tone="warning"
      data-testid="cash-register-detail-reconnecting"
    >
      {{ $t('cash_register.live.reconnecting') }}
    </InlineFeedback>
    <p
      v-if="!session && pending"
      class="cash-detail__state"
      data-testid="cash-register-detail-loading"
    >
      <ion-spinner
        name="crescent"
        aria-hidden="true"
      />
      {{ $t('cash_register.detail.loading') }}
    </p>
    <InlineFeedback
      v-else-if="notFound"
      tone="warning"
      data-testid="cash-register-detail-not-found"
    >
      {{ $t('cash_register.detail.notFound') }}
    </InlineFeedback>
    <InlineFeedback
      v-else-if="failed"
      tone="danger"
      icon="cloud-offline-outline"
      data-testid="cash-register-detail-error"
      :heading="error?.code === 'app_inactive' ? $t('cash_register.live.appInactive') : $t('cash_register.detail.loadError')"
    >
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="cash-register-detail-retry"
          @click="refresh()"
        >
          {{ $t('cash_register.live.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>

    <div
      v-if="session"
      class="cash-detail"
    >
      <header class="cash-detail__header">
        <h2 data-testid="cash-register-detail-title">
          <TextWithCodes :text="$t('cash_register.detail.title', { number: session.number })" />
        </h2>
        <ion-button
          v-if="printable"
          fill="outline"
          data-testid="cash-register-detail-print"
          :disabled="printing.pending.value"
          :aria-label="$t('cash_register.detail.print')"
          :title="$t('cash_register.detail.print')"
          @click="printReport"
        >
          <HubIcon
            slot="icon-only"
            name="ion:receipt-outline"
          />
        </ion-button>
      </header>
      <div
        class="cash-detail__overview"
        data-testid="cash-register-detail-overview"
      >
        <section
          class="ep-surface cash-detail__summary"
          :aria-labelledby="summaryHeading"
        >
          <h3
            :id="summaryHeading"
            data-testid="cash-register-detail-summary-heading"
          >
            {{ $t('cash_register.detail.summary') }}
          </h3>
          <SessionSummary :session="session" />
        </section>
        <SessionCounts :session-id="session.id" />
      </div>
      <SessionLines
        :query="{ session_id: session.id }"
        testid="cash-register-session-movements"
        :title="$t('cash_register.detail.movements')"
        :empty-message="$t('cash_register.detail.noMovements')"
        route-query
      />
      <div
        class="cash-detail__paper"
        aria-hidden="true"
      >
        <ClosingReport
          ref="report"
          :session="session"
          :printed-at="printedAt"
        />
      </div>
    </div>
  </AppPage>
</template>

<style scoped>
.cash-detail {
  display: grid;
  gap: 0.85rem;
}
.cash-detail__header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.cash-detail__header h2 {
  flex: 1;
  margin: 0;
  font-size: 1.15rem;
}
.cash-detail__header ion-button {
  min-height: 44px;
  margin: 0;
}
.cash-detail__header ion-button ion-icon {
  margin-inline-end: 0.35rem;
}
/* The summary and the counts side by side when the screen's own box is wide enough, measured on the page and not the
   window: with the assistant docked beside it, a computer's window leaves a tablet's. */
.cash-detail__overview {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.875rem;
}
@container (min-width: 1000px) {
  .cash-detail__overview {
    grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
    align-items: start;
  }
}
.cash-detail__summary {
  min-width: 0;
  padding: 0.875rem 1rem;
}
.cash-detail__summary > h3 {
  margin: 0 0 0.625rem;
  font-size: 0.95rem;
  font-weight: 700;
}
.cash-detail__state {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 2rem 0;
  color: var(--ion-color-medium-shade, var(--ion-color-medium));
}
/* The paper only shows on paper: printPaper copies it into its own print root. */
.cash-detail__paper {
  display: none;
}
</style>
