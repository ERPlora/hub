// Keeping a draft in the Hub, from the version it starts from: what a save sends, what its answer leaves (the files
// taken off or picked while it was on its way stay as the person left them), a refusal said, and a draft emptied of
// everything thrown away instead of kept.
import { ApiError } from '@erplora/ui/sdk';

import { blank, type DraftForm, formOf, saveFields } from '../lib/draftForm';
import type { DraftOut } from '../../../../frontend/generated/operation-types/email_inbox';
import { accountOf, type Draft, type DraftTarget, keptIds, keptNow, type SaveAsk } from './draftState';
import { MAX_ATTACHMENTS } from './useDraftFiles';

/** Refusals of a save that mean the draft here is not the one kept: said, with «Load the latest». */
const NOT_THE_ONE_KEPT = new Set(['email_inbox.draft_changed', 'email_inbox.draft_not_yours', 'email_inbox.draft_gone']);

interface Sent {
  form: DraftForm;
  /** What it asked the Hub besides what is written. */
  asked: SaveAsk | null;
  picked: readonly File[];
  /** The ids of the files the save said stay. */
  kept: readonly string[];
}

export function refused(d: Draft, failure: ApiError, asked: SaveAsk | null = null): void {
  // What the save asked of the Hub is forgotten: it never applies later, unseen.
  if (asked && d.ask.value === asked) d.ask.value = null;
  d.state.value = 'failed';
  d.saveError.value = failure.message;
  if (NOT_THE_ONE_KEPT.has(failure.code)) d.conflict.value = failure.message;
}

/** Nothing is left unsaved after a save that failed, as when the file it refused is taken off: the draft shown is the
 *  one the Hub keeps, and why that save failed is no longer said. */
export function nothingLeftUnsaved(d: Draft): void {
  if (d.state.value !== 'failed' || d.conflict.value) return;
  if (d.error.value === d.saveError.value) d.error.value = '';
  d.saveError.value = '';
  d.state.value = d.base.value ? 'saved' : undefined;
}

/** The files the Hub keeps now that the person still wants: those taken off during the save stay off (the next save
 *  takes them off the Hub), and a file picked then taken off during the save as well. */
function stillWanted(d: Draft, out: DraftOut, sent: Sent): DraftOut['attachments'] {
  const here = new Set(d.file.kept.value.map((one) => one.id));
  const isNew = (one: DraftOut['attachments'][number]) => !sent.kept.includes(one.id);
  const added = out.attachments.filter((one) => isNew(one) && !one.forwarded);
  return out.attachments.filter((one) => {
    // The files of the email a forward forwards come with its first save: they stay until the person takes them off.
    if (one.forwarded && isNew(one)) return true;
    const at = added.indexOf(one);
    return at < 0 ? here.has(one.id) : d.file.added.value.includes(sent.picked[at]);
  });
}

/** What a save that asked whom it goes to answered: shown, and kept as saved. */
function readdressed(form: DraftForm, out: DraftOut): DraftForm {
  const now = formOf(out);
  return { ...form, to: now.to, cc: now.cc, bcc: now.bcc };
}

/** What a save answered: the draft as the Hub keeps it, and what the person changed meanwhile, still to keep. */
function afterSave(d: Draft, out: DraftOut, sent: Sent): void {
  if (sent.asked) {
    // Only what it asked is done: one asked while it was on its way goes with the next save.
    if (d.ask.value === sent.asked) d.ask.value = null;
    d.form.value = readdressed(d.form.value, out);
    sent.form = readdressed(sent.form, out);
  }
  d.base.value = out;
  d.key.value = out.send_key;
  d.file.kept.value = stillWanted(d, out, sent);
  d.file.added.value = d.file.added.value.filter((one) => !sent.picked.includes(one));
  const account = 'conversationId' in d.target ? '' : out.account_id;
  d.snapshot.value = { form: sent.form, kept: out.attachments.map((one) => one.id).join(), account };
  d.state.value = 'saved';
  d.savedAt.value = out.saved_at;
  d.conflict.value = d.saveError.value = d.error.value = '';
  d.onSaved?.(out);
}

/** Files over the limit are refused here, as the Hub refuses them: in base64 they would pass what the save's route
 *  reads, and the Hub would say how much a request may weigh instead of how much the attachments may. */
function tooHeavy(d: Draft): ApiError {
  const message = d.t('email_inbox.composer.tooHeavy', { mb: MAX_ATTACHMENTS / (1024 * 1024) });
  return new ApiError(422, 'invalid_payload', message);
}

/** Everything written was taken away: the draft kept is thrown away and nothing new is kept. A draft the Hub did not
 *  throw away is still the one kept: emptied here, it is unsaved, and the next change tries again. */
async function dropBlank(d: Draft): Promise<boolean> {
  const was = d.base.value;
  const before = { snapshot: d.snapshot.value, savedAt: d.savedAt.value };
  d.snapshot.value = keptNow(d);
  d.base.value = null;
  d.state.value = undefined;
  d.savedAt.value = null;
  if (!was) return true;
  try {
    await d.client.api.call('email_inbox.draft.discard', { id: was.id });
    d.key.value = crypto.randomUUID();
    return true;
  } catch (failure) {
    d.base.value = was;
    d.snapshot.value = before.snapshot;
    d.savedAt.value = before.savedAt;
    refused(d, failure as ApiError);
    return false;
  }
}

/** What a save says of the form: the addresses it may not show stay as they are while none is written. */
function savedFields(d: Draft) {
  const fields = saveFields(d.form.value);
  if (!d.hidden.value) return fields;
  const keptIfNone = (list: DraftForm['to']) => (list.length ? list : null);
  return { ...fields, to: keptIfNone(fields.to), cc: keptIfNone(fields.cc), bcc: keptIfNone(fields.bcc) };
}

const whereOf = (target: DraftTarget) =>
  'conversationId' in target ? { conversation_id: target.conversationId } : { account_id: accountOf(target) };

/** Keep what is written; whether nothing is left unsaved. */
export async function keep(d: Draft): Promise<boolean> {
  if (!d.dirty.value || d.locked.value) return !d.dirty.value;
  const asked = d.ask.value;
  if (!asked && blank(d.form.value, d.start.value, d.file.count.value)) return dropBlank(d);
  if (d.file.tooHeavy.value) {
    refused(d, tooHeavy(d), asked);
    return false;
  }
  const kept = keptIds(d).split(',').filter(Boolean);
  const sent: Sent = { form: formOf(d.form.value), asked, picked: d.file.added.value, kept };
  d.state.value = 'saving';
  try {
    const out = await d.client.api.call('email_inbox.draft.save', {
      send_key: d.key.value,
      ...whereOf(d.target),
      ...savedFields(d),
      ...asked,
      kept_files: [...sent.kept],
      attachments: await d.file.payload(sent.picked),
      version: d.base.value?.version ?? 0,
    });
    afterSave(d, out, sent);
    return !d.dirty.value;
  } catch (failure) {
    refused(d, failure as ApiError, asked);
    return false;
  }
}
