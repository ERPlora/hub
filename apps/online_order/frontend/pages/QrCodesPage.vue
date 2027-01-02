<script setup lang="ts">
// Online orders → Table QR codes (ONLINE_ORDER-F01, F02): every table in the floor plan's order (the server's), live,
// read whole because the sheet carries them all, with its zone, the address its QR opens and when it was generated.
// The cards of the tables as the list stands (selected, filtered by zone, or all) download as one PDF from the bar, and
// «Print sheet» opens them in the window of the platform's QR cards, where they print on A4 or on the receipt printer, or
// download; «View QR» opens a row's own. The tables' cards are the source the window and the PDF name. «Regenerate QR» asks first, because the printed QR stops working at once; a
// table without a code gets its first one without asking, and «Generate the missing QR codes» gives one to each table
// still without, one after another.
import {
  DataTable,
  type DataTableAction,
  type DataTableActionEvent,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  formatDateTime,
  InlineFeedback,
  useConfirm,
  useLiveAllRows,
} from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, TopbarButton, useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { cardsAsListed, ZONE_FILTER, zoneOptions } from '../lib/qr-cards';
import type { TableCodeOut } from '../../../../frontend/generated/operation-types/online_order';
import QrCardsWindow from '../../../../base/frontend/components/QrCardsWindow.vue';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { qrCardsAsked, useQrCardsPdf } from '../../../../base/frontend/lib/qr-cards';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailed } from '../../../../base/frontend/lib/live-read';

/** Where the tables of the room are added. */
const TABLES = '/table/tables';
/** The read that gives the tables' cards to the window and the PDF. */
const CARDS = 'online_order.qr_code.cards';

const tabs = useAppTabs('online_order');
const { t, locale } = useBaseI18n();
const router = useRouter();
const session = useSession();
const zone = useBusinessZone();
const { confirm } = useConfirm();
const canChange = computed(() => session.can('online_order.change_qr_code'));
const canAddTables = computed(() => session.can('table.add_table'));

const list = useLiveAllRows('online_order.qr_code.list');
const rows = list.rows;
const missing = computed(() => rows.value.filter((row) => !row.code));
/** With none on screen, tables in the list are tables the zone filter hides. */
const filteredOut = computed(() => rows.value.length > 0);

/** «Table 4»: how the list names a table. */
const tableName = (row: TableCodeOut): string => t('online_order.sheet.table', { number: row.number });

const columns = computed<DataTableColumn<TableCodeOut>[]>(() => [
  { key: 'number', label: t('online_order.qrCodes.columns.number'), minWidth: '4rem', format: (_, row) => tableName(row) },
  {
    key: 'zone_name',
    label: t('online_order.qrCodes.columns.zone'),
    priority: 1,
    // Stays beside the table on a 360 px phone, next to the checkbox and the two buttons.
    minWidth: '4.5rem',
    format: (_, row) => row.zone_name ?? t('online_order.qrCodes.noZone'),
    filter: { type: 'select', key: ZONE_FILTER, options: zoneOptions(rows.value) },
  },
  { key: 'url', label: t('online_order.qrCodes.columns.url'), priority: 3, minWidth: '8rem', format: (_, row) => row.url ?? t('online_order.qrCodes.noCode') },
  {
    key: 'issued_at',
    label: t('online_order.qrCodes.columns.issuedAt'),
    priority: 2,
    minWidth: '11rem',
    format: (_, row) => (row.issued_at ? formatDateTime(row.issued_at, locale.value, { timeZone: zone.value }) : t('online_order.qrCodes.noCode')),
  },
]);

const withCode = (row: TableCodeOut) => Boolean(row.code);
const actions = computed<DataTableAction<TableCodeOut>[]>(() => [
  { id: 'view', label: t('online_order.qrCodes.actions.view'), icon: 'ion:qr-code-outline', pinned: true, hidden: (row) => !withCode(row) },
  ...(canChange.value
    ? [
        { id: 'regenerate', label: t('online_order.qrCodes.actions.regenerate'), icon: 'ion:refresh-outline', hidden: (row: TableCodeOut) => !withCode(row) },
        { id: 'generate', label: t('online_order.qrCodes.actions.generate'), icon: 'ion:qr-code-outline', hidden: withCode },
      ]
    : []),
]);

const regeneration = useCommand('online_order.qr_code.regenerate');
const failure = (error: unknown) => (error instanceof Error && error.message ? error.message : t('online_order.qrCodes.failed'));

async function regenerate(row: TableCodeOut): Promise<void> {
  if (row.code) {
    const yes = await confirm({
      title: t('online_order.qrCodes.regenerate.title', { table: row.table }),
      message: t('online_order.qrCodes.regenerate.message'),
      confirmLabel: t('online_order.qrCodes.regenerate.confirm'),
      tone: 'danger',
    });
    if (!yes) return;
  }
  try {
    await regeneration.run({ id: row.table_id });
  } catch (error) {
    toastError(failure(error));
    return;
  }
  toastSuccess(t(row.code ? 'online_order.qrCodes.regenerated' : 'online_order.qrCodes.generated', { table: row.table }));
}

