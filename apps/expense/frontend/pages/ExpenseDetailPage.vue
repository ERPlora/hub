<script setup lang="ts">
import { fieldErrors, onPageReturn, useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, HubIcon, TopbarButton, toastError, toastInfo, toastSuccess, useSession, useUnsavedScreen } from '@erplora/ui/shell';
import { IonButton, IonFooter, IonSpinner } from '@ionic/vue';
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { CopyLinkButton, InlineFeedback, useConfirm } from '@erplora/ui/components';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { saveFile } from '../../../../base/frontend/lib/download';
import { onLeftUnsaved } from '../../../../base/frontend/lib/left-unsaved';
import { useRemovedPage } from '../../../../base/frontend/lib/removed-here';
import ExpenseDocument from '../components/ExpenseDocument.vue';
import ExpenseForm from '../components/ExpenseForm.vue';
import ExpenseNotices from '../components/ExpenseNotices.vue';
import ExpenseReviewComplete from '../components/ExpenseReviewComplete.vue';
import ExpenseReadonly from '../components/ExpenseReadonly.vue';
import { draftOf, inputOf, refusesAmount, unplacedErrors, withChangesSince, type ExpenseDraft } from '../lib/expenseDraft';
import { inputVat } from '../lib/inputVat';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { formatDate } from '../../../invoice/frontend/lib/format';
import type { ExpenseOut } from '../../../../frontend/generated/operation-types/expense';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ id: string }>();
/** The address of an expense's review, before its id. */
const REVIEW = '/expense/expenses/';
const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const router = useRouter();
const session = useSession();
const { confirm } = useConfirm();
const live = useLive('expense.expense.get', () => ({ id: props.id }));
const queue = useLive('expense.expense.list', { status: 'to_review', limit: 100, offset: 0 });
const update = useCommand('expense.expense.update');
const confirmCommand = useCommand('expense.expense.confirm');
const paidCommand = useCommand('expense.expense.mark_paid');
const discardCommand = useCommand('expense.expense.discard');
const { removingHere, removing, backToList } = useRemovedPage('/expense/expenses', () => props.id);
/** Discarded here, the live notice that the expense is gone is that discard, not a failure to load it. */
const loadFailed = computed(() => readFailed(live.status.value, live.error.value, live.data.value !== undefined) && !(removingHere.value && live.error.value?.code === 'not_found'));
/** A link to no expense: none has its id, or its id is not one (a link copied wrong). Retrying brings none back. */
const gone = computed(() => ['not_found', 'invalid_payload'].includes(live.error.value?.code ?? ''));
const readCommand = useCommand('expense.reading.retry');
const draft = ref<ExpenseDraft>();
const synced = ref('');
const complete = ref(false);
const editing = ref(false);
/** Saving or confirming was tried: an amount its field refuses says so without leaving the field. */
const tried = ref(false);
const locallySaved = ref<ExpenseOut>();
interface ReviewSummary {
  count: number;
  total: number;
  vat: number;
}
/** The batch the queue carried to this address from the expense confirmed before; none when opened from elsewhere. */
const carried = (): ReviewSummary =>
  (router.options.history.state.expenseReviewSummary as ReviewSummary | undefined) ?? { count: 0, total: 0, vat: 0 };
const summary = ref<ReviewSummary>(carried());
const canManage = computed(() => session.can('expense.manage'));
const current = computed(() => locallySaved.value?.id === props.id ? locallySaved.value : live.data.value?.id === props.id ? live.data.value : undefined);
const dirty = computed(() => draft.value !== undefined && JSON.stringify(draft.value) !== synced.value);
useUnsavedScreen(dirty);
const readonly = computed(() => !canManage.value || (current.value?.status !== 'to_review' && !editing.value));
/** Not confirmed yet, its review discards it, also while its document is still being read. */
const discardable = computed(() => current.value?.status === 'to_review' || current.value?.status === 'reading');
const pending = computed(() => update.pending.value || confirmCommand.pending.value || paidCommand.pending.value || discardCommand.pending.value || readCommand.pending.value);
/** The refusal of the last try, saving or confirming: the form takes each reason away once its field is corrected. */
const refusal = computed(() => update.error.value ?? confirmCommand.error.value);
const queueRows = computed(() => queue.data.value?.rows ?? []);
const queueIndex = computed(() => queueRows.value.findIndex((row) => row.id === props.id));
const previousId = computed(() => queueIndex.value > 0 ? queueRows.value[queueIndex.value - 1].id : undefined);
const nextId = computed(() => queueIndex.value >= 0 ? queueRows.value[queueIndex.value + 1]?.id : undefined);
const registry = computed(() => current.value?.registry_number === null || current.value?.registry_number === undefined ? '' : `${current.value.registry_year}-${current.value.registry_number}`);

