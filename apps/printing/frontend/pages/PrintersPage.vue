<script setup lang="ts">
// Printing → Printers (WORKBOOK «Pantallas · Impresoras»; the old «Printers» screen): the intro, the print
// queue's summary by role (PRINTING-F01) and the business's printers, live, by name (PRINTING-F03, F04,
// F19) — Name, Role, Connection, Address, Paper, Status (with the last error) and Active —.
// Whoever manages the settings adds one («Add printer»), edits it and deactivates or activates it (a printer
// is never deleted: the queue names it); whoever prints sends it a test page (PRINTING-F05) and tests the cash
// drawer on it (PRINTING-F23, never on the computer's own printer), active ones only. From the search, a new network
// printer at its factory address is set up (PRINTING-F25) and opens «New printer» like a printer found. Every change
// comes back through the stream by itself.
import { DataTable, type DataTableAction, type DataTableColumn, EmptyState, InlineFeedback, StatusPill } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, HubIcon, toastError, toastSuccess, useSession, useSurface } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import DiscoverPrintersModal from '../components/DiscoverPrintersModal.vue';
import PrinterModal from '../components/PrinterModal.vue';
import QueueSummary from '../components/QueueSummary.vue';
import SetUpPrinterModal from '../components/SetUpPrinterModal.vue';
import { useListBlock } from '../composables/useListBlock';
import { useNow } from '../composables/useNow';
import { useT } from '../composables/useT';
import type { PrinterDraft } from '../lib/discovery';
import type { SetupBrand } from '../lib/setup';
import { deviceError, printerAddress, printerPaper, printerState, STATE_TONE } from '../lib/format';
import { refusal } from '../lib/refusal';
import type { PrinterKind, PrinterState, Usage } from '../operations/fields';
import type { PrinterOut } from '../operations/printers';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

const tabs = useAppTabs('printing');

const session = useSession();
const canManage = computed(() => session.can('printing.manage_settings'));
const canPrint = computed(() => session.can('printing.print'));
const t = useT();
// Inside the installed app nobody is told about a browser; the account the app opens in the
// system browser is a browser.
const { surface } = useSurface();
const appNote = computed(() =>
  surface.value === 'desktop' || surface.value === 'mobile' ? t('printing.printers.appNoteInApp') : t('printing.printers.appNote'),
);
/** «Waiting» comes from the clock: it turns by itself, without another result. */
const now = useNow();

const LIST = 'printing.printer.list';
const list = useLive(LIST, { limit: 100 });
/** The whole list in the server's order, as the table shows it at first: its «Download» and «Analyze» read it. */
const listQuery = { operation: LIST, params: {} };
const update = useCommand('printing.printer.update');

/** The two tests a printer takes from its row: the test page and the cash drawer. */
type TestKind = 'test' | 'testDrawer';
const TESTS = {
  test: { command: useCommand('printing.printer.test'), icon: 'lucide:receipt', done: 'printing.printers.tested', failed: 'printing.printers.testFailed' },
  testDrawer: {
    command: useCommand('printing.printer.test_drawer'),
    icon: 'material-symbols:point-of-sale',
    done: 'printing.printers.drawerTested',
    failed: 'printing.printers.testDrawerFailed',
  },
} as const;
const TEST_KINDS: readonly TestKind[] = ['test', 'testDrawer'];

/** An active printer takes both; the computer's own printer has no drawer. */
const takesTest = (kind: TestKind, row: PrinterOut): boolean => row.is_active && (kind === 'test' || row.kind !== 'system');

const USAGES: readonly Usage[] = ['receipt', 'kitchen', 'bar', 'label'];
const KINDS: readonly PrinterKind[] = ['network', 'usb', 'bluetooth', 'system'];
const STATES: readonly PrinterState[] = ['ready', 'waiting', 'failing', 'inactive'];
/** Each value of a closed list with its words: what a download writes for it. */
const words = (values: readonly string[], prefix: string) => values.map((value) => ({ value, label: t(`${prefix}.${value}`) }));

const rows = computed(() => list.data.value?.rows ?? []);
const { blocked, tableError } = useListBlock(list, () => t('printing.printers.loadError'));