const generating = ref(false);
async function generateMissing(): Promise<void> {
  generating.value = true;
  const pending = [...missing.value];
  try {
    for (const row of pending) await regeneration.run({ id: row.table_id });
    toastSuccess(t('online_order.qrCodes.generatedMissing', { count: pending.length }));
  } catch (error) {
    toastError(failure(error));
  } finally {
    generating.value = false;
  }
}

// The cards of the tables as the list stands, by id once a selection or a filter narrows it: the PDF and the sheet.
const selected = ref<string[]>([]);
const filters = ref<DataTableFilters>({});
const listed = computed(() => cardsAsListed(rows.value, selected.value, filters.value));
const listedIds = (): string[] | null => (listed.value.narrowed ? listed.value.tables.map((row) => row.table_id) : null);
const cardsOf = (tableIds: string[] | null) => (tableIds ? { table_ids: tableIds } : {});
const pdf = useQrCardsPdf();
const hasCards = computed(() => list.complete.value && listed.value.tables.length > 0);
const canDownload = computed(() => hasCards.value && !pdf.preparing.value);

function downloadPdf(): void {
  void pdf.download(qrCardsAsked(CARDS, cardsOf(listedIds())));
}

const windowOpen = ref(false);
/** The cards in the window: their tables (null: every one) and its name. They stay as it closes, still on view while
 *  it leaves. */
const windowCards = ref<{ tableIds: string[] | null; title: string }>({ tableIds: null, title: '' });
const windowParams = computed(() => cardsOf(windowCards.value.tableIds));
/** One table's card shows alone; several, on their sheet. */
const windowSheet = computed(() => windowCards.value.tableIds?.length !== 1);

function openWindow(tableIds: string[] | null, title: string): void {
  windowCards.value = { tableIds, title };
  windowOpen.value = true;
}

function printSheet(): void {
  openWindow(listedIds(), t('online_order.sheet.title'));
}

function onAction({ actionId, row }: DataTableActionEvent<TableCodeOut>): void {
  if (actionId === 'view') openWindow([row.table_id], t('online_order.qrCodes.window.table', { number: row.number }));
  else void regenerate(row);
}
</script>

<template>
  <AppPage
    :title="$t('online_order.title')"
    :tabs="tabs"
    :tabs-label="$t('online_order.tabs.label')"
    content-layout="fill"
  >
    <template #actions>
      <TopbarButton
        icon="ion:download-outline"
        :label="$t('online_order.qrCodes.download')"
        :disabled="!canDownload"
        data-testid="online-order-qr-pdf"
        @press="downloadPdf"
      />
      <TopbarButton
        icon="lucide:printer"
        :label="$t('online_order.qrCodes.print')"
        :disabled="!hasCards"
        data-testid="online-order-qr-print"
        @press="printSheet"
      />
    </template>
    <InlineFeedback
      v-if="list.status.value === 'reconnecting'"
      tone="warning"
      class="ion-margin-bottom"
      data-testid="online-order-qr-reconnecting"
    >
      {{ $t('online_order.qrCodes.reconnecting') }}
    </InlineFeedback>
    <InlineFeedback
      v-if="list.complete.value && missing.length && rows.length"
      tone="info"
      class="ion-margin-bottom"
      data-testid="online-order-qr-missing"
    >
      {{ $t('online_order.qrCodes.missing', { count: missing.length }) }}
      <template
        v-if="canChange"
        #actions
      >
        <ion-button
          size="small"
          data-testid="online-order-qr-generate-missing"
          :disabled="generating"
          @click="generateMissing"
        >
          {{ $t('online_order.qrCodes.generateMissing') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <DataTable
      v-model:selected="selected"
      v-model:filters="filters"
      testid="online-order-qr"
      fill
      :rows="rows"
      row-key="table_id"
      :columns="columns"
      :actions="actions"
      selectable
      :entity-label="{ one: $t('online_order.qrCodes.entity.one'), many: $t('online_order.qrCodes.entity.many') }"
      :loading="list.pending.value"
      :error="readFailed(list.status.value, list.error.value, list.complete.value) ? (list.error.value?.message ?? $t('online_order.qrCodes.loadError')) : undefined"
      :labels="{ loadError: $t('online_order.qrCodes.loadError'), retry: $t('online_order.qrCodes.retry') }"
      route-query
      @action="onAction"
      @retry="list.refresh()"
    >
      <template #empty>
        <EmptyState
          v-if="filteredOut"
          data-testid="online-order-qr-no-matches"
          icon="search-outline"
          :heading="$t('online_order.qrCodes.noMatches')"
        />
        <EmptyState
          v-else
          data-testid="online-order-qr-empty"
          icon="grid-outline"
          :heading="$t('online_order.qrCodes.empty')"
          :message="$t('online_order.qrCodes.emptyMessage')"
        >
          <template
            v-if="canAddTables"
            #action
          >
            <ion-button
              data-testid="online-order-qr-to-tables"
              @click="router.push(TABLES)"
            >
              {{ $t('online_order.qrCodes.goToTables') }}
            </ion-button>
          </template>
        </EmptyState>
      </template>
    </DataTable>
    <QrCardsWindow
      v-model:open="windowOpen"
      :source="CARDS"
      :params="windowParams"
      :title="windowCards.title"
      testid="online-order-qr-window"
      :sheet="windowSheet"
    />
  </AppPage>
</template>
