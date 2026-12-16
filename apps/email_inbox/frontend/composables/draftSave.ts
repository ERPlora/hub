// Keeping a draft in the Hub, from the version it starts from: what a save sends, what its answer leaves (the files
// taken off or picked while it was on its way stay as the person left them), a refusal said, and a draft emptied of
// everything thrown away instead of kept.
import type { ApiError } from '@erplora/ui/sdk';

import { blank, type DraftForm, formOf, saveFields } from '../lib/draftForm';
import type { DraftOut } from '../operations/drafts';
import { accountOf, type Draft, type DraftTarget, keptIds, keptNow } from './draftState';

/** Refusals of a save that mean the draft here is not the one kept: said, with «Load the latest». */
const NOT_THE_ONE_KEPT = new Set(['email_inbox.draft_changed', 'email_inbox.draft_not_yours', 'email_inbox.draft_gone']);

interface Sent {
  form: DraftForm;
  picked: readonly File[];
  /** The ids of the files the save said stay. */
  kept: readonly string[];
}

export function refused(d: Draft, failure: ApiError): void {
  d.state.value = 'failed';
  d.saveError.value = failure.message;
  if (NOT_THE_ONE_KEPT.has(failure.code)) d.conflict.value = failure.message;
}

/** The files the Hub keeps now that the person still wants: those taken off during the save stay off (the next save
 *  takes them off the Hub), and a file picked then taken off during the save as well. */
function stillWanted(d: Draft, out: DraftOut, sent: Sent): DraftOut['attachments'] {
  const here = new Set(d.file.kept.value.map((one) => one.id));
  const added = out.attachments.filter((one) => !sent.kept.includes(one.id));
  return out.attachments.filter((one) => {
    const at = added.indexOf(one);
    return at < 0 ? here.has(one.id) : d.file.added.value.includes(sent.picked[at]);
  });
}

/** What a save answered: the draft as the Hub keeps it, and what the person changed meanwhile, still to keep. */
function afterSave(d: Draft, out: DraftOut, sent: Sent): void {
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

/** Everything written was taken away: the draft kept is thrown away and nothing new is kept. */
async function dropBlank(d: Draft): Promise<boolean> {
  const was = d.base.value;
  d.snapshot.value = keptNow(d);
  d.base.value = null;
  d.state.value = undefined;
  d.savedAt.value = null;
  if (!was) return true;
  try {
    await d.client.api.call('email_inbox.draft.discard', { id: was.id });
    d.key.value = crypto.randomUUID();
  } catch (failure) {
    refused(d, failure as ApiError);
  }
  return true;
}

/** What a save says of the form: the addresses it may not show stay as they are while none is written. */
function savedFields(d: Draft) {
  const fields = saveFields(d.form.value);
  if (!d.hidden.value) return fields;
  return { ...fields, to: fields.to.length ? fields.to : null, cc: fields.cc.length ? fields.cc : null };
}

const whereOf = (target: DraftTarget) =>
  'conversationId' in target ? { conversation_id: target.conversationId } : { account_id: accountOf(target) };

/** Keep what is written; whether nothing is left unsaved. */
export async function keep(d: Draft): Promise<boolean> {
  if (!d.dirty.value || d.locked.value) return !d.dirty.value;
  if (blank(d.form.value, d.start.value, d.file.count.value)) return dropBlank(d);
  const sent: Sent = { form: formOf(d.form.value), picked: d.file.added.value, kept: keptIds(d).split(',').filter(Boolean) };
  d.state.value = 'saving';
  try {
    const out = await d.client.api.call('email_inbox.draft.save', {
      send_key: d.key.value,
      ...whereOf(d.target),
      ...savedFields(d),
      kept_files: [...sent.kept],
      attachments: await d.file.payload(sent.picked),
      version: d.base.value?.version ?? 0,
    });
    afterSave(d, out, sent);
    return !d.dirty.value;
  } catch (failure) {
    refused(d, failure as ApiError);
    return false;
  }
}
