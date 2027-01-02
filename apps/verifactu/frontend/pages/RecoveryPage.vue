<script setup lang="ts">
// VeriFactu → Recovery (VERIFACTU-F26–F29; the old `erp-verifactu-recovery`): «Chain recovery» with the «Issuer tax
// ID» (filled with Invoicing's issuer) and the current environment; «Chain integrity» with the last verdict and the
// note of what it checks; «Validate chain», «Query AEAT» (whoever may send) and «Recover chain from AEAT» (asks
// first; owner and admin); «Latest records at the AEAT» (the last photo, in a server-side DataTable as the old one:
// search «Search invoice or CSV…», every column sorts, State and Date in the table's funnel); and
// «Continue chain manually (migration)» (the last fingerprint, 64 hex, with its invoice number and date; asks first;
// owner and admin). Without a tax ID the buttons are off. Every action ends in «Operation completed.» or its
// refusal, in the server's words, above the buttons of its own block: the button pressed may be far from the other.
import {
  type DataTableColumn,
  type DataTableFilters,
  DataTable,
  DateField,
  EmptyState,
  formatDateTime,
  InlineFeedback,
  missingOf,
  useConfirm,
  useFormRefusal,
  useMissingFields,
} from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, useNarrowPage, useSession } from '@erplora/ui/shell';
import { IonButton, IonInput } from '@ionic/vue';
import { computed, ref, type ShallowRef, shallowRef, useTemplateRef, watch } from 'vue';

import PageNotices from '../components/PageNotices.vue';
import { useServerTable } from '../composables/useServerTable';
import { useLocale, useT } from '../composables/useT';
import { backwardsDays, filterParams, filtersInUse } from '../lib/filters';
import { formatDate } from '../lib/format';
import { AEAT_STATES, short } from '../lib/record';
import { refusal } from '../lib/refusal';
import type { AeatRecordListIn, AeatRecordOut } from '../../../../frontend/generated/operation-types/verifactu';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('verifactu');

const HASH = /^[0-9a-fA-F]{64}$/;

const session = useSession();
const canSend = computed(() => session.can('verifactu.transmit_record'));
const canConfigure = computed(() => session.can('verifactu.configure'));
const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const { confirm } = useConfirm();
const narrow = useNarrowPage();

const nif = shallowRef('');
const { data: config, status, error } = useLive('verifactu.config.get', () => ({}));
watch(
  config,
  (now) => {
    if (now && !nif.value) nif.value = now.issuer_nif;
  },
  { immediate: true },
);
const issuer = computed(() => nif.value.trim());
const { data: chainStatus } = useLive('verifactu.chain.status', () => (issuer.value ? { issuer_nif: issuer.value } : {}));