const columns = computed<DataTableColumn<PrinterOut>[]>(() => [
  { key: 'name', label: t('printing.printers.columns.name') },
  {
    key: 'usage',
    label: t('printing.printers.columns.usage'),
    priority: 4,
    format: (_, row) => t(`printing.usage.${row.usage}`),
    exportOptions: words(USAGES, 'printing.usage'),
  },
  {
    key: 'kind',
    label: t('printing.printers.columns.kind'),
    priority: 5,
    format: (_, row) => t(`printing.kind.${row.kind}`),
    exportOptions: words(KINDS, 'printing.kind'),
  },
  { key: 'address', label: t('printing.printers.columns.address'), priority: 6, format: (_, row) => printerAddress(row) },
  { key: 'paper_width', label: t('printing.printers.columns.paper'), priority: 7, format: (_, row) => printerPaper(row, t) },
  {
    key: 'state',
    label: t('printing.printers.columns.state'),
    priority: 2,
    cell: 'state',
    format: (_, row) => t(`printing.state.${printerState(row, now.value)}`),
    exportOptions: words(STATES, 'printing.state'),
  },
  {
    key: 'is_active',
    label: t('printing.printers.columns.active'),
    priority: 3,
    format: (_, row) => (row.is_active ? t('printing.printers.yes') : t('printing.printers.no')),
  },
]);

const actions = computed<DataTableAction<PrinterOut>[]>(() => [
  ...(canManage.value ? [{ id: 'edit', label: t('printing.printers.actions.edit'), icon: 'create-outline' }] : []),
  ...(canPrint.value
    ? TEST_KINDS.map((kind) => ({
        id: kind,
        label: t(`printing.printers.actions.${kind}`),
        icon: TESTS[kind].icon,
        hidden: (row: PrinterOut) => !takesTest(kind, row),
        loading: (row: PrinterOut) => testing.value === `${kind}:${row.id}`,
      }))
    : []),
  ...(canManage.value
    ? [
        {
          id: 'toggle',
          label: (row: PrinterOut) => (row.is_active ? t('printing.printers.actions.deactivate') : t('printing.printers.actions.activate')),
          icon: 'swap-horizontal-outline',
          loading: (row: PrinterOut) => toggling.value === row.id,
        },
      ]
    : []),
]);

const editing = shallowRef(false);
const target = shallowRef<PrinterOut | null>(null);
// «Search printers» (PRINTING-F02): what the device found opens «New printer» filled in.
const discovering = shallowRef(false);
const draft = shallowRef<PrinterDraft | null>(null);
const known = computed(() => rows.value.map((row) => row.target));
// «Set up my network printer» (PRINTING-F25): the brands the app can set up come from the search.
const settingUp = shallowRef(false);
const setupBrands = shallowRef<SetupBrand[]>([]);
/** The test on its way, `<kind>:<printer id>`: one at a time. */
const testing = shallowRef<string | null>(null);
const toggling = shallowRef<string | null>(null);

function add(from: PrinterDraft | null = null): void {
  discovering.value = false;
  settingUp.value = false;
  target.value = null;
  draft.value = from;
  editing.value = true;
}

function setUp(brands: SetupBrand[]): void {
  discovering.value = false;
  setupBrands.value = brands;
  settingUp.value = true;
}

function setUpReady(draft: PrinterDraft): void {
  toastSuccess(t('printing.setUp.ready', { address: draft.address }));
  add(draft);
}

async function sendTest(kind: TestKind, row: PrinterOut): Promise<void> {
  const { command, done, failed } = TESTS[kind];
  testing.value = `${kind}:${row.id}`;
  try {
    await command.run({ printer_id: row.id });
    toastSuccess(t(done, { name: row.name }));
  } catch {
    toastError(refusal(command.error.value, t(failed))?.message ?? t(failed));
  } finally {
    testing.value = null;
  }
}

async function toggle(row: PrinterOut): Promise<void> {
  toggling.value = row.id;
  try {
    await update.run({ printer_id: row.id, is_active: !row.is_active });
    toastSuccess(t(row.is_active ? 'printing.printers.deactivated' : 'printing.printers.activated'));
  } catch {
    toastError(refusal(update.error.value, t('printing.printers.toggleFailed'))?.message ?? t('printing.printers.toggleFailed'));
  } finally {
    toggling.value = null;
  }
}

