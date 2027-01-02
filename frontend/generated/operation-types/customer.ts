// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BaseCustomFieldValueIn {
  /** The field's id. */
  field_id: string;
  /** The value as text: a number, a date YYYY-MM-DD, true/false, one of a select's options, or empty to clear it. */
  value: string;
}

export interface BaseCustomFieldValueOut {
  /** The field's id. */
  field_id: string;
  /** The field's name. */
  name: string;
  /** The field's type. */
  field_type: 'text' | 'number' | 'date' | 'boolean' | 'select' | 'textarea';
  /** The choices of a select field. */
  options: string[];
  /** Whether the field is required. */
  is_required: boolean;
  /** The field's place on the record. */
  sort_order: number;
  /** The record's value; empty when unset. */
  value: string;
}

export interface ActivityIn {
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** The caller's key for the entry, e.g. appointment.visit. */
  kind: string;
  /** The entry's title, in the caller's words. */
  title: string;
  /** Details of the entry. Never for allergies, sensitivity tests or other health data: those go only in the health and allergies block of the customer's card in Customers (/customer/customers), with the customer's own explicit permission, which only that screen records. No tool of yours writes that block: tell the person to do it there. An allergy to mark on a dish someone will eat is not kept on the card: it goes on that dish's line, with a tool you find by searching for it. */
  text?: string;
  /** Data of the caller's own about the entry. */
  data?: Record<string, unknown>;
  /** The id of what the entry is about in the calling app. */
  related_id?: string;
  /** The type of what the entry is about, e.g. appointment. */
  related_type?: string;
}

export interface ActivityListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** Text to look for in the entries. */
  search?: string | null;
}

export interface ActivityRow {
  /** The entry's id. */
  id: string;
  /** The customer's id. */
  customer_id: string;
  /** The entry's kind: one of this app's, or the key another app wrote, which no screen shows (the activity says that entry by its title). */
  kind: 'note_added' | 'purchase_recorded' | 'purchase_voided' | 'purchase_refunded' | 'consent_granted' | 'consent_withdrawn' | 'merged' | 'erased' | 'health_consent_granted' | 'health_consent_withdrawn' | 'health_updated' | string;
  /** Its title, when the writer gave one. */
  title: string;
  /** The note, the words shown or the reason. */
  text: string;
  /** Its data: amounts, channel, the merged card… */
  data: Record<string, unknown>;
  /** The decimals of the currency its data carries, as the server counts them (2 in EUR, 0 in JPY); empty when it carries none. */
  currency_decimals: number | null;
  /** The id of what it is about. */
  related_id: string;
  /** The type of what it is about. */
  related_type: string;
  /** Who did it: a person's name, an API key's or the platform's own mark. */
  actor: string;
  /** No person did it (actor): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** When. */
  created_at: string;
}

export interface ByPhoneIn {
  /** The number as it was typed or as WhatsApp gives it (digits without +). */
  phone?: string | null;
}

export interface ConsentGrantIn {
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** The channel: email, sms, whatsapp, phone or postal. */
  channel: 'email' | 'sms' | 'whatsapp' | 'phone' | 'postal';
  /** What the consent is for; marketing by default. */
  purpose?: string;
  /** Where it was given: counter, web_form, phone, email, import or receipt. */
  source?: 'counter' | 'web_form' | 'phone' | 'email' | 'import' | 'receipt';
  /** An outside reference that backs it (a signed form, a ticket). */
  evidence?: string;
  /** When the customer said it, if not now. */
  occurred_at?: string | null;
}

export interface ConsentHistoryIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** Text to look for in the facts. */
  search?: string | null;
}

export interface ConsentRow {
  /** The fact's id. */
  id: string;
  /** The customer's id. */
  customer_id: string;
  /** What it is for. */
  purpose: string;
  /** The channel; empty for a permission that is not about reaching the person (health data). */
  channel: 'email' | 'sms' | 'whatsapp' | 'phone' | 'postal' | '';
  /** What was decided. */
  state: 'granted' | 'withdrawn';
  /** The address it was decided for. */
  contact_point: string | null;
  /** Where it was decided. */
  source: 'counter' | 'web_form' | 'phone' | 'email' | 'import' | 'receipt';
  /** The exact words shown. */
  notice_text: string;
  /** Their version. */
  notice_version: string;
  /** The outside reference that backs it. */
  evidence: string;
  /** Why it was withdrawn, if said. */
  reason: string;
  /** Who wrote it down. */
  recorded_by: string;
  /** No person did it (recorded_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** When the customer said it. */
  occurred_at: string;
  /** When it was written down. */
  created_at: string;
}

export interface ConsentStateIn {
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
}

export interface ConsentStateOut {
  /** The customer's id. */
  customer_id: string;
  /** The last decision per purpose and channel. */
  rows: ConsentStateRow[];
}

export interface ConsentStateRow {
  /** What the consent is for. */
  purpose: string;
  /** The channel; empty for a permission that is not about reaching the person (health data). */
  channel: 'email' | 'sms' | 'whatsapp' | 'phone' | 'postal' | '';
  /** The last decision: granted or withdrawn. */
  state: 'granted' | 'withdrawn';
  /** The address it was given or withdrawn for. */
  contact_point: string | null;
  /** Where it was decided. */
  source: 'counter' | 'web_form' | 'phone' | 'email' | 'import' | 'receipt';
  /** The version of the words shown. */
  notice_version: string;
  /** When the customer said it. */
  occurred_at: string;
  /** Who wrote it down. */
  recorded_by: string;
  /** No person did it (recorded_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** The outside reference that backs it. */
  evidence: string;
}

