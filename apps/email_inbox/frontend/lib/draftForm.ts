// What a draft holds as the composer edits it: To, Cc, Bcc, the subject and the text (its files go apart, as the server
// keeps them or as the person picked them).
import type { DraftOut, RecipientOut } from '../../../../frontend/generated/operation-types/email_inbox';

export interface DraftForm {
  to: RecipientOut[];
  cc: RecipientOut[];
  bcc: RecipientOut[];
  subject: string;
  text: string;
}

/** A new draft: a reply already goes to whom its conversation says; a new email, to nobody yet. */
export function startingForm(to: readonly RecipientOut[]): DraftForm {
  return { to: to.map((one) => ({ ...one })), cc: [], bcc: [], subject: '', text: '' };
}

/** The fields of a draft the server keeps (or of a form), as copies the composer may change; addresses it may not
 *  show, none. */
export function formOf(draft: DraftForm | DraftOut): DraftForm {
  return {
    to: (draft.to ?? []).map((one) => ({ ...one })),
    cc: (draft.cc ?? []).map((one) => ({ ...one })),
    bcc: (draft.bcc ?? []).map((one) => ({ ...one })),
    subject: draft.subject,
    text: draft.text,
  };
}

const sameList = (a: readonly RecipientOut[], b: readonly RecipientOut[]) =>
  a.length === b.length && a.every((one, at) => one.address === b[at].address && one.name === b[at].name);

export function sameForm(a: DraftForm, b: DraftForm): boolean {
  return a.subject === b.subject && a.text === b.text && sameList(a.to, b.to) && sameList(a.cc, b.cc) && sameList(a.bcc, b.bcc);
}

/** Nothing written beyond what it started with, and no file: there is no draft to keep. */
export function blank(form: DraftForm, start: DraftForm, files: number): boolean {
  return files === 0 && form.text.trim() === '' && sameForm({ ...form, text: '' }, start);
}

const filled = (list: readonly RecipientOut[]) =>
  list.map((one) => ({ address: one.address.trim(), name: one.name.trim() })).filter((one) => one.address !== '');

/** What a save sends of the form. */
export function saveFields(form: DraftForm): DraftForm {
  return { to: filled(form.to), cc: filled(form.cc), bcc: filled(form.bcc), subject: form.subject.trim(), text: form.text };
}

/** The addresses of each line a send refused. */
export type Refused = Record<'to' | 'cc' | 'bcc', string[]>;

export const noneRefused = (): Refused => ({ to: [], cc: [], bcc: [] });

/** The addresses of ``form`` a send refused, each named by its line and place («bcc.1»). */
export function refusedIn(fields: Readonly<Record<string, string>> | undefined, form: DraftForm): Refused {
  const refused = noneRefused();
  for (const key of Object.keys(fields ?? {})) {
    const [line, at] = key.split('.');
    const address = Object.hasOwn(refused, line) ? form[line as keyof Refused][Number(at)]?.address : undefined;
    if (address) refused[line as keyof Refused].push(address);
  }
  return refused;
}
