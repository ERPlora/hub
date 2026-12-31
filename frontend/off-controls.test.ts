// @vitest-environment node
// A choice of a form or a row action never goes grey without saying why (hub#4129): either it says so while it is off
// (a choice's helper text worked out from the same condition), or it is left on and the server answers with its
// reason when it is pressed. One that has to stay off is listed here with what the person sees meanwhile; an entry
// carries what turns it off and what each name in it works out, so a condition added there is judged again. The main
// button of a window is frontend/silent-buttons.test.ts's.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { SOURCES } from './__tests__/form-modal-field-names';
import { frontendFiles, HUB_DIR } from './__tests__/frontend-files';
import { offActions, offChoices } from './__tests__/off-controls';

const PERMISSION = 'whoever may not change it reads it as it is: every control of the screen is off for them alike';
const OWN_FIELD = 'a field of our own: the screen that uses it says when it is off, and judges that there';
const READING = 'what it offers is still being read';
const RUNNING = 'something started there is still running, with its spinner';
const NEXT_TO_IT = 'beside it, the screen says why it is off';
const ROW_STATUS = 'the row says why: its status, or «Go to the check» while its check is open at the till';

const OFF_WITH_ITS_REASON: Record<string, string> = {
  "apps/agent/frontend/components/AgentAssignments.vue#!editable || !row.active || saving · editable: session.can('agent.manage') · saving: assigning.pending.value || unassigning.pending.value":
    `${NEXT_TO_IT}: «App not turned on»; without the permission, ${PERMISSION}`,
  'apps/appointment/frontend/components/AppointmentList.vue#!allows(id, row)': ROW_STATUS,
  'apps/appointment/frontend/components/SeriesList.vue#!canChange': PERMISSION,
  "apps/attendance/frontend/pages/SettingsPage.vue#!canEdit · canEdit: session.can('attendance.manage_settings')": PERMISSION,
  'apps/cash_register/frontend/components/SettingsCard.vue#!editable': PERMISSION,
  'apps/combo/frontend/components/BulkAddModal.vue#already.has(article.id) · already: new Set(props.course.options.map((option) => option.product_id))':
    `${NEXT_TO_IT}: «Already in this course»`,
  "apps/combo/frontend/components/PublishSwitch.vue#!canManage || pending · canManage: session.can('combo.manage') · pending: publish.pending.value || unpublish.pending.value":
    PERMISSION,
  'apps/customer/frontend/components/MembershipEditor.vue#!editable': PERMISSION,
  'apps/email_inbox/frontend/components/AccessPicker.vue#person.id === fixed': `${NEXT_TO_IT}: the person always has access`,
  'apps/email_inbox/frontend/components/DraftsTable.vue#!props.zone': READING,
  'apps/email_inbox/frontend/components/EmailFields.vue#disabled': OWN_FIELD,
  'apps/expense/frontend/components/ExpenseChoiceSegment.vue#readonly': OWN_FIELD,
  'apps/expense/frontend/components/ExpenseForm.vue#readonly': OWN_FIELD,
  "apps/inventory/frontend/components/SettingsForm.vue#locked · locked: !session.can('inventory.manage_settings')": PERMISSION,
  'apps/invoice/frontend/components/NumberFormatField.vue#disabled': OWN_FIELD,
  'apps/invoice/frontend/composables/useDocumentEmails.ts#file.preparing.value': RUNNING,
  "apps/invoice/frontend/pages/IssuerPage.vue#!canManage · canManage: session.can('invoice.manage_issuer')": PERMISSION,
  "apps/kitchen/frontend/components/StationRoutingFields.vue#state !== 'ready'": READING,
  'apps/modifier/frontend/components/GroupAppliesToFields.vue#!catalog': READING,
  'apps/online_booking/frontend/pages/BookingsPage.vue#!allowed(id, row)': ROW_STATUS,
  'apps/online_order/frontend/components/ChoicePicker.vue#full && countOf(choice, option.id) === 0 · full: props.group.max_choices > 1 && picked.value >= props.group.max_choices · picked: props.group.options.reduce((sum, option) => sum + countOf(props.choice, option.id), 0)':
    `${NEXT_TO_IT}: the group says above its options how many are chosen`,
  "apps/printing/frontend/components/PrinterModal.vue#isSystem · isSystem: kind.value === 'system'": `${NEXT_TO_IT}: what the computer's own printer prints`,
  'apps/printing/frontend/components/SetUpPrinterModal.vue#searching || working': RUNNING,
  'apps/printing/frontend/components/SettingsCard.vue#!editable': PERMISSION,
  "apps/redsys/frontend/pages/SettingsPage.vue#environment === 'live' && !data.live_allowed": `${NEXT_TO_IT}: live is chosen in the production Hub only`,
  'apps/sale/frontend/components/backoffice/SettingsField.vue#disabled': OWN_FIELD,
  'apps/sale/frontend/components/sales/RefundLines.vue#row.done': `${NEXT_TO_IT}: «Already returned» in its line`,
  "apps/schedule/frontend/pages/SettingsPage.vue#!canManage · canManage: session.can('schedule.manage_settings')": PERMISSION,
  "apps/staff/frontend/pages/MembersPage.vue#row.status !== 'active' && row.status !== 'on_leave'": ROW_STATUS,
  'apps/task/frontend/components/TaskSheet.vue#busy || !canChange · busy: [setStatus, complete, assign, createSubtask, addComment].some((command) => command.pending.value) · canChange: task.value?.can_change === true · task: (detail.data.value?.id === current.value ? detail.data.value : undefined)':
    PERMISSION,
  "apps/tax/frontend/pages/SettingsPage.vue#locked · locked: !session.can('tax.manage')": PERMISSION,
  'apps/tip/frontend/components/MethodSuggestions.vue#disabled': OWN_FIELD,
  "apps/tip/frontend/pages/SettingsPage.vue#!editable · editable: session.can('tip.manage_settings')": PERMISSION,
  'apps/website/frontend/components/CategoryPicker.vue#disabled || loading': `${OWN_FIELD}; or ${READING}`,
  'apps/website/frontend/components/HoursEditor.vue#disabled': OWN_FIELD,
  'base/frontend/components/ApiDocsCard.vue#!canChange || pending · canChange: data.value?.can_change === true': PERMISSION,
  "base/frontend/components/DeviceModeCard.vue#!canChange || pending · canChange: session.can('base.administer_hub')": PERMISSION,
  'base/frontend/components/MailAddressFields.vue#disabled': OWN_FIELD,
  'base/frontend/components/MailRecipientSelect.vue#disabled || offered.length === 0 · offered: props.recipients ?? []':
    `${OWN_FIELD}; with nobody to offer, its helper text says so`,
  'base/frontend/components/PinPolicyCard.vue#!canChange || pending · canChange: confirmed.value?.can_change === true': PERMISSION,
  'base/frontend/components/SupportAccessCard.vue#!canChange || pending · canChange: data.value?.can_change === true': PERMISSION,
  'base/frontend/components/data/BlueprintReview.vue#!loads(app.status) || pending · loads: LOADS.has(status)': `${NEXT_TO_IT}: the app's note says it is off or unknown here`,
  'base/frontend/components/data/ExportPanel.vue#!choice.apps.has(app.id) || !app.datasets.length':
    `${NEXT_TO_IT}: the app's own box is unticked, or its row says there is nothing to copy`,
  'base/frontend/components/data/ExportPanel.vue#!travels(dataset, purpose)': `${NEXT_TO_IT}: «Only in a backup»`,
  "base/frontend/components/data/TemplateCatalog.vue#props.busy !== ''": RUNNING,
  'base/frontend/lib/apps-table.ts#waitsForAnother(state, row) || !(canTurnOn(row) || canTurnOff(row) || canRetry(row)) · waitsForAnother: state.pending !== null && state.pending !== app.id':
    `${NEXT_TO_IT}: the app's state says why, or another app is still turning on or off`,
  'base/frontend/lib/apps-table.ts#waitsForAnother(state, row) · waitsForAnother: state.pending !== null && state.pending !== app.id': RUNNING,
};

const scripts = frontendFiles().filter((file) => /\.(?:ts|vue)$/.test(file) && !/\.(?:test|spec|d)\.ts$|__tests__/.test(file));
const found = [
  ...[...SOURCES.keys()].flatMap((file) => offChoices(file, (path) => SOURCES.get(path))),
  ...scripts.flatMap((file) => offActions(file, readFileSync(join(HUB_DIR, file), 'utf8'))),
];

describe('the choices and the row actions of the hub', () => {
  it('reads the hub’s sources', () => {
    expect([SOURCES.size > 100, scripts.length > SOURCES.size, found.length > 20]).toEqual([true, true, true]);
  });

  it('are never off without a word: off, they say why; else they stay on and the server answers', () => {
    expect(found.filter((control) => !(control in OFF_WITH_ITS_REASON))).toEqual([]);
  });

  it('are listed only while they are still off for that', () => {
    expect(Object.keys(OFF_WITH_ITS_REASON).filter((control) => !found.includes(control))).toEqual([]);
  });
});
