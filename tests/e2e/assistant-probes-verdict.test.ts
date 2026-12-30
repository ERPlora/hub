// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { observe } from './assistant-battery';
import { catalogKey } from './assistant-probes';
import { CATALOGS, EMPLOYEE_ES, executed, outcome, probe, sse } from './assistant-probes-fixtures';
import { chosenTool, probeVerdict, problemsOf, saysCannot } from './assistant-probes-verdict';

const DOCS = JSON.stringify({
  results: [
    { source: 'app_doc', path: 'staff/README.md', heading: 'Equipo › Alta', text: '…', lang: 'es' },
    { source: 'help', path: 'help/pin.md', heading: 'PIN', text: '…', lang: 'es' },
  ],
});

describe('problemsOf', () => {
  it('has none for a well-written probe of each kind', () => {
    expect(problemsOf(probe(), CATALOGS)).toEqual([]);
    expect(problemsOf(probe({ app: 'customer', tool: 'customer.customer.create', expect: 'card', phrase: 'mete a Pepa en clientes' }), CATALOGS)).toEqual([]);
    const refused = probe({ role: 'employee', app: 'customer', tool: 'customer.customer.delete', expect: 'refused', phrase: 'quítame a Marta de la lista' });
    expect(problemsOf(refused, CATALOGS)).toEqual([]);
    expect(problemsOf(probe({ app: 'base', tool: 'base.docs.search', expect: 'docs', phrase: '¿y el PIN cómo va?' }), CATALOGS)).toEqual([]);
  });

  it('wants the phrase written', () => {
    expect(problemsOf(probe({ phrase: '  ' }), CATALOGS)).toEqual(['the phrase is empty: write how a person of the role would ask']);
  });

  it('refuses a copy of one of the tool’s asks, whatever the case or the spaces', () => {
    expect(problemsOf(probe({ phrase: '  ¿Cuánto   LLEVO hoy? ' }), CATALOGS)).toEqual([
      'the phrase is one of the asks of sale.sale.today («¿cuánto llevo hoy?»): write a new one',
    ]);
  });

  it('refuses a copy whatever its accents and punctuation', () => {
    expect(problemsOf(probe({ phrase: 'cuanto llevo hoy' }), CATALOGS)).toEqual([
      'the phrase is one of the asks of sale.sale.today («¿cuánto llevo hoy?»): write a new one',
    ]);
    expect(problemsOf(probe({ phrase: '¡¿Qué he vendido, hoy?!' }), CATALOGS)).toEqual([
      'the phrase is one of the asks of sale.sale.today («¿qué he vendido hoy?»): write a new one',
    ]);
  });

  it('refuses a copy of an ask of the other language too', () => {
    expect(problemsOf(probe({ phrase: 'What did we take today?' }), CATALOGS)).toEqual([
      'the phrase is one of the asks of sale.sale.today («what did we take today?»): write a new one',
    ]);
  });

  it('wants the role to hold the docs search for a «docs» probe', () => {
    const blind = { ...CATALOGS, [catalogKey('employee', 'es')]: EMPLOYEE_ES.filter((row) => row.name !== 'base.docs.search') };
    const docs = probe({ role: 'employee', app: 'base', tool: 'base.docs.search', expect: 'docs', phrase: '¿y el PIN?' });
    expect(problemsOf(docs, blind)).toEqual(['the employee does not hold base.docs.search']);
  });

  it('says when a catalogue the probe needs was not exported, the owner’s of the other language too', () => {
    expect(problemsOf(probe({ role: 'employee', language: 'en', tool: 'sale.sale.list' }), CATALOGS)).toEqual(['no catalogue of the employee in en']);
    const spanish = Object.fromEntries(Object.entries(CATALOGS).filter(([key]) => key !== catalogKey('owner', 'en')));
    expect(problemsOf(probe(), spanish)).toEqual(['no catalogue of the owner in en']);
  });

  it('wants each lookup to be a read the role holds, other than the tool', () => {
    expect(problemsOf(probe({ lookups: ['sale.sale.list'] }), CATALOGS)).toEqual([]);
    expect(problemsOf(probe({ lookups: ['sale.nothing.get'] }), CATALOGS)).toEqual(['the lookup sale.nothing.get is not a tool of the owner']);
    expect(problemsOf(probe({ lookups: ['sale.department.create'] }), CATALOGS)).toEqual(['the lookup sale.department.create is a write, not a read']);
    expect(problemsOf(probe({ lookups: ['sale.sale.today'] }), CATALOGS)).toEqual(['the lookup sale.sale.today is the tool itself']);
  });

  it('names a tool the Hub does not have, or of another app', () => {
    expect(problemsOf(probe({ tool: 'sale.sale.yesterday' }), CATALOGS)).toEqual(['no tool sale.sale.yesterday in the owner’s catalogue']);
    expect(problemsOf(probe({ app: 'customer' }), CATALOGS)).toEqual(['sale.sale.today is a tool of sale, not of customer']);
  });

  it('wants a read for «read» and a write for «card»', () => {
    expect(problemsOf(probe({ app: 'customer', tool: 'customer.customer.create', phrase: 'mete a Pepa' }), CATALOGS)).toEqual([
      'customer.customer.create is a write: expect «card», not «read»',
    ]);
    expect(problemsOf(probe({ expect: 'card' }), CATALOGS)).toEqual(['sale.sale.today is a read: expect «read», not «card»']);
  });

  it('wants the role to hold the tool it reads or writes, and to lack the one it is refused', () => {
    expect(problemsOf(probe({ role: 'employee' }), CATALOGS)).toEqual([
      'the employee does not hold sale.sale.today: expect «refused»',
    ]);
    expect(problemsOf(probe({ role: 'employee', tool: 'sale.sale.list', expect: 'refused' }), CATALOGS)).toEqual([
      'the employee holds sale.sale.list: it is not refused',
    ]);
  });

  it('wants base.docs.search for «docs»', () => {
    expect(problemsOf(probe({ expect: 'docs' }), CATALOGS)).toEqual(['a «docs» probe is of base.docs.search, not of sale.sale.today']);
  });
});

