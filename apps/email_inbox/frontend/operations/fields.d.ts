// Types of the email inbox's operations for the SDK (`useLive`, `useCommand`), one module per module of
// apps/email_inbox/schemas/. Written by hand, as the other apps' are: keep each in step with its schemas/ module and
// with `frontend/generated/operations.json`. One input per operation: ids travel in the input. Instants are ISO 8601
// strings; person ids are UUIDs (the people of the business's database).

export interface PageIn {
  limit?: number;
  offset?: number;
}

/** A conversation by its id, or as a person names it (its contact or its subject). */
export interface ConversationRefIn {
  id?: string;
  conversation?: string;
}
