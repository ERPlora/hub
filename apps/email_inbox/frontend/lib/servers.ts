// The servers of an account as a form holds them. Written by hand, they start from the ports most providers use with
// SSL/TLS (993 to read, 465 to send) and the address as the user, as Thunderbird proposes them; the server judges.
import type { EmailAccountOut, EmailAccountUpdateIn } from '../../../../frontend/generated/operation-types/email_inbox';

export function emptyServers(address: string): Omit<EmailAccountUpdateIn, 'account_id' | 'password'> {
  return {
    imap_host: '',
    imap_port: 993,
    imap_security: 'ssl',
    imap_username: address,
    smtp_host: '',
    smtp_port: 465,
    smtp_security: 'ssl',
    smtp_username: address,
  };
}

/** The servers Settings gives `row`; what it does not give, as written by hand. */
export function serversOf(row: EmailAccountOut): Omit<EmailAccountUpdateIn, 'account_id' | 'password'> {
  const usual = emptyServers(row.address);
  return {
    imap_host: row.imap_host ?? usual.imap_host,
    imap_port: row.imap_port ?? usual.imap_port,
    imap_security: row.imap_security ?? usual.imap_security,
    imap_username: row.imap_username ?? usual.imap_username,
    smtp_host: row.smtp_host ?? usual.smtp_host,
    smtp_port: row.smtp_port ?? usual.smtp_port,
    smtp_security: row.smtp_security ?? usual.smtp_security,
    smtp_username: row.smtp_username ?? usual.smtp_username,
  };
}
