<script setup lang="ts">
// «Set up my network printer» (PRINTING-F25, F27), opened from «Search printers» inside the app. For a brand plugged
// into the router it asks the device which printers answer, a new one at its factory address too, and switches the
// one the person picks to take its address from the router. A WiFi brand is not searched for: the person gives the
// business's WiFi and the app hands it to the printer and finds it there (lib/setup.ts); the person can also give the
// printer's own details (PrinterDetailsFields), from the start or once the app could not reach it, and a brand that
// needs the printer's password asks for it from the start. A brand's own help texts, when the catalogue has them,
// replace the words for every brand (lib/setup.ts `brandKey`). Either way a printer set up goes to
// the page as the draft of «New printer»; one the business already had there is said so. Closing waits while a
// printer is being set up: it is restarting, and its answer is what tells the page where it is.
import { EmptyState, FormModal, InlineFeedback, missingOf } from '@erplora/ui/components';
import { IonButton, IonInput, IonInputPasswordToggle, IonItem, IonLabel, IonList, IonNote, IonSelect, IonSelectOption, IonSpinner } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useT, useTe } from '../composables/useT';
import { type Invoke, nativeInvoke, type PrinterDraft } from '../lib/discovery';
import {
  brandKey,
  changedDetails,
  currentWifi,
  factoryDetails,
  findPrintersToSetUp,
  needsPrinterPassword,
  type PrinterDetails,
  type PrinterToSetUp,
  type SetupBrand,
  type SetupOutcome,
  type SetupSearch,
  setUpNetworkPrinter,
  setUpWifiPrinter,
  takesWifi,
  type WifiStep,
} from '../lib/setup';
import PrinterButtonSteps from './PrinterButtonSteps.vue';
import PrinterDetailsFields from './PrinterDetailsFields.vue';

const props = defineProps<{ brands: readonly SetupBrand[]; known: readonly string[] }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ ready: [draft: PrinterDraft] }>();

const t = useT();
const te = useTe();
const brand = shallowRef('');
const searching = shallowRef(false);
const search = shallowRef<SetupSearch | null>(null);
const working = shallowRef(false);
const outcome = shallowRef<SetupOutcome | null>(null);
const ssid = shallowRef('');
// Only travels in the call to the app: it is never kept, and it is forgotten as the window closes.
const password = shallowRef('');
const step = shallowRef<WifiStep>('connecting');
// The printer's own details, opened by the person: forgotten with the password.
const manual = shallowRef(false);
const details = shallowRef<PrinterDetails>(factoryDetails(''));

const chosen = computed(() => props.brands.find((option) => option.id === brand.value));
const wifi = computed(() => takesWifi(chosen.value));
const needsKey = computed(() => needsPrinterPassword(chosen.value));
const brandName = computed(() => chosen.value?.name ?? '');
// The printer's own password, asked from the start by a brand that needs it: one of its details.
const printerKey = computed({
  get: () => details.value.password,
  set: (value: string) => (details.value = { ...details.value, password: value ?? '' }),
});
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
const printers = computed(() => (search.value?.kind === 'found' ? search.value.printers : []));

type Notice =
  | 'already'
  | 'unreachable'
  | 'wifiUnreachable'
  | 'networkUnavailable'
  | 'notSupported'
  | 'setUpFailed'
  | 'denied'
  | 'unlinked'
  | 'failed';
type View = Notice | 'searching' | 'working' | 'empty' | 'list';
type Tone = 'success' | 'warning' | 'danger';

