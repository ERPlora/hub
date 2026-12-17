// The conversation open over the list, kept in the address (`?conversation=<id>`), where the team's email links to it.
// Opening it adds a step to the history that Back undoes; its own close button goes back to the list when the list is
// the entry behind (also after a reload) and otherwise puts the list in its place.
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { closeAddressWindow } from '../../../../base/frontend/lib/address-window';

const PARAM = 'conversation';

export function useOpenConversation() {
  const route = useRoute();
  const router = useRouter();
  // Ionic keeps a screen mounted under the next one: only its own address opens a conversation.
  const ownPath = route.path;
  const openId = computed(() => (route.path === ownPath && typeof route.query[PARAM] === 'string' ? route.query[PARAM] : ''));

  function open(id: string): void {
    if (id === openId.value) return;
    const to = { query: { ...route.query, [PARAM]: id }, hash: route.hash };
    void (openId.value ? router.replace(to) : router.push(to));
  }

  function close(): void {
    if (openId.value) void closeAddressWindow(router, [PARAM]);
  }

  return { openId, open, close };
}