function take(expense: ExpenseOut): void {
  draft.value = draftOf(expense, locale.value, money.value);
  synced.value = JSON.stringify(draft.value);
}

/** The Hub saved `sent`: the form shows what it kept, and what was typed meanwhile stays, still to save. */
function takeSaved(corrected: ExpenseOut, sent: ExpenseDraft): void {
  const now = draft.value;
  locallySaved.value = corrected;
  take(corrected);
  if (now && draft.value) draft.value = withChangesSince(sent, now, draft.value);
}

/** What the form holds has nothing left to save: its expense was confirmed or discarded. */
function settle(): void {
  synced.value = JSON.stringify(draft.value);
}

function editCurrent(): void {
  if (current.value) take(current.value);
  update.error.value = null;
  editing.value = true;
}

function cancelEdit(): void {
  if (current.value) take(current.value);
  update.error.value = null;
  editing.value = false;
}
// A correction already on its way is not discarded: the form takes it once the Hub has it. Another expense opened over
// this one (the queue's arrows) asks nothing, so a correction not saved stays for coming back to it.
onLeftUnsaved(
  () => {
    if (!update.pending.value) cancelEdit();
  },
  (path) => path.startsWith(REVIEW),
);

watch(current, (expense) => {
  if (expense && (expense.id !== draft.value?.id || !dirty.value)) take(expense);
}, { immediate: true });
// A refused save is the last try: what an earlier «Confirm» said would come back once that save goes through.
watch(() => update.error.value, (refused) => {
  if (refused) confirmCommand.error.value = null;
});
watch(() => live.data.value, () => {
  locallySaved.value = undefined;
});
// Ionic keeps this page mounted under the screens opened over it and shows it again when its address is opened:
// «All reviewed» is only the moment the last expense of the queue is confirmed, and the batch is the one its address
// carries now.
onPageReturn(() => {
  complete.value = false;
  summary.value = carried();
});
watch(() => props.id, () => {
  complete.value = false;
  editing.value = false;
  tried.value = false;
  locallySaved.value = undefined;
  update.error.value = null;
  confirmCommand.error.value = null;
});

function showFailure(error: unknown): void {
  const fields = fieldErrors(error);
  if (!Object.keys(fields).length) {
    toastError(error instanceof Error ? error.message : String(error));
    return;
  }
  const unplaced = draft.value ? unplacedErrors(fields, draft.value) : Object.values(fields);
  if (unplaced.length) toastError(unplaced.join(' '));
}

/** A try with an amount its field refuses goes nowhere: sent, it would come back as left empty. */
function heldBack(form: ExpenseDraft): boolean {
  tried.value = true;
  return refusesAmount(form, money.value);
}

async function saveCurrent(): Promise<void> {
  if (!draft.value || readonly.value || pending.value || heldBack(draft.value)) return;
  const sent = draft.value;
  try {
    takeSaved(await update.run(inputOf(sent, money.value)), sent);
    editing.value = editing.value && dirty.value;
    toastSuccess(t('expense.review.saved'));
  } catch (error) {
    showFailure(error);
  }
}

function openQueueExpense(id: string, replace = false): void {
  const location = { path: `${REVIEW}${id}`, state: { expenseReviewSummary: { ...summary.value } } };
  if (replace) void router.replace(location);
  else void router.push(location);
}

function finishConfirmation(confirmed: ExpenseOut): void {
  settle();
  summary.value = {
    count: summary.value.count + 1,
    total: summary.value.total + confirmed.total,
    vat: summary.value.vat + inputVat(confirmed),
  };
  toastSuccess(t('expense.review.confirmed'));
  const remaining = queueRows.value.filter((row) => row.id !== props.id);
  const next = queueRows.value[queueIndex.value + 1] ?? remaining[0];
  if (next) openQueueExpense(next.id, true);
  else complete.value = true;
}

