<script setup lang="ts">
// The installed app's Back button (BASE-F05): taken beside the pane (`chrome.background`) while a person
// is signed in, and let go when they sign out. A press closes what is open on top, else goes up: a detail view's own
// Back, Home from the root of an app (the way the menu's «Home» goes), out of the app from Home (`lib/system-back.ts`).
// The assistant's panel, mounted beside it, is no Ionic overlay: it is declared here as a layer a press closes.
// The button only exists inside the installed app; the browser's own Back, taken on every page (`lib/browser-back.ts`),
// closes the panel only on a phone, where it covers the screen: on a wider one it sits beside the screen as it changes.
// It paints nothing.
import { useAssistant } from '@erplora/ui/components';
import { BACK_LAYER_EVENT, useShellConfig, useSystemBack } from '@erplora/ui/shell';
import { useIonRouter } from '@ionic/vue';
import { onBeforeUnmount, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';

import { useMediaQuery } from '../lib/media-query';
import { installSystemBackButton } from '../lib/system-back';

const router = useRouter();
const ionRouter = useIonRouter();
const { homePath } = useShellConfig();
const assistant = useAssistant();
/** Narrower than the width from which AssistantPanel docks beside the screen. */
const panelCoversScreen = useMediaQuery('(max-width: 767.98px)');

useSystemBack(
  () => assistant.state.open,
  () => assistant.setOpen(false),
  { browser: panelCoversScreen },
);

// Opened beside the screen, the panel did not count for the browser's Back; it does once the phone is turned upright.
watch(panelCoversScreen, (covers) => {
  if (covers && assistant.state.open) window.dispatchEvent(new CustomEvent(BACK_LAYER_EVENT));
});

let release: (() => void) | null = null;
let gone = false;

onMounted(async () => {
  const letGo = await installSystemBackButton({
    atHome: () => router.currentRoute.value.path === homePath,
    goHome: () => ionRouter.navigate(homePath, 'root', 'push'),
  });
  // Gone while the app was answering: the button goes back at once.
  if (gone) letGo?.();
  else release = letGo;
});

onBeforeUnmount(() => {
  gone = true;
  release?.();
});
</script>

<template>
  <span
    hidden
    data-testid="system-back"
  />
</template>