export interface ConsentWithdrawIn {
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** The channel: email, sms, whatsapp, phone or postal. */
  channel: 'email' | 'sms' | 'whatsapp' | 'phone' | 'postal';
  /** What the consent was for; marketing by default. */
  purpose?: string;
  /** Where it was withdrawn: counter, web_form, phone, email, import or receipt. */
  source?: 'counter' | 'web_form' | 'phone' | 'email' | 'import' | 'receipt';
  /** Why, if the customer said; never required. */
  reason?: string;
  /** An outside reference that backs it. */
  evidence?: string;
  /** When the customer said it, if not now. */
  occurred_at?: string | null;
}

export interface CustomerCreateIn {
  /** The customer's name: the only thing required. */
  name: string;
  /** Their email. */
  email?: string;
  /** Their phone as typed; it is saved in international format (+34600111222), a number without prefix being read in the business's country. */
  phone?: string;
  /** Their tax id (NIF/CIF). */
  tax_id?: string;
  /** Their company. */
  company_name?: string;
  /** Street and number. */
  address?: string;
  /** City. */
  city?: string;
  /** Postal code. */
  postal_code?: string;
  /** Country, as its ISO 3166 two-letter code (ES, FR). */
  country?: string;
  /** The address (URL) of their picture. */
  avatar?: string;
  /** Their birthday: YYYY-MM-DD, or --MM-DD when the year is not known (--03-14 is the 14th of March). */
  birthday?: string | null;
  /** An anniversary worth remembering: YYYY-MM-DD, or --MM-DD when the year is not known (--03-14 is the 14th of March). */
  anniversary?: string | null;
  /** Where the customer came from: walk_in, website, phone, referral, social, whatsapp, email, import or other. */
  source?: 'walk_in' | 'website' | 'phone' | 'referral' | 'social' | 'whatsapp' | 'email' | 'import' | 'other';
  /** The customer's stage: lead, prospect, first_purchase, active, at_risk, dormant, churned or vip. */
  lifecycle_stage?: 'lead' | 'prospect' | 'first_purchase' | 'active' | 'at_risk' | 'dormant' | 'churned' | 'vip';
  /** The channel they prefer to be contacted by: none, email, sms, whatsapp or phone. */
  preferred_channel?: 'none' | 'email' | 'sms' | 'whatsapp' | 'phone';
  /** Internal notes about the customer. Never for allergies, sensitivity tests or other health data: those go only in the health and allergies block of the customer's card in Customers (/customer/customers), with the customer's own explicit permission, which only that screen records. No tool of yours writes that block: tell the person to do it there. An allergy to mark on a dish someone will eat is not kept on the card: it goes on that dish's line, with a tool you find by searching for it. */
  notes?: string;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
}

export interface CustomerDetailOut {
  /** The customer's id. */
  id: string;
  /** Name. */
  name: string;
  /** Email. */
  email: string | null;
  /** Phone, in international format. */
  phone: string | null;
  /** Tax id. */
  tax_id: string;
  /** Company. */
  company_name: string;
  /** City. */
  city: string;
  /** The customer's stage: lead, prospect, first_purchase, active, at_risk, dormant, churned or vip. */
  lifecycle_stage: 'lead' | 'prospect' | 'first_purchase' | 'active' | 'at_risk' | 'dormant' | 'churned' | 'vip';
  /** Where the customer came from: walk_in, website, phone, referral, social, whatsapp, email, import or other. */
  source: 'walk_in' | 'website' | 'phone' | 'referral' | 'social' | 'whatsapp' | 'email' | 'import' | 'other';
  /** Whether the customer counts as active. */
  is_active: boolean;
  /** How many purchases they made. */
  total_purchases: number;
  /** How much they spent, in cents. */
  total_spent: number;
  /** When they last bought. */
  last_purchase_at: string | null;
  /** Street and number. */
  address: string;
  /** Postal code. */
  postal_code: string;
  /** Country, ISO 3166 two-letter code. */
  country: string;
  /** The address (URL) of their picture. */
  avatar: string;
  /** Birthday: YYYY-MM-DD, or --MM-DD when the year is not known (--03-14 is the 14th of March). Null when unknown. */
  birthday: string | null;
  /** Anniversary: YYYY-MM-DD, or --MM-DD when the year is not known (--03-14 is the 14th of March). Null when unknown. */
  anniversary: string | null;
  /** The channel they prefer to be contacted by: none, email, sms, whatsapp or phone. */
  preferred_channel: 'none' | 'email' | 'sms' | 'whatsapp' | 'phone';
  /** Internal notes. */
  notes: string;
  /** When the card was created. */
  created_at: string;
  /** When the card last changed. */
  updated_at: string;
  /** The ids of its groups. */
  group_ids: string[];
  /** The ids of its tags. */
  tag_ids: string[];
  /** The active custom fields with its values. */
  custom_fields: BaseCustomFieldValueOut[];
  /** Its consent: the last decision per purpose and channel. */
  consent: ConsentStateRow[];
  /** Whether some channel has marketing consent granted now. */
  marketing_consent: boolean;
  /** When the latest marketing consent in force was given. */
  consent_date: string | null;
  /** The words read out to the customer before a marketing consent is given, in the reader's language: a new consent stores them as its proof. */
  consent_notice: string;
}

