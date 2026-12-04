// Whom a conversation can be assigned to: the people who see its account, searched by name as the person types.
import type { ComboOption, ComboSearch } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';

const ROWS = 20;

export function useTeamSearch(accountId: () => string): ComboSearch {
  const client = useLiveClient();
  return async (query: string): Promise<ComboOption[]> => {
    const page = await client.api.call('email_inbox.agent.list', { account_id: accountId(), ...(query ? { search: query } : {}), limit: ROWS });
    return page.rows.map((person) => ({ id: person.id, label: person.name }));
  };
}
