// @vitest-environment node
// The main button of a window, of a till sheet or of a page never goes grey for a field that is missing without saying
// which (hub#4129): the form says what it still needs (`:missing="missingOf({ name, date })"` in a FormModal,
// `useMissingFields` in a page, a label that says what to choose in a till sheet), the button stays on and pressing it
// marks each of those fields. A reason given only as the button's title is none: a finger never sees it. One that has to
// be off is listed here with what the person sees meanwhile. An entry carries what turns the button off and what each
// name in it works out, so a condition added there, or inside a `computed` it reads, is judged again.
import { describe, expect, it } from 'vitest';

import { SOURCES } from './__tests__/form-modal-field-names';
import { silentButtons, unmarkedMissing } from './__tests__/silent-buttons';

const NEXT_TO_IT = 'whenever it is off for this, the window says next to the button what is missing (`submit-hint`)';
const READING = 'what the window works with is still being read';
const PHOTO = 'the money is still being read, or the photo says under itself why it could not be used';
const SAYS_SO = 'the window says in its own notice why it cannot go on';
const RUNNING = 'something started in the window is still running, with its spinner';
const SAYS_SO_OR_TOTALLING = `${SAYS_SO}, or the total is still being worked out, with its spinner where the total goes`;
const ONE_BOX = 'the box beside it is all it sends (a message, a quick add, a reason): empty, there is nothing to send';
const VERIFACTU = 'certified fiscal code, changed only with a person watching: a blank field keeps it off without a word (hub#4085)';
const UNCHANGED = 'nothing has been changed, as in a settings page: there is nothing to save';
const STARTED = 'what it starts is still running: it comes back on when that ends';
const PAGE_READING = 'what the page works with is still being read';
const ENDS = 'the first or the last of the queue: there is none further that way, and «2 of 7» between the arrows says where it is';
const KEYPAD = 'the amount is all it still needs, big above the keypad: at zero there is nothing to add';
const PAPER = 'the paper is still being drawn, or the window says it could not be; or what it started is still running';
const TILE = 'the tile says why under its number: «Occupied» or «Blocked»';
const NO_ZONE = 'with no zone there is none to edit, and the plan says it has no zones';
const ALREADY = 'it already follows the business’s look: there is nothing to put back';