const NOTICES: Record<Notice, { tone: Tone; icon: string; testid: string; text: string; heading?: string; steps?: boolean }> = {
  already: { tone: 'success', icon: 'checkmark-circle-outline', testid: 'already', text: 'printing.setUp.already' },
  unreachable: { tone: 'warning', icon: 'warning-outline', testid: 'unreachable', text: 'printing.setUp.unreachable' },
  wifiUnreachable: {
    tone: 'warning',
    icon: 'warning-outline',
    testid: 'unreachable',
    heading: 'printing.setUp.wifi.unreachable',
    text: 'printing.setUp.wifi.unreachableHint',
  },
  networkUnavailable: {
    tone: 'warning',
    icon: 'warning-outline',
    testid: 'network-unavailable',
    heading: 'printing.setUp.wifi.networkUnavailable',
    text: 'printing.setUp.wifi.networkUnavailableHint',
    steps: true,
  },
  notSupported: {
    tone: 'warning',
    icon: 'warning-outline',
    testid: 'not-supported',
    heading: 'printing.setUp.wifi.notSupported',
    text: 'printing.setUp.wifi.notSupportedHint',
  },
  setUpFailed: { tone: 'danger', icon: 'cloud-offline-outline', testid: 'set-up-failed', text: 'printing.setUp.failed' },
  denied: { tone: 'warning', icon: 'warning-outline', testid: 'denied', text: 'printing.discover.denied' },
  unlinked: { tone: 'warning', icon: 'warning-outline', testid: 'unlinked', text: 'printing.discover.unlinked' },
  failed: { tone: 'danger', icon: 'cloud-offline-outline', testid: 'failed', text: 'printing.discover.failed' },
};
const OUTCOME_VIEW = {
  ready: 'already',
  unreachable: 'unreachable',
  networkUnavailable: 'networkUnavailable',
  notSupported: 'notSupported',
  denied: 'denied',
  unlinked: 'unlinked',
  failed: 'setUpFailed',
} as const;
const STEP_TEXT: Record<WifiStep, string> = { connecting: 'printing.setUp.wifi.connecting', searching: 'printing.setUp.wifi.searching' };

/** What the window shows: what is running, then how the set-up went, then what the search found. */
const view = computed<View | null>(() => {
  if (searching.value) return 'searching';
  if (working.value) return 'working';
  if (outcome.value) {
    const said = OUTCOME_VIEW[outcome.value.kind];
    return said === 'unreachable' && wifi.value ? 'wifiUnreachable' : said;
  }
  const found = search.value;
  if (wifi.value || !found) return null;
  if (found.kind !== 'found') return found.kind;
  return found.printers.length > 0 ? 'list' : 'empty';
});
const notice = computed(() => (view.value && view.value in NOTICES ? NOTICES[view.value as Notice] : null));
const noticeText = computed(() => (notice.value ? brandKey(notice.value.text, brand.value, te) : ''));
// The button steps follow the words for every brand; a brand with its own words says its own way.
const buttonSteps = computed(() => notice.value?.steps === true && noticeText.value === notice.value.text);
const address = computed(() => (outcome.value?.kind === 'ready' ? outcome.value.draft.address : ''));
const progress = computed(() => {
  if (view.value === 'searching') return t('printing.setUp.searching', { brand: brandName.value });
  return t(wifi.value ? STEP_TEXT[step.value] : 'printing.setUp.working');
});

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

/** Runs a set-up, the window held open meanwhile, and hands its printer to the page or says how it went. */
async function settle(setting: (invoke: Invoke) => Promise<SetupOutcome>): Promise<void> {
  const invoke = nativeInvoke();
  let done: SetupOutcome = { kind: 'failed' };
  outcome.value = null;
  working.value = true;
  try {
    if (invoke) done = await setting(invoke);
  } finally {
    working.value = false;
  }
  if (done.kind === 'ready' && !done.added) emit('ready', done.draft);
  else outcome.value = done;
}

function setUp(printer: PrinterToSetUp): Promise<void> {
  return settle((invoke) => setUpNetworkPrinter(invoke, { brand: brand.value, mac: printer.mac }, props.known));
}

function setUpOnWifi(): Promise<void> {
  const onStep = (now: WifiStep) => (step.value = now);
  step.value = 'connecting';
  const printer = changedDetails(details.value, factoryDetails(brand.value));
  return settle((invoke) =>
    setUpWifiPrinter(invoke, { brand: brand.value, ssid: ssid.value, password: password.value, onStep, printer }, props.known),
  );
}

async function fillNetwork(): Promise<void> {
  const invoke = nativeInvoke();
  const current = invoke ? await currentWifi(invoke) : '';
  if (!ssid.value) ssid.value = current;
}

/** A brand plugged into the router is searched for; a WiFi one asks for the business's WiFi. */
function start(): void {
  if (!wifi.value) return void find();
  outcome.value = null;
  void fillNetwork();
}