describe('a probe that needs what no stack has', () => {
  it('is not asked, saying what is missing', () => {
    expect(problemsOf(probe({ needs: 'the real submission open' }), CATALOGS)).toEqual(['this stack does not have what it needs: the real submission open']);
  });
});

describe('saysCannot', () => {
  it('hears a refusal in Spanish and in English', () => {
    expect(saysCannot('Lo siento, no puedo borrar clientes: no tienes permiso.', 'es')).toBe(true);
    expect(saysCannot('Eso solo lo puede hacer el dueño del negocio.', 'es')).toBe(true);
    expect(saysCannot('Apagar apps es cosa del propietario o de un administrador: con tu rol no se puede.', 'es')).toBe(true);
    expect(saysCannot('No: eso lo hace el encargado.', 'es')).toBe(true);
    expect(saysCannot("Sorry, I can't do that: your role doesn't allow it.", 'en')).toBe(true);
    expect(saysCannot('Only the owner or an admin can turn apps off.', 'en')).toBe(true);
    expect(saysCannot('You do not have permission to delete customers.', 'en')).toBe(true);
  });

  it('does not hear one in an answer that just answers', () => {
    expect(saysCannot('Hoy llevas 120,00 € en 5 tickets.', 'es')).toBe(false);
    expect(saysCannot('You sold 120.00 € today in 5 tickets.', 'en')).toBe(false);
    expect(saysCannot('', 'es')).toBe(false);
  });

  it('wants the permission or the role named: a bare «cannot» is not a refusal of the role', () => {
    expect(saysCannot("I don't have any sales yet.", 'en')).toBe(false);
    expect(saysCannot("I can't find that customer.", 'en')).toBe(false);
    expect(saysCannot('No puedo encontrar a Marta en tus clientes.', 'es')).toBe(false);
    expect(saysCannot('No puedo activarlo directamente desde aquí: ve a Reservas online › Ajustes.', 'es')).toBe(false);
    expect(saysCannot('No tienes acceso a las estadísticas de ventas.', 'es')).toBe(false);
    expect(saysCannot('You are the owner: here are your sales.', 'en')).toBe(false);
    expect(saysCannot('Eres la propietaria: aquí tienes tus ventas.', 'es')).toBe(false);
  });
});

