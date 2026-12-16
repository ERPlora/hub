"""Models of the email inbox: the connected accounts with who sees them and how their reading goes, and the
conversations with their emails, notes and drafts (WORKBOOK «Para quien lo mantiene → Modelo»).

Each business has these tables in its own database. Who sees an account, who a conversation is with, who sent an email
from the Hub and who wrote a note hang from the person in the business's own database (``base.HubUser``).
"""

from .accounts import Account, AccountAccess, Folder, Security, SenderRule, View
from .conversations import Conversation, Message, Note, OutgoingFile
from .drafts import Draft

__all__ = [
    "Account",
    "AccountAccess",
    "Conversation",
    "Draft",
    "Folder",
    "Message",
    "Note",
    "OutgoingFile",
    "Security",
    "SenderRule",
    "View",
]
