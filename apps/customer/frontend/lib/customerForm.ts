// The card's form, one shape for «Add» (CUSTOMER-F01) and «Edit» (F04): the product's split of its fields (name,
// phone, email, tax id and company in sight; the rest behind «More details»), the card as «Edit» opens it and what «Save»
// sends (only what changed). What each field is, how it is typed and every rule on it is its operation's model's.
import type { OperationFieldValue } from '@erplora/ui/components';

import type { CustomerDetailOut, CustomerPatchIn } from '../operations/cards';
import type { CustomerSource, CustomerStage } from '../operations/fields';

/** The data of the card its form edits. */
export type CustomerField =
  | 'name'
  | 'email'
  | 'phone'
  | 'tax_id'
  | 'company_name'
  | 'address'
  | 'city'
  | 'postal_code'
  | 'country'
  | 'birthday'
  | 'anniversary'
  | 'source'
  | 'lifecycle_stage'
  | 'preferred_channel'
  | 'notes'
  | 'is_active';

/** What the form holds of the card, by datum: texts as typed, dates as `YYYY-MM-DD`, `--MM-DD` or `''`. */
export type CustomerFields = Record<string, OperationFieldValue | undefined>;

/** In sight in «Add»: identity and the tax id (the market's split). */
export const ESSENTIAL_FIELDS: readonly CustomerField[] = ['name', 'phone', 'email', 'tax_id', 'company_name'];

/** Behind «More details» in «Add»; right after the essentials in «Edit». */
export const MORE_FIELDS: readonly CustomerField[] = [
  'address',
  'city',
  'postal_code',
  'country',
  'birthday',
  'anniversary',
  'source',
  'lifecycle_stage',
  'preferred_channel',
  'notes',
];

export const STAGES: readonly CustomerStage[] = [
  'lead',
  'prospect',
  'first_purchase',
  'active',
  'at_risk',
  'dormant',
  'churned',
  'vip',
];

/** The sources a person picks; `import` is written by the import only. */
export const PICKABLE_SOURCES: readonly CustomerSource[] = ['walk_in', 'phone', 'whatsapp', 'email', 'website', 'social', 'referral', 'other'];

const DATE_FIELDS = new Set<string>(['birthday', 'anniversary']);
/** The contact a card comes without (`null`) to whoever does not see the customers' contact details. */
const CONTACT: readonly CustomerField[] = ['email', 'phone'];

/** The form of a saved card. */
export function fieldsFromDetail(detail: CustomerDetailOut): CustomerFields {
  return {
    name: detail.name,
    email: detail.email ?? '',
    phone: detail.phone ?? '',
    tax_id: detail.tax_id,
    company_name: detail.company_name,
    address: detail.address,
    city: detail.city,
    postal_code: detail.postal_code,
    country: detail.country,
    birthday: detail.birthday ?? '',
    anniversary: detail.anniversary ?? '',
    source: detail.source,
    lifecycle_stage: detail.lifecycle_stage,
    preferred_channel: detail.preferred_channel,
    notes: detail.notes,
    is_active: detail.is_active,
  };
}

/** The contact the card came without: not in its form, so it stays as it is. */
export const unseenFields = (detail: CustomerDetailOut): CustomerField[] => CONTACT.filter((field) => detail[field as 'email' | 'phone'] === null);

/** What «Save» sends: the fields that changed (an emptied date as `null`, which clears it). */
export function patchInput(original: CustomerFields, form: CustomerFields): Partial<CustomerPatchIn> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(form)) {
    if (form[key] === original[key]) continue;
    out[key] = DATE_FIELDS.has(key) ? form[key] || null : form[key];
  }
  return out as Partial<CustomerPatchIn>;
}
