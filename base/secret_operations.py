"""The operations that make, change, show or delete a secret: PINs and badges, a pass that signs a person in, API keys,
digital certificates and their passwords, the credentials of payment gateways and of other providers, and the connection
of outside accounts. No model does them: the agent has them prohibited (``apps.agent.prohibited``) and the assistant
never does them from the chat (``base.assistant.tools.NOT_FROM_CHAT``): it links the screen where a person does them.
A fixed list: no business changes it.

Each one by the path of that screen in the SPA's router, a tab by its hash.
"""

from types import MappingProxyType

PINS = {"base.pin.set": "/profile", "base.person.pin_remove": "/employees"}
BADGES = {"base.person.badge_set": "/employees", "base.person.badge_remove": "/employees"}
#: erplora.com opened with the person's account, from «Upgrade plan».
SAAS_PASS = {"base.saas_pass.create": "/system#usage"}
API_KEYS = {
    "base.api_key.create": "/employees#apikeys",
    "base.api_key.rotate": "/employees#apikeys",
    "base.api_key.revoke": "/employees#apikeys",
}
#: The settings sheet of a network printer, which carries the key of the WiFi network.
PRINTER_SHEET = {"printing.printer.read_sheet": "/printing/printers"}
#: The secrets of the automations, the payment gateway's settings and key, and the business's own certificate.
PROVIDER_CREDENTIALS = {
    "flow.secret.set": "/flow/automations",
    "flow.secret.delete": "/flow/automations",
    "redsys.settings.set_key": "/redsys/settings",
    "redsys.settings.update": "/redsys/settings",
    "verifactu.certificate.upload": "/verifactu/config",
    "verifactu.certificate.remove": "/verifactu/config",
}
#: The signed authorisation and the identity document of whoever signs it, kept as secrets.
REPRESENTATION = {"verifactu.representation.submit": "/verifactu/config"}
EMAIL_ACCOUNTS = dict.fromkeys(
    (
        "email_inbox.account.discover",
        "email_inbox.account.connect",
        "email_inbox.account.microsoft_connect",
        "email_inbox.account.microsoft_sign_in",
        "email_inbox.account.update",
        "email_inbox.account.set_access",
        "email_inbox.account.disconnect",
    ),
    "/email_inbox/settings",
)
WHATSAPP_NUMBER = {
    "whatsapp_inbox.channel.connect": "/whatsapp_inbox/settings",
    "whatsapp_inbox.channel.disconnect": "/whatsapp_inbox/settings",
}

SECRET_OPERATIONS = MappingProxyType(
    {
        **PINS,
        **BADGES,
        **SAAS_PASS,
        **API_KEYS,
        **PRINTER_SHEET,
        **PROVIDER_CREDENTIALS,
        **REPRESENTATION,
        **EMAIL_ACCOUNTS,
        **WHATSAPP_NUMBER,
    }
)
