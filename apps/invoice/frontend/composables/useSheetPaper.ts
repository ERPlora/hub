// What the paper of a quote's or a manual invoice's sheet prints besides what is written on it: the issuer (read by
// whoever sees that kind of document), the business it is issued by (its legal name, or its name until the issuer is
// set up) and its logo, the figures of its rows as they are typed and the heading of their rate, named by the territory's tax.
import { useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, shallowRef } from 'vue';

import { rateHeader } from '../lib/invoice';
import { sheetFigures } from '../lib/sheetFigures';
import type { DocumentLines } from './useDocumentLines';
import { useLocale, useT } from './useT';

export function useSheetPaper(lines: DocumentLines) {
  const t = useT();
  const locale = useLocale();
  const session = useSession();
  const { issuer: read, sees } = lines.reads;
  const issuer = session.can(sees) ? useLive(read, () => ({})).data : shallowRef(undefined);
  const business = useLive('base.business.get', () => ({})).data;
  const brand = computed(() => issuer.value?.legal_name || business.value?.name || '');
  const logo = () => business.value?.logo_url ?? '';
  const figures = computed(() => sheetFigures(lines.lines.value, lines.money.value, locale.value));
  const rateLabel = computed(() => rateHeader(lines.tax.value ? [lines.tax.value] : [], t));
  return { issuer, brand, logo, figures, rateLabel };
}