export interface CustomerExportIn {
  /** Only records with these values in the custom fields that are a choice or a yes or no, each as <field id>:<value> (an option, true or false); the ids are in base.record_field.list. */
  field_filters?: string[];
  /** Text to look for in the name, tax id and company, and the email and phone for whoever sees the customers' contact details, and in the text custom fields, ignoring case and accents; a phone is found however it is typed. */
  search?: string | null;
  /** Only customers whose name contains this. */
  name?: string | null;
  /** Only customers whose email contains this. */
  email?: string | null;
  /** Only customers whose phone contains these digits. */
  phone?: string | null;
  /** Only customers whose tax id contains this. */
  tax_id?: string | null;
  /** Only customers whose company contains this. */
  company_name?: string | null;
  /** Only customers at this stage. The customer's stage: lead, prospect, first_purchase, active, at_risk, dormant, churned or vip. */
  lifecycle_stage?: 'lead' | 'prospect' | 'first_purchase' | 'active' | 'at_risk' | 'dormant' | 'churned' | 'vip' | null;
  /** Only customers from this source. Where the customer came from: walk_in, website, phone, referral, social, whatsapp, email, import or other. */
  source?: 'walk_in' | 'website' | 'phone' | 'referral' | 'social' | 'whatsapp' | 'email' | 'import' | 'other' | null;
  /** Only active (true) or inactive (false) customers. */
  is_active?: boolean | null;
  /** Only customers with at least this many purchases. */
  purchases_min?: number | null;
  /** Only customers with at most this many purchases. */
  purchases_max?: number | null;
  /** Only customers who spent at least this, in cents. */
  spent_min?: number | null;
  /** Only customers who spent at most this, in cents. */
  spent_max?: number | null;
  /** Only customers whose last purchase was on or after this day. */
  last_purchase_from?: string | null;
  /** Only customers whose last purchase was on or before this day. */
  last_purchase_to?: string | null;
  /** Only customers whose birthday falls on this day: its month and day, whatever the year (a birthday kept without its year too). For today's birthdays, today in the business's time zone. */
  birthday_on?: string | null;
  /** The column to order by; the id breaks ties. */
  sort?: 'name' | 'tax_id' | 'company_name' | 'lifecycle_stage' | 'source' | 'is_active' | 'total_purchases' | 'total_spent' | 'last_purchase_at' | 'created_at';
  /** Order from the highest to the lowest (Z to A). */
  descending?: boolean;
}

export interface CustomerListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Only records with these values in the custom fields that are a choice or a yes or no, each as <field id>:<value> (an option, true or false); the ids are in base.record_field.list. */
  field_filters?: string[];
  /** Text to look for in the name, tax id and company, and the email and phone for whoever sees the customers' contact details, and in the text custom fields, ignoring case and accents; a phone is found however it is typed. */
  search?: string | null;
  /** Only customers whose name contains this. */
  name?: string | null;
  /** Only customers whose email contains this. */
  email?: string | null;
  /** Only customers whose phone contains these digits. */
  phone?: string | null;
  /** Only customers whose tax id contains this. */
  tax_id?: string | null;
  /** Only customers whose company contains this. */
  company_name?: string | null;
  /** Only customers at this stage. The customer's stage: lead, prospect, first_purchase, active, at_risk, dormant, churned or vip. */
  lifecycle_stage?: 'lead' | 'prospect' | 'first_purchase' | 'active' | 'at_risk' | 'dormant' | 'churned' | 'vip' | null;
  /** Only customers from this source. Where the customer came from: walk_in, website, phone, referral, social, whatsapp, email, import or other. */
  source?: 'walk_in' | 'website' | 'phone' | 'referral' | 'social' | 'whatsapp' | 'email' | 'import' | 'other' | null;
  /** Only active (true) or inactive (false) customers. */
  is_active?: boolean | null;
  /** Only customers with at least this many purchases. */
  purchases_min?: number | null;
  /** Only customers with at most this many purchases. */
  purchases_max?: number | null;
  /** Only customers who spent at least this, in cents. */
  spent_min?: number | null;
  /** Only customers who spent at most this, in cents. */
  spent_max?: number | null;
  /** Only customers whose last purchase was on or after this day. */
  last_purchase_from?: string | null;
  /** Only customers whose last purchase was on or before this day. */
  last_purchase_to?: string | null;
  /** Only customers whose birthday falls on this day: its month and day, whatever the year (a birthday kept without its year too). For today's birthdays, today in the business's time zone. */
  birthday_on?: string | null;
  /** The column to order by; the id breaks ties. */
  sort?: 'name' | 'tax_id' | 'company_name' | 'lifecycle_stage' | 'source' | 'is_active' | 'total_purchases' | 'total_spent' | 'last_purchase_at' | 'created_at';
  /** Order from the highest to the lowest (Z to A). */
  descending?: boolean;
}