const OFF_FOR_NO_FIELD: Record<string, string> = {
  'apps/appointment/frontend/components/AppointmentFormModal.vue#charged · charged: props.appointment?.sale_id != null': SAYS_SO,
  'apps/appointment/frontend/components/BlockedTimeModal.vue#missingHours || missingUntil · missingHours: !draft.value.allDay && (!draft.value.start || !draft.value.end) · missingUntil: !!draft.value.repeats && !draft.value.until': NEXT_TO_IT,
  'apps/appointment/frontend/components/BlockedTimeModal.vue#pending || missingHours || missingUntil · pending: create.pending.value || update.pending.value || removal.pending.value · missingHours: !draft.value.allDay && (!draft.value.start || !draft.value.end) · missingUntil: !!draft.value.repeats && !draft.value.until': NEXT_TO_IT,
  'apps/attendance/frontend/components/CorrectionModal.vue#!zone': READING,
  "apps/attendance/frontend/pages/ClockPage.vue#busy !== ''": STARTED,
  'apps/attendance/frontend/pages/SettingsPage.vue#locating': STARTED,
  'apps/cash_register/frontend/components/CountModal.vue#!table · table: currency.data.value': READING,
  'apps/cash_register/frontend/components/MovementModal.vue#!business': READING,
  'apps/cash_register/frontend/components/OpenSessionModal.vue#!business': READING,
  "apps/chat/frontend/public/ChatComposer.vue#!sendable · sendable: props.canSend && !sending.value && (text.value.trim() !== '' || held.value.length > 0)": ONE_BOX,
  'apps/combo/frontend/components/MenuFormModal.vue#!money || !!photo.failure.value': PHOTO,
  'apps/customer/frontend/components/ActivityPanel.vue#pending || !note.trim()': ONE_BOX,
  'apps/demo/frontend/pages/ItemDetailPage.vue#!lineText.trim()': ONE_BOX,
  'apps/demo/frontend/pages/ItemDetailPage.vue#!noteDirty || updating · noteDirty: syncedNote.value !== undefined && note.value !== syncedNote.value': UNCHANGED,
  'apps/demo/frontend/pages/ItemDetailPage.vue#updating': STARTED,
  'apps/email_inbox/frontend/components/ConnectAccountModal.vue#!connected && found.microsoft.value': SAYS_SO,
  'apps/expense/frontend/components/BankChargeLinkModal.vue#!chosen': NEXT_TO_IT,
  'apps/expense/frontend/components/StatementImportModal.vue#!importer.summary.value.count': SAYS_SO,
  'apps/expense/frontend/pages/ExpenseDetailPage.vue#!nextId · nextId: queueIndex.value >= 0 ? queueRows.value[queueIndex.value + 1]?.id : undefined · queueIndex: queueRows.value.findIndex((row) => row.id === props.id) · queueRows: queue.data.value?.rows ?? []': ENDS,
  'apps/expense/frontend/pages/ExpenseDetailPage.vue#!previousId · previousId: queueIndex.value > 0 ? queueRows.value[queueIndex.value - 1].id : undefined · queueIndex: queueRows.value.findIndex((row) => row.id === props.id) · queueRows: queue.data.value?.rows ?? []': ENDS,
  'apps/inventory/frontend/components/CategoryReorderModal.vue#submitDisabled · submitDisabled: loading.value || !!loadError.value || order.value.length === 0': READING,
  "apps/inventory/frontend/components/ImportPreviewModal.vue#!canImport · canImport: props.requiredMapped && props.rehearsal.status === 'ready' && ready.value > 0 · ready: (props.rehearsal.status === 'ready' ? (report.value?.ready ?? 0) : 0) · report: props.rehearsal.report": SAYS_SO,
  'apps/inventory/frontend/components/ProductFormModal.vue#!business || !!photo.failure.value': PHOTO,
  "apps/inventory/frontend/components/StockModal.vue#waitsForMoney · waitsForMoney: props.kind === 'receive' && !business.value": READING,
  "apps/invoice/frontend/components/QuoteNumberingModal.vue#!changed · changed: JSON.stringify(written()) !== JSON.stringify(kept()) · written: [prefix.value.trim(), format.value.trim()] · kept: [numbering.data.value?.prefix ?? '', numbering.data.value?.format ?? ''] · prefix: typedPrefix.value ?? numbering.data.value?.prefix ?? '' · format: typedFormat.value ?? numbering.data.value?.format ?? ''": UNCHANGED,
  'apps/invoice/frontend/pages/InvoiceSheetPage.vue#disabled · disabled: issue.busy.value || !lines.money.value || !ready.value': `${PAGE_READING}, or the invoice is still being issued`,
  'apps/modifier/frontend/components/OptionFormModal.vue#!money': READING,
  "apps/online_order/frontend/components/BasketSheet.vue#!lines.length || closed || belowMinimum || working · belowMinimum: !!zone.value && dishes.value !== null && dishes.value < zone.value.min_order · working: cents.value === null && !props.figures?.failed · zone: props.ahead?.way === 'delivery' ? zoneFor(props.zones ?? [], props.ahead.postal_code) : undefined · dishes: (props.figures ? props.figures.dishes : basketTotal(props.lines)) · cents: props.figures ? props.figures.total : basketTotal(props.lines) + (zone.value?.delivery_fee ?? 0)": SAYS_SO_OR_TOTALLING,
  'apps/online_order/frontend/components/CheckSheet.vue#!offered || loading · offered: (props.check?.payable ? props.check : null)': READING,
  "apps/online_order/frontend/components/DeliveryZoneFormModal.vue#!money || !!missing · missing: { if (!form.value.name.trim()) return t('online_order.zones.form.nameMissing'); return codes.value.length ? undefined : t('online_order.zones.form.codesMissing'); } · codes: [...new Set(form.value.codes.split(/[,;\\n]/).map((code) => code.trim()).filter(Boolean))].sort()": NEXT_TO_IT,
  "apps/online_order/frontend/components/DishSheet.vue#!ready · ready: !props.loading && !props.error && !props.gone && dishes.value.every((dish) => groupsOf(dish.product_id)) · dishes: (props.dishGroups ? pickedDishes(courses.value, choice.value) : []) · groupsOf: const read = props.dishGroups?.(productId); return read?.state === 'ready' ? read.groups : null; · courses: props.groups.map((group) => ({ id: group.id, options: group.options.flatMap((option) => option.product_id ? [{ id: option.id, product_id: option.product_id, product_name: option.name }] : [], ), }))": READING,
  'apps/online_order/frontend/pages/QrCodesPage.vue#generating': STARTED,
  'apps/pricing/frontend/components/RuleFormModal.vue#!money': READING,
  'apps/printing/frontend/components/SetUpPrinterModal.vue#searching || working': RUNNING,
  'apps/redsys/frontend/components/PaymentDetailModal.vue#held · held: props.busy.has(props.paymentId)': RUNNING,
  'apps/reports/frontend/components/NotebookComposer.vue#busy || !question.trim()': ONE_BOX,
  'apps/reports/frontend/components/PeriodPicker.vue#customPeriodError(selected, from, to)': NEXT_TO_IT,
  'apps/reports/frontend/components/ReportBlock.vue#!changeText.trim()': ONE_BOX,
  'apps/sale/frontend/components/backoffice/DepartmentFormModal.vue#noCategories': SAYS_SO,
  "apps/sale/frontend/components/backoffice/SettingsForm.vue#!canSave · canSave: props.editable && Object.keys(changes.value).length > 0 && !update.pending.value · changes: { const current = server.value; if (!current) return {}; const out: Record<string, unknown> = {}; for (const field of SETTINGS_FIELDS) { const edited = edits.value[field.key]; if (edited === undefined) continue; const value = typed(field, edited); if (value !== current[field.key]) out[field.key] = value; } return out as SettingsPatchIn; } · typed: if (field.control === 'number') return serverWhole(String(draft)) ?? ''; return draft;": UNCHANGED,
  'apps/sale/frontend/components/document/DocumentModal.vue#!paper || sending': PAPER,
  "apps/sale/frontend/components/document/ReceiptEmailDialog.vue#!address || sending · address: (from.value ? customer.value.trim() : member.value) · sending: !!followed.value && !ended.value · customer: typed.value ?? emails.data.value?.customer_email ?? '' · followed: { const sent = asked.value; return sent && (emails.data.value?.emails.find((email) => email.id === sent.email.id) ?? sent.email); } · ended: followed.value?.status === 'sent' || followed.value?.status === 'failed' · sent: followed.value?.status === 'sent'": NEXT_TO_IT,
  "apps/sale/frontend/components/pos/DiscountSheet.vue#!ready || pending · ready: (mode.value === 'percent' ? Number(value.value) > 0 : cents.value > 0) · value: typed.value.replace(/\\.$/, '') || '0'": KEYPAD,
  'apps/sale/frontend/components/pos/OpenPriceSheet.vue#cents <= 0 || pending': KEYPAD,
  'apps/sale/frontend/components/pos/ServicePriceSheet.vue#cents <= 0 || pending': KEYPAD,
  "apps/sale/frontend/components/pos/TablePicker.vue#!tappable(row) || pending · tappable: row.status === 'available' || row.status === 'reserved' || ordersAt(row).length > 0 · ordersAt: waiting.ofTable(row.id)": TILE,
  'apps/sale/frontend/components/pos/VoidLineSheet.vue#!ready || pending · ready: reason.value.trim().length > 0': ONE_BOX,
  'apps/service/frontend/components/GrantAdjustModal.vue#!limited && !expires · limited: props.grant?.max_uses !== null && props.grant?.max_uses !== undefined · expires: !!props.grant?.expires_at': SAYS_SO,
  "apps/service/frontend/components/GrantRedeemModal.vue#blocked · blocked: !props.grant || checking.value || !!refusal.value · refusal: { const answer = verdict.value; if (!answer || answer.redeemable) return ''; return answer.reason ? t(`service.redeem.reason.${answer.reason}`) : t('service.redeem.refused'); }": SAYS_SO,
  'apps/service/frontend/components/PackageFormModal.vue#!money': READING,
  'apps/service/frontend/components/ServiceFormModal.vue#!money || (!service && noTaxes) || !!photo.failure.value · noTaxes: taxes.value !== undefined && taxes.value.total === 0': SAYS_SO,
  "apps/service/frontend/components/ServiceProfessionals.vue#!money || !changed(row) || update.pending.value · changed: const draft = drafts.value[row.id]; if (!draft) return false; const own = ownOf(row, money.value); return draft.minutes.trim() !== own.minutes || draft.price.trim() !== own.price; · ownOf: ({ minutes: row.custom_duration === null ? '' : String(row.custom_duration), price: moneyFieldText(row.custom_price, locale.value, currency), }) · minutes: serverWhole(value) as number | null": UNCHANGED,
  'apps/staff/frontend/components/MemberFormModal.vue#!money || loading || !!loadError': READING,
  "apps/table/frontend/components/RestoreModal.vue#data !== undefined && free.length === 0 · free: (data.value?.rows ?? []).filter((table) => table.status === 'available' || table.status === 'reserved')": SAYS_SO,
  'apps/table/frontend/components/TableFormModal.vue#pending || numberMissing · pending: creation.pending.value || update.pending.value || resize.pending.value || removal.pending.value · numberMissing: editing.value && !form.value.number.trim() · editing: props.table !== null': SAYS_SO,
  'apps/table/frontend/components/ZoneDeleteDialog.vue#zone.table_count > 0': SAYS_SO,
  "apps/table/frontend/pages/FloorPlanPage.vue#!activeZone · activeZone: zones.value.find((zone) => zone.id === activeZoneId.value) ?? null · zones: (zonesLive.data.value?.rows ?? []).filter((zone) => editing.value || zone.is_active) · editing: mode.value === 'edit' && canDraw.value · canDraw: session.can('table.change_table') || session.can('table.add_table') || session.can('table.add_zone')": NO_ZONE,
  'apps/task/frontend/components/ComposeBox.vue#off · off: props.disabled || props.pending || !text.value.trim()': ONE_BOX,
  'apps/task/frontend/components/ProjectSheet.vue#busy || !newTask.trim() · busy: update.pending.value || createTask.pending.value': ONE_BOX,
  'apps/tax/frontend/pages/SettingsPage.vue#pending || !dirty · dirty: chosen.value !== undefined && chosen.value !== synced.value': UNCHANGED,
  "apps/tip/frontend/pages/ReportPage.vue#!canExport · canExport: Boolean(onScreen.value.data.value && money.value) && !exporting.value · onScreen: (owing.value ? due : { data, status, error, refresh }) · owing: view.value === 'due'": `${PAGE_READING}, or the export is still running`,
  "apps/verifactu/frontend/components/RepresentationGrant.vue#!canSubmit · canSubmit: grant.value.linked && issuerReady.value && !send.pending.value && files.signed_model !== null && files.id_copy !== null && (!needsSample.value || files.signature_sample !== null) && (!company.value || (files.representation_proof !== null && signerName.value.trim() !== '' && signerNif.value.trim() !== '')) · grant: answered.value ?? props.config.representation · issuerReady: props.config.issuer_nif.trim() !== '' · needsSample: documentType.value === 'nie' · company: grant.value.company": VERIFACTU,
  'apps/verifactu/frontend/pages/RecoveryPage.vue#!issuer || working · issuer: nif.value.trim() · working: validate.pending.value || query.pending.value || recover.pending.value || manual.pending.value': VERIFACTU,
  'apps/verifactu/frontend/pages/RecoveryPage.vue#!issuer || !number.trim() || !day || working · issuer: nif.value.trim() · working: validate.pending.value || query.pending.value || recover.pending.value || manual.pending.value': VERIFACTU,
  "apps/verifactu/frontend/pages/SettingsPage.vue#busy || !config.production_open || goLiveBlocked · busy: goLive.pending.value || back.pending.value || diagnose.pending.value || testInvoice.pending.value · goLiveBlocked: routeAvailable.value ? !!config.value?.live_blockers.length : certificateRequired.value || visibleLiveBlockers.value.length > 0 · routeAvailable: config.value?.erplora_route_available ?? true · certificateRequired: !routeAvailable.value && !ownCertificateValid.value && !!config.value?.live_blockers.some((reason) => reason.code === 'own_certificate_required') · visibleLiveBlockers: config.value?.live_blockers.filter((reason) => (routeAvailable.value || reason.code !== 'own_certificate_required') && !routeReasonHidden(reason.code)) ?? [] · ownCertificateValid: { const cert = config.value?.own_certificate; return !!cert?.loaded && (cert.expires_in_days === null || cert.expires_in_days >= 0); } · routeReasonHidden: !routeAvailable.value && ['representation_not_approved', 'erplora_route_unavailable'].includes(code)": VERIFACTU,
  "apps/verifactu/frontend/pages/SettingsPage.vue#busy || outsideSpain · busy: goLive.pending.value || back.pending.value || diagnose.pending.value || testInvoice.pending.value · outsideSpain: !!config.value?.live_blockers.some((reason) => reason.code === 'outside_spain')": VERIFACTU,
  'apps/website/frontend/pages/WebsitePage.vue#!dirty || saving · dirty: !!draft.value && !!saved.value && !sameDraft(draft.value, saved.value) · saving: save.pending.value': UNCHANGED,
  'base/frontend/components/HelpWindow.vue#!help': READING,
  'base/frontend/components/QrCardsWindow.vue#!ready || pdf.preparing.value': PAPER,
  'base/frontend/components/QrCardsWindow.vue#!ready || printing': PAPER,
  'base/frontend/components/data/ExportPanel.vue#pending || !apps?.length': SAYS_SO,
  'base/frontend/pages/ProfilePage.vue#!prefs.theme_mode && !prefs.palette': ALREADY,
};

const files = [...SOURCES.keys()];
const readFile = (path: string): string | undefined => SOURCES.get(path);
const found = files.flatMap((file) => silentButtons(file, readFile));

describe('the main button of the hub’s windows', () => {
  it('is never off without a word: a field still missing goes in `missing`, which marks it on the press', () => {
    expect(found.filter((button) => !(button in OFF_FOR_NO_FIELD))).toEqual([]);
  });

  it('is listed only while it is still off for that', () => {
    expect(Object.keys(OFF_FOR_NO_FIELD).filter((button) => !found.includes(button))).toEqual([]);
  });

  it('every field a window says is missing is marked in it', () => {
    expect(files.flatMap((file) => unmarkedMissing(file, readFile(file) ?? '', readFile))).toEqual([]);
  });
});