async function confirmCurrent(): Promise<void> {
  if (!draft.value || readonly.value || pending.value || heldBack(draft.value)) return;
  const sent = draft.value;
  try {
    await update.run(inputOf(sent, money.value));
    synced.value = JSON.stringify(sent);
    finishConfirmation(await confirmCommand.run({ id: props.id }));
  } catch (error) {
    if ((error as { code?: string })?.code !== 'expense.possible_duplicate') return showFailure(error);
    const yes = await confirm({
      title: t('expense.review.duplicateTitle'), message: t('expense.review.duplicateBody'),
      confirmLabel: t('expense.review.otherInvoice'), cancelLabel: t('expense.review.cancel'), tone: 'warning',
    });
    if (!yes) return;
    try {
      finishConfirmation(await confirmCommand.run({ id: props.id, other_invoice: true }));
    } catch (second) {
      showFailure(second);
    }
  }
}

async function discardCurrent(): Promise<void> {
  const yes = await confirm({
    title: t('expense.review.discardTitle'), message: t('expense.review.discardBody'),
    confirmLabel: t('expense.review.discard'), cancelLabel: t('expense.review.cancel'), tone: 'danger',
  });
  if (!yes) return;
  try {
    await removing(() => discardCommand.run({ id: props.id }));
    settle();
    toastSuccess(t('expense.review.discarded'));
    await backToList();
    // Not left: the list was refused to keep the correction of the expense under this one, which is gone.
    if (router.currentRoute.value.path === `${REVIEW}${props.id}`) router.back();
  } catch (error) {
    showFailure(error);
  }
}

async function markPaid(): Promise<void> {
  try {
    await paidCommand.run({ id: props.id });
    toastSuccess(t('expense.list.paidDone'));
  } catch (error) {
    showFailure(error);
  }
}

async function readAgain(): Promise<void> {
  try {
    await readCommand.run({ id: props.id });
    toastInfo(t('expense.review.readingAgain'));
  } catch (error) {
    showFailure(error);
  }
}