/** «Latest records at the AEAT»: the funnel's filters, as typed. A filter not in use is absent. */
const aeatFilters = ref<DataTableFilters>({});
const aeatTable = useServerTable('verifactu.aeat_record.list', {
  sort: 'generated_on',
  dir: 'desc',
  maxSearch: 120,
  filters: (): Partial<AeatRecordListIn> => filterParams(aeatFilters.value),
  narrowed: () => filtersInUse(aeatFilters.value) > 0,
});
const { data: aeat, status: aeatStatus, pending: aeatPending, error: aeatError, refresh: aeatRefresh } = aeatTable;
const aeatTableError = computed(() => (readFailed(aeatStatus.value, aeatError.value, aeat.value !== undefined) && !Object.keys(aeatError.value?.fields ?? {}).length ? aeatError.value?.message : undefined));
const aeatFilterErrors = computed<Record<string, string>>(() => ({
  ...(aeatError.value?.fields ?? {}),
  ...Object.fromEntries(backwardsDays(aeatFilters.value).map((name) => [name, t('verifactu.filters.dateOrder')])),
}));
/** The AEAT's state in the reader's words; a state it does not know yet, as the AEAT wrote it. */
const aeatState = (state: string) => ((AEAT_STATES as readonly string[]).includes(state) ? t(`verifactu.recovery.aeatState.${state}`) : state || '—');
const aeatColumns = computed<DataTableColumn<AeatRecordOut>[]>(() => [
  { key: 'invoice_number', label: t('verifactu.recovery.aeatColumns.invoice'), sortable: true, minWidth: '11.5rem' },
  {
    key: 'issue_date',
    label: t('verifactu.recovery.aeatColumns.date'),
    sortable: true,
    priority: 2,
    minWidth: '7rem',
    format: (_, row) => formatDate(row.issue_date, locale.value),
    filter: { type: 'daterange', keys: ['issue_date_from', 'issue_date_to'] },
  },
  { key: 'fingerprint', label: t('verifactu.recovery.aeatColumns.fingerprint'), sortable: true, priority: 5, minWidth: '12rem', format: (_, row) => short(row.fingerprint) },
  {
    key: 'state',
    label: t('verifactu.recovery.aeatColumns.state'),
    sortable: true,
    priority: 1,
    minWidth: '7rem',
    format: (_, row) => aeatState(row.state),
    filter: { type: 'select', options: AEAT_STATES.map((value) => ({ value, label: aeatState(value) })) },
  },
  { key: 'csv', label: t('verifactu.recovery.aeatColumns.csv'), sortable: true, priority: 3, minWidth: '6rem', format: (_, row) => row.csv || '—' },
  {
    key: 'queried_at',
    label: t('verifactu.recovery.aeatColumns.queried'),
    sortable: true,
    priority: 4,
    minWidth: '9rem',
    format: (_, row) => formatDateTime(row.queried_at, locale.value, { timeZone: zone.value }),
  },
]);

const head = computed(() => chainStatus.value?.chains.find((chain) => chain.environment === chainStatus.value?.environment) ?? null);
const integrity = computed(() => {
  const chain = head.value;
  if (!chain || chain.valid === null) return { tone: 'info' as const, text: t('verifactu.recovery.unknown') };
  return chain.valid
    ? { tone: 'success' as const, text: t('verifactu.recovery.valid') }
    : { tone: 'danger' as const, text: t('verifactu.recovery.broken', { seq: chain.first_invalid_sequence ?? '' }) };
});

const validate = useCommand('verifactu.chain.validate');
const query = useCommand('verifactu.aeat.query');
const recover = useCommand('verifactu.chain.recover_from_aeat');
const manual = useCommand('verifactu.chain.recover_manual');
const working = computed(() => validate.pending.value || query.pending.value || recover.pending.value || manual.pending.value);
type Result = { tone: 'success' | 'danger'; text: string } | null;
/** How the last press went, said in the block of the button pressed. */
const result = shallowRef<Result>(null);
const manualResult = shallowRef<Result>(null);

const hash = shallowRef('');
const number = shallowRef('');
const day = shallowRef('');
/** What the migration still needs, said under each field on the press. */
const toContinue = useMissingFields(
  () =>
    missingOf(
      { fingerprint: HASH.test(hash.value.trim()), invoice_number: number.value, issue_date: day.value },
      { fingerprint: t('verifactu.recovery.hashInvalid') },
    ),
  null,
  () => t('verifactu.fillIn'),
);
const { fieldErrors, sayItAllAgain } = useFormRefusal(useTemplateRef('manualForm'), toContinue.refusal);
const manualErrors = computed(() => toContinue.stillMissing(fieldErrors.value));

async function act(run: () => Promise<unknown>, command: { error: { value: unknown } }, said: ShallowRef<Result> = result): Promise<void> {
  result.value = manualResult.value = null;
  try {
    await run();
  } catch {
    said.value = { tone: 'danger', text: refusal(command.error.value, t('verifactu.recovery.failed'))?.message ?? t('verifactu.recovery.failed') };
    return;
  }
  said.value = { tone: 'success', text: t('verifactu.recovery.done') };
}

async function recoverFromAeat(): Promise<void> {
  const yes = await confirm({
    title: t('verifactu.recovery.confirmAeatTitle'),
    message: t('verifactu.recovery.confirmAeatMessage'),
    confirmLabel: t('verifactu.recovery.confirm'),
    cancelLabel: t('verifactu.cancel'),
    tone: 'danger',
  });
  if (yes) await act(() => recover.run({ issuer_nif: issuer.value }), recover);
}