/** A card as the list shows it, with its custom fields for the download. */
export interface CustomerListRow {
  /** The customer's id. */
  id: string;
  /** Name. */
  name: string;
  /** Email. */
  email: string | null;
  /** Phone, in international format. */
  phone: string | null;
  /** Tax id. */
  tax_id: string;
  /** Company. */
  company_name: string;
  /** City. */
  city: string;
  /** The customer's stage: lead, prospect, first_purchase, active, at_risk, dormant, churned or vip. */
  lifecycle_stage: 'lead' | 'prospect' | 'first_purchase' | 'active' | 'at_risk' | 'dormant' | 'churned' | 'vip';
  /** Where the customer came from: walk_in, website, phone, referral, social, whatsapp, email, import or other. */
  source: 'walk_in' | 'website' | 'phone' | 'referral' | 'social' | 'whatsapp' | 'email' | 'import' | 'other';
  /** Whether the customer counts as active. */
  is_active: boolean;
  /** How many purchases they made. */
  total_purchases: number;
  /** How much they spent, in cents. */
  total_spent: number;
  /** When they last bought. */
  last_purchase_at: string | null;
  /** Its value in each active custom field that has one, by the field's id. */
  field_values: Record<string, string>;
}

/** Only the fields sent change; ``null`` leaves a field as it is (and clears a date). */
export interface CustomerPatchIn {
  /** The customer's id. */
  id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** The new name. */
  name?: string | null;
  /** The new email; empty clears it. */
  email?: string | null;
  /** The new phone as typed; empty clears it. */
  phone?: string | null;
  /** The new tax id. */
  tax_id?: string | null;
  /** The new company. */
  company_name?: string | null;
  /** The new street and number. */
  address?: string | null;
  /** The new city. */
  city?: string | null;
  /** The new postal code. */
  postal_code?: string | null;
  /** The new country, as its ISO 3166 two-letter code. */
  country?: string | null;
  /** The new address (URL) of their picture. */
  avatar?: string | null;
  /** The new birthday: YYYY-MM-DD, or --MM-DD when the year is not known (--03-14 is the 14th of March). Null or empty clears it. */
  birthday?: string | null;
  /** The new anniversary: YYYY-MM-DD, or --MM-DD when the year is not known (--03-14 is the 14th of March). Null or empty clears it. */
  anniversary?: string | null;
  /** Where the customer came from: walk_in, website, phone, referral, social, whatsapp, email, import or other. */
  source?: 'walk_in' | 'website' | 'phone' | 'referral' | 'social' | 'whatsapp' | 'email' | 'import' | 'other' | null;
  /** The customer's stage: lead, prospect, first_purchase, active, at_risk, dormant, churned or vip. */
  lifecycle_stage?: 'lead' | 'prospect' | 'first_purchase' | 'active' | 'at_risk' | 'dormant' | 'churned' | 'vip' | null;
  /** The channel they prefer to be contacted by: none, email, sms, whatsapp or phone. */
  preferred_channel?: 'none' | 'email' | 'sms' | 'whatsapp' | 'phone' | null;
  /** The new internal notes. Never for allergies, sensitivity tests or other health data: those go only in the health and allergies block of the customer's card in Customers (/customer/customers), with the customer's own explicit permission, which only that screen records. No tool of yours writes that block: tell the person to do it there. An allergy to mark on a dish someone will eat is not kept on the card: it goes on that dish's line, with a tool you find by searching for it. */
  notes?: string | null;
  /** Whether the customer counts as active. */
  is_active?: boolean | null;
  /** The custom fields' values. When sent, every required field must end up with a value. Never for allergies, sensitivity tests or other health data: those go only in the health and allergies block of the customer's card in Customers (/customer/customers), with the customer's own explicit permission, which only that screen records. No tool of yours writes that block: tell the person to do it there. An allergy to mark on a dish someone will eat is not kept on the card: it goes on that dish's line, with a tool you find by searching for it. */
  field_values?: BaseCustomFieldValueIn[] | null;
}

/** A card by its ``id`` or by its name (or a part of it), phone or email (``customer``); the id wins. */
export interface CustomerRefIn {
  /** The customer's id. */
  id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
}

export interface CustomerStatsOut {
  /** How many customers there are. */
  total: number;
  /** How many of them are active. */
  active: number;
  /** How many are at the vip stage. */
  vip: number;
  /** What they spent altogether, in cents; empty without the business totals. */
  total_revenue: number | null;
}

export interface DeletedOut {
  /** The id of what was deleted. */
  id: string;
}

export interface DivergenceRow {
  /** The customer's id. */
  id: string;
  /** Name. */
  name: string;
  /** Purchases on the card. */
  total_purchases: number;
  /** Spent on the card, in cents. */
  total_spent: number;
  /** Paid purchases in its history. */
  ledger_purchases: number;
  /** Paid amount in its history, in cents. */
  ledger_spent: number;
}

export interface DivergencesIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Text to look for in the customers' names. */
  search?: string | null;
}

export interface EraseIn {
  /** The customer's id. */
  id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** Why the data is erased; kept in the audit entry. */
  reason?: string;
}

export interface ErasedOut {
  /** The id of the customer whose personal data was erased. */
  id: string;
}

export interface ExportOut {
  /** The file's name. */
  filename: string;
  /** The file's type. */
  content_type: string;
  /** How many customers it holds. */
  rows: number;
  /** The file's contents, CSV with a header row. */
  csv: string;
}

