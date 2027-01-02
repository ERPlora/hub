// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface DeletedOut {
  /** Id of the demo item deleted. */
  id: string;
}

export interface ItemDetailOut {
  /** Id of the demo item. */
  id: string;
  /** The item's name. */
  name: string;
  /** open: the item takes new lines; done: it is closed to them. */
  status: 'open' | 'done';
  /** The item's note; empty when it has none. */
  note: string;
  /** How many lines it has. */
  line_count: number;
  /** When it last changed, an ISO 8601 instant in UTC. */
  updated_at: string;
  /** The item's lines, in the order they were added. */
  lines: LineOut[];
}

export interface ItemIn {
  /** The item's name (1 to 120 characters). */
  name: string;
  /** open: the item takes new lines; done: it is closed to them. Open when not sent. */
  status?: 'open' | 'done';
  /** A free note on the item; none when not sent. */
  note?: string;
}

export interface ItemListIn {
  /** How many items to return (1 to 100). */
  limit?: number;
  /** How many items to skip, for the next pages. */
  offset?: number;
  /** A piece of the item's name to look for. */
  search?: string | null;
  /** Keep the items in this status. open: the item takes new lines; done: it is closed to them. */
  status?: 'open' | 'done' | null;
  /** Column to sort by. */
  sort?: 'name' | 'status' | 'line_count' | 'updated_at';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface ItemOut {
  /** Id of the demo item. */
  id: string;
  /** The item's name. */
  name: string;
  /** open: the item takes new lines; done: it is closed to them. */
  status: 'open' | 'done';
  /** The item's note; empty when it has none. */
  note: string;
  /** How many lines it has. */
  line_count: number;
  /** When it last changed, an ISO 8601 instant in UTC. */
  updated_at: string;
}

/** The item by its id or its name; only the fields sent are changed, ``null`` leaves a field as it is. */
export interface ItemPatchIn {
  /** Id of the demo item. */
  id?: string | null;
  /** The item's name, when its id is not known. */
  called?: string | null;
  /** The new name; `null` leaves it as it is. */
  name?: string | null;
  /** open: the item takes new lines; done: it is closed to them. `null` leaves it as it is. */
  status?: 'open' | 'done' | null;
  /** The new note, an empty text clearing it; `null` leaves it as it is. */
  note?: string | null;
}

/** An item, by its id or, when the id is not known, by its name as a person says it (the exact name, in any case, before one that only contains it); the id wins. */
export interface ItemRefIn {
  /** Id of the demo item. */
  id?: string | null;
  /** The item's name, when its id is not known. */
  called?: string | null;
}

export interface ItemStatsOut {
  /** How many demo items there are. */
  total: number;
  /** How many of them are open. */
  open: number;
  /** How many of them are done. */
  done: number;
  /** How many lines all the items have altogether. */
  lines: number;
}

/** The item by its id or its name; ``client_line_id`` makes repeating the same line safe. */
export interface LineIn {
  /** Id of the demo item. */
  id?: string | null;
  /** The item's name, when its id is not known. */
  called?: string | null;
  /** What the line says (1 to 200 characters). */
  text: string;
  /** The quantity, above zero, up to 3 decimals. */
  qty: number | string;
  /** An id the client makes for this line, so that sending it again never adds it twice. */
  client_line_id?: string | null;
}

export interface LineOut {
  /** Id of the line. */
  id: string;
  /** What the line says. */
  text: string;
  /** Its quantity, up to 3 decimals. */
  qty: string;
  /** Its place in the item, from 1, in the order the lines were added. */
  position: number;
  /** The id the client gave the line, if it sent one. */
  client_line_id: string | null;
}

export interface Page_ItemOut_ {
  /** The items of this page. */
  rows: ItemOut[];
  /** Items that match, over all pages. */
  total: number;
  /** How many items a page holds, as asked. */
  limit: number;
  /** How many items were skipped, as asked. */
  offset: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Adds a line, a text and a quantity above zero, at the end of an open demo item found by its id or its name. Sending the same `client_line_id` again returns the item as it is, without a second line. That repeat is checked before the status: a retry of a line that already went in must not be refused because the item was closed since (the client would roll back a line the server has). Otherwise a done item refuses new lines with a 409. */
    'demo.item.add_line': { input: LineIn; output: ItemDetailOut };
    /** Creates a demo item with its name and, if given, its status (open when not sent) and a note. It starts without lines, which demo.item.add_line adds. Answers the new item as demo.item.detail reads it. */
    'demo.item.create': { input: ItemIn; output: ItemDetailOut };
    /** Deletes a demo item, found by its id or its name, together with all its lines; it cannot be undone. Answers the id of the item deleted. */
    'demo.item.delete': { input: ItemRefIn; output: DeletedOut };
    /** One demo item by its id or, when the id is not known, by its name: its name, status and note, and its lines. A name finds the same name in any case before one that only contains it; when it fits several items, a 409 names them. The lines come in the order they were added. */
    'demo.item.detail': { input: ItemRefIn; output: ItemDetailOut };
    /** Lists the demo items with their status and how many lines each has, a page at a time (up to 100). Searches by a piece of the name and filters by status. Most recently changed first unless `sort` and `dir` say otherwise, the id breaking ties so that pages never overlap. For one item with its lines, demo.item.detail. */
    'demo.item.list': { input: ItemListIn; output: Page_ItemOut_ };
    /** Counts the demo items: how many there are, how many are open and how many done, and their lines altogether. Unlike the list and the detail, it needs the permission to manage the demo. */
    'demo.item.stats': { input: Record<string, never>; output: ItemStatsOut };
    /** Changes a demo item, found by its id or its name, only in the fields sent: its name, its status or its note. A `null` leaves a field as it is; `done` closes the item to new lines and `open` reopens it. When nothing changes, no event is announced. */
    'demo.item.update': { input: ItemPatchIn; output: ItemDetailOut };
  }
}
