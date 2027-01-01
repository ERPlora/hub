"""The Hub's assistant: the chat in the Hub against erplora.com's AI gateway (``saas`` ``assistant/internal.py``),
without the ORM.

The mechanics that do not depend on the gateway are ``live.assistant``'s, shared with the SaaS's panel; these modules
give them the Hub's own: what a turn offers (``relevance``), the tools (``tools``), the checks at start of what the
operations declare for a write's card (``checks``), the system message (``prompt``) with what it knows of the business
(``business_facts``), of its apps not on that do what was asked (``apps_not_on``) and of the actions that what was asked
names and the person's role does not let them do (``not_theirs``), why a write failed, for its receipt
(``failure_reason``), an edit and what the model hears once its card is answered (``edits``), the files a read hands the
person (``handed_files``), the tools the open page offers (``page_tools``), the manual of the app it is about to use
(``app_manual``), the codes its screens name, told by name and taken back (``screen_words``), erplora.com's gateway with
the turn's answer as it comes (``gateway``), and whether the chat runs on the server at all (``server_chat``). Importing
the package loads them all, and with them their checks.

What the rest of the Hub uses as well lives apart: the card of a write in ``base.cards``; the work nobody watches, the
files a person attaches and the assistant that works from the browser in ``base.ai``.
"""

from . import relevance as relevance, tools as tools, checks as checks, prompt as prompt
from . import gateway as gateway, business_facts as business_facts, failure_reason as failure_reason, arguments as arguments
from . import edits as edits, handed_files as handed_files, apps_not_on as apps_not_on
from . import not_theirs as not_theirs, page_tools as page_tools, app_manual as app_manual, screen_words as screen_words
from . import server_chat as server_chat, not_from_chat as not_from_chat
