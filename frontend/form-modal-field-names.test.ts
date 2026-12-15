// @vitest-environment node
// Guardrail of the windows' fields (hub#888): FormModal (@erplora/ui) takes a mark away from the refused field a
// person corrects, and it tells that field by its `name` when the name is a key of the refusal; without one it
// falls back to the words the field shows, and two fields refused with the same words («Enter a whole number.» under
// the year and the next number of a new series) are not told apart: correcting one leaves both marked. So every field
// of a FormModal window that paints the window's refusal (`:error-text="fieldErrors.<k>"`) carries `name="<k>"`; one
// that paints `fieldErrors[<expr>]` carries `:name="<expr>"`; one that paints it some other way
// (`errorOf(fieldErrors, index, 'price')`) carries a `name` of its own. The same holds in a component the window hands
// its refusal to (`:field-errors="fieldErrors"`), followed to its file. A refusal the window paints apart from any field
// (`<p v-if="fieldErrors.tiers">`, `{{ fieldErrors.customer }}`) needs a control named after its key too, or FormModal
// never hears it corrected and the line stays until the next save: the field it is about (`name="is_default"` on the
// toggle) or the group's `<fieldset ref="tiersGroup" name="tiers">`, whose ref goes to `useGroupChange('tiersGroup')`
// (a fieldset says no change of its own). Nor does any FormModal window, whether it takes `fieldErrors` or not, read
// the refusal it hands FormModal raw in its script (`error.value?.fields`), nor hands it to a function that reads its
// fields (`errorFields(error.value)`, the SDK's `fieldErrors`): what it paints from there is the server's word as it
// came, which no correction takes away; it reshapes the refusal before handing it over, if it must, and paints
// `fieldErrors`. The files still waiting are listed below with how many they leave unnamed or read raw; the
// number only goes down, and a fixed file leaves the list.
import { describe, expect, it } from 'vitest';

import { apartKeyOf, byFile, everyUnnamedInTheHub, fileOf, isRawRead, offTheList, rawReadsInTheHub, SOURCES } from './__tests__/form-modal-field-names';
import { bareJudgementsInTheHub } from './__tests__/bare-judgements';
import { heldReasonsInTheHub } from './__tests__/held-reasons';
import { paintedRawInTheHub } from './__tests__/painted-refusals';

/** What is left of the fields without their name, by file: it only goes down, and nothing is left, so a field without
 *  its name fails. A component around a field (Combo of @erplora/ui, ServicesField) has to hand its `name` to its
 *  ion-input, as Combo does: FormModal reads the `name` property of the field, not an attribute on a wrapper's div, so
 *  a name this guard sees there fixes nothing until the component declares it; the window's own test
 *  (`itTellsTheCorrectedFieldApart`) is what proves it. */
const STILL_UNNAMED: Record<string, number> = {};

/** What is left of the raw reads of a window's refusal in windows that do not take `fieldErrors`, by file: it only goes
 *  down, and nothing is left, so a raw read fails. */
const STILL_READ_RAW: Record<string, number> = {};

/** What is left of the fields of a form, a window or not, that paint a command's refusal read raw, by file: it only goes
 *  down, and nothing is left, so a field painted so fails. */
const STILL_PAINTED_RAW: Record<string, number> = {};

/** Windows that take away themselves a refusal they paint apart, once the person changes what it is about, rather than
 *  through FormModal hearing a control of its name: by file, those keys. This guard cannot see that; the window's own
 *  test proves each, and an entry the tree no longer needs leaves. */
const TAKEN_AWAY_BY_THE_WINDOW: Record<string, readonly string[]> = {
  'apps/flow/frontend/components/FlowEditor.vue': ['steps'],
  'apps/whatsapp_inbox/frontend/components/TemplateFormModal.vue': ['buttons', 'header_sample'],
};

/** Reasons a window says by itself that are about no field a person changes, by `<file>#<translation key>`: what the
 *  window could not read. Any other reason a window judges by itself names its field (`judged()`). */
const NOT_ABOUT_A_FIELD: Record<string, string> = {
  'apps/attendance/frontend/components/CorrectionModal.vue#attendance.correct.zoneUnread': 'the business’s time zone could not be read',
  'apps/invoice/frontend/components/QuoteNumberingModal.vue#invoice.quotes.numbering.loadError': 'the numbering could not be read',
};

