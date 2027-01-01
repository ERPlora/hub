"""What no client does through the MCP door of a business (``base.mcp_door``), whatever its key may do in the API: what
neither the assistant nor the agent ever does, and whatever makes, changes, shows or deletes a secret. A fixed list: no
business changes it. A person does all of it, on its own screen.
"""

from apps.agent.prohibited import BY_OPERATION
from base.assistant.tools import NOT_FROM_CHAT

#: PINs and badges, passes, API keys, certificates and the credentials of other providers.
SECRETS = frozenset(
    {
        "base.pin.set",
        "base.person.pin_remove",
        "base.person.badge_set",
        "base.person.badge_remove",
        "base.approval.approve",
        "base.approval.spend",
        "base.saas_pass.create",
        "base.api_key.create",
        "base.api_key.rotate",
        "base.api_key.revoke",
        "flow.secret.set",
        "flow.secret.delete",
        "verifactu.certificate.upload",
        "verifactu.certificate.remove",
        "verifactu.representation.submit",
        "verifactu.sending.claim",
        "verifactu.sending.record",
        "redsys.settings.set_key",
        "redsys.settings.update",
        "email_inbox.account.connect",
        "email_inbox.account.microsoft_connect",
        "email_inbox.account.microsoft_sign_in",
        "email_inbox.account.keep_grant",
        "email_inbox.account.update",
        "email_inbox.account.disconnect",
        "whatsapp_inbox.channel.prepare",
        "whatsapp_inbox.channel.connect",
        "whatsapp_inbox.channel.disconnect",
        "printing.printer.read_sheet",
    }
)

NEVER = SECRETS | NOT_FROM_CHAT | BY_OPERATION.keys()
