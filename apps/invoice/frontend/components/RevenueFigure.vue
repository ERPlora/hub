<script setup lang="ts">
// «Revenue of December», small, for a compact Home (INVOICE-F44): the library's figure card with the month's revenue
// without tax, its change against the same days of the month before and its running line. The whole card leads to the
// report once there is something to show; loading, failing or empty it opens nothing.
import { StatCard } from '@erplora/ui/components';
import { computed } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { useRevenue } from '../composables/useRevenue';
import { formatMoney, useBusinessMoney } from '../lib/format';
import { isEmpty, panelTitle, taxName, trendOf } from '../lib/revenue';

const t = useT();
const locale = useLocale();
const money = useBusinessMoney();
const { data, loading, failed, retry } = useRevenue('invoice.invoice.revenue', () => 'this_month');

const shown = computed(() => (data.value && !isEmpty(data.value) ? data.value : undefined));
</script>

<template>
  <StatCard
    :label="data ? panelTitle(data, locale, t) : t('invoice.revenue.report.revenue')"
    :note="data ? t('invoice.revenue.withoutTax', { tax: taxName(data, t) }) : undefined"
    icon="ion:wallet-outline"
    :tone="1"
    :value="shown ? formatMoney(shown.base, locale, money) : null"
    :trend="shown ? trendOf(shown, locale, t) : undefined"
    :sparkline="shown?.daily"
    :to="shown ? '/invoice/revenue' : undefined"
    :loading="loading"
    :error="failed"
    :empty-label="t('invoice.revenue.empty')"
    testid="invoice-revenue-figure"
    @retry="retry"
  />
</template>
