// @vitest-environment node
// The main button of a window never goes grey for a field that is missing without saying which (hub#4129): the window
// gives FormModal what it still needs (`:missing="missingOf({ name, date })"`), the button stays on and pressing it marks
// each of those fields. One that has to be off is listed here with what the window shows meanwhile. The entry carries what turns the button off, so adding a condition to it is judged again.
import { describe, expect, it } from 'vitest';

import { SOURCES } from './__tests__/form-modal-field-names';
import { silentButtons, unmarkedMissing } from './__tests__/silent-buttons';

const NEXT_TO_IT = 'whenever it is off for this, the window says next to the button what is missing (`submit-hint`)';
const READING = 'what the window works with is still being read';
const PHOTO = 'the money is still being read, or the photo says under itself why it could not be used';
const SAYS_SO = 'the window says in its own notice why it cannot go on';
const RUNNING = 'something started in the window is still running, with its spinner';
const UNCHANGED = 'nothing has been changed, as in a settings page: there is nothing to save';

const OFF_FOR_NO_FIELD: Record<string, string> = {
  'apps/appointment/frontend/components/AppointmentFormModal.vue#charged': SAYS_SO,
  'apps/appointment/frontend/components/BlockedTimeModal.vue#missingHours || missingUntil': NEXT_TO_IT,
  'apps/appointment/frontend/components/BlockedTimeModal.vue#pending || missingHours || missingUntil': NEXT_TO_IT,
  'apps/attendance/frontend/components/CorrectionModal.vue#!zone': READING,
  'apps/cash_register/frontend/components/CountModal.vue#!table': READING,
  'apps/cash_register/frontend/components/MovementModal.vue#!business': READING,
  'apps/cash_register/frontend/components/OpenSessionModal.vue#!business': READING,
  'apps/combo/frontend/components/MenuFormModal.vue#!money || !!photo.failure.value': PHOTO,
  'apps/email_inbox/frontend/components/ConnectAccountModal.vue#!connected && found.microsoft.value': SAYS_SO,
  'apps/expense/frontend/components/BankChargeLinkModal.vue#!chosen': NEXT_TO_IT,
  'apps/expense/frontend/components/StatementImportModal.vue#!importer.summary.value.count': SAYS_SO,
  'apps/inventory/frontend/components/CategoryReorderModal.vue#submitDisabled': READING,
  'apps/inventory/frontend/components/ImportPreviewModal.vue#!canImport': SAYS_SO,
  'apps/inventory/frontend/components/ProductFormModal.vue#!business || !!photo.failure.value': PHOTO,
  'apps/inventory/frontend/components/StockModal.vue#waitsForMoney': READING,
  'apps/invoice/frontend/components/QuoteNumberingModal.vue#!changed': UNCHANGED,
  'apps/modifier/frontend/components/OptionFormModal.vue#!money': READING,
  'apps/online_order/frontend/components/BasketSheet.vue#!lines.length || closed || belowMinimum': SAYS_SO,
  'apps/online_order/frontend/components/CheckSheet.vue#!offered || loading': READING,
  'apps/online_order/frontend/components/DeliveryZoneFormModal.vue#!money || !!missing': NEXT_TO_IT,
  'apps/online_order/frontend/components/DishSheet.vue#!ready': READING,
  'apps/pricing/frontend/components/RuleFormModal.vue#!money': READING,
  'apps/printing/frontend/components/SetUpPrinterModal.vue#searching || working': RUNNING,
  'apps/redsys/frontend/components/PaymentDetailModal.vue#held': RUNNING,
  'apps/reports/frontend/components/PeriodPicker.vue#customPeriodError(selected, from, to)': NEXT_TO_IT,
  'apps/sale/frontend/components/backoffice/DepartmentFormModal.vue#noCategories': SAYS_SO,
  'apps/sale/frontend/components/document/ReceiptEmailDialog.vue#!address || sending': NEXT_TO_IT,
  'apps/service/frontend/components/GrantAdjustModal.vue#!limited && !expires': SAYS_SO,
  'apps/service/frontend/components/GrantRedeemModal.vue#blocked': SAYS_SO,
  'apps/service/frontend/components/PackageFormModal.vue#!money': READING,
  'apps/service/frontend/components/ServiceFormModal.vue#!money || (!service && noTaxes) || !!photo.failure.value': SAYS_SO,
  'apps/staff/frontend/components/MemberFormModal.vue#!money || loading || !!loadError': READING,
  'apps/table/frontend/components/RestoreModal.vue#data !== undefined && free.length === 0': SAYS_SO,
  'apps/table/frontend/components/TableFormModal.vue#pending || numberMissing': SAYS_SO,
  'apps/table/frontend/components/ZoneDeleteDialog.vue#zone.table_count > 0': SAYS_SO,
  'apps/whatsapp_inbox/frontend/components/TemplateFormModal.vue#uploading': RUNNING,
  'apps/whatsapp_inbox/frontend/components/TemplateSendModal.vue#uploading': RUNNING,
  'base/frontend/components/HelpWindow.vue#!help': READING,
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