export interface GroupIn {
  /** The group's name, unique among the active groups. */
  name: string;
  /** What the group is for. */
  description?: string;
  /** The group's color, a name of the theme (primary). */
  color?: string;
  /** Its place in the lists, lowest first. */
  sort_order?: number;
}

export interface GroupListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Text to look for in the name and description. */
  search?: string | null;
  /** Only active (true) or inactive (false) groups. */
  is_active?: boolean | null;
  /** Only groups of this color. */
  color?: string | null;
  /** Only groups with at least this many customers. */
  customers_min?: number | null;
  /** Only groups with at most this many customers. */
  customers_max?: number | null;
  /** The column to order by; the id breaks ties. */
  sort?: 'name' | 'description' | 'color' | 'sort_order' | 'is_active' | 'customer_count';
  /** Order from the highest to the lowest (Z to A). */
  descending?: boolean;
}

export interface GroupPatchIn {
  /** The group's id. */
  id?: string | null;
  /** The group's current name, when the id is not known. */
  group?: string | null;
  /** The new name. */
  name?: string | null;
  /** The new description. */
  description?: string | null;
  /** The new color. */
  color?: string | null;
  /** The new place in the lists. */
  sort_order?: number | null;
  /** Whether the group is offered on the cards. */
  is_active?: boolean | null;
}

export interface GroupRefIn {
  /** The group's id. */
  id?: string | null;
  /** The group's current name, when the id is not known. */
  group?: string | null;
}

export interface GroupRow {
  /** The group's id. */
  id: string;
  /** Name. */
  name: string;
  /** Description. */
  description: string;
  /** Color. */
  color: string;
  /** Place in the lists. */
  sort_order: number;
  /** Whether it is offered on the cards. */
  is_active: boolean;
  /** How many customers are in it. */
  customer_count: number;
}

export interface HealthDetailIn {
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
}

export interface HealthGrantIn {
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** The exact words read to the customer, stored as proof. */
  notice_text: string;
  /** The version of those words. */
  notice_version?: string;
  /** Where it was given: counter, web_form, phone, email, import or receipt. */
  source?: 'counter' | 'web_form' | 'phone' | 'email' | 'import' | 'receipt';
  /** An outside reference that backs it (a signed form). */
  evidence?: string;
  /** When the customer said it, if not now. */
  occurred_at?: string | null;
}

export interface HealthIn {
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** Allergies and sensitivities, as the customer tells them. */
  allergies?: string;
  /** The day of the last sensitivity (patch) test. */
  sensitivity_test_on?: string | null;
  /** Its result: negative, positive or empty while unread. */
  sensitivity_test_result?: '' | 'negative' | 'positive';
}

export interface HealthOut {
  /** The customer's id. */
  customer_id: string;
  /** The last decision on the permission to keep health data; none if never asked. */
  consent: 'none' | 'granted' | 'withdrawn';
  /** When that decision was said. */
  consent_at: string | null;
  /** Who wrote it down. */
  consent_by: string;
  /** No person did it (consent_by): the platform (the system, an automation, a recovery). */
  consent_by_platform: boolean;
  /** The exact words the customer said yes to. */
  notice_text: string;
  /** Allergies and sensitivities. */
  allergies: string;
  /** The day of the last sensitivity test. */
  sensitivity_test_on: string | null;
  /** Its result. */
  sensitivity_test_result: '' | 'negative' | 'positive';
  /** When the health data last changed. */
  updated_at: string | null;
  /** Who changed it. */
  updated_by: string;
  /** No person did it (updated_by): the platform (the system, an automation, a recovery). */
  updated_by_platform: boolean;
}

export interface HealthWithdrawIn {
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** Where it was withdrawn: counter, web_form, phone, email, import or receipt. */
  source?: 'counter' | 'web_form' | 'phone' | 'email' | 'import' | 'receipt';
  /** Why, if the customer said; never required. */
  reason?: string;
}

export interface ImportIn {
  /** One to fifty rows of the file. */
  rows: ImportRowIn[];
}

export interface ImportOut {
  /** How many rows became customers. */
  created: number;
  /** How many rows were skipped. */
  skipped: number;
  /** The result of each row. */
  rows: ImportRowOut[];
}

/** One row of a CSV, as text: the service checks each row on its own. */
export interface ImportRowIn {
  /** Name (required on each row). */
  name?: string;
  /** Email. */
  email?: string;
  /** Phone as typed. */
  phone?: string;
  /** Tax id. */
  tax_id?: string;
  /** Company. */
  company_name?: string;
  /** Street and number. */
  address?: string;
  /** City. */
  city?: string;
  /** Postal code. */
  postal_code?: string;
  /** Country, as its two-letter code. */
  country?: string;
  /** Address (URL) of the picture. */
  avatar?: string;
  /** Birthday: YYYY-MM-DD, or --MM-DD when the year is not known (--03-14 is the 14th of March). */
  birthday?: string;
  /** Anniversary: YYYY-MM-DD, or --MM-DD when the year is not known (--03-14 is the 14th of March). */
  anniversary?: string;
  /** Stage; empty is active. The customer's stage: lead, prospect, first_purchase, active, at_risk, dormant, churned or vip. */
  lifecycle_stage?: string;
  /** Source; empty is import. Where the customer came from: walk_in, website, phone, referral, social, whatsapp, email, import or other. */
  source?: string;
  /** The channel they prefer to be contacted by: none, email, sms, whatsapp or phone. */
  preferred_channel?: string;
  /** Internal notes. */
  notes?: string;
}

