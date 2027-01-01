// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface DeletedOut {
  id: string;
}

export interface ItemDetailOut {
  id: string;
  name: string;
  status: 'open' | 'done';
  note: string;
  line_count: number;
  updated_at: string;
  lines: LineOut[];
}

export interface ItemIn {
  name: string;
  status?: 'open' | 'done';
  note?: string;
}

export interface ItemListIn {
  limit?: number;
  offset?: number;
  search?: string | null;
  status?: 'open' | 'done' | null;
  /** Column to sort by. */
  sort?: 'name' | 'status' | 'line_count' | 'updated_at';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface ItemOut {
  id: string;
  name: string;
  status: 'open' | 'done';
  note: string;
  line_count: number;
  updated_at: string;
}

/** The item by its id or its name; only the fields sent are changed, ``null`` leaves a field as it is. */
export interface ItemPatchIn {
  id?: string | null;
  /** The item's name, when its id is not known. */
  called?: string | null;
  name?: string | null;
  status?: 'open' | 'done' | null;
  note?: string | null;
}

/** An item, by its id or, when the id is not known, by its name as a person says it (the exact name, in any case, before one that only contains it); the id wins. */
export interface ItemRefIn {
  id?: string | null;
  /** The item's name, when its id is not known. */
  called?: string | null;
}

export interface ItemStatsOut {
  total: number;
  open: number;
  done: number;
  lines: number;
}

/** The item by its id or its name; ``client_line_id`` makes repeating the same line safe. */
export interface LineIn {
  id?: string | null;
  /** The item's name, when its id is not known. */
  called?: string | null;
  text: string;
  qty: number | string;
  client_line_id?: string | null;
}

export interface LineOut {
  id: string;
  text: string;
  qty: string;
  position: number;
  client_line_id: string | null;
}

export interface Page_ItemOut_ {
  rows: ItemOut[];
  total: number;
  limit: number;
  offset: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Appends a line; repeating it with the same ``client_line_id`` returns the item as it is. The repeat is checked before the status: a retry of a line that already went in must not be rejected (the client would roll back a line the server has) because the item was closed since. */
    'demo.item.add_line': { input: LineIn; output: ItemDetailOut };
    'demo.item.create': { input: ItemIn; output: ItemDetailOut };
    /** An item, by its id or, when the id is not known, by its name as a person says it (the exact name, in any case, before one that only contains it); the id wins. */
    'demo.item.delete': { input: ItemRefIn; output: DeletedOut };
    /** An item, by its id or, when the id is not known, by its name as a person says it (the exact name, in any case, before one that only contains it); the id wins. */
    'demo.item.detail': { input: ItemRefIn; output: ItemDetailOut };
    /** Most recently changed first unless another column is asked, ``id`` as the tie-break so that pages never overlap. */
    'demo.item.list': { input: ItemListIn; output: Page_ItemOut_ };
    'demo.item.stats': { input: Record<string, never>; output: ItemStatsOut };
    /** Changes only the fields sent (``null`` leaves one as it is); no change, no event. */
    'demo.item.update': { input: ItemPatchIn; output: ItemDetailOut };
  }
}
