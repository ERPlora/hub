import { describe, expect, it } from 'vitest';

import { addressList, fieldError, mailboxes, separated } from './addresses';

describe('addressList', () => {
  it('takes the addresses separated by commas or semicolons, without blanks', () => {
    expect(addressList(' ana@gestoria.example, luis@gestoria.example;; ')).toEqual(['ana@gestoria.example', 'luis@gestoria.example']);
    expect(addressList('')).toEqual([]);
  });

  it('takes the address of «Name <address>» pasted from a mail program, also with a comma in a quoted name', () => {
    expect(addressList('Ana López <ana.lopez@gmail.com>, "Ferrer, Lucía" <lucia@cliente.example>')).toEqual([
      'ana.lopez@gmail.com',
      'lucia@cliente.example',
    ]);
  });
});

describe('mailboxes', () => {
  it('reads each address with the name written before it, as mail programs copy them', () => {
    expect(mailboxes('Ana López <ana.lopez@gmail.com>; "Ferrer, Lucía" <lucia@cliente.example>,<pablo@x.example>')).toEqual([
      { address: 'ana.lopez@gmail.com', name: 'Ana López' },
      { address: 'lucia@cliente.example', name: 'Ferrer, Lucía' },
      { address: 'pablo@x.example', name: '' },
    ]);
  });

  it('takes addresses without a name one by one, also when only spaces separate them', () => {
    expect(mailboxes(' jorge@x.example  ana@x.example;\nluis@x.example ')).toEqual([
      { address: 'jorge@x.example', name: '' },
      { address: 'ana@x.example', name: '' },
      { address: 'luis@x.example', name: '' },
    ]);
    expect(mailboxes(' ,; ')).toEqual([]);
  });

  it('takes a line break between named addresses as the end of one, as in a list pasted one per line', () => {
    expect(mailboxes('Ana López <ana@x.example>\nLuis Gil <luis@x.example>')).toEqual([
      { address: 'ana@x.example', name: 'Ana López' },
      { address: 'luis@x.example', name: 'Luis Gil' },
    ]);
  });

  it('keeps what is not an address as written, for the server to refuse', () => {
    expect(mailboxes('Ana <ana@@x.example>, <>')).toEqual([{ address: 'ana@@x.example', name: 'Ana' }]);
  });
});

describe('separated', () => {
  it('says whether a comma or a semicolon outside a quoted name or the brackets ends an address', () => {
    expect(separated('ana@x.example,')).toBe(true);
    expect(separated('Ana <ana@x.example>;')).toBe(true);
    expect(separated('"Ferrer, Lu')).toBe(false);
    expect(separated('Ana <ana,x')).toBe(false);
    expect(separated('Ana López')).toBe(false);
  });
});

describe('fieldError', () => {
  it('says the refusal of a field, or of one of its addresses', () => {
    expect(fieldError({ subject: 'Write the subject.' }, 'subject')).toBe('Write the subject.');
    expect(fieldError({ 'to.1': 'Enter a valid email address.' }, 'to')).toBe('Enter a valid email address.');
    expect(fieldError({ total: 'x' }, 'to')).toBe('');
  });
});
