<script setup lang="ts">
// The business's day followed on every screen beside the pane (BackgroundChrome). What a screen says about «today» (the
// day's sales and figures, what is due or overdue, who is away, the hours of today) is the server's answer of the day it
// was asked, and a till or a time clock stays open for days: when the day turns on the business's clock, the tab's live
// answers are asked again (the stream reopens and the server runs each one anew). The business answering its zone, or
// another one, asks nothing. It paints nothing.
import { useLiveClient } from '@erplora/ui/sdk';
import { watch } from 'vue';

import { useBusinessToday, useBusinessZone } from '../lib/zone';

const client = useLiveClient();
const zone = useBusinessZone();
const today = useBusinessToday();

watch([today, zone], ([day, known], [before, knownBefore]) => {
  if (known === knownBefore && day !== before) client.stream.reconnect();
});
</script>

<template>
  <span
    hidden
    data-testid="day-follower"
  />
</template>
