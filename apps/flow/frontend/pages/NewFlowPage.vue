<script setup lang="ts">
// The page of a new automation (`/flow/automations/new`): blank — by hand, paused, without steps — or
// the assistant's draft of the link (`?draft=<id>`, among the ones waiting) with its name, trigger and
// steps, paused. A draft no longer waiting says so. Once saved (the draft used in the same step), the
// address becomes the automation's, so the bar's Back and the tabs work on it.
// Ionic keeps this page mounted under the screens opened over it, and opening a new automation again shows this same
// page. What its editor held was discarded on the way out, so the editor goes once the page is out of sight, and back on
// view the page starts again from the address it is opened at.
import { InlineFeedback } from '@erplora/ui/components';
import { type OutputOf, type UseLive, useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { onIonViewDidLeave, onIonViewWillEnter } from '@ionic/vue';
import { computed, effectScope, type EffectScope, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import FlowEditor from '../components/FlowEditor.vue';
import LoadingNote from '../components/LoadingNote.vue';
import { provideBusinessClock } from '../composables/usePhrasing';
import { emptyDocument, type FlowDocument } from '../lib/document';
import { markSaved, type Written } from '../lib/justSaved';
import type { DraftOut } from '../operations/drafts';
import type { FlowOut } from '../operations/flows';

const HERE = '/flow/automations/new';

provideBusinessClock();
const route = useRoute();
const router = useRouter();
const client = useLiveClient();

function addressed(): { draft: string; tab: string } {
  const { draft, tab } = route.query;
  return { draft: typeof draft === 'string' ? draft : '', tab: typeof tab === 'string' ? tab : 'steps' };
}
const opened = shallowRef(addressed());
const draftId = computed(() => opened.value.draft);
/** The draft this page is saving, which stops waiting before the save is over: that is not news to tell. */
const beingSaved = shallowRef<DraftOut | null>(null);
const onView = ref(true);
/** Out of sight until the address is back here: Ionic tells the page it is on view again sometimes before that. */
let away = false;
onIonViewDidLeave(() => {
  away = true;
  onView.value = false;
  beingSaved.value = null;
});
onIonViewWillEnter(() => (onView.value = true));
watch(
  () => route.fullPath,
  () => {
    if (!away || route.path !== HERE) return;
    away = false;
    opened.value = addressed();
  },
);

// Only a draft is followed: the ones waiting, where the link's is looked for.
const drafts = shallowRef<UseLive<OutputOf<'flow.draft.list'>> | null>(null);
let following: EffectScope | null = null;
watch(
  draftId,
  (id) => {
    if (id && !following) {
      following = effectScope();
      drafts.value = following.run(() => useLive('flow.draft.list', { limit: 100 }, { client })) ?? null;
    } else if (!id && following) {
      following.stop();
      following = null;
      drafts.value = null;
    }
  },
  { immediate: true },
);
onScopeDispose(() => following?.stop());
const draft = computed<DraftOut | null>(() => drafts.value?.data.value?.rows.find((row) => row.id === draftId.value) ?? beingSaved.value);
const draftGone = computed(() => !!drafts.value?.data.value && !draft.value);
const ready = computed(() => !draftId.value || !!draft.value);

const initial = computed<FlowDocument>(() => {
  const proposed = draft.value;
  if (!proposed) return emptyDocument();
  return {
    name: proposed.name,
    enabled: false,
    trigger: proposed.definition.trigger ?? { kind: 'manual' },
    steps: proposed.definition.steps ?? [],
  };
});

function onSaving(on: boolean): void {
  beingSaved.value = on ? draft.value : null;
}

function onSaved(flow: FlowOut, written: Written, failed: string): void {
  markSaved(flow.id, written, failed);
  void router.replace(`/flow/automations/${flow.id}`);
}
</script>

<template>
  <AppPage
    :title="$t('flow.list.new')"
  >
    <InlineFeedback
      v-if="draftGone"
      tone="warning"
      data-testid="flow-draft-gone"
    >
      {{ $t('flow.editor.draftGone') }}
    </InlineFeedback>
    <LoadingNote
      v-else-if="!ready"
      data-testid="flow-new-loading"
    />
    <FlowEditor
      v-else-if="onView"
      :key="draft?.id ?? 'blank'"
      :flow="null"
      :initial="initial"
      :draft="draft"
      :tab="opened.tab"
      @saving="onSaving"
      @saved="onSaved"
    />
  </AppPage>
</template>
