// The rows of the lists screens-text-fits.spec.ts walks that no other seed fills, straight in the business's database:
// the suppliers of Expenses, each with a tax ID as wide as a real one, and WhatsApp templates with a long word of Meta's
// on each, since both are born elsewhere (a document read, WhatsApp Manager).
import { psql } from './psql';

/** A Spanish tax ID has nine characters and one from another EU country up to twelve: beside the name, on a phone, the
 *  shortest fits by a hair in Roboto, and a longer one says whether the column gives it room. */
const SUPPLIERS = [
  ['Gestoría López y Asociados SL', 'B84556679'],
  ['Distribuciones Hosteleras del Mediterráneo SA', 'A28765436'],
  ['Comercializadora de Electrodomésticos SL', 'B86567898'],
  ['Kaffeemaschinen Müller GmbH', 'DE811569869'],
];

/** Rejected for its format, rejected for a reason only WhatsApp Manager says, and one the Hub cannot fill. */
const TEMPLATES = [
  { name: 'textfits_recordatorio_de_cita', status: 'REJECTED', reason: 'INVALID_FORMAT', supported: true },
  { name: 'textfits_aviso_de_pedido_listo', status: 'REJECTED', reason: 'SOMETHING_NEW', supported: true },
  { name: 'textfits_ubicacion_del_local', status: 'APPROVED', reason: '', supported: false },
];

/** Takes away what `seedDirectories` puts, also what a run that fell left behind. */
export function removeDirectories(): void {
  psql(`delete from expense_supplier where tax_id in (${SUPPLIERS.map(([, taxId]) => `'${taxId}'`).join(', ')})`);
  psql("delete from whatsapp_inbox_template where name like 'textfits%'");
}

export function seedDirectories(): void {
  const suppliers = SUPPLIERS.map(([name, taxId]) => `(gen_random_uuid(), '${name}', '${taxId}', now(), now())`);
  psql(`insert into expense_supplier (id, name, tax_id, created_at, updated_at) values ${suppliers.join(', ')}`);
  const templates = TEMPLATES.map(
    ({ name, status, reason, supported }) =>
      `(gen_random_uuid(), '${name}', 'es', 'UTILITY', '${status}', '', 'Hola {{1}}, te esperamos mañana.', '', 1, '${reason}', '${name}', '[]', '[]', '', '', '', '', '', ${supported})`,
  );
  psql(
    'insert into whatsapp_inbox_template (id, name, language, category, status, header, body, footer, variables, rejected_reason, ' +
      `meta_id, body_examples, buttons, delete_state, header_format, submit_error, submit_error_code, submit_state, supported) values ${templates.join(', ')}`,
  );
}
