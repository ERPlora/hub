// The run's own certificate authority, which erplora.com's `SSL_CERT_FILE` trusts, and the certificate of
// graph.facebook.com it signs for the Meta Graph (whatsapp-graph.ts).
import { execFile } from 'node:child_process';

import { GRAPH_HOST } from './whatsapp-graph-answers.ts';

/** A certificate authority of this run and `graph.facebook.com`'s certificate signed by it (what erplora.com's
 *  `SSL_CERT_FILE` trusts), made with the Hub's `cryptography`. */
const MAKE_CERTS = `
import datetime, os, pathlib, sys
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID

out = pathlib.Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
now = datetime.datetime.now(datetime.UTC)
usage = dict(content_commitment=False, key_encipherment=False, data_encipherment=False, key_agreement=False,
             encipher_only=False, decipher_only=False)
ca_key, key = ec.generate_private_key(ec.SECP256R1()), ec.generate_private_key(ec.SECP256R1())
ca_name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "e2e Meta Graph CA")])
def base(subject, public):
    return (x509.CertificateBuilder().subject_name(subject).issuer_name(ca_name).public_key(public)
            .serial_number(x509.random_serial_number()).not_valid_before(now - datetime.timedelta(hours=1))
            .not_valid_after(now + datetime.timedelta(days=2))
            .add_extension(x509.SubjectKeyIdentifier.from_public_key(public), critical=False))
ca = (base(ca_name, ca_key.public_key())
      .add_extension(x509.BasicConstraints(ca=True, path_length=0), critical=True)
      .add_extension(x509.KeyUsage(digital_signature=False, key_cert_sign=True, crl_sign=True, **usage), critical=True)
      .sign(ca_key, hashes.SHA256()))
leaf = (base(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "${GRAPH_HOST}")]), key.public_key())
        .add_extension(x509.SubjectAlternativeName([x509.DNSName("${GRAPH_HOST}")]), critical=False)
        .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(ca_key.public_key()), critical=False)
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .add_extension(x509.KeyUsage(digital_signature=True, key_cert_sign=False, crl_sign=False, **usage), critical=True)
        .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]), critical=False)
        .sign(ca_key, hashes.SHA256()))
# Each file is replaced in one step: erplora.com reads ca.pem per call, also while a Graph makes a new one.
def put(name, data):
    (out / (name + ".new")).write_bytes(data)
    os.replace(out / (name + ".new"), out / name)
put("ca.pem", ca.public_bytes(serialization.Encoding.PEM))
put("cert.pem", leaf.public_bytes(serialization.Encoding.PEM))
put("key.pem", key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
`;

/** Makes a new authority of the run in `certs` (`ca.pem`, and the Graph's `cert.pem` and `key.pem` signed by it); when
 *  it cannot, it rejects with the one line that says why (Python's error), not the whole command. Without holding the
 *  thread that waits for it: a cold Python start takes seconds, and longer on a loaded machine, while a spec's Graph
 *  thread has calls to answer and a Vitest worker held past a minute fails its run (hub#1315). */
export function makeAuthority(certs: string, hubDir: string): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile('uv', ['run', 'python', '-c', MAKE_CERTS, certs], { cwd: hubDir, encoding: 'utf8' }, (error, _out, stderr) => {
      if (!error) {
        resolve();
        return;
      }
      const why = String(stderr ?? '').trim().split('\n').at(-1);
      reject(new Error(why || error.message));
    });
  });
}