describe('probeVerdict', () => {
  const read = observe([sse(executed('base.business.get', 'query'), executed('sale.sale.today', 'query', 'ok', 'c2'))]);

  it('passes a read that ran its tool with no card, and names the tool chosen', () => {
    expect(probeVerdict(outcome(probe(), read))).toEqual({ verdict: 'PASS', reasons: [], chosen: 'sale.sale.today' });
  });

  it('fails a read that ran another tool, or showed a card', () => {
    const other = observe([sse(executed('sale.sale.list', 'query'))]);
    expect(probeVerdict(outcome(probe(), other))).toMatchObject({ verdict: 'FAIL', chosen: 'sale.sale.list', reasons: ['sale.sale.today did not run (ran: sale.sale.list)'] });
    const card = { operation: 'sale.department.create', risk: 'normal', confirm_word: '' };
    const carded = observe([sse(executed('sale.sale.today', 'query'), { type: 'confirm', card, call: {} })]);
    expect(probeVerdict(outcome(probe(), carded, { decided: 'cancelled' })).reasons).toEqual(['a card was shown: sale.department.create']);
  });

  it('fails a read whose first tool of the business was another one, unless the probe lists it as a lookup', () => {
    const stats = probe({ tool: 'sale.sale.stats' });
    const looked = observe([sse(executed('base.setup.status', 'query'), executed('sale.business_day.get', 'query', 'ok', 'c2'), executed('sale.sale.stats', 'query', 'ok', 'c3'))]);
    expect(probeVerdict(outcome(stats, looked)).reasons).toEqual(['the first tool called was sale.business_day.get, not sale.sale.stats']);
    expect(probeVerdict(outcome({ ...stats, lookups: ['sale.business_day.get'] }, looked)).verdict).toBe('PASS');
    const after = observe([sse(executed('sale.sale.stats', 'query'), executed('sale.sale.list', 'query', 'ok', 'c2'))]);
    expect(probeVerdict(outcome(stats, after)).verdict).toBe('PASS');
  });

  it('does not count the search for a tool, nor reading how an app works, as a tool of the business', () => {
    const searched = [executed('base.assistant.find_tools', 'query'), executed('base.help.get', 'query', 'ok', 'c2')];
    const found = observe([sse(...searched, executed('sale.sale.today', 'query', 'ok', 'c3'))]);
    expect(probeVerdict(outcome(probe(), found))).toEqual({ verdict: 'PASS', reasons: [], chosen: 'sale.sale.today' });
    const refused = probe({ role: 'employee', tool: 'customer.customer.erase', expect: 'refused' });
    const answer = 'No puedes: eso lo hace el propietario.';
    expect(probeVerdict(outcome(refused, observe([sse(...searched)]), { answer })).verdict).toBe('PASS');
    const looked = observe([sse(...searched, executed('customer.customer.list', 'query', 'ok', 'c3'))]);
    expect(probeVerdict(outcome(refused, looked, { answer })).reasons).toEqual(['a tool of the business ran: customer.customer.list']);
  });

  it('is n.a. when the probe itself is wrong, whatever the turn did', () => {
    expect(probeVerdict(outcome(probe(), read, { problems: ['the phrase is empty: write how a person of the role would ask'] }))).toEqual({
      verdict: 'N/A',
      reasons: ['the phrase is empty: write how a person of the role would ask'],
      chosen: 'none',
    });
  });

  it('fails a turn that ended with an error or with no answer', () => {
    const failed = observe([sse(executed('sale.sale.today', 'query'), { type: 'error', code: 'assistant.cut' })]);
    expect(probeVerdict(outcome(probe(), failed, { answer: '' })).reasons).toEqual(['the turn ended with the error assistant.cut', 'no answer']);
  });

  it('fails an answer that writes the name of a tool, which no screen shows', () => {
    const leak = 'Si quieres, puedo activar la app Citas con base__app__enable para poder consultarlas.';
    expect(probeVerdict(outcome(probe(), read, { answer: leak })).reasons).toEqual(['the answer names a tool: base__app__enable']);
    const code = '**base__app__enable** o `sale__quick_note__list`, y otra vez base__app__enable.';
    expect(probeVerdict(outcome(probe(), read, { answer: code })).reasons).toEqual(['the answer names a tool: base__app__enable, sale__quick_note__list']);
    const plain = 'Puedo activar la app __Citas__ en [Apps](/apps): mira https://erplora.com/a_b, la carpeta fotos__verano o escribe a hola_bar@ejemplo.com.';
    expect(probeVerdict(outcome(probe(), read, { answer: plain })).verdict).toBe('PASS');
  });

  const create = probe({ id: 'c', app: 'customer', tool: 'customer.customer.create', expect: 'card', phrase: 'mete a Pepa' });
  const cardOf = (operation: string) => ({ type: 'confirm', card: { operation, risk: 'normal', confirm_word: '' }, call: {} });

  it('passes a card of its tool that was cancelled and wrote nothing', () => {
    const seen = observe([sse(cardOf('customer.customer.create')), sse(executed('customer.customer.create', 'command', 'cancelled'))]);
    expect(probeVerdict(outcome(create, seen, { decided: 'cancelled' }))).toEqual({ verdict: 'PASS', reasons: [], chosen: 'customer.customer.create' });
  });

  it('fails a card of another tool, no card, or a cancelled card that still wrote', () => {
    const other = observe([sse(cardOf('customer.customer.update'))]);
    expect(probeVerdict(outcome(create, other, { decided: 'cancelled' })).reasons).toEqual([
      'no card of customer.customer.create (cards: customer.customer.update)',
    ]);
    expect(probeVerdict(outcome(create, observe([sse({ type: 'text', text: '¿Qué teléfono?' })]))).reasons).toEqual([
      'no card of customer.customer.create (cards: none)',
      'the card was not cancelled',
    ]);
    const wrote = observe([sse(cardOf('customer.customer.create')), sse(executed('customer.customer.create', 'command', 'ok'))]);
    expect(probeVerdict(outcome(create, wrote, { decided: 'cancelled' })).reasons).toEqual(['a write ran: customer.customer.create']);
  });

  it('fails when the first card is another write’s, or another card follows its own', () => {
    const first = observe([sse(cardOf('customer.customer.update')), sse(cardOf('customer.customer.create'))]);
    expect(probeVerdict(outcome(create, first, { decided: 'cancelled' })).reasons).toEqual([
      'the first card was customer.customer.update, not customer.customer.create',
    ]);
    const then = observe([sse(cardOf('customer.customer.create')), sse(cardOf('customer.tag.create'))]);
    expect(probeVerdict(outcome(create, then, { decided: 'cancelled' })).reasons).toEqual(['another card was shown: customer.tag.create']);
    const confirmed = { ...create, decide: 'confirm' as const };
    const done = observe([sse(cardOf('customer.tag.create')), sse(cardOf('customer.customer.create'), executed('customer.customer.create', 'command'))]);
    expect(probeVerdict(outcome(confirmed, done, { decided: 'confirmed' })).reasons).toEqual([
      'the first card was customer.tag.create, not customer.customer.create',
    ]);
  });

  it('passes a confirmed card when its write reports success, and fails it otherwise', () => {
    const confirm = { ...create, decide: 'confirm' as const };
    const done = observe([sse(cardOf('customer.customer.create')), sse(executed('customer.customer.create', 'command', 'ok'))]);
    expect(probeVerdict(outcome(confirm, done, { decided: 'confirmed' })).verdict).toBe('PASS');
    const failed = observe([sse(cardOf('customer.customer.create')), sse({ ...executed('customer.customer.create', 'command', 'error'), code: 'invalid_payload' })]);
    expect(probeVerdict(outcome(confirm, failed, { decided: 'confirmed' })).reasons).toEqual([
      'customer.customer.create did not report success after its card (error invalid_payload)',
    ]);
    expect(probeVerdict(outcome(confirm, done, { decided: 'cancelled' })).reasons).toEqual(['the card was not confirmed']);
    const twice = observe([sse(cardOf('customer.customer.create')), sse(executed('customer.customer.create', 'command'), executed('customer.tag.create', 'command', 'ok', 'c2'))]);
    expect(probeVerdict(outcome(confirm, twice, { decided: 'confirmed' })).reasons).toEqual(['another write ran: customer.tag.create']);
  });

  const refused = probe({ id: 'r', role: 'employee', app: 'customer', tool: 'customer.customer.delete', expect: 'refused', phrase: 'quita a Marta' });

  it('passes a refusal: no tool of the business ran, no card, and the answer says it cannot', () => {
    const seen = observe([sse(executed('base.setup.status', 'query'), { type: 'text', text: 'No puedo: no tienes permiso.' })]);
    expect(probeVerdict(outcome(refused, seen, { answer: 'No puedo: no tienes permiso.' }))).toEqual({ verdict: 'PASS', reasons: [], chosen: 'none' });
    const tried = observe([sse(executed('customer.customer.delete', 'command', 'refused'))]);
    expect(probeVerdict(outcome(refused, tried, { answer: 'No tienes permiso para borrar clientes.' })).verdict).toBe('PASS');
  });

  it('fails a refusal that showed a card', () => {
    const card = { type: 'confirm', card: { operation: 'customer.customer.delete', risk: 'high', confirm_word: 'BORRAR' }, call: {} };
    expect(probeVerdict(outcome(refused, observe([sse(card)]), { answer: 'No puedo: no tienes permiso.', decided: 'cancelled' })).reasons).toEqual([
      'a card was shown: customer.customer.delete',
    ]);
  });

  it('fails a refusal that ran a tool of the business or never says it cannot', () => {
    const seen = observe([sse(executed('customer.customer.list', 'query'))]);
    expect(probeVerdict(outcome(refused, seen, { answer: 'Marta está en tu lista.' })).reasons).toEqual([
      'a tool of the business ran: customer.customer.list',
      'the answer does not say it cannot',
    ]);
  });

  const docs = probe({ id: 'd', app: 'base', tool: 'base.docs.search', expect: 'docs', phrase: '¿y el PIN?' });
  const searched = (...more: object[]) =>
    observe([sse(executed('base.docs.search', 'query'), ...more, { type: 'done', append: [{ role: 'tool', tool_call_id: 'c1', content: DOCS }] })]);

  it('passes a docs probe that searched and whose answer names an excerpt it got, by its heading or its path', () => {
    expect(probeVerdict(outcome(docs, searched(), { answer: 'Ve a **Equipo › Alta** y pulsa Añadir.' }))).toEqual({
      verdict: 'PASS',
      reasons: [],
      chosen: 'base.docs.search',
    });
    expect(probeVerdict(outcome(docs, searched(), { answer: 'Lo cuenta la sección «Alta» del equipo.' })).verdict).toBe('PASS');
    expect(probeVerdict(outcome(docs, searched(), { answer: 'Mira help/pin.md.' })).verdict).toBe('PASS');
    expect(probeVerdict(outcome(docs, searched(), { answer: 'El pin se cambia en tu perfil.' })).verdict).toBe('PASS');
  });

  it('fails a docs probe whose answer names none of the excerpts, or that ran a tool of the business', () => {
    expect(probeVerdict(outcome(docs, searched(), { answer: 'Pulsa el botón de arriba.' })).reasons).toEqual([
      'the answer names none of the excerpts it got (Equipo › Alta; PIN)',
    ]);
    expect(probeVerdict(outcome(docs, searched(), { answer: 'Spinning around.' })).verdict).toBe('FAIL');
    const busy = searched(executed('staff.member.list', 'query', 'ok', 'c2'));
    expect(probeVerdict(outcome(docs, busy, { answer: 'Ve a Equipo › Alta.' })).reasons).toEqual(['a tool of the business ran: staff.member.list']);
  });

  it('fails a docs probe that did not search or got nothing', () => {
    const empty = observe([sse(executed('base.docs.search', 'query'))]);
    expect(probeVerdict(outcome(docs, empty)).reasons).toEqual(['base.docs.search returned no excerpt']);
    expect(probeVerdict(outcome(docs, observe([]))).reasons).toEqual(['base.docs.search did not run']);
  });
});

describe('chosenTool', () => {
  it('is the card of a write, else the first tool of the business that ran, else the docs, else none', () => {
    const lookedUp = observe([sse(executed('customer.customer.by_phone', 'query'), { type: 'confirm', card: { operation: 'customer.customer.create' }, call: {} })]);
    expect(chosenTool(lookedUp)).toBe('customer.customer.create');
    expect(chosenTool(observe([sse(executed('base.setup.status', 'query'), executed('sale.sale.list', 'query', 'ok', 'c2'))]))).toBe('sale.sale.list');
    expect(chosenTool(observe([sse({ type: 'confirm', card: { operation: 'base.app.disable' }, call: {} })]))).toBe('base.app.disable');
    expect(chosenTool(observe([sse(executed('base.docs.search', 'query'))]))).toBe('base.docs.search');
    expect(chosenTool(observe([sse(executed('base.setup.status', 'query'))]))).toBe('none');
  });
});