function onAction({ actionId, row }: { actionId: string; row: PrinterOut }): void {
  if (actionId === 'edit' && canManage.value) {
    target.value = row;
    draft.value = null;
    editing.value = true;
  } else if ((actionId === 'test' || actionId === 'testDrawer') && canPrint.value && takesTest(actionId, row) && !testing.value) {
    void sendTest(actionId, row);
  } else if (actionId === 'toggle' && canManage.value && !toggling.value) void toggle(row);
}
</script>

<template>
  <AppPage
    :title="$t('printing.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('printing.tabs.label')"
  >
    <div class="printing-printers page-fill">
      <QueueSummary />

      <section class="printing-printers__list page-fill">
        <div class="printing-printers__head">
          <h2
            class="printing-printers__heading"
            data-testid="printing-printers-heading"
          >
            {{ $t('printing.printers.heading') }}
          </h2>
          <ion-button
            v-if="canManage"
            size="small"
            fill="outline"
            data-testid="printing-printers-discover"
            :aria-label="$t('printing.discover.action')"
            :title="$t('printing.discover.action')"
            @click="discovering = true"
          >
            <HubIcon
              slot="icon-only"
              name="ion:search-outline"
            />
          </ion-button>
        </div>
        <InlineFeedback
          tone="info"
          icon="information-circle-outline"
          data-testid="printing-printers-app-note"
        >
          {{ appNote }}
        </InlineFeedback>
        <InlineFeedback
          v-if="blocked"
          tone="warning"
          data-testid="printing-printers-blocked"
          :heading="blocked === 'app_inactive' ? $t('printing.live.appInactive') : $t('printing.live.noPermission')"
        />
        <DataTable
          v-else
          testid="printing-printers"
          fill
          :list-query="listQuery"
          :rows="rows"
          :page-size="100"
          :page-size-options="[]"
          :column-picker="false"
          :loading="list.status.value === 'loading'"
          :error="tableError"
          :addable="canManage"
          :actions="actions"
          :max-inline-actions="3"
          :entity-label="{ one: $t('printing.printers.entity.one'), many: $t('printing.printers.entity.many') }"
          :labels="{ add: $t('printing.printers.add'), loading: $t('printing.printers.loading'), retry: $t('printing.live.retry') }"
          :columns="columns"
          @add="add()"
          @action="onAction"
          @retry="list.refresh()"
        >
          <template #state="{ row }">
            <span
              class="printing-printers__state"
              :data-testid="`printing-printers-state-${row.id}`"
            >
              <StatusPill
                size="sm"
                :tone="STATE_TONE[printerState(row as PrinterOut, now)]"
                :label="t(`printing.state.${printerState(row as PrinterOut, now)}`)"
              />
              <small v-if="row.last_error && printerState(row as PrinterOut, now) === 'failing'">{{
                t('printing.printers.lastError', { error: deviceError(row.last_error, t) })
              }}</small>
            </span>
          </template>
          <template #empty>
            <EmptyState
              data-testid="printing-printers-empty"
              icon="file-tray-outline"
              :heading="$t('printing.printers.empty')"
            />
          </template>
        </DataTable>
      </section>
    </div>

    <PrinterModal
      v-if="canManage"
      v-model:open="editing"
      :printer="target"
      :draft="draft"
    />
    <DiscoverPrintersModal
      v-if="canManage"
      v-model:open="discovering"
      :known="known"
      @add="add"
      @manual="add()"
      @set-up="setUp"
    />
    <SetUpPrinterModal
      v-if="canManage"
      v-model:open="settingUp"
      :brands="setupBrands"
      :known="known"
      @ready="setUpReady"
    />
  </AppPage>
</template>

<style scoped>
/* Both boxes are `.page-fill` stacks (polish.css): the list fills the page between the topbar and the tabbar. */
.printing-printers {
  gap: 1.5rem;
}
.printing-printers__list {
  gap: 8px;
}
.printing-printers__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.printing-printers__heading {
  margin: 0;
  padding-inline: 0.25rem;
  font-size: 1.05rem;
  font-weight: 600;
}
.printing-printers__state {
  display: inline-grid;
  gap: 2px;
  justify-items: start;
}
.printing-printers__state small {
  color: var(--ion-color-danger-shade, var(--ion-color-danger));
}
</style>
