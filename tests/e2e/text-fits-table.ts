// The question and the answer with a table that screens-text-fits.spec.ts plays to the assistant, in each language.

/** The languages the walk reads the Hub in. */
export type Language = 'es' | 'en';

/** What the person asks the assistant for, and its answer: a table as wide as a real one, four columns and a long note
 *  in the last. */
export const TABLE_TURN: Readonly<Record<Language, { ask: string; answer: string }>> = {
  es: {
    ask: 'Hazme una tabla con mis servicios de color: nombre, duración, precio y una nota larga de para quién es cada uno',
    answer: [
      'Estos son tus servicios de color:',
      '',
      '| Servicio | Duración | Precio | Nota |',
      '| --- | --- | --- | --- |',
      '| Tinte raíz | 60 min | 35,00 € | Es una opción ideal para quien quiere cubrir canas en la raíz entre colores completos. |',
      '| Mechas balayage | 150 min | 85,00 € | Para quien busca un efecto natural y luminoso con poco mantenimiento. |',
      '| Baño de color | 45 min | 30,00 € | Perfecto para refrescar el tono y dar brillo; requiere confirmación previa. |',
      '| Decoloración | 120 min | 70,00 € | Para quien quiere un cambio radical; se recomienda reservar online. |',
    ].join('\n'),
  },
  en: {
    ask: 'Make me a table of my colour services: name, duration, price and a long note on who each one is for',
    answer: [
      'These are your colour services:',
      '',
      '| Service | Duration | Price | Note |',
      '| --- | --- | --- | --- |',
      '| Root colour | 60 min | €35.00 | An ideal choice for whoever wants to cover grey roots between full colours. |',
      '| Balayage highlights | 150 min | €85.00 | For whoever wants a natural, luminous effect with little maintenance. |',
      '| Colour gloss | 45 min | €30.00 | Perfect to refresh the tone and add shine; needs previous confirmation. |',
      '| Bleaching | 120 min | €70.00 | For whoever wants a radical change; booking online is recommended. |',
    ].join('\n'),
  },
};
/** The rows of that table, without its headings. */
export const TABLE_ROWS = 4;
