/** An id as the records of the Hub write it. */
const RECORD_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Whether `value` is the reference of a record, which says nothing to a person. An event does not declare the type of
 *  what it brings, so the shape of the value tells. */
export const isRecordId = (value: unknown): boolean => typeof value === 'string' && RECORD_ID.test(value);
