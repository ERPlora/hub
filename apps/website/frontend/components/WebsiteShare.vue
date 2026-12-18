<script setup lang="ts">
// The button of one of the website's QR codes (WEBSITE-F09), the website's or its catalog's, and the window every QR of
// the Hub opens with its card, its link and its image. The website's is its icon alone, «Share and QR»; the catalog's,
// beside it, is its words alone, since the same icon would not tell them apart.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import QrCardsWindow from '../../../../base/frontend/components/QrCardsWindow.vue';
import QrShareActions from '../../../../base/frontend/components/QrShareActions.vue';
import { useT } from '../composables/useT';

const props = defineProps<{
  /** The website's address, or that address right at its catalog. */
  target: 'page' | 'catalog';
  /** The website's address (`website.site.get`'s `public_url`). */
  url: string;
}>();

const QR = '/api/website/qr';
const TARGETS = {
  page: { anchor: '', testid: 'website-share', title: 'website.share.qr', button: 'website.actions.share' },
  catalog: { anchor: '#catalog', testid: 'website-share-catalog', title: 'website.share.catalog.qr', button: 'website.share.catalog.action' },
} as const;

const t = useT();
const showing = shallowRef(false);
const shared = computed(() => TARGETS[props.target]);
const qr = computed(() => ({
  png: `${QR}?format=png&target=${props.target}`,
  svg: `${QR}?format=svg&target=${props.target}`,
}));
</script>

<template>
  <ion-button
    v-if="target === 'page'"
    fill="clear"
    :data-testid="shared.testid"
    :aria-label="t(shared.button)"
    :title="t(shared.button)"
    @click="showing = true"
  >
    <HubIcon
      slot="icon-only"
      name="ion:qr-code-outline"
    />
  </ion-button>
  <ion-button
    v-else
    fill="clear"
    :data-testid="shared.testid"
    @click="showing = true"
  >
    {{ t(shared.button) }}
  </ion-button>
  <QrCardsWindow
    v-model:open="showing"
    source="website.qr.cards"
    :params="{ target }"
    :title="t(shared.title)"
    :testid="shared.testid"
  >
    <template #actions>
      <QrShareActions
        :url="url + shared.anchor"
        :qr="qr"
        :testid="shared.testid"
      />
    </template>
  </QrCardsWindow>
</template>