export interface ImportRowOut {
  /** The row's position in the block sent, from 0. */
  index: number;
  /** The new customer's id; empty when the row was skipped. */
  id: string | null;
  /** The id of the customer the row already is, when it was skipped for that. */
  already: string | null;
  /** Why the row was skipped, per column. */
  errors: Record<string, string>;
  /** What to review on a created row, per column. */
  warnings: Record<string, string>;
}

/** ``id``/``customer`` is the card that stays; ``absorbed_id``/``absorbed`` the duplicate. */
export interface MergeIn {
  /** The id of the card that stays. */
  id?: string | null;
  /** The card that stays: its name (or a part of it), phone or email, when its id is not known. */
  customer?: string | null;
  /** The duplicate's id: it is merged into the card that stays. */
  absorbed_id?: string | null;
  /** The duplicate's name (or a part of it), phone or email, when its id is not known. */
  absorbed?: string | null;
}

export interface NoteIn {
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The note. */
  content: string;
  /** A title of the caller's own; empty: the history titles it by its kind, in the reader's language. */
  title?: string;
  /** The author's name, when it is not the person signed in. */
  author_name?: string;
}

export interface OrderCustomerOut {
  /** The order's id. */
  order_id: string;
  /** Its customer; empty when it has none. */
  customer_id: string | null;
}

export interface OrderIn {
  /** The order's id in the sale app. */
  order_id: string;
}

export interface OrderLinkIn {
  /** The open order's id in the sale app. */
  order_id: string;
  /** The customer's id; without a customer the link is removed. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email. */
  customer?: string | null;
}

export interface OrderListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** A piece of the order's id. */
  search?: string | null;
}

export interface OrderRow {
  /** The order's id. */
  order_id: string;
  /** The customer's id. */
  customer_id: string;
  /** When the customer was put on the order. */
  linked_at: string;
  /** The order as Sales names it: its table, its title or its amount and hour while open, and the number of its sale once charged. Empty when the reader may not read it in Sales or Sales no longer has it. */
  name: string | null;
}

export interface Page_ActivityRow_ {
  /** The rows of this page. */
  rows: ActivityRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** How many rows were skipped. */
  offset: number;
}

export interface Page_ConsentRow_ {
  /** The rows of this page. */
  rows: ConsentRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** How many rows were skipped. */
  offset: number;
}

export interface Page_CustomerListRow_ {
  /** The rows of this page. */
  rows: CustomerListRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** How many rows were skipped. */
  offset: number;
}

export interface Page_DivergenceRow_ {
  /** The rows of this page. */
  rows: DivergenceRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** How many rows were skipped. */
  offset: number;
}

export interface Page_GroupRow_ {
  /** The rows of this page. */
  rows: GroupRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** How many rows were skipped. */
  offset: number;
}

export interface Page_OrderRow_ {
  /** The rows of this page. */
  rows: OrderRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** How many rows were skipped. */
  offset: number;
}

export interface Page_PurchaseRow_ {
  /** The rows of this page. */
  rows: PurchaseRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** How many rows were skipped. */
  offset: number;
}

export interface Page_TagRow_ {
  /** The rows of this page. */
  rows: TagRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** How many rows were skipped. */
  offset: number;
}

export interface PhoneMatch {
  /** The customer's id. */
  id: string;
  /** Name. */
  name: string;
  /** Email. */
  email: string | null;
  /** Phone, in international format. */
  phone: string | null;
}

export interface PhoneMatchOut {
  /** The customers with that number, by name; empty if none. */
  rows: PhoneMatch[];
}

export interface PurchaseListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** The customer's id. */
  customer_id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** A piece of the sale's id. */
  search?: string | null;
  /** Only paid (confirmed), voided or refund lines. */
  status?: 'confirmed' | 'voided' | 'refunded' | null;
  /** Only purchases on or after this day. */
  recorded_from?: string | null;
  /** Only purchases on or before this day. */
  recorded_to?: string | null;
  /** The column to order by; the id breaks ties. */
  sort?: 'recorded_at' | 'amount' | 'status';
  /** Newest (or highest) first. */
  descending?: boolean;
}

export interface PurchaseRow {
  /** The entry's id. */
  id: string;
  /** The customer's id. */
  customer_id: string;
  /** The sale's id; empty for a manual entry. */
  sale_id: string | null;
  /** The amount, in cents; negative on a refund line. */
  amount: number;
  /** The currency. */
  currency: string;
  /** The decimals of its currency as the server counts them (0 in JPY); empty without a currency. */
  currency_decimals: number | null;
  /** Paid (confirmed), voided, or a refund of the sale (refunded). */
  status: 'confirmed' | 'voided' | 'refunded';
  /** When it was paid. */
  recorded_at: string;
  /** When it was voided. */
  voided_at: string | null;
  /** Why it was voided. */
  void_reason: string;
}

export interface SetGroupsIn {
  /** The customer's id. */
  id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** The ids of the groups the customer is in. */
  group_ids?: string[];
  /** The names of the groups the customer is in. */
  groups?: string[];
}

