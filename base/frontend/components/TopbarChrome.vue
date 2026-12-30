<script setup lang="ts">
// base's piece at the end of the topbar (`createShell({ chrome: { topbar } })`), before the shell's bell: the
// assistant's sparkles and, where the business has it, the button of the assistant of the browser, inside the installed
// app «Change business», and the help's «?» of the screen in view. On a narrow page the shell lists them in its «⋮»
// beside «My apps», so the bar keeps «⋮» and the bell.
import { AssistantButton } from '@erplora/ui/components';

import ChangeBusinessButton from './ChangeBusinessButton.vue';
import HelpButton from './HelpButton.vue';
</script>

<template>
  <AssistantButton mode="server" />
  <AssistantButton mode="browser" />
  <ChangeBusinessButton />
  <HelpButton />
</template>
