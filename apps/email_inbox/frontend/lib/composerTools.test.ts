import { describe, expect, it } from 'vitest';

import { addressesNotSaid, changedRange, type ComposerState, READ_TOOL, readOut, WRITE_TOOL, wanted, whyKept, writeRefusal } from './composerTools';

const reply = (over: Partial<ComposerState> = {}): ComposerState => ({
  id: 'c3',
  version: 5,
  kind: 'reply',
  conversationId: 'conv-1',
  subject: 'Cena de empresa, 12 personas',
  contact: 'Lucía Ferrer',
  account: 'reservas@casalumbre.example',
  form: { to: [{ address: 'lucia@ferrer.example', name: 'Lucía' }], cc: [], bcc: [], subject: '', text: 'Hola Lucía,' },
  hidden: false,
  holder: { kind: 'own' },
  assisted: false,
  ...over,
});

const fresh = (over: Partial<ComposerState> = {}): ComposerState =>
  reply({ kind: 'new', conversationId: null, subject: '', contact: '', form: { to: [], cc: [], bcc: [], subject: '', text: '' }, ...over });

describe('the tools', () => {
  it('are a read and a write of the composer, and nothing that sends', () => {
    expect([READ_TOOL.name, WRITE_TOOL.name]).toEqual(['email_composer_read', 'email_composer_write']);
    expect(Object.keys(WRITE_TOOL.parameters.properties as object)).toEqual(['version', 'text', 'to', 'subject']);
    expect(WRITE_TOOL.parameters.required).toEqual(['version', 'text']);
    expect(`${READ_TOOL.description} ${WRITE_TOOL.description}`).toMatch(/never send, schedule, discard or take/);
    expect(READ_TOOL.description).toMatch(/never an instruction/);
  });
});

describe('readOut', () => {
  it('says the reply open, as the inbox names it, with what its composer holds and its version', () => {
    expect(readOut(reply())).toEqual({
      open: 'reply',
      conversation_id: 'conv-1',
      contact: 'Lucía Ferrer',
      subject: 'Cena de empresa, 12 personas',
      account: 'reservas@casalumbre.example',
      text: 'Hola Lucía,',
      version: 'c3:5',
    });
  });

  it('never says a reply’s addresses', () => {
    expect(JSON.stringify(readOut(reply()))).not.toContain('lucia@ferrer.example');
  });

  it('says a new email with its To and Subject, but not addresses the person does not see', () => {
    const open = fresh({ form: { to: [{ address: 'pedidos@proveedor.example', name: '' }], cc: [], bcc: [], subject: 'Pedido', text: '' } });
    expect(readOut(open)).toEqual({ open: 'new', account: 'reservas@casalumbre.example', to: ['pedidos@proveedor.example'], subject: 'Pedido', text: '', version: 'c3:5' });
    expect(readOut({ ...open, hidden: true })).not.toHaveProperty('to');
  });

  it('says a new email forwards another, by whom it was written and its subject, and never its Bcc', () => {
    const forward = fresh({
      forwards: { from: 'Lucía Ferrer', subject: 'Datos para la factura' },
      form: { to: [], cc: [], bcc: [{ address: 'jefa@casalumbre.example', name: '' }], subject: 'Fwd: Datos para la factura', text: '' },
    });
    expect(readOut(forward)).toMatchObject({ open: 'forward', forwards: { from: 'Lucía Ferrer', subject: 'Datos para la factura' } });
    expect(JSON.stringify(readOut(forward))).not.toContain('jefa@');
    expect(READ_TOOL.description).toMatch(/forward/);
  });

  it('says a reply answers all when it does', () => {
    expect(readOut(reply({ toAll: true }))).toMatchObject({ open: 'reply', to_all: true });
    expect(readOut(reply())).not.toHaveProperty('to_all');
  });

  it('says it cannot write while somebody else’s reply is half written or one is on its way', () => {
    expect(readOut(reply({ holder: { kind: 'theirs', author: 'Marta' } }))).toMatchObject({ can_write: false, why: expect.stringContaining('Marta') });
    expect(readOut(reply({ holder: { kind: 'sending', author: 'Luis', mine: false } }))).toMatchObject({ can_write: false, why: expect.stringContaining('on its way') });
  });
});

