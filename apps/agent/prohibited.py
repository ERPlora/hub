"""What the agent never does, wherever it is assigned: the platform's list, which no business changes.

Written by hand and never deduced from the risk an operation declares, which does not tell: sealing a VeriFactu record
declares a normal one. The screen shows each entry with its reason.
"""

from dataclasses import dataclass
from typing import Any

from django.utils.translation import gettext_lazy as _


@dataclass(frozen=True)
class Prohibition:
    title: Any
    reason: Any
    operations: tuple[str, ...]


@dataclass(frozen=True)
class ProhibitionGroup:
    key: str
    title: Any
    entries: tuple[Prohibition, ...]


GROUPS = (
    ProhibitionGroup(
        "money",
        _("Money"),
        (
            Prohibition(
                _("Charge"),
                _("Taking money needs a person who sees who pays and how."),
                (
                    "sale.sale.complete",
                    "sale.sale.complete_over_limit",
                    "appointment.appointment.charge",
                    "invoice.invoice.mark_paid",
                    "redsys.payment.mark_paid",
                ),
            ),
            Prohibition(
                _("Give money back"),
                _("Giving money back cannot be undone: a person of the team decides it."),
                ("sale.sale.refund", "redsys.refund.retry", "redsys.refund.mark_done"),
            ),
            Prohibition(
                _("Void a sale or an open check"),
                _("Voiding takes an amount off the day's figures: a person of the team answers for it."),
                ("sale.sale.void", "sale.order.void", "sale.order.void_ordered"),
            ),
        ),
    ),
    ProhibitionGroup(
        "invoices",
        _("Invoices and the tax agency"),
        (
            Prohibition(
                _("Issue an invoice"),
                _("An issued invoice cannot be deleted and is reported to the tax agency."),
                (
                    "invoice.invoice.create",
                    "invoice.invoice.create_from_sale",
                    "invoice.invoice.substitute",
                    "invoice.quote.convert",
                    "sale.sale.issue_documents",
                    "sales_order.order.deliver",
                ),
            ),
            Prohibition(
                _("Rectify or void an invoice"),
                _("Correcting an invoice changes what is declared to the tax agency."),
                (
                    "invoice.invoice.rectify",
                    "invoice.invoice.rectify_from_refund",
                    "invoice.invoice.rectify_from_void",
                ),
            ),
            Prohibition(
                _("Create VeriFactu records or send them to the tax agency"),
                _("A VeriFactu record is final: neither the business nor ERPlora can change it afterwards."),
                (
                    "verifactu.record.create",
                    "verifactu.record.correct",
                    "verifactu.record.cancel",
                    "verifactu.record.transmit",
                    "verifactu.contingency.process",
                    "verifactu.contingency.retry",
                    "verifactu.test_invoice.create",
                    "verifactu.config.go_live",
                    "verifactu.chain.recover_from_aeat",
                    "verifactu.chain.recover_manual",
                ),
            ),
            Prohibition(
                _("Submit the representation document"),
                _("It authorises ERPlora before the tax agency: its owner signs and submits it."),
                ("verifactu.representation.submit",),
            ),
        ),
    ),
    ProhibitionGroup(
        "security",
        _("Keys and permissions"),
        (
            Prohibition(
                _("Create or renew an API key"),
                _("A key lets another system into your business: a person decides who gets it."),
                ("base.api_key.create", "base.api_key.rotate"),
            ),
            Prohibition(
                _("Set a PIN"),
                _("A PIN is personal: each person chooses their own."),
                ("base.pin.set",),
            ),
            Prohibition(
                _("Give a person a badge"),
                _("A badge lets whoever carries it in at the shared tills: a person hands it over."),
                ("base.person.badge_set",),
            ),
            Prohibition(
                _("Open erplora.com with somebody's account"),
                _("That pass signs a person in without a password: only that person uses it."),
                ("base.saas_pass.create",),
            ),
            Prohibition(
                _("Read the settings sheet of a network printer"),
                _("The sheet carries the key of your WiFi network, which never goes through the agent."),
                ("printing.printer.read_sheet",),
            ),
            Prohibition(
                _("Approve what needs somebody's yes"),
                _("A permission is asked so that a person decides: the agent cannot answer for them."),
                ("base.approval.approve", "flow.question.answer", "whatsapp_inbox.proposal.answer"),
            ),
            Prohibition(
                _("Save secrets, payment keys or certificates"),
                _("They are typed or uploaded by whoever keeps them, and never go through the agent."),
                ("flow.secret.set", "redsys.settings.set_key", "verifactu.certificate.upload"),
            ),
            Prohibition(
                _("Connect or change an email account"),
                _("Whoever controls the mailbox reads the business's mail: a person connects it."),
                (
                    "email_inbox.account.discover",
                    "email_inbox.account.connect",
                    "email_inbox.account.microsoft_connect",
                    "email_inbox.account.microsoft_sign_in",
                    "email_inbox.account.update",
                    "email_inbox.account.set_access",
                    "email_inbox.account.disconnect",
                ),
            ),
            Prohibition(
                _("Decide where the agent works"),
                _("Only the owner or an administrator assigns the agent to an app or removes it."),
                ("agent.assignment.assign", "agent.assignment.unassign"),
            ),
            Prohibition(
                _("Change how much it thinks"),
                _("Thinking more spends more of the month's replies: a person decides it."),
                ("agent.settings.update",),
            ),
        ),
    ),
    ProhibitionGroup(
        "email",
        _("Emails"),
        (
            Prohibition(
                _("Send an email"),
                _("What is sent cannot be called back, and the agent does not answer by email yet: a person sends it."),
                (
                    "email_inbox.message.send",
                    "email_inbox.message.retry",
                    "email_inbox.draft.send",
                    "email_inbox.draft.send_now",
                    "email_inbox.draft.schedule",
                    "sale.email.send",
                    "invoice.email.send",
                    "invoice.quote_email.send",
                ),
            ),
        ),
    ),
    ProhibitionGroup(
        "data",
        _("Protected data"),
        (
            Prohibition(
                _("Read or change a customer's health data"),
                _("Allergies and other health data have special protection by law: only your team sees them."),
                (
                    "customer.health.detail",
                    "customer.health.grant",
                    "customer.health.update",
                    "customer.health.withdraw",
                ),
            ),
            Prohibition(
                _("Empty the business"),
                _("It deletes the data of your apps: only the owner does it."),
                ("base.hub.reset",),
            ),
            Prohibition(
                _("Export a copy of the business or link to its download"),
                _("A copy takes your data out of ERPlora: a person decides who gets it."),
                ("base.blueprint.export", "base.hub.dump_link"),
            ),
        ),
    ),
)

BY_OPERATION = {name: entry for group in GROUPS for entry in group.entries for name in entry.operations}
