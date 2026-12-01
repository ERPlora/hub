// @vitest-environment node
import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vitest';

import { QA_STAFF_EMAIL } from './assistant-battery';
import { MEMBERS, MEMBERS_PY, membersCommand, QA_EMAILS } from './assistant-probes-accounts';

describe('membersCommand', () => {
  it('seeds a manager and an admin of a on the stack’s SaaS, development only', () => {
    expect(MEMBERS.manager).toEqual({ email: 'qa-manager@example.com', password: 'manager' });
    expect(MEMBERS.admin).toEqual({ email: 'qa-admin@example.com', password: 'admin' });
    expect(MEMBERS_PY).toContain('if not settings.DEBUG');
    expect(MEMBERS_PY).toContain('demo_businesses.seed_demo_business("a"');
    for (const said of ['demo_accounts.seed_demo_customer(', 'HubMember.Role.MANAGER', 'HubMember.Role.ADMIN']) expect(MEMBERS_PY).toContain(said);
    const command = membersCommand({ PATH: '/bin', DB_NAME: 'hub_e2e_1' }, 'saas_e2e_2');
    expect(command.file).toBe('uv');
    expect(command.args.slice(0, 5)).toEqual(['run', 'python', 'manage.py', 'shell', '-c']);
    expect(command.env.DB_NAME).toBe('saas_e2e_2');
    expect(command.env.PATH).toBe('/bin');
  });

  it('refuses the shared SaaS database and any database that is not an e2e one', () => {
    expect(() => membersCommand({}, 'saas')).toThrow(/shared SaaS database «saas»/);
    expect(() => membersCommand({}, 'saas_dev')).toThrow(/not an e2e database/);
  });

  it('names every account the QA seeds, for the cleanup', () => {
    expect(QA_EMAILS).toEqual([QA_STAFF_EMAIL, MEMBERS.manager.email, MEMBERS.admin.email]);
  });

  it('is Python that compiles', () => {
    const compiled = spawnSync('python3', ['-c', 'import sys; compile(sys.stdin.read(), "members", "exec")'], { input: MEMBERS_PY, encoding: 'utf8' });
    expect(compiled.stderr).toBe('');
    expect(compiled.status).toBe(0);
  });
});
