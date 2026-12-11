from decouple import config

from config.settings.core import DEBUG

# The demo hubs, which the SaaS's /demo/ asks for: how many may be live at once (503
# base.demo_full beyond), how long each lives, and how many days a
# purged one still answers 410 before its host is 404. Defaults for every environment; the variables only tune them.
MAX_CONCURRENT_DEMOS = config("MAX_CONCURRENT_DEMOS", default=50, cast=int)
DEMO_TTL_MINUTES = config("DEMO_TTL_MINUTES", default=60, cast=int)
DEMO_TOMBSTONE_DAYS = config("DEMO_TOMBSTONE_DAYS", default=7, cast=int)
# Whether a module kept out of the store (``listed = False``: today only apps/demo, the platform's reference) shows:
# in the menu, in «My apps» and with its example steps, panels and counters on the Home (base.home.shown_modules.shown_modules).
# On with DEBUG (development, the tests and the e2e), off in prod and pre: a customer never sees the reference app;
# a demo's hub shows it whatever this says.
SHOW_UNLISTED_MODULES = config("SHOW_UNLISTED_MODULES", default=DEBUG, cast=bool)
# The Fernet key (32 bytes, URL-safe base64; Secrets Manager in AWS) that seals a business's own VeriFactu
# certificate in its hub database (apps/verifactu/certificates.py). Empty: the Hub starts, and uploading a
# certificate is refused visibly (verifactu.certificate_storage_unavailable).
FISCAL_CERTIFICATE_KEY = config("FISCAL_CERTIFICATE_KEY", default="")
# The Fernet key (32 bytes, URL-safe base64; Secrets Manager in AWS) that seals what the Hub keeps of other systems in
# a business's database: the secrets the automations use to call them (apps/flow/vault.py, FLOW-F26) and the passwords
# of the mailboxes of the email inbox (apps/email_inbox/credentials.py). Empty: the Hub starts, and keeping or using
# one is refused visibly (flow.secrets_key_missing, email_inbox.credentials_unavailable).
FLOW_SECRETS_KEY = config("FLOW_SECRETS_KEY", default="")
# ERPlora's application at Microsoft Entra (Secrets Manager in AWS, one per environment), with which the email inbox
# reads and sends a Microsoft mailbox through Graph (apps/email_inbox/microsoft.py). Empty: no Microsoft mailbox can
# be reached.
MICROSOFT_CLIENT_ID = config("MICROSOFT_CLIENT_ID", default="")
MICROSOFT_CLIENT_SECRET = config("MICROSOFT_CLIENT_SECRET", default="")
# Work, school and personal Microsoft accounts alike sign in here.
MICROSOFT_AUTHORITY = "https://login.microsoftonline.com/common"
MICROSOFT_GRAPH_URL = "https://graph.microsoft.com/v1.0"
# The Fernet key (32 bytes, URL-safe base64; Secrets Manager in AWS) that seals the key a business signs its Redsys
# payments with (apps/redsys/signing_key.py). Empty: the Hub starts, and saving a key is refused visibly
# (redsys.key_storage_unavailable).
REDSYS_CREDENTIALS_KEY = config("REDSYS_CREDENTIALS_KEY", default="")
# The platform's key of Google's Places API (New), with which the Hub reads the rating and reviews of a business's
# place for its website (apps/website/reviews.py; Place Details and Text Search, from the server only). Secrets Manager
# and the task definition in AWS. Empty: the reviews section asks nothing and shows only what was read before.
GOOGLE_PLACES_API_KEY = config("GOOGLE_PLACES_API_KEY", default="")
# Whether a business may go live with VeriFactu on this server (VERIFACTU-F08): ERPlora opens it by hand,
# and only the prod deployment honours it (apps.verifactu.queries.route.production_open; pre files in testing).
VERIFACTU_PRODUCTION_ENABLED = config("VERIFACTU_PRODUCTION_ENABLED", default=False, cast=bool)
# Whether a business may take ERPlora's route, ERPlora filing for it with its seal (apps/verifactu/erplora_route.py).
VERIFACTU_ERPLORA_ROUTE_ENABLED = config("VERIFACTU_ERPLORA_ROUTE_ENABLED", default=True, cast=bool)
# Reports: the AWS Lambda function that runs a block's code, isolated from the Hub (its name in each environment).
# Empty, there is none: a block fails with «Retry» and nothing is ever calculated in the Hub.
REPORTS_RUNNER_FUNCTION = config("REPORTS_RUNNER_FUNCTION", default="")