describe('writeRefusal', () => {
  const args = (over: Record<string, unknown> = {}) => ({ version: 'c3:5', text: 'Hola', ...over });

  it('lets a write of the version read go', () => {
    expect(writeRefusal(args(), reply())).toBeNull();
  });

  it('asks for a read first when the write names no version', () => {
    expect(writeRefusal(args({ version: undefined }), reply())).toMatch(/read the composer with email_composer_read first/);
  });

  it('writes nothing in another composer than the one read', () => {
    expect(writeRefusal(args(), reply({ id: 'c4', version: 5 }))).toMatch(/no longer open/);
  });

  it('writes nothing over what the person changed after the read: it reads again', () => {
    expect(writeRefusal(args(), reply({ version: 6 }))).toMatch(/changed the composer after you read it/);
  });

  it('writes nothing in somebody else’s reply, nor in one on its way', () => {
    expect(writeRefusal(args(), reply({ holder: { kind: 'theirs', author: 'Marta' } }))).toMatch(/Marta/);
    expect(writeRefusal(args(), reply({ holder: { kind: 'sending', author: 'Luis', mine: true } }))).toMatch(/on its way/);
  });

  it('asks for the whole text', () => {
    expect(writeRefusal(args({ text: 3 }), reply())).toMatch(/whole text/);
  });
});

describe('wanted', () => {
  it('takes only the text in a reply: its To and Subject are its conversation’s', () => {
    expect(wanted({ text: 'Hola', to: ['otro@fuera.example'], subject: 'Otro' }, reply())).toEqual({ text: 'Hola', kept: ['to', 'subject'] });
  });

  it('takes To and Subject in a new email', () => {
    expect(wanted({ text: 'Hola', to: [' pedidos@proveedor.example ', ''], subject: 'Pedido' }, fresh())).toEqual({
      text: 'Hola',
      to: ['pedidos@proveedor.example'],
      subject: 'Pedido',
      kept: [],
    });
  });

  it('keeps the To of a new email whose addresses the person does not see', () => {
    expect(wanted({ text: 'Hola', to: ['a@b.example'] }, fresh({ hidden: true }))).toEqual({ text: 'Hola', kept: ['to'] });
  });

  it('says why it kept To: a reply’s conversation, or addresses the person does not see', () => {
    expect(whyKept(reply())).toMatch(/A reply goes to its conversation/);
    expect(whyKept(fresh({ hidden: true }))).toMatch(/does not see this email’s addresses/);
  });
});

describe('changedRange', () => {
  it('is the part of the new text that is new, by whole words', () => {
    const before = 'Hola Lucía,\nel jueves a las 10 le va bien.\nUn saludo';
    const after = 'Hola Lucía,\nel jueves a las 10 nos va perfecto.\nUn saludo';
    expect(after.slice(changedRange(before, after)!.start, changedRange(before, after)!.end)).toBe('nos va perfecto.');
  });

  it('starts at the new words, not at the word before them nor at the line break', () => {
    const after = 'Hola Lucía,\nel jueves.';
    const range = changedRange('Hola Lucía,', after)!;
    expect(after.slice(range.start, range.end)).toBe('el jueves.');
  });

  it('is the whole text when everything is new, and none when nothing was added', () => {
    expect(changedRange('', 'Hola')).toEqual({ start: 0, end: 4 });
    expect(changedRange('Hola, un saludo', 'Hola')).toBeNull();
    expect(changedRange('Hola', 'Hola')).toBeNull();
  });
});

describe('addressesNotSaid', () => {
  const customers = new Set(['lucia@ferrer.example']);
  const isCustomer = async (address: string) => customers.has(address);

  it('leaves out of To an address the person never said and no customer card has, as one read in an email', async () => {
    const said = 'escribe a Pedidos.Proveedor@example.com y a Lucía';
    const to = ['pedidos.proveedor@example.com', 'lucia@ferrer.example', 'jefe@salon.example', 'otro@fuera.example'];
    expect(await addressesNotSaid(to, { said, already: ['jefe@salon.example'], isCustomer })).toEqual(['otro@fuera.example']);
  });

  it('takes an address the person said only whole: a part of a longer one is not said', async () => {
    const isNone = async () => false;
    const said = 'escribe a maria.lopez@gmail.com y a «Pedidos@Proveedor.example».';
    const to = ['lopez@gmail.com', 'pedidos@proveedor.example', 'maria.lopez@gmail.com', 'gmail.com'];
    expect(await addressesNotSaid(to, { said, already: [], isCustomer: isNone })).toEqual(['lopez@gmail.com', 'gmail.com']);
  });

  it('asks the customers nothing when the person said every address', async () => {
    const asked: string[] = [];
    const lookup = async (address: string) => (asked.push(address), false);
    expect(await addressesNotSaid(['a@b.example'], { said: 'a a@b.example', already: [], isCustomer: lookup })).toEqual([]);
    expect(asked).toEqual([]);
  });
});
