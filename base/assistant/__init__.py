"""The Hub's assistant: what the assistant that works from the browser, the agent and the automations share of the
chat against erplora.com's AI gateway (``saas`` ``assistant/internal.py``), without the ORM.

The mechanics that do not depend on the gateway are ``live.assistant``'s, shared with the SaaS's panel; these modules
give them the Hub's own: what a request offers (``relevance``), the tools (``tools``) with the data they are given
(``arguments``) and the codes their screens name, told by name and taken back (``screen_words``), the checks at start of
what the operations declare for a write's card (``checks``), what the model knows of the business (``business_facts``),
the tools the open page offers (``page_tools``), what is never done from the chat (``not_from_chat``) and erplora.com's
gateway with the turn's answer as it comes (``gateway``). Importing the package loads them all, and with them their
checks.

What the rest of the Hub uses as well lives apart: the card of a write in ``base.cards``; the work nobody watches, the
files a person attaches and the assistant that works from the browser in ``base.ai``.
"""

from . import relevance as relevance, tools as tools, checks as checks
from . import gateway as gateway, business_facts as business_facts, arguments as arguments
from . import page_tools as page_tools, screen_words as screen_words, not_from_chat as not_from_chat