/** `<file>#<translation key>` of a reason a window says by itself, as NOT_ABOUT_A_FIELD lists it. */
const listedAs = (finding: string): string => `${fileOf(finding)}#${/its own reason (\S+)/.exec(finding)?.[1]}`;

const TAKEN_AWAY = new Set(Object.entries(TAKEN_AWAY_BY_THE_WINDOW).flatMap(([file, keys]) => keys.map((key) => `${file}#${key}`)));

/** Every field and refusal painted apart without its name in the hub's windows, but those a window takes away itself. */
function unnamedInTheHub(): string[] {
  return everyUnnamedInTheHub().filter((field) => !isRawRead(field) && !TAKEN_AWAY.has(apartKeyOf(field) ?? ''));
}

/** How many fields each file leaves without their name. */
const unnamedByFile = (): Record<string, number> => byFile(unnamedInTheHub());

// ── The real tree ───────────────────────────────────────────────────────────────────────────────────────────────────

describe('the hub’s FormModal windows name the fields they paint the refusal on (hub#888)', () => {
  it('no file leaves more fields unnamed than the list says: a new field carries name="<k>"', () => {
    const over = new Set(offTheList(unnamedByFile(), STILL_UNNAMED).over);
    expect(unnamedInTheHub().filter((field) => over.has(fileOf(field)))).toEqual([]);
  });

  it('no window paints a refusal its script reads raw, whether it takes fieldErrors or not: what it paints from there stays (hub#1460, hub#1470, hub#3322)', () => {
    const over = new Set(offTheList(byFile(rawReadsInTheHub()), STILL_READ_RAW).over);
    expect(rawReadsInTheHub().filter((read) => over.has(fileOf(read)))).toEqual([]);
  });

  it('no form of the hub, a window or not, paints under a field a command’s refusal read raw: only FormModal’s slot and useFormRefusal take a reason away once corrected (hub#3322)', () => {
    const over = new Set(offTheList(byFile(paintedRawInTheHub()), STILL_PAINTED_RAW).over);
    expect(paintedRawInTheHub().filter((field) => over.has(fileOf(field)))).toEqual([]);
  });

  it('no window hands FormModal a reason it judges by itself as a notice of no field: it names its field, and goes once that field is corrected (hub#3322)', () => {
    expect(bareJudgementsInTheHub().filter((finding) => !(listedAs(finding) in NOT_ABOUT_A_FIELD))).toEqual([]);
  });

  it('no form of the hub paints under a field a reason it keeps in a ref of its own that no change of a field takes away: it hands it to FormModal or useFormRefusal with judged() (hub#3322)', () => {
    expect(heldReasonsInTheHub()).toEqual([]);
  });

  it('a reason listed as about no field is still one a window says by itself', () => {
    const said = new Set(bareJudgementsInTheHub().map(listedAs));
    expect(Object.keys(NOT_ABOUT_A_FIELD).filter((entry) => !said.has(entry))).toEqual([]);
  });

  it('the fields painted raw only go down: a file that paints fewer lowers its number, a fixed one leaves', () => {
    expect(offTheList(byFile(paintedRawInTheHub()), STILL_PAINTED_RAW).stale).toEqual([]);
  });

  it('the raw reads only go down: a file that reads fewer lowers its number, a fixed one leaves', () => {
    expect(offTheList(byFile(rawReadsInTheHub()), STILL_READ_RAW).stale).toEqual([]);
  });

  it('the list only goes down: a file that names more of its fields lowers its number, a fixed one leaves', () => {
    expect(offTheList(unnamedByFile(), STILL_UNNAMED).stale).toEqual([]);
  });

  it('a window listed as taking a refusal away itself still paints it apart without a control of its name', () => {
    const apart = new Set(everyUnnamedInTheHub().map(apartKeyOf));
    expect([...TAKEN_AWAY].filter((entry) => !apart.has(entry))).toEqual([]);
  });

  it.each([
    ['STILL_UNNAMED', STILL_UNNAMED],
    ['STILL_READ_RAW', STILL_READ_RAW],
    ['STILL_PAINTED_RAW', STILL_PAINTED_RAW],
  ])('%s holds files of the hub with something left, in order', (_, list) => {
    const files = Object.keys(list);
    expect(Object.entries(list).filter(([, count]) => !(count > 0))).toEqual([]);
    expect(files.filter((file) => !SOURCES.has(file))).toEqual([]);
    expect(files).toEqual([...files].sort());
  });
});
