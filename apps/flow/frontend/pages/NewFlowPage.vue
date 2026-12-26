<script setup lang="ts">
// The page of a new automation (`/flow/automations/new`): blank — by hand, paused, without steps — or
// the assistant's draft of the link (`?draft=<id>`, among the ones waiting) with its name, trigger and
// steps, paused. A draft no longer waiting says so. Once saved (the draft used in the same step), the
// address becomes the automation's, so the bar's Back and the tabs work on it.
import { InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { computed, shallowRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import FlowEditor from '../components/FlowEditor.vue';
import LoadingNote from '../components/LoadingNote.vue';
import { provideBusinessClock } from '../composables/usePhrasing';
import { emptyDocument, type FlowDocument } from '../lib/document';
import { markSaved, type Written } from '../lib/justSaved';
import type { DraftOut } from '../operations/drafts';
import type { FlowOut } from '../operations/flows';

provideBusinessClock();
const route = useRoute();
const router = useRouter();
const draftId = typeof route.query.draft === 'string' ? route.query.draft : '';
const tab = typeof route.query.tab === 'string' ? route.query.tab : 'steps';

// Only a draft is followed: the ones waiting, where the link's is looked for.
const drafts = draftId ? useLive('flow.draft.list', { limit: 100 }) : null;
/** The draft this page is saving, which stops waiting before the save is over: that is not news to tell. */
const beingSaved = shallowRef<DraftOut | null>(null);
const draft = computed<DraftOut | null>(() => drafts?.data.value?.rows.find((row) => row.id === draftId) ?? beingSaved.value);
const draftGone = computed(() => !!drafts?.data.value && !draft.value);
const ready = computed(() => !draftId || !!draft.value);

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
      v-else
      :key="draft?.id ?? 'blank'"
      :flow="null"
      :initial="initial"
      :draft="draft"
      :tab="tab"
      @saving="onSaving"
      @saved="onSaved"
    />
  </AppPage>
</template>
