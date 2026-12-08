// Types of the WhatsApp inbox's operations for the SDK (`useLive`, `useCommand`), one module per module of
// apps/whatsapp_inbox/schemas/; this one, of fields.py. Written by hand, as the other apps' are: nothing generates them
// from `/api/openapi.json`. Keep each in step with its schemas/ module and with `frontend/generated/operations.json`.
// One input per operation (ninja's parity): no path parameters, a conversation's `id` travels in the input. Instants
// are ISO 8601 strings; person ids are UUIDs (the people of the business's database, base.HubUser).

export interface PageIn {
  limit?: number;
  offset?: number;
}

/** A conversation by its id, or by its number or the customer's name. */
export interface ConversationRefIn {
  id?: string;
  conversation?: string;
}
