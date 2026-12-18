// What erplora.com's own test seed (`tests/e2e/panel/whatsapp_hub_seed.py` of its checkout, run by `seedErplora` of
// whatsapp-helpers.ts) leaves in `a` besides its number. No I/O here: whatsapp-helpers.ts runs the seed.

/** `a`'s templates as the seed keeps them after reading Meta's list (its `TEMPLATES`): one approved, one in review, one
 *  rejected with Meta's reason (INVALID_FORMAT) and one made in WhatsApp Manager with a photo header and a named
 *  variable, which the Hub cannot fill. Their `e2e_` names are deleted by cleanUp after a run. */
export const SEED_TEMPLATES = {
  approved: 'e2e_seed_recordatorio_cita',
  inReview: 'e2e_seed_oferta_color',
  rejected: 'e2e_seed_cambio_horario',
  manager: 'e2e_seed_bienvenida_foto',
} as const;