async function continueManually(): Promise<void> {
  result.value = manualResult.value = null;
  if (toContinue.stops()) return sayItAllAgain();
  const yes = await confirm({
    title: t('verifactu.recovery.confirmManualTitle'),
    message: t('verifactu.recovery.confirmManualMessage'),
    confirmLabel: t('verifactu.recovery.confirm'),
    cancelLabel: t('verifactu.cancel'),
    tone: 'danger',
  });
  if (!yes) return;
  await act(
    () => manual.run({ issuer_nif: issuer.value, fingerprint: hash.value.trim(), invoice_number: number.value.trim(), issue_date: day.value }),
    manual,
    manualResult,
  );
}
</script>

<template>
  <AppPage
    :title="$t('verifactu.recovery.title')"
    :tabs="tabs"
    :tabs-label="$t('verifactu.tabs.label')"
    content-layout="detail"
  >
    <PageNotices
      testid="verifactu-recovery"
      :status="status"
      :error="error"
    />
    <div class="verifactu-recovery__issuer">
      <ion-input
        data-testid="verifactu-recovery-nif"
        :label="$t('verifactu.recovery.nif')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :maxlength="32"
        :value="nif"
        @ion-input="nif = String($event.detail.value ?? '')"
      />
      <p v-if="config">
        {{ $t('verifactu.recovery.environment') }}: {{ $t(`verifactu.env.${config.environment}`) }}
      </p>
    </div>

    <section class="verifactu-recovery__section">
      <h3>{{ $t('verifactu.recovery.integrity') }}</h3>
      <InlineFeedback
        :tone="integrity.tone"
        data-testid="verifactu-recovery-integrity"
      >
        {{ integrity.text }}
        <template v-if="head?.validated_at">
          {{ $t('verifactu.recovery.checked', { count: head.total, date: formatDateTime(head.validated_at, locale, { timeZone: zone }) }) }}
        </template>
      </InlineFeedback>
      <p class="verifactu-recovery__note">
        {{ $t('verifactu.recovery.scope') }}
      </p>
      <InlineFeedback
        v-if="result"
        :tone="result.tone"
        answers
        class="verifactu-recovery__answer"
        data-testid="verifactu-recovery-result"
      >
        {{ result.text }}
      </InlineFeedback>
      <div class="verifactu-recovery__buttons">
        <ion-button
          data-testid="verifactu-recovery-validate"
          :disabled="!issuer || working"
          @click="act(() => validate.run({ issuer_nif: issuer }), validate)"
        >
          {{ validate.pending.value ? $t('verifactu.recovery.working') : $t('verifactu.recovery.validate') }}
        </ion-button>
        <ion-button
          v-if="canSend"
          fill="outline"
          data-testid="verifactu-recovery-query"
          :disabled="!issuer || working"
          @click="act(() => query.run({ issuer_nif: issuer }), query)"
        >
          {{ query.pending.value ? $t('verifactu.recovery.working') : $t('verifactu.recovery.query') }}
        </ion-button>
        <ion-button
          v-if="canConfigure"
          fill="outline"
          color="danger"
          data-testid="verifactu-recovery-recover"
          :disabled="!issuer || working"
          @click="recoverFromAeat"
        >
          {{ recover.pending.value ? $t('verifactu.recovery.working') : $t('verifactu.recovery.recover') }}
        </ion-button>
      </div>
    </section>

    <section class="verifactu-recovery__section">
      <DataTable
        v-model:search="aeatTable.search.value"
        v-model:filters="aeatFilters"
        testid="verifactu-recovery-aeat"
        :title="$t('verifactu.recovery.aeatTitle')"
        server-side
        :table="{ listQuery: computed(() => ({ operation: 'verifactu.aeat_record.list', params: aeatTable.query.value })) }"
        searchable
        :filter-errors="aeatFilterErrors"
        :rows="aeat?.rows ?? []"
        :total="aeat?.total ?? 0"
        :page="aeatTable.page.value"
        :page-size="aeatTable.pageSize.value"
        :sort="aeatTable.sort.value"
        :sort-dir="aeatTable.dir.value"
        :entity-label="{ one: $t('verifactu.recovery.aeatEntity.one'), many: $t('verifactu.recovery.aeatEntity.many') }"
        :loading="aeatPending"
        :error="aeatTableError"
        :search-placeholder="$t('verifactu.recovery.aeatSearch')"
        :labels="{ loading: $t('verifactu.records.loading'), loadError: $t('verifactu.recovery.aeatLoadError'), retry: $t('verifactu.live.retry') }"
        :columns="aeatColumns"
        route-query
        @page-change="aeatTable.goToPage"
        @load-more="aeatTable.loadMore"
        @page-size-change="aeatTable.setPageSize"
        @sort-change="aeatTable.setSort"
        @retry="aeatRefresh()"
      >
        <template #empty>
          <EmptyState
            data-testid="verifactu-recovery-aeat-empty"
            icon="file-tray-outline"
            :heading="aeatTable.filtered.value ? $t('verifactu.records.noResults') : $t('verifactu.recovery.aeatEmpty')"
          />
        </template>
      </DataTable>
    </section>

    <section
      v-if="canConfigure"
      class="verifactu-recovery__section"
    >
      <h3>{{ $t('verifactu.recovery.manualTitle') }}</h3>
      <p class="verifactu-recovery__note">
        {{ $t('verifactu.recovery.manualHint') }}
      </p>
      <div
        ref="manualForm"
        :class="['verifactu-recovery__manual', { 'verifactu-recovery__manual--narrow': narrow }]"
      >
        <ion-input
          data-testid="verifactu-recovery-hash"
          name="fingerprint"
          :label="$t('verifactu.recovery.manualHash')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="64"
          :error-text="manualErrors.fingerprint"
          :class="{ 'ion-invalid ion-touched': manualErrors.fingerprint }"
          :value="hash"
          @ion-input="hash = String($event.detail.value ?? '')"
        />
        <ion-input
          data-testid="verifactu-recovery-invoice"
          name="invoice_number"
          :error-text="manualErrors.invoice_number"
          :class="{ 'ion-invalid ion-touched': manualErrors.invoice_number }"
          :label="$t('verifactu.recovery.manualInvoice')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="60"
          :value="number"
          @ion-input="number = String($event.detail.value ?? '')"
        />
        <DateField
          v-model="day"
          testid="verifactu-recovery-date"
          name="issue_date"
          :error-text="manualErrors.issue_date"
          :label="$t('verifactu.recovery.manualDate')"
          required
        />
      </div>
      <InlineFeedback
        v-if="manualResult"
        :tone="manualResult.tone"
        answers
        class="verifactu-recovery__answer"
        data-testid="verifactu-recovery-manual-result"
      >
        {{ manualResult.text }}
      </InlineFeedback>
      <ion-button
        fill="outline"
        color="danger"
        data-testid="verifactu-recovery-manual"
        :disabled="!issuer || working"
        @click="continueManually"
      >
        {{ manual.pending.value ? $t('verifactu.recovery.working') : $t('verifactu.recovery.manualSubmit') }}
      </ion-button>
    </section>
  </AppPage>
</template>

<style scoped>
.verifactu-recovery__issuer {
  display: grid;
  gap: 0.5rem;
  max-width: 28rem;
}
.verifactu-recovery__section {
  margin-top: 1.25rem;
}
.verifactu-recovery__section h3 {
  margin: 0 0 0.5rem;
  font-size: 0.95rem;
}
.verifactu-recovery__note {
  margin: 0.5rem 0 1rem;
  color: var(--ion-color-medium, #8a8577);
  font-size: 0.85rem;
}
.verifactu-recovery__section > .verifactu-recovery__answer {
  margin-bottom: 0.5rem;
  /* It comes into view with the button under it, the one that was pressed. */
  scroll-margin-bottom: 4.5rem;
}
.verifactu-recovery__buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}
.verifactu-recovery__manual {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: 10px;
  margin-bottom: 0.5rem;
}
.verifactu-recovery__manual--narrow {
  grid-template-columns: 1fr;
}
</style>
