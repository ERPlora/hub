// The business's templates of the sheets' tests (INVOICE-F39): «Renovations», the one for new documents, with a logo of
// its own, and «Weddings», with the business's; what `invoice.template.list` says of them, and the path each is read from.
import type { TemplateOut, TemplateRowOut } from '../../../../frontend/generated/operation-types/invoice';

export const RENOVATIONS: TemplateOut = {
  id: 't1',
  name: 'Renovations',
  is_default: true,
  color: '#aa3300',
  logo_url: '/p/media/hub/invoice/logos/own.png',
  own_logo: true,
  blocks: [{ kind: 'text', title: 'Scope', body: 'Materials not included' }, { kind: 'lines', title: '', body: '' }],
  notes: 'Thank you',
};
export const WEDDINGS: TemplateOut = {
  id: 't2',
  name: 'Weddings',
  is_default: false,
  color: '#225588',
  logo_url: '/p/media/hub/logo/business.png',
  own_logo: false,
  blocks: [{ kind: 'lines', title: '', body: '' }, { kind: 'text', title: 'Deposit', body: 'Half in advance' }],
  notes: '',
};
/** Their blocks as a sheet sends them back: the mark of the table, without the empty title and body it is read with. */
export const RENOVATIONS_SENT = [{ kind: 'text', title: 'Scope', body: 'Materials not included' }, { kind: 'lines' }];
export const WEDDINGS_SENT = [{ kind: 'lines' }, { kind: 'text', title: 'Deposit', body: 'Half in advance' }];

const rowOf = ({ id, name, is_default, color, logo_url, own_logo }: TemplateOut): TemplateRowOut => ({ id, name, is_default, color, logo_url, own_logo });

/** What `invoice.template.list` answers: both, or the ones given. */
export const templateList = (...templates: TemplateOut[]) => ({ templates: (templates.length ? templates : [RENOVATIONS, WEDDINGS]).map(rowOf) });
export const NO_TEMPLATES = { templates: [] as TemplateRowOut[] };

export const TEMPLATE_READ = '/api/invoice/templates/detail';
