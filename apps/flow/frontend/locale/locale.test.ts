// The flow app's UI texts: English source + Spanish, kept by hand next to the pages. This test is their
// guardrail: same keys and placeholders in both languages, nothing empty, every key a page, a component or
// a helper uses exists, and the screens' established words are kept.
import { describe, expect, it } from 'vitest';

import { appCatalogues, expectWords, itChecksAppCatalogues } from '../../../../base/frontend/__tests__/app-catalogues';
import en from './en.json';
import es from './es.json';

const CATALOGUES = appCatalogues('flow', en, es);
const { EN, ES } = CATALOGUES;

describe('flow catalogues (en source + es)', () => {
  itChecksAppCatalogues(CATALOGUES, { placeholders: 'and plural forms', ticketFigures: ['flow.fields.avg_ticket', 'flow.fields.tickets'] });

  it('never use the characters vue-i18n reads as syntax (@ links, {{ }}) by accident', () => {
    for (const [key, message] of [...EN, ...ES]) {
      expect(message, key).not.toMatch(/@|\{\{/);
    }
  });

  it('name every run status, trigger, step, operator and test outcome the server knows', () => {
    for (const status of ['running', 'waiting', 'succeeded', 'stopped', 'failed', 'cancelled']) expect(EN.has(`flow.history.statuses.${status}`), status).toBe(true);
    for (const kind of ['event', 'schedule', 'at', 'manual']) expect(EN.has(`flow.trigger.kinds.${kind}`), kind).toBe(true);
    for (const kind of ['command', 'query', 'condition', 'delay']) expect(EN.has(`flow.steps.add.${kind}`), kind).toBe(true);
    for (const op of ['eq', 'neq', 'in', 'exists', 'contains', 'gt', 'gte', 'lt', 'lte']) expect(EN.has(`flow.steps.operators.${op}`), op).toBe(true);
    for (const outcome of ['high_risk', 'would_run', 'stops_here', 'cannot_tell', 'waits', 'refused', 'not_allowed', 'unavailable', 'not_reached']) {
      expect(EN.has(`flow.test.outcomes.${outcome}`), outcome).toBe(true);
    }
    for (const outcome of ['done', 'found', 'not_found', 'passed', 'stopped', 'waiting', 'waited', 'failed']) expect(EN.has(`flow.history.log.${outcome}`), outcome).toBe(true);
  });

  it('name the list’s default order by what it does: the last touched come first', () => {
    // FlowList sorts this option by `-updated_at`, so the one changed most recently is at the top.
    expectWords(CATALOGUES, [['flow.list.sortUpdated', 'Last touched', 'Últimas tocadas primero']]);
  });

  it('keep the old screens’ words: list, editor, tabs, steps, permissions, gallery', () => {
    expectWords(CATALOGUES, [
      ['flow.title', 'Automations', 'Automatizaciones'],
      ['flow.list.new', 'New automation', 'Nueva automatización'],
      ['flow.list.heading', 'Your automations', 'Tus automatizaciones'],
      ['flow.list.search', 'Search automation…', 'Buscar automatización…'],
      ['flow.list.count', 'Showing {shown} of {total}', 'Se ven {shown} de {total}'],
      ['flow.list.noMatch', 'Nothing here matches that.', 'Aquí no hay nada que encaje con eso.'],
      ['flow.list.clear', 'Show them all again', 'Volver a verlas todas'],
      ['flow.list.bulkEnable', 'Turn it on | Turn them on', 'Encenderla | Encenderlas'],
      ['flow.list.bulkPause', 'Pause it | Pause them', 'Ponerla en pausa | Ponerlas en pausa'],
      ['flow.list.duplicate', 'Make a copy', 'Hacer una copia'],
      ['flow.list.deleteYes', 'Yes, delete it', 'Sí, bórrala'],
      ['flow.list.deleteNo', 'Leave it', 'Déjala'],
      ['flow.active', 'Active', 'Activa'],
      ['flow.paused', 'Paused', 'En pausa'],
      ['flow.unnamed', 'Untitled automation', 'Automatización sin nombre'],
      ['flow.steps.add.command', 'Do something', 'Hacer algo'],
      ['flow.steps.add.query', 'Look something up', 'Consultar algo'],
      ['flow.steps.add.condition', 'Only continue if…', 'Solo sigue si…'],
      ['flow.steps.add.delay', 'Wait', 'Esperar'],
      ['flow.steps.none', 'No steps yet. Add the first thing this automation should do.', 'Todavía no hay pasos. Añade lo primero que debe hacer esta automatización.'],
      ['flow.trigger.when', 'When this happens…', 'Cuando pase esto…'],
      ['flow.editor.tabs.steps', 'Steps', 'Pasos'],
      ['flow.editor.tabs.test', 'Try it', 'Probar'],
      ['flow.editor.tabs.permissions', 'Permissions', 'Permisos'],
      ['flow.editor.tabs.history', 'History', 'Historial'],
      ['flow.editor.save', 'Save', 'Guardar'],
      ['flow.editor.saving', 'Saving…', 'Guardando…'],
      ['flow.permissions.grantAll', 'Allow everything it needs', 'Autorizar todo lo que necesita'],
      ['flow.permissions.missing', 'Waiting for your permission', 'Falta tu permiso'],
      ['flow.permissions.granted', 'Allowed', 'Autorizado'],
      ['flow.history.empty', 'It has not run yet.', 'Todavía no se ha ejecutado.'],
      ['flow.gallery.use', 'Use this one', 'Usar esta'],
      ['flow.gallery.guide', 'How does this work?', '¿Cómo funciona esto?'],
      ['flow.drafts.heading', 'Proposed by the assistant', 'Propuestas por el asistente'],
      ['flow.drafts.badge', 'Draft', 'Borrador'],
    ]);
  });

  it('name an event by what really happens: the moves of a merge and the erasure of personal data', () => {
    // Appointments and sales are re-pointed only when two customer cards are merged, never when the professional
    // changes; erasing a customer empties the personal data of their reservations and vouchers, which stay.
    expectWords(CATALOGUES, [
      ['flow.events.appointment__appointment__reassigned', "a customer's appointments move to another card as two are merged", 'las citas de un cliente pasan a otra ficha, al unir dos'],
      ['flow.events.sale__sale__reassigned', "a customer's sales move to another card as two are merged", 'las ventas de un cliente pasan a otra ficha, al unir dos'],
      ['flow.events.reservation__customer__erased', "the personal data of a customer's reservations are erased", 'se borran los datos personales de las reservas de un cliente'],
      ['flow.events.service__grant__erased', "the personal data of a customer's vouchers are erased", 'se borran los datos personales de los bonos de un cliente'],
    ]);
  });

  it('say in plain English that someone who may do an action needing approval does it', () => {
    // System › Logs names this event with this text, the owner voiding a sale among others.
    expectWords(CATALOGUES, [
      ['flow.events.base__approval__noted', 'someone who is allowed does an action that needs approval', 'alguien con permiso hace una acción que pide aprobación'],
    ]);
  });

  it('name a datum taken by its id apart from the one without it whenever Spanish does, never by dropping «_id» (hub#5444)', () => {
    const fields = (catalogue: object) => (catalogue as { flow: { fields: Record<string, string> } }).flow.fields;
    const [english, spanish] = [fields(en), fields(es)];
    const blurred = Object.keys(english)
      .filter((key) => key.endsWith('_id') && key.slice(0, -3) in english)
      .filter((key) => spanish[key] !== spanish[key.slice(0, -3)] && english[key] === english[key.slice(0, -3)])
      .map((key) => `${key}: «${english[key]}», as ${key.slice(0, -3)}; in Spanish «${spanish[key]}»`);
    expect(blurred).toEqual([]);
    expectWords(CATALOGUES, [
      ['flow.fields.tax_id', 'Tax ID', 'NIF'],
      ['flow.fields.tax', 'Tax', 'Impuesto'],
      ['flow.fields.method_id', 'Payment method', 'Método de pago'],
      ['flow.fields.recurring_id', 'Repeating series', 'Serie periódica'],
      ['flow.fields.member_id', 'Team member', 'Persona del equipo'],
    ]);
  });

  it('quote in English with English quotation marks, never the Spanish «»', () => {
    for (const [key, message] of EN) expect(message, key).not.toMatch(/[«»]/);
    expect(EN.get('flow.quoted')).toBe('“{text}”');
    expect(ES.get('flow.quoted')).toBe('«{text}»');
  });

  it('leave the amounts and times of the gallery cards to the data, never written by hand', () => {
    for (const [key, message] of [...EN, ...ES].filter(([name]) => name.startsWith('flow.gallery.cards.'))) {
      expect(message, key).not.toMatch(/\d{1,2}:\d{2}|\d[.,]\d{2}\s?€|€\s?\d/);
    }
  });
});