export interface SetTagsIn {
  /** The customer's id. */
  id?: string | null;
  /** The customer's name (or a part of it), phone or email, when the id is not known. */
  customer?: string | null;
  /** The ids of the tags the customer has. */
  tag_ids?: string[];
  /** The names of the tags the customer has. */
  tags?: string[];
}

export interface TagIn {
  /** The tag's name, unique among the active tags. */
  name: string;
  /** The tag's color, a name of the theme (primary). */
  color?: string;
}

export interface TagListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Text to look for in the name. */
  search?: string | null;
  /** Only active (true) or inactive (false) tags. */
  is_active?: boolean | null;
  /** Only tags of this color. */
  color?: string | null;
  /** The column to order by; the id breaks ties. */
  sort?: 'name' | 'color' | 'is_active' | 'customer_count';
  /** Order from the highest to the lowest (Z to A). */
  descending?: boolean;
}

export interface TagPatchIn {
  /** The tag's id. */
  id?: string | null;
  /** The tag's current name, when the id is not known. */
  tag?: string | null;
  /** The new name. */
  name?: string | null;
  /** The new color. */
  color?: string | null;
  /** Whether the tag is offered on the cards. */
  is_active?: boolean | null;
}

export interface TagRefIn {
  /** The tag's id. */
  id?: string | null;
  /** The tag's current name, when the id is not known. */
  tag?: string | null;
}

