// «Drafts» in the inbox: shown instead of the conversations while the address says `?folder=drafts` (a link or a reload
// opens it; changing it adds no step to the history), with how many drafts the person has, for whoever may answer.
import { useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, type ComputedRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const DRAFTS = 'drafts';

/** How many drafts the person has: a page of one row is enough for its total. */
function useCount(): ComputedRef<number> {
  const { data } = useLive('email_inbox.draft.list', { limit: 1 });
  return computed(() => data.value?.total ?? 0);
}

export function useDraftsFolder() {
  const route = useRoute();
  const router = useRouter();
  const session = useSession();
  const own = route.path;
  const open = computed(() => route.path === own && route.query.folder === DRAFTS);
  const count = session.can('email_inbox.reply') ? useCount() : computed(() => 0);

  async function show(wanted: boolean): Promise<void> {
    if (wanted === open.value) return;
    const query = { ...route.query };
    if (wanted) query.folder = DRAFTS;
    else delete query.folder;
    await router.replace({ query, hash: route.hash });
  }

  return { open, count, show };
}