function submit(): void {
  void (wifi.value ? setUpOnWifi() : find());
}

/** Forgets the keys the person typed, and the printer's details with them. */
function forgetKeys(): void {
  password.value = '';
  manual.value = false;
  details.value = factoryDetails(brand.value);
}

function chooseBrand(id: string): void {
  if (id === brand.value) return;
  brand.value = id;
  forgetKeys();
  start();
}

// Each opening starts with no keys: forgotten as it closed, Ionic would paint the emptied fields while it leaves.
watch(
  open,
  (now) => {
    if (!now) return;
    brand.value = props.brands[0]?.id ?? '';
    forgetKeys();
    search.value = null;
    ssid.value = '';
    start();
  },
  { immediate: true },
);
</script>

<template>
  <FormModal
    v-model:open="open"
    testid="printing-setup"
    :title="$t('printing.setUp.title')"
    :submit-label="wifi ? $t('printing.setUp.setUp') : $t('printing.discover.again')"
    :cancel-label="wifi ? $t('printing.setUp.wifi.cancel') : $t('printing.discover.close')"
    :missing="missingOf({ ssid: !wifi || ssid, password: !wifi || password, printer_key: !wifi || !needsKey || printerKey })"
    :submit-disabled="searching || working"
    :can-dismiss="() => !working"
    @submit="submit()"
  >
    <template #default="{ fieldErrors }">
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
      <template v-if="wifi">
        <ion-input
          v-model="ssid"
          data-testid="printing-setup-ssid"
          name="ssid"
          :error-text="fieldErrors.ssid"
          :class="invalid(fieldErrors.ssid)"
          :label="$t('printing.setUp.wifi.network')"
          label-placement="stacked"
          fill="outline"
          mode="md"
          autocapitalize="off"
          :spellcheck="false"
          :disabled="working"
        />
        <ion-input
          v-model="password"
          data-testid="printing-setup-password"
          name="password"
          :error-text="fieldErrors.password"
          :class="invalid(fieldErrors.password)"
          type="password"
          autocomplete="off"
          :label="$t('printing.setUp.wifi.password')"
          label-placement="stacked"
          fill="outline"
          mode="md"
          :disabled="working"
        >
          <ion-input-password-toggle
            slot="end"
            :show-label="$t('printing.setUp.wifi.showPassword')"
            :hide-label="$t('printing.setUp.wifi.hidePassword')"
          />
        </ion-input>
        <ion-input
          v-if="needsKey"
          v-model="printerKey"
          data-testid="printing-setup-printer-key"
          name="printer_key"
          :error-text="fieldErrors.printer_key"
          :class="invalid(fieldErrors.printer_key)"
          type="password"
          autocomplete="off"
          :label="$t('printing.setUp.wifi.printerKey')"
          :helper-text="$t('printing.setUp.wifi.printerKeyHint')"
          label-placement="stacked"
          fill="outline"
          mode="md"
          :disabled="working"
        >
          <ion-input-password-toggle
            slot="end"
            :show-label="$t('printing.setUp.wifi.showPassword')"
            :hide-label="$t('printing.setUp.wifi.hidePassword')"
          />
        </ion-input>
        <PrinterDetailsFields
          v-if="manual"
          v-model:details="details"
          :brand="brand"
          :with-password="!needsKey"
          :photo="!needsKey"
          :disabled="working"
        />
      </template>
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
          <span
            :data-testid="`printing-setup-${view}`"
            role="status"
          >
            {{ progress }}
          </span>
        </ion-label>
      </ion-item>
      <InlineFeedback
        v-else-if="notice"
        :tone="notice.tone"
        answers
        :icon="notice.icon"
        :heading="notice.heading && t(notice.heading)"
        :data-testid="`printing-setup-${notice.testid}`"
      >
        {{ t(noticeText, { address }) }}
        <PrinterButtonSteps v-if="buttonSteps" />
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
      <ion-button
        v-if="wifi && !manual"
        class="ion-margin-top"
        fill="outline"
        size="small"
        data-testid="printing-setup-details"
        :disabled="working"
        @click="manual = true"
      >
        {{ t('printing.setUp.wifi.details') }}
      </ion-button>
    </template>
  </FormModal>
</template>
