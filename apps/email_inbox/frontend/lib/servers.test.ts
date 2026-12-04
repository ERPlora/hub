// The servers of an account as a form holds them: written by hand from the usual ports, read back from Settings.
import { describe, expect, it } from 'vitest';

import { account } from '../__tests__/mount-inbox';
import { emptyServers, serversOf } from './servers';

describe('emptyServers', () => {
  it('starts from the ports with SSL/TLS and the address as the user of both', () => {
    expect(emptyServers('ana@salon.example')).toEqual({
      imap_host: '',
      imap_port: 993,
      imap_security: 'ssl',
      imap_username: 'ana@salon.example',
      smtp_host: '',
      smtp_port: 465,
      smtp_security: 'ssl',
      smtp_username: 'ana@salon.example',
    });
  });
});

describe('serversOf', () => {
  it('reads the servers Settings gives an account, the usual ones for what it does not give', () => {
    const row = account({ imap_host: 'imap.x.example', imap_port: 143, imap_security: 'starttls', imap_username: 'u', smtp_host: 'smtp.x.example' });
    expect(serversOf(row)).toEqual({
      imap_host: 'imap.x.example',
      imap_port: 143,
      imap_security: 'starttls',
      imap_username: 'u',
      smtp_host: 'smtp.x.example',
      smtp_port: 465,
      smtp_security: 'ssl',
      smtp_username: 'citas@salon.example',
    });
  });
});
