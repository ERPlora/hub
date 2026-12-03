<script setup lang="ts">
// The «VeriFactu receipt» of an issued invoice (INVOICE-F17 with VERIFACTU-F19), one line above its A4: the state of
// its registration record at the AEAT, its CSV once the AEAT answered and «Check at the tax agency ↗», which opens the
// AEAT's page (the QR's own address) in another tab, and in the installed app in the system browser
// (`openExternalLink`); a record of the AEAT's test environment says so. The QR is the A4's, on top of it. Every value
// is VeriFactu's: the page hands it the record it follows.
import { StatusPill, type StatusPillTone } from '@erplora/ui/components';
import type { OutputOf } from '@erplora/ui/sdk';
import { openExternalLink } from '@erplora/ui/shell';
import { computed } from 'vue';

import './sheet-pieces.css';

type FiscalRecord = NonNullable<OutputOf<'verifactu.record.by_invoice'>['record']>;

const props = defineProps<{ record: FiscalRecord }>();

const TONES: Record<string, StatusPillTone> = {
  accepted: 'success',
  accepted_with_errors: 'warning',
  rejected: 'danger',
  sent: 'info',
};
const tone = computed<StatusPillTone>(() => TONES[props.record.status] ?? 'neutral');
</script>

<template>
  <section
    class="verifactu-receipt"
    data-testid="invoice-verifactu"
  >
    <h3 class="verifactu-receipt__heading">
      {{ $t('invoice.verifactu.heading') }}
    </h3>
    <StatusPill
      data-testid="invoice-verifactu-status"
      :tone="tone"
      :label="$t(`invoice.verifactu.status.${record.status}`)"
    />
    <span
      v-if="record.environment === 'testing'"
      class="verifactu-receipt__muted"
      data-testid="invoice-verifactu-testing"
    >{{ $t('invoice.verifactu.testing') }}</span>
    <span
      v-if="record.csv"
      class="verifactu-receipt__csv"
      data-testid="invoice-verifactu-csv"
    >{{ $t('invoice.verifactu.csv', { csv: record.csv }) }}</span>
    <a
      class="verifactu-receipt__check"
      :href="record.qr_url"
      target="_blank"
      rel="noopener noreferrer"
      data-testid="invoice-verifactu-check"
      @click="openExternalLink(record.qr_url, $event)"
    >{{ $t('invoice.verifactu.check') }}</a>
  </section>
</template>
