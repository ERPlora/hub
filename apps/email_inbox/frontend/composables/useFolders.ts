// «Drafts» and «Scheduled» in the inbox: shown instead of the conversations while the address says `?folder=drafts` or
// `?folder=scheduled` (a link or a reload opens it; changing it adds no step to the history), with how many of each the
// person has, for whoever may answer.
import { useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, type ComputedRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';

export type Folder = 'drafts' | 'scheduled';
const FOLDERS: readonly Folder[] = ['drafts', 'scheduled'];

/** How many of the person's drafts, or scheduled emails: a page of one row is enough for its total. */
function useCount(scheduled: boolean): ComputedRef<number> {
  const { data } = useLive('email_inbox.draft.list', scheduled ? { limit: 1, scheduled } : { limit: 1 });
  return computed(() => data.value?.total ?? 0);
}

export function useFolders() {
  const route = useRoute();
  const router = useRouter();
  const session = useSession();
  const own = route.path;
  const open = computed<Folder | null>(() => {
    const said = route.query.folder;
    return route.path === own && FOLDERS.includes(said as Folder) ? (said as Folder) : null;
  });
  const writer = session.can('email_inbox.reply');
  const drafts = writer ? useCount(false) : computed(() => 0);
  const scheduled = writer ? useCount(true) : computed(() => 0);
  const counts = computed(() => ({ drafts: drafts.value, scheduled: scheduled.value }));

  async function show(wanted: Folder | null): Promise<void> {
    if (wanted === open.value) return;
    const query = { ...route.query };
    if (wanted) query.folder = wanted;
    else delete query.folder;
    await router.replace({ query, hash: route.hash });
  }

  return { open, counts, show };
}
