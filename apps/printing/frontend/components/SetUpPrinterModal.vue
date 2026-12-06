<script setup lang="ts">
// «Set up my network printer» (PRINTING-F25), opened from «Search printers» inside the app. It asks the device
// which printers of the brand answer, a new one at its factory address too, and switches the one the person
// picks to take its address from the router (lib/setup.ts). A printer set up goes to the page as the draft of
// «New printer»; one the business already had there is said so. Closing waits while a printer is being set up:
// it is restarting, and its answer is what tells the page where it is.
import { EmptyState, FormModal, InlineFeedback } from '@erplora/ui/components';
import { IonButton, IonItem, IonLabel, IonList, IonNote, IonSelect, IonSelectOption, IonSpinner } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useT } from '../composables/useT';
import { nativeInvoke, type PrinterDraft } from '../lib/discovery';
import { findPrintersToSetUp, type PrinterToSetUp, type SetupBrand, type SetupOutcome, type SetupSearch, setUpNetworkPrinter } from '../lib/setup';

const props = defineProps<{ brands: readonly SetupBrand[]; known: readonly string[] }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ ready: [draft: PrinterDraft] }>();

const t = useT();
const brand = shallowRef('');
const searching = shallowRef(false);
const search = shallowRef<SetupSearch | null>(null);
const working = shallowRef(false);
const outcome = shallowRef<SetupOutcome | null>(null);

const brandName = computed(() => props.brands.find((option) => option.id === brand.value)?.name ?? '');
const printers = computed(() => (search.value?.kind === 'found' ? search.value.printers : []));

type Notice = 'already' | 'unreachable' | 'setUpFailed' | 'denied' | 'unlinked' | 'failed';
type View = Notice | 'searching' | 'working' | 'empty' | 'list';

const NOTICES: Record<Notice, { tone: 'success' | 'warning' | 'danger'; icon: string; testid: string; text: string }> = {
  already: { tone: 'success', icon: 'checkmark-circle-outline', testid: 'already', text: 'printing.setUp.already' },
  unreachable: { tone: 'warning', icon: 'warning-outline', testid: 'unreachable', text: 'printing.setUp.unreachable' },
  setUpFailed: { tone: 'danger', icon: 'cloud-offline-outline', testid: 'set-up-failed', text: 'printing.setUp.failed' },
  denied: { tone: 'warning', icon: 'warning-outline', testid: 'denied', text: 'printing.discover.denied' },
  unlinked: { tone: 'warning', icon: 'warning-outline', testid: 'unlinked', text: 'printing.discover.unlinked' },
  failed: { tone: 'danger', icon: 'cloud-offline-outline', testid: 'failed', text: 'printing.discover.failed' },
};
const OUTCOME_VIEW = { ready: 'already', unreachable: 'unreachable', unlinked: 'unlinked', failed: 'setUpFailed' } as const;

/** What the window shows: what is running, then how the set-up went, then what the search found. */
const view = computed<View | null>(() => {
  if (searching.value) return 'searching';
  if (working.value) return 'working';
  if (outcome.value) return OUTCOME_VIEW[outcome.value.kind];
  const found = search.value;
  if (!found) return null;
  if (found.kind !== 'found') return found.kind;
  return found.printers.length > 0 ? 'list' : 'empty';
});
const notice = computed(() => (view.value && view.value in NOTICES ? NOTICES[view.value as Notice] : null));
const address = computed(() => (outcome.value?.kind === 'ready' ? outcome.value.draft.address : ''));

async function find(): Promise<void> {
  const invoke = nativeInvoke();
  outcome.value = null;
  searching.value = true;
  try {
    search.value = invoke && brand.value ? await findPrintersToSetUp(invoke, brand.value, props.known) : { kind: 'failed' };
  } finally {
    searching.value = false;
  }
}

async function setUp(printer: PrinterToSetUp): Promise<void> {
  const invoke = nativeInvoke();
  let done: SetupOutcome = { kind: 'failed' };
  working.value = true;
  try {
    if (invoke) done = await setUpNetworkPrinter(invoke, { brand: brand.value, mac: printer.mac }, props.known);
  } finally {
    working.value = false;
  }
  if (done.kind === 'ready' && !done.added) emit('ready', done.draft);
  else outcome.value = done;
}

function chooseBrand(id: string): void {
  if (id === brand.value) return;
  brand.value = id;
  void find();
}

watch(
  open,
  (now) => {
    if (!now) return;
    brand.value = props.brands[0]?.id ?? '';
    search.value = null;
    void find();
  },
  { immediate: true },
);
</script>

<template>
  <FormModal
    v-model:open="open"
    testid="printing-setup"
    :title="$t('printing.setUp.title')"
    :submit-label="$t('printing.discover.again')"
    :cancel-label="$t('printing.discover.close')"
    :submit-disabled="searching || working"
    :can-dismiss="() => !working"
    @submit="find()"
  >
    <ion-select
      data-testid="printing-setup-brand"
      class="ion-margin-bottom"
      :label="$t('printing.setUp.brand')"
      label-placement="stacked"
      fill="outline"
      mode="md"
      interface="popover"
      :value="brand"
      :disabled="searching || working"
      @ion-change="chooseBrand(String($event.detail.value))"
    >
      <ion-select-option
        v-for="option in brands"
        :key="option.id"
        :value="option.id"
      >
        {{ option.name }}
      </ion-select-option>
    </ion-select>
    <ion-item
      v-if="view === 'searching' || view === 'working'"
      lines="none"
    >
      <ion-spinner
        slot="start"
        name="crescent"
        aria-hidden="true"
      />
      <ion-label class="ion-text-wrap">
        <span :data-testid="`printing-setup-${view}`">
          {{ view === 'searching' ? t('printing.setUp.searching', { brand: brandName }) : t('printing.setUp.working') }}
        </span>
      </ion-label>
    </ion-item>
    <InlineFeedback
      v-else-if="notice"
      :tone="notice.tone"
      :icon="notice.icon"
      :data-testid="`printing-setup-${notice.testid}`"
    >
      {{ t(notice.text, { address }) }}
    </InlineFeedback>
    <EmptyState
      v-else-if="view === 'empty'"
      data-testid="printing-setup-empty"
      icon="search-outline"
      :heading="t('printing.setUp.empty', { brand: brandName })"
      :message="t('printing.setUp.emptyHint')"
    />
    <ion-list
      v-else-if="view === 'list'"
      lines="full"
    >
      <ion-item
        v-for="(printer, index) in printers"
        :key="printer.mac"
        data-testid="printing-setup-row"
      >
        <ion-label class="ion-text-wrap">
          <h3>{{ brandName }} · {{ printer.ip }}</h3>
          <p>{{ t(printer.automatic ? 'printing.setUp.automatic' : 'printing.setUp.fixed', { mac: printer.mac }) }}</p>
        </ion-label>
        <ion-note
          v-if="printer.added"
          slot="end"
          :data-testid="`printing-setup-row-${index}-added`"
        >
          {{ $t('printing.discover.added') }}
        </ion-note>
        <ion-button
          v-else
          slot="end"
          size="small"
          fill="outline"
          :data-testid="`printing-setup-row-${index}-setup`"
          @click="setUp(printer)"
        >
          {{ $t(printer.automatic ? 'printing.discover.add' : 'printing.setUp.setUp') }}
        </ion-button>
      </ion-item>
    </ion-list>
  </FormModal>
</template>
