"""Django admin of the verifactu app, for the platform's staff only (hubs.erplora.com), at the service of support:
a record not sent is not a record registered; support does not delete a sale, it fixes a sending problem.

- What was sealed (records, chain heads, audit events, the AEAT's photo) is shown whole and never typed, added nor
  deleted: it is corrected with a new record (RD 1007/2023) and the records are kept. A record the AEAT registered
  (accepted, accepted with errors) is never touched by any action here.
- What is not registered yet (pending, sent without an answer, rejected) is worked on with actions that are the
  module's operations, run for the hub chosen in the admin session (``/admin/hub/<slug>/``) as the staff member,
  so their guards apply and they leave their audit event: «Resend to the AEAT» (``verifactu.record.transmit``),
  «Reschedule» (``verifactu.contingency.retry``), «Ask the AEAT» (``verifactu.record.reconcile``: a record leaves
  the queue only when the AEAT holds that very record) and, for a rejection, «Correct with a new record»
  (``verifactu.record.correct``). Nothing leaves the queue that the AEAT does not hold.
- The AEAT's waiting time (``SendControl.next_send_at``, its ``TiempoEsperaEnvio``) is never shortened: rescheduling
  puts the records out with the next pass, which goes as soon as the AEAT lets it. A record's ``wait_reason`` is
  kept until that pass: it is what declares the record late (``Incidencia`` S).
- The configuration: shown, never typed. The route is fixed on going live; the environment moves through
  ``go_live`` / ``back_to_testing``; the authorisation and the business's status come from the SaaS's photo (the
  retired live option is not shown); the certificate is uploaded in the module.
- Own certificate: its holder, kind and expiry only; never its sealed material (the .p12 and its password).

One part per responsibility, in an ``admin_<part>.py`` beside this file, each imported here so that Django registers
its pages, in this order.
"""

from apps.verifactu import (
    admin_support as admin_support,
    admin_config as admin_config,
    admin_chains as admin_chains,
    admin_records as admin_records,
)
