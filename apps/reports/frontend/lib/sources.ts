// What the notebook's header says of the data it was opened with, after its name: its filters as the list showed them
// («Payment: Card»). Its days are the report's period, said beside it. A filter the list did not name stays unsaid: its
// value would be a code («confirmed», an id).
import type { SourceOut } from '../../../../frontend/generated/operation-types/reports';

export const sourceFilters = (source: Pick<SourceOut, 'shown'>): string => source.shown.join(' · ');
