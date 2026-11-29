// Meta's Graph API as the run's erplora.com meets it: the only Meta of the WhatsApp e2e (whatsapp-helpers.ts, «The
// run's real erplora.com»). erplora.com calls `https://graph.facebook.com/<version>/…` and nothing else of Meta; started
// with `HTTPS_PROXY=http://127.0.0.1:<hub port + 9>` and `SSL_CERT_FILE=<this checkout>/tests/e2e/.artifacts/
// meta-graph-<hub port>/ca.pem` (`erploraEnv`), every one of those calls reaches this Graph instead and never leaves
// the machine: its proxy tunnels `graph.facebook.com:443` (and refuses any other host) to a TLS server that answers as
// Meta does (`graphAnswer`) with a certificate of the run's own authority. Its code is not touched: environment only.
// Those variables come from this module run as a script (`runCli`), which makes that authority first if it is not
// there yet: SSL_CERT_FILE never names a missing file, which would fail every call erplora.com makes, even to the
// e2e's assistant provider over plain http.
//
// One Graph per run: the first WhatsApp spec of a Playwright worker starts it (`metaGraph` of whatsapp-helpers.ts) and
// it lives until the worker ends, so every door that reaches Meta finds it, whichever spec runs. It runs in its own
// thread (`startGraphThread`): a spec waiting on a synchronous child process (a relay pass of the Hub that hands a
// message to erplora.com, which asks Meta) would otherwise hold the very Graph that child waits on. Before a spec uses
// erplora.com, `configProblem` and `graphProblem` read what erplora.com answered to the Hub's doors 10 and 11 (the
// latter with `PROBE_CODE`, which only this Graph receives) and name the variable it was started without: a run whose
// erplora.com would call the real Meta stops there, in seconds.
// Each call is kept in `calls` and in `calls.jsonl` beside the certificates: what erplora.com asked Meta in the run.
// What it answers is in whatsapp-graph-answers.ts, how erplora.com is started and checked in whatsapp-graph-erplora.ts,
// its authority in whatsapp-graph-authority.ts, its server in whatsapp-graph-server.ts and its thread in
// whatsapp-graph-thread.ts; this module is the command that prints erplora.com's environment.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread } from 'node:worker_threads';

import { GRAPH_PORT_OFFSET } from './whatsapp-graph-answers.ts';
import { makeAuthority } from './whatsapp-graph-authority.ts';
import { erploraEnv } from './whatsapp-graph-erplora.ts';

/** The command that starts the run's erplora.com: `node tests/e2e/whatsapp-graph.ts <hub port> <SAAS_URL>` makes the
 *  run's authority in `<artifacts>/meta-graph-<hub port>/` unless it is already there, then prints `erploraEnv`, one
 *  `NAME=value` per line, for `env $(…)`. An erplora.com started with SSL_CERT_FILE naming a file that is not there
 *  fails every call it makes, even a plain http one: its assistant would answer the Hub 502 until the first WhatsApp
 *  spec made one. The Graph makes a new one whenever it starts, and
 *  erplora.com reads it per call. Resolves with the exit status. */
export async function runCli(
  args: string[],
  deps: { artifacts: string; hubDir: string; print: (line: string) => void; fail: (line: string) => void },
): Promise<number> {
  const usage = 'usage: node tests/e2e/whatsapp-graph.ts <hub port> <SAAS_URL> (tests/e2e/README.md, «WhatsApp»)';
  const [port, saas = '', ...rest] = args;
  const hubPort = Number(port);
  const url = URL.canParse(saas) ? new URL(saas) : undefined;
  const origin = url?.protocol === 'http:' || url?.protocol === 'https:' ? url.origin : '';
  if (!/^\d+$/.test(port ?? '') || hubPort <= 0 || hubPort + GRAPH_PORT_OFFSET > 65535 || !origin || rest.length > 0) {
    deps.fail(`whatsapp-graph.ts: ${JSON.stringify(args)} is not a hub port and erplora.com's origin. ${usage}`);
    return 2;
  }
  const certs = join(deps.artifacts, `meta-graph-${hubPort}`);
  const ca = join(certs, 'ca.pem');
  try {
    if (!existsSync(ca)) await makeAuthority(certs, deps.hubDir);
  } catch (error) {
    deps.fail(`whatsapp-graph.ts: the authority ${ca} could not be made: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
  const run = { saas: origin, hubPort, graphPort: hubPort + GRAPH_PORT_OFFSET, ca };
  for (const [name, value] of Object.entries(erploraEnv(run))) deps.print(`${name}=${value}`);
  return 0;
}

// Run as a script (not imported by a spec or a test; `import.meta.main` holds through a symlinked path too, which
// comparing process.argv[1] with import.meta.url did not): the authority goes to this checkout's tests/e2e/.artifacts.
if (isMainThread && import.meta.main) {
  const here = dirname(fileURLToPath(import.meta.url));
  void runCli(process.argv.slice(2), {
    artifacts: join(here, '.artifacts'),
    hubDir: join(here, '..', '..'),
    print: (line) => console.log(line),
    fail: (line) => console.error(line),
  }).then((status) => {
    process.exitCode = status;
  });
}
