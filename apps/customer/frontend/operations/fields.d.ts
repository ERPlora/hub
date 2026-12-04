// Types of the customer app's operations for the SDK (`useLive`, `useCommand`, `client.api.call`), one module per
// module of apps/customer/schemas/; this one, of fields.py. Written by hand, like frontend/sdk-types.ts: nothing
// generates them from `/api/openapi.json`. Keep each in step with its schemas/ module and
// `frontend/generated/operations.json`. One input per operation: no path parameters, ids travel in the query string
// (GET) or the body. Money is in cents; dates are ISO 8601 strings (`YYYY-MM-DD` for a day).

export type CustomerStage =
  | 'lead'
  | 'prospect'
  | 'first_purchase'
  | 'active'
  | 'at_risk'
  | 'dormant'
  | 'churned'
  | 'vip';

export type CustomerSource = 'walk_in' | 'website' | 'phone' | 'referral' | 'social' | 'whatsapp' | 'email' | 'import' | 'other';

export type PreferredChannel = 'none' | 'email' | 'sms' | 'whatsapp' | 'phone';

export type CustomFieldType = 'text' | 'number' | 'date' | 'boolean' | 'select' | 'textarea';

export type ConsentChannel = 'email' | 'sms' | 'whatsapp' | 'phone' | 'postal';

export type ConsentSource = 'counter' | 'web_form' | 'phone' | 'email' | 'import' | 'receipt';

/** A page of a paginated list (`limit` ≤ 100). */
export interface CustomerPageOf<T> {
  rows: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface PageIn {
  limit?: number;
  offset?: number;
}

/** A card by its id, or by its exact name, phone or email. */
export interface CustomerRefIn {
  id?: string;
  customer?: string;
}

/** What a card belongs to: `customer_id`, or the card's exact name, phone or email. */
export interface CustomerOfIn {
  customer_id?: string;
  customer?: string;
}