export interface TagRow {
  /** The tag's id. */
  id: string;
  /** Name. */
  name: string;
  /** Color. */
  color: string;
  /** Whether it is offered on the cards. */
  is_active: boolean;
  /** How many customers have it. */
  customer_count: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Records an entry of another app in a customer's activity history (a visit, a booking), with that app's own key, title and data. What the team writes about the customer is a note: customer.note.add. */
    'customer.activity.add': { input: ActivityIn; output: ActivityRow };
    /** Lists a customer's activity history, newest first: notes, purchases, voids, consent decisions, merges and other apps' entries. */
    'customer.activity.list': { input: ActivityListIn; output: Page_ActivityRow_ };
    /** Records that a customer said yes to be contacted for a purpose, marketing by default, on a channel: email, SMS, WhatsApp, phone or post. Only after the customer said it. It is a new fact with its evidence: the business's own consent sentence and its version, where and when, the customer's address on that channel at that moment and who wrote it down. The permission to keep health data is another one: customer.health.grant. */
    'customer.consent.grant': { input: ConsentGrantIn; output: ConsentRow };
    /** Every consent decision of a customer, newest first: what was decided, for which purpose and channel, where it was said, after which words and who wrote it down. */
    'customer.consent.history': { input: ConsentHistoryIn; output: Page_ConsentRow_ };
    /** Whether a customer agreed to be sent marketing (offers, news) by email, SMS, WhatsApp, phone or post, as it stands now. One row per purpose and channel, granted or withdrawn; the last decision wins. It is read before writing to anybody. */
    'customer.consent.state': { input: ConsentStateIn; output: ConsentStateOut };
    /** Records that a customer no longer wants to be contacted for a purpose on a channel: email, SMS, WhatsApp, phone or post. It is a new fact, in force at once; the consent it revokes is kept in the history. The reason is optional. */
    'customer.consent.withdraw': { input: ConsentWithdrawIn; output: ConsentRow };
    /** Finds the customers who have a phone number, however it was typed: with spaces, dashes, + or 00, or the bare digits WhatsApp sends. A number without prefix is read in the business's country; the same digits in another country are another person, and an unreadable number matches nobody. */
    'customer.customer.by_phone': { input: ByPhoneIn; output: PhoneMatchOut };
    /** Creates a new customer's card; only the name is required. The phone is saved in international format (+34600111222), a number without prefix read in the business's country; one that is not a phone of its country is refused. */
    'customer.customer.create': { input: CustomerCreateIn; output: CustomerDetailOut };
    /** Deletes a customer's card: it leaves every list, the till and the phone lookup, but its data, purchases and orders are kept. Repeating it on a card already gone answers well. Erasing the personal data for good is customer.customer.erase. */
    'customer.customer.delete': { input: CustomerRefIn; output: DeletedOut };
    /** A customer's whole card, by its id or by its name, phone or email: contact and tax details, birthday and anniversary, groups, tags, custom fields and consent. Its purchases are in customer.purchase.list and its history in customer.activity.list. */
    'customer.customer.detail': { input: CustomerRefIn; output: CustomerDetailOut };
    /** Erases a customer's personal data for good (GDPR): contact, tax and address data, notes, activity, custom values and memberships. The card keeps its id and figures, one audit entry says who, when and why, and the purchases and orders stay. It cannot be undone; repeating it changes nothing. */
    'customer.customer.erase': { input: EraseIn; output: ErasedOut };
    /** Exports every customer that matches the search and the filters as a CSV file, with contact details, stage, figures, groups and tags. It hands out personal data. To read them, use customer.customer.list. */
    'customer.customer.export': { input: CustomerExportIn; output: ExportOut };
    /** Creates customers in bulk from up to 50 rows of a CSV file. Each row is checked on its own: the bad ones are skipped with their reason and the rest are created, without consent. */
    'customer.customer.import': { input: ImportIn; output: ImportOut };
    /** Lists the business's customers, with a search over name, email, phone, tax id and company. It filters by stage, source, active or not, purchases, spend, last purchase and the day of their birthday. */
    'customer.customer.list': { input: CustomerListIn; output: Page_CustomerListRow_ };
    /** Merges two cards of the same customer: customer is the card that stays and absorbed the duplicate that goes into it. The one that stays keeps its data and fills only its empty fields; notes are appended and figures summed; activity, custom values, groups, tags, purchases, orders and consent move to it, and the duplicate is retired. It cannot be undone. */
    'customer.customer.merge': { input: MergeIn; output: CustomerDetailOut };
    /** Sets the groups a customer is in, by id or by name. They replace the ones the customer had; with none, the customer leaves them all. */
    'customer.customer.set_groups': { input: SetGroupsIn; output: CustomerDetailOut };
    /** Sets the tags of a customer, by id or by name. They replace the ones the customer had; with none, all are taken off. */
    'customer.customer.set_tags': { input: SetTagsIn; output: CustomerDetailOut };
    /** The figures of the business's customers: how many, how many active, how many VIP and the revenue. */
    'customer.customer.stats': { input: Record<string, never>; output: CustomerStatsOut };
    /** Changes a customer's card, by its id or its name, phone or email. Only the fields sent change. With field_values it changes the custom fields too, in the same write: the required ones must end up filled and each value must match its type, or nothing is saved. */
    'customer.customer.update': { input: CustomerPatchIn; output: CustomerDetailOut };
    /** Creates a customer group, with a name unique among the active groups, a description, a color and its order. */
    'customer.group.create': { input: GroupIn; output: GroupRow };
    /** Deletes a customer group, by its id or name; the customers in it lose it and their cards stay. */
    'customer.group.delete': { input: GroupRefIn; output: DeletedOut };
    /** One customer group, by its id or its name: its description, its color, its order and whether it is active. */
    'customer.group.detail': { input: GroupRefIn; output: GroupRow };
    /** Lists the customer groups, active and inactive, with how many customers are in each. */
    'customer.group.list': { input: GroupListIn; output: Page_GroupRow_ };
    /** Changes a customer group, by its id or current name: its name, description, color, order and whether it is active. Who is in it is changed on each card, with customer.customer.set_groups. */
    'customer.group.update': { input: GroupPatchIn; output: GroupRow };
    /** A customer's health and allergies data, and whether the customer gave permission to keep them: allergies and the last sensitivity (patch) test. */
    'customer.health.detail': { input: HealthDetailIn; output: HealthOut };
    /** Records that a customer gave explicit permission to keep their health data, with the exact words that were read out. Without it customer.health.update is refused. */
    'customer.health.grant': { input: HealthGrantIn; output: HealthOut };
    /** Saves a customer's health and allergies data: the allergies and the day and result of the last sensitivity (patch) test. The three are replaced by what is sent. It is refused without the customer's permission (customer.health.grant), with a test day still to come and with a result without its day. */
    'customer.health.update': { input: HealthIn; output: HealthOut };
    /** Records that a customer withdrew the permission to keep their health data, and deletes those data in the same step. */
    'customer.health.withdraw': { input: HealthWithdrawIn; output: HealthOut };
    /** Adds a note to a customer's card, shown at the top of its activity with who wrote it and when. Never for allergies, sensitivity tests or other health data: those go only in the health block of the card (customer.health.update), with the customer's explicit permission. */
    'customer.note.add': { input: NoteIn; output: ActivityRow };
    /** The customer linked to an open order of Sales, if any. */
    'customer.order.customer': { input: OrderIn; output: OrderCustomerOut };
    /** Puts an open order, such as a table's check, in a customer's name. An order has one customer at most: a new one replaces the one it had, and with none given the customer is taken off. */
    'customer.order.link': { input: OrderLinkIn; output: OrderCustomerOut };
    /** Lists the orders linked to a customer, newest first, each as Sales names it: its table or title while open, the number of its sale once charged. It has no amounts: those are in customer.purchase.list. */
    'customer.order.list': { input: OrderListIn; output: Page_OrderRow_ };
    /** The customers whose purchase count or spend do not agree with their purchase history, as an audit of the figures. Empty means that all agree. */
    'customer.purchase.divergences': { input: DivergencesIn; output: Page_DivergenceRow_ };
    /** The purchase history of a customer: each sale with its amount, currency and status (paid, voided or refunded). It filters by status and by days; the voided ones are kept. */
    'customer.purchase.list': { input: PurchaseListIn; output: Page_PurchaseRow_ };
    /** Creates a customer tag, with a name unique among the active tags and a color. */
    'customer.tag.create': { input: TagIn; output: TagRow };
    /** Deletes a customer tag, by its id or name; the customers that had it lose it and their cards stay. */
    'customer.tag.delete': { input: TagRefIn; output: DeletedOut };
    /** One customer tag, by its id or its name: its color and whether it is active. */
    'customer.tag.detail': { input: TagRefIn; output: TagRow };
    /** Lists the customer tags, active and inactive, with how many customers have each. */
    'customer.tag.list': { input: TagListIn; output: Page_TagRow_ };
    /** Changes a customer tag, by its id or current name: its name, its color and whether it is active. Who has it is changed on each card, with customer.customer.set_tags. */
    'customer.tag.update': { input: TagPatchIn; output: TagRow };
  }
}