async function download(): Promise<void> {
  if (!current.value) return;
  try {
    const { fetchFile } = await import('@erplora/ui/sdk');
    const query = new URLSearchParams({ id: props.id });
    const { blob } = await fetchFile(`/api/expense/expenses/file?${query}`, current.value.document.content_type);
    await saveFile(current.value.document.name, blob, t);
  } catch (error) {
    toastError(`${t('expense.review.downloadFailed')}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Like a form's own submit on Enter: only from a text field, and never when a control already used the key
// (a choice picks its option, the date field opens its picker).
function onEnter(event: KeyboardEvent): void {
  if (event.key !== 'Enter' || event.isComposing || event.defaultPrevented || readonly.value || pending.value) return;
  if (!['INPUT', 'ION-INPUT'].includes((event.target as HTMLElement).tagName)) return;
  event.preventDefault();
  void confirmCurrent();
}
</script>

<template>
  <AppPage
    :title="complete ? $t('expense.detail.title') : current?.supplier_name || current?.file_name || $t('expense.detail.title')"
    back-href="/expense/expenses"
    content-layout="detail-fill"
  >
    <template
      v-if="current && !complete"
      #actions
    >
      <CopyLinkButton data-testid="expense-copy-link" />
      <TopbarButton
        v-if="canManage && current.status === 'confirmed' && !editing"
        icon="ion:create-outline"
        :label="$t('expense.review.edit')"
        data-testid="expense-edit"
        @press="editCurrent"
      />
      <TopbarButton
        v-if="canManage && !current.paid && current.status !== 'reading'"
        icon="ion:card-outline"
        :label="$t('expense.review.markPaid')"
        :disabled="pending"
        data-testid="expense-mark-paid"
        @press="markPaid"
      />
    </template>
    <InlineFeedback
      v-if="loadFailed"
      tone="danger"
      :heading="$t('expense.review.loadError')"
    >
      {{ gone ? $t('expense.review.gone') : live.error.value?.message }}
      <ion-button
        v-if="!gone"
        @click="live.refresh()"
      >
        {{ $t('expense.live.retry') }}
      </ion-button>
    </InlineFeedback>
    <div
      v-else-if="!current && !complete"
      class="ion-text-center ion-padding"
      data-testid="expense-detail-loading"
    >
      <ion-spinner />
    </div>
    <ExpenseReviewComplete
      v-else-if="complete"
      :summary="summary"
    />
    <div
      v-else-if="current && draft"
      class="expense-review"
      @keydown="onEnter"
    >
      <nav
        v-if="current.status === 'to_review' && queueIndex >= 0"
        class="expense-review__nav"
        :aria-label="$t('expense.detail.title')"
      >
        <ion-button
          fill="clear"
          data-testid="expense-review-previous"
          :aria-label="$t('expense.review.previous')"
          :title="$t('expense.review.previous')"
          :disabled="!previousId"
          @click="previousId && openQueueExpense(previousId)"
        >
          <HubIcon
            slot="icon-only"
            name="ion:chevron-back-outline"
          />
        </ion-button>
        <span data-testid="expense-review-position">{{ $t('expense.review.position', { current: queueIndex + 1, total: queueRows.length }) }}</span>
        <ion-button
          fill="clear"
          data-testid="expense-review-next"
          :aria-label="$t('expense.review.next')"
          :title="$t('expense.review.next')"
          :disabled="!nextId"
          @click="nextId && openQueueExpense(nextId)"
        >
          <HubIcon
            slot="icon-only"
            name="ion:chevron-forward-outline"
          />
        </ion-button>
      </nav>
      <p
        v-if="registry"
        class="expense-review__registry"
        data-testid="expense-registry"
      >
        {{ $t('expense.list.registry') }} <strong>{{ registry }}</strong>
      </p>
      <div class="expense-review__layout">
        <ExpenseDocument
          :expense="current"
          @download="download"
        />
        <section class="expense-review__form-pane">
          <ExpenseNotices
            :expense="current"
            :readonly="readonly"
            @read-again="readAgain"
          />
          <ExpenseReadonly
            v-if="readonly"
            :expense="current"
          />
          <ExpenseForm
            v-else
            v-model="draft"
            :error="refusal"
            :readonly="false"
            :tried="tried"
          />
          <p
            v-if="current.bank_charge"
            class="expense-review__bank"
            data-testid="expense-paid-in-bank"
          >
            {{ $t('expense.detail.paidInBank', { date: formatDate(current.bank_charge.date, locale), description: current.bank_charge.description }) }}
          </p>
        </section>
      </div>
    </div>
    <template
      v-if="canManage && !complete && (discardable || editing)"
      #footer
    >
      <ion-footer class="ion-no-border expense-review__actions">
        <ion-button
          v-if="discardable"
          fill="clear"
          color="danger"
          data-testid="expense-discard"
          :disabled="pending"
          @click="discardCurrent"
        >
          {{ $t('expense.review.discard') }}
        </ion-button>
        <ion-button
          v-if="editing"
          fill="clear"
          data-testid="expense-cancel-edit"
          :disabled="pending"
          @click="cancelEdit"
        >
          {{ $t('expense.review.cancel') }}
        </ion-button>
        <ion-button
          v-if="current?.status !== 'reading'"
          fill="outline"
          data-testid="expense-save"
          :disabled="pending"
          @click="saveCurrent"
        >
          {{ $t('expense.review.save') }}
        </ion-button>
        <ion-button
          v-if="current?.status === 'to_review'"
          data-testid="expense-confirm"
          :disabled="pending"
          @click="confirmCurrent"
        >
          {{ $t('expense.review.confirm') }}
        </ion-button>
      </ion-footer>
    </template>
  </AppPage>
</template>

<style scoped>
/* The document and the form side by side only when the screen's box has room: beside the assistant, a tablet's leaves
   it about 460 px. */
.expense-review {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  container-type: inline-size;
}
.expense-review__nav {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--ep-text-muted);
  font-variant-numeric: tabular-nums;
}
.expense-review__nav ion-button {
  min-width: 44px;
  min-height: 44px;
}
.expense-review__registry {
  margin: 0;
  padding: 8px 14px;
  color: var(--ep-text-muted);
  font-size: 0.875rem;
}
.expense-review__registry strong {
  color: var(--ion-text-color);
}
.expense-review__layout {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  min-height: 0;
}
.expense-review__form-pane {
  min-width: 0;
  min-height: 0;
  padding: 14px;
  overflow: auto;
  background: var(--ion-card-background);
  scroll-padding-bottom: 90px;
}
.expense-review__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  padding: 8px var(--ion-padding, 16px) calc(8px + env(safe-area-inset-bottom, 0px));
}
.expense-review__actions ion-button:first-child {
  margin-inline-end: auto;
}
/* Above each other, the document and the form keep their own heights and the screen scrolls past both: sharing the
   screen's height, the document's box shrank below what it shows and the document lay over the form. */
@container (max-width: 700px) {
  .expense-review__layout {
    display: flex;
    flex: none;
    flex-direction: column;
    overflow: visible;
  }
  .expense-review__form-pane {
    overflow: visible;
  }
}
.expense-review__bank {
  margin: 12px 0 0;
  color: var(--ion-color-medium-shade, var(--ion-color-medium));
}
</style>
