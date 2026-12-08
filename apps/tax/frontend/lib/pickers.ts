// The server searches behind the category pickers: the Category filter of the tax lists (the table
// funnel's `lookup`) and the Category field of the rule and alias dialogs (a `Combo`). A business may
// have more categories than a list holds, so a picker never loads «all» — it asks for the first matches
// of what the person types, by name.
import type { ComboSearch, DataTableFilterOption, DataTableLookupFilter } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';
import { reactive } from 'vue';

import { categoryDisplayName, categoryOptionLabel } from './rules';

const LIMIT = 50;

type Client = Pick<LiveClient, 'api'>;

function listCategories(client: Client, search: string) {
  const text = search.trim();
  return client.api.call('tax.category.list', {
    ...(text ? { search: text } : {}),
    sort: 'display_name',
    dir: 'asc',
    limit: LIMIT,
  });
}

/** Categories by name for a table filter; the value is the category key. Each label offered is kept in `seen` by its
 *  key. */
export function categorySearch(client: Client, seen: Record<string, string> = {}): (search: string) => Promise<DataTableFilterOption[]> {
  return async (search) => {
    const answer = await listCategories(client, search);
    const options = answer.rows.map((category) => ({ value: category.key, label: categoryOptionLabel(category) }));
    for (const option of options) seen[option.value] = option.label;
    return options;
  };
}

/** The Category filter of a tax list holding `key`: it searches the server and names the category it holds as it
 *  offered it, which is what a download's heading and a report say. */
export function categoryFilter(client: Client): (key: string | undefined) => DataTableLookupFilter {
  const seen = reactive<Record<string, string>>({});
  const load = categorySearch(client, seen);
  return (key) => ({ type: 'lookup', load, ...(key && seen[key] ? { selected: { value: key, label: seen[key] } } : {}) });
}

/** Categories by name for a `Combo`: the option is the key, read by its name with the key as a hint. */
export function categoryCombo(client: Client): ComboSearch {
  return async (search) => {
    const answer = await listCategories(client, search);
    return answer.rows.map((category) => ({ id: category.key, label: categoryDisplayName(category), hint: category.key }));
  };
}
