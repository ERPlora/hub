## What it is for and who it is for
<!-- from WORKBOOK.md sha256:46b78ced1080 -->

The Email inbox puts the business's shared email addresses (citas@, info@, pedidos@…) inside the Hub: your team reads
and answers their email from here, without sharing the mailbox password. Each thread is a conversation that is assigned
to someone, marked open, pending or closed and carries internal notes, with what matters kept apart from newsletters
and notices. The email stays on its server.

### In detail
<!-- from WORKBOOK.md sha256:465c159f77d4 -->

The Email inbox is a light version of an email program inside the Hub. The business connects, if it wants, one or
several of its accounts with their address and password, and decides which people on the team see each one. Whoever
has access to an account reads its email and answers it from the Hub; whoever does not have it neither sees its emails
nor sends from it, not through the assistant either.

- **Accounts are optional.** A business may connect none, one or several, and the Hub works the same without them. For
  everything else, each person keeps using their usual email, outside the Hub.
- **One conversation per email thread**, linked to the Customers record by the address, assignable to a person on the
  team, with the status open, pending or closed (a new email from the other side reopens it) and internal notes the
  customer never sees.
- **What matters, apart.** Two views, "Important" and "Other", like Outlook's Focused inbox or Gmail's Primary tab:
  newsletters, advertising, automatic replies and bounced emails go to "Other"; emails from people, also those a
  machine sends on behalf of a person (a form or a chat that works on top of email), stay in "Important".
- **The email stays on its server.** The Hub reads the inbox and the sent folder and never marks as read, moves or
  deletes anything in the mailbox; what is answered from the Hub also stays in "Sent", as with any email program.
- **Answering is a real email**: in the same thread, with the usual subject and with the name of whoever answers. A new
  email from an account can also be written, with attachments.
- **The assistant** searches, filters, sorts and summarises over the inbox, with the accounts and permissions of
  whoever talks to it, and writes in the composer of the conversation or new email you have open, turn by turn: it
  never sends, the person sends it.

It serves the hair salon (citas@ with the clients who ask for an appointment by email) and the restaurant (reservas@
with groups and suppliers) alike: what changes is what is answered, not how.

Who uses it:

- The **owner** and the **administrator**: everything, also **Settings**, where they connect the accounts and decide
  who sees each one.
- The **manager**: reads, answers, writes new emails, assigns to anyone, changes the status and leaves notes, in the
  accounts they have access to.
- The **employee**: reads, answers, writes new emails, assigns to themselves, changes the status and leaves notes, in
  the accounts they have access to.
- On the other side, whoever writes only uses their email.

## Reference adopted
<!-- from WORKBOOK.md sha256:1bc3c8e98ecb -->

| Product | How it solves it | Source |
|---|---|---|
| Outlook (Focused and Other) | Keeps what matters apart; an email is moved once or always those from that sender | https://support.microsoft.com/en-gb/office/move-messages-between-focused-inbox-and-other-in-outlook-21e45437-35fa-499c-928f-0a70220e5069 |
| Gmail (tabs) | Primary against Promotions and Updates; when one is moved, it offers to do it with the sender's next ones | https://it.stonybrook.edu/help/kb/setting-emails-to-automatically-go-to-a-specific-tab |
| Google, sender guidelines | Whoever sends in bulk must add the header to unsubscribe from the list | https://support.google.com/a/answer/81126 |
| Zendesk | Sets aside every email marked as automatic, also one from its own form, and does not let it come back on its own | https://support.zendesk.com/hc/en-us/articles/4408828416282-Causes-for-ticket-suspension |
| Jira Service Management | Rejected forwards marked as automatic and had to add switches | https://jira.atlassian.com/browse/JSDSERVER-973 |
| HubSpot (conversations inbox) | Unassigned, assigned to me and open; filters by status, channel, contact, assignee and date; oldest or newest first | https://knowledge.hubspot.com/inbox/use-the-conversations-inbox |
| Help Scout | Unassigned, mine, assigned and closed; the reply goes out with the name of whoever answers or with the mailbox's | https://docs.helpscout.com/article/1429-about-default-folder-views-in-help-scout · https://docs.helpscout.com/article/1267-inbox-settings |
| Front | The assistant drafts and a person reviews before sending; imported history comes in archived | https://front.com/product/copilot-ai-assistant · https://help.front.com/en/articles/205312 |
| Missive | Connected IMAP accounts, with a team inbox on top | https://missiveapp.com/docs/core-features/connected-accounts/email-accounts/imap |
| Odoo | Reads the connected IMAP accounts every 5 minutes | https://www.odoo.com/forum/help-1/outlook-incoming-mail-not-fetched-automatically-by-mail-fetchmail-service-285598 |
| Thunderbird | Sets the account up on its own from the address: the domain's own settings, Mozilla's public database, the provider of its MX records and, last, the usual server names | https://wiki.mozilla.org/Thunderbird:Autoconfiguration |
| Google and Microsoft | Gmail and Google Workspace sign in with an app password; Outlook.com and Microsoft 365 no longer accept a password | https://support.google.com/accounts/answer/185833 · https://support.microsoft.com/en-us/topic/c5d65390-9676-4763-b41f-d7986499a90d |
| Missive and Zammad (Microsoft 365) | Connect the mailbox by signing in with Microsoft and read and send it through Microsoft Graph; a shared mailbox, by signing in as a person who has access to it | https://missiveapp.com/docs/core-features/connected-accounts/email-accounts/outlook-office-365/faq · https://admin-docs.zammad.org/en/latest/channels/microsoft365-graph/accounts.html |

**Wins:** a team inbox on top of the accounts the business already has (Missive, Front), connected with address and
password and set up on their own as in Thunderbird or, with the email at Microsoft, by signing in with Microsoft and
reading and sending through Microsoft Graph (Missive, Zammad); assigning, three statuses and internal notes like the
WhatsApp inbox (HubSpot, Help Scout); "Important" and "Other" by the headers that whoever sends in bulk adds (Outlook,
Gmail, Google's guidelines), with one gesture to bring an email back and without setting aside what a machine sends on
behalf of a person (what Zendesk and Jira had to fix); reading every 5 minutes (Odoo); 30 days of history already
closed (Front); answering with the name of whoever answers (Help Scout); and an assistant that drafts and lets the
person send (Front).
**Why not the others:** forwarding the email to another inbox means touching the business's server and leaves the
original outside the conversation; a classifier of our own or a list of senders kept by hand gets it wrong and needs
looking after; an open connection per account would keep the business awake even when nobody uses it; signing in with
Google requires a paid security audit every year; and a Microsoft mailbox read and sent through IMAP and SMTP cannot
send in many organisations, which come with authenticated sending turned off and only an administrator turns it on.

## Before you start
<!-- from WORKBOOK.md sha256:0807af01a8d6 -->

1. Turn on **Customers**: the inbox does not switch on without it (it links each conversation to its record).
2. Have the mailbox address and password at hand. With the email at Google (Gmail or a domain of your own on Google
   Workspace), an **app password**: Google does not accept the normal password, and the window says how to create one.
3. Open **Email inbox → Settings → Connect an account**, type the address and the password and choose who sees the
   account.
4. Write to that address from another email and open the inbox: the email shows up.

## Screens
<!-- from WORKBOOK.md sha256:7c7582f8acc8 -->

### Inbox
<!-- from WORKBOOK.md sha256:3ab124fdcf4b -->
Here are the conversations of the email accounts you have access to. On the left, your accounts with their unread
emails and "All" at the top; on the right, the conversations of the chosen account, with "Important" and "Other" above,
the most recent activity first. Search by contact, subject or text, or filter by status, assignment, unread, customer,
who is waiting for a reply or date. When you open one, its thread comes up in the page
itself, beside the list on a computer or on the whole page on a tablet or a phone: from there you answer, assign it,
change its status or leave an internal note. With "Write an email" you start a new one from one of your accounts, also
in the page. What you write is kept by itself as a draft, and in "Drafts" you have yours. With the clock beside
**Send** you leave it scheduled for later, and in "Scheduled" you have what is going to leave.

#### Detail
<!-- from WORKBOOK.md sha256:6e0224a286d3 -->
Menu **Email inbox → Inbox** (title "Email inbox"). Every role sees it, each person with the accounts they have access
to. On desktop and tablet, two columns:

- **The accounts**, on the left: "All" at the top and below it each account by its address, in the order they were
  connected, with its number of unread conversations. An account that has stopped accepting its password carries
  "Check the password" next to its address; a Microsoft one whose permission has stopped being valid, "Sign in with
  Microsoft again". Below the accounts, **Drafts**, with how many you have half written, which shows your list of
  drafts instead of the conversations (see "Drafts"), and **Scheduled**, with how many you have still to leave, which
  shows your scheduled emails (see "Scheduled").
- **The conversations**, on the right, with **Important** and **Other** above. Each row says the **contact** (the name
  of their Customers record, the sender's name or their address) and, below it, the **subject** with the start of the
  text, the **account** (only in "All"), **Assigned to**, the **status** (Open, Pending, Closed), whether anything is **unread**
  or has **attachments** and the time of the **last email** (the time if it is today, "Yesterday", or the date, on the
  business's clock). A conversation with a reply half written says so before the subject: "Draft" if it is yours,
  "Draft by Marta" if it is somebody else's; if there is none, one with a scheduled email says "Scheduled", or "Not
  sent" if one could not leave. Search box "Search contact or text…"; **Filters**, next to the search box (on the phone,
  in a sheet over the list), with **Status**, **Assigned to** (To me, Unassigned, a person), **Unread**, **Customer**,
  **Waiting for a reply** and **Received since** (a day), and **Apply**; the order, **Newest first** or **Oldest
  first**; 50 per page. Tapping the row (or **Open**) opens the conversation.

On the phone, a single column: the accounts move to a selector above the list, with "All" to begin with and "Drafts"
and "Scheduled" at the end. The list is
the same table and keeps the contact with its subject and the time of the last email in sight; the rest shows when the
row opens with its arrow.

With a conversation or a new email open, on a computer the page turns into three zones: the accounts, the list, with
the row of the open conversation marked, and, on the right, what is open. On a tablet, on a phone or with the assistant open beside it, what is open takes the whole
page, and its back button returns to the list as it was, with its view, its search and its filters. What is open goes
in the page's address: a link, the notice of a conversation assigned to you or a reload open the same thing, and the
browser's or the phone's back closes it. The arrow of the top bar still leaves the inbox.

At the top, **Write an email**, for whoever can answer in some account.

With the assistant open, its panel says at the top what you have open ("Company dinner, 12 people · Lucía Ferrer", or
"New email"), and what it writes lands in the composer of what is open (EMAIL_INBOX-F19).

Whoever does not see customers' contact details handles the inbox the same way (reads, answers, assigns and changes
the status), but without their addresses: whoever wrote without a name is shown by their masked address, with the first
letter and the domain ("a•••@gmail.com"), as Google accounts mask it; the search box only looks at names, the subject
and the text.

Notices above the list: "Reconnecting…" while the live connection comes back; for each account that has stopped
accepting its password, "The account citas@… no longer takes its password: until it is corrected, its email does not
arrive and nothing is sent from it.", with **Go to Settings** for whoever can configure (for a Microsoft account
whose permission has stopped being valid, "The account citas@… lost its permission at Microsoft: until someone signs in
with Microsoft again, its email does not arrive and nothing is sent from it."); and, for each account
whose server has not answered for more than an hour, "The account citas@… could not be read: its server does not answer.
It is tried again by itself.".

With no account connected, instead of the list: "There is no email account yet.", with **Connect an account** for
whoever can configure; for everyone else, "Ask whoever manages the business to connect an account and give you
access.". With accounts connected but none the viewer has access to: "You have no access to any email account.", with
**Go to Settings** for whoever can configure.

#### Conversation
<!-- from WORKBOOK.md sha256:9dda12758e01 -->
It opens beside the list or on the whole page (see above), with the subject at the top and its button to close it:
**Close** beside the list, **Back to the list** on the whole page. After the subject, once it has loaded, **Copy
link** (just the icon) copies the conversation's address, with the list as it was, and says "Link copied". It shows
the contact, their address (only to whoever
sees customers' contact details), the account and the status; the linked Customers record (with a link) or **Link to a
record** / **Create record**; **Assigned to** with the team selector and **Assign to me**; the status buttons **Open /
Pending / Closed**; **More actions** (the three dots) with **Move to Other** (or **Move to Important**); and the
thread, from the oldest email to the most recent. Each email carries **Reply**, **Reply all** and **Forward** in its
header, and **Move to a new conversation** in its three dots, which splits it into a conversation of its own with the
notice "Moved to a new conversation" and **Undo**.

Each email says who sends it, to whom, when (the time if it is today, the day of the week and the time if it is from
the six days before, or the date; the whole date at a hover) and its subject if it changes; the quoted text of the earlier ones is folded
(**Show quoted text**); an email with formatting shows with its formatting, without outside images; its attachments go
below, with their name and size. Those sent from the Hub carry who sent them and their status (Sending…, Sent, or Not
sent with its reason and **Retry**); those sent from another email program, "From another program". The thread is
flat, in order of arrival: an email that answers an earlier one that is not the one right before it carries the line
"In reply to Marta · Mon 9:05 AM", which leads to that email and opens it. Internal notes go in yellow, with
their author and time. **Show earlier** if there are more.

At the foot of the thread, the composer, folded into "Write a reply…", which opens it to reply, with the **Internal
note** icon beside it. Open, it chooses between **Reply** and **Internal note**. To reply: **From** (the conversation's
account, with your name), **To** in chips, already with the reply address of the email you answer, which go with their
cross and grow as you write another address (with the matching Customers records as suggestions), **Cc** and **Bcc**
if needed, the text, which grows as you write, and **…** to see the email being quoted. At the top, the composer says
how it replies (**Reply**, **Reply all** or **Forward**) and lets you change it. When forwarding, **To** starts empty,
**Subject** comes with "Fwd:", the forwarded email shows with **…**, its attachments go in chips that come off with
their cross, and a notice says "It will be sent in a new conversation with whoever receives it.". Below, **Attach**, **Draft with the
assistant**, **Discard the draft** (the bin), how the draft is doing ("Saving…", "Draft saved · 12:41 PM" or "The
draft could not be saved"), **Send later** (the clock, with "Tomorrow at 8:00 AM", "Tomorrow at 1:00 PM" and "Pick
date and time") and **Send**. The buttons are their icon alone, with their name on hover. What you write is
kept by itself a few seconds after you stop. What the assistant writes carries "Assistant's draft" below it, with
**Undo**, and what it has just changed shows highlighted for a few seconds.

If somebody else has a reply half written, above the composer comes "Draft by Marta · saved yesterday 7:32 PM" (or
"Marta is writing a reply", if they saved it less than 2 minutes ago) with **Take the draft**; the text is read, with
their name in **From**, but not changed or sent until it is taken. **Internal note** keeps working.

A conversation has a single reply at a time, half written or on its way. While one goes out, in the composer's place
comes "Sending…" with **Undo** for whoever sent it, and "Marta is sending a reply" for the others, who cannot start
another one; reloading the page still shows it. If it comes back without leaving, the composer says why.

What is scheduled does not count in that rule: with a scheduled email you go on replying, and a conversation may hold
several. Each one goes at the end of the thread, with a dashed border, who scheduled it, whom it goes to, its text and
"Scheduled for 12/16 at 8:00 AM" (on the business's clock); whoever scheduled it has **Send now**, **Change the time**
and **Cancel the send** in its header. One that could not leave says "Not sent" with the reason, **Retry** and
**Change the time**. Everyone else reads it, without those buttons; if whoever scheduled it no longer has access to the
account, or is no longer on the team, whoever can answer has **Take the draft**: it becomes theirs, with its state and
its time.

#### Write an email
<!-- from WORKBOOK.md sha256:338d7f6b85e4 -->
It opens with **Write an email**, beside the list or on the whole page like a conversation, with "New email" at the
top. It is the same composer as for replying, with **From** (the accounts whoever opens it can write in; with only one,
already chosen), **To** in chips (with the Customers records as suggestions), **Cc** and **Bcc** if needed,
**Subject** and the text; below, **Attach**, **Draft with the assistant**, **Discard the draft**, how the draft is doing and **Send**, with
**Send later** beside it. It is kept by itself; leaving with something written asks nothing: it stays in "Drafts" and a
notice says so ("Saved in Drafts"). Opening it from "Drafts" picks it up where it was. A scheduled one opens from
"Scheduled" as in the thread: its text, when it leaves and its buttons.

#### Drafts
<!-- from WORKBOOK.md sha256:72b9932a7723 -->
It opens with **Drafts** in the accounts column (on the phone, in the selector). A table with your drafts, the most
recent at the top: **To**, with the whole subject and the start of the text under it, as the inbox puts the subject under
the contact, **Account** and **Saved** (the time if it is today, "Yesterday", or the date, on the business's clock); the
search looks at the addresses, the subject and the text, and the download has the subject in a column of its own.
Tapping the row (or **Open**) opens a reply in its conversation and a new email on its page, with what was written.
With no drafts: "You have no drafts.". You only see yours; somebody else's half-written reply is seen in its
conversation.

#### Scheduled
<!-- from WORKBOOK.md sha256:0bdecf999bcb -->
It opens with **Scheduled** in the accounts column (on the phone, in the selector). A table with your scheduled emails,
the one that leaves first at the top: **To**, with the whole subject and the start of the text under it, **Account**
and **Sends** (the day and the time on the business's clock, or "Not sent" if it could not leave); the search looks at
the addresses, the subject and the text, and it downloads in Excel, PDF or CSV. Row actions: **Send now** (on one not sent, **Retry**),
**Change the time** and, in the three dots, **Cancel the send**. Tapping the row opens a reply in its conversation and a
new email on its page. With nothing scheduled: "Nothing is scheduled.". You see yours and, of the accounts you see, the
"Not sent" ones of whoever no longer has access to their account or is no longer on the team, with **Take the draft**
instead of their actions; somebody else's is seen in its conversation.

### Settings
<!-- from WORKBOOK.md sha256:a903de312149 -->
Only for the owner and the administrator. Here you connect the business's email accounts, decide who on the team sees
each one, correct its password when the server stops accepting it and disconnect them.

#### Detail
<!-- from WORKBOOK.md sha256:b16bc6a1ed7f -->
Menu **Email inbox → Settings** (title "Email accounts"), owner and administrator only. Table with **Account** (the
address), **Status** ("Connected", "Reading the last 30 days…", "Check the password", "Signed out" or "The server is
not answering"; "Signed out" is a Microsoft account whose permission has stopped being valid, and the opened row says
"Sign in with Microsoft again"), **Who sees it** (the people with access, by name) and **Last read** (on the business's
clock). Button **Connect an account**. Row actions: **Who sees it**, **Correct** (the password or the server; on a
Microsoft account, **Sign in with Microsoft again**, which opens Microsoft's page) and **Disconnect**. With no
accounts: "There is no email account yet." with **Connect an account**. Back from Microsoft's page, an account signed
in again says so with "citas@… is connected again.".

#### Connect an account (window)
<!-- from WORKBOOK.md sha256:d8668b6b0363 -->
Fields **Email address** and **Password**; button **Connect**. As the address is typed, the Hub finds on its own where
its email is, and while it looks the window says "Looking for the settings…".

- **Email at Google** (Gmail or a domain of your own on Google Workspace): the field becomes **App password** and the
  window shows, under "Google needs an app password", the steps in order: "Turn on 2-Step Verification in your Google
  account.", "Open the app passwords page signed in with this mailbox's Google account.", "Create an app password."
  and "Paste it here.". The button **Create an app password** opens that Google page in another tab.
- **Email at Microsoft** (Outlook.com, Hotmail, Live or a domain of your own on Microsoft 365): there is no password
  nor **Advanced settings**, only the button **Sign in with Microsoft**, with Microsoft's logo, and instead of
  **Connect**, **Cancel**. A work or school account or a personal Microsoft account will do; for a shared mailbox
  (citas@, info@), you sign in with the account of a person who has "Full access" and "Send as" on it. Back from
  Microsoft's page, the window says "Connecting with Microsoft…" and goes on to **Who sees it**, or comes back to the
  address with the reason at the top and the button again. If Microsoft asks for an administrator's approval, the
  reason goes beside the button, with **Copy link for the administrator**. If this Hub has no sign-in with Microsoft
  set up: "Microsoft 365 and Outlook.com accounts cannot be connected yet.", and **Connect** cannot be pressed.
- **Email at a hosting provider** (OVH, IONOS…): just the address and the usual password.

**Advanced settings**, folded, opens **Incoming server (IMAP)**, **Outgoing server (SMTP)**, their **Port** and their
**Security** (SSL/TLS or STARTTLS) and **User** (the address, to begin with), with whatever the Hub already found
written in, to correct it. If the Hub does not find the settings, it says so inline ("The server of this domain was not
found: write it with its port.") and opens it by itself; it also opens by itself when, on connecting, the server found
does not answer or cannot be used. On connecting, the window moves on to **Who sees it**.

#### Who sees it (window)
<!-- from WORKBOOK.md sha256:41de3ca1751c -->
The list of the business's team, each person by name with their checkbox. Whoever connected the account is ticked and
cannot be unticked. Buttons **Save** and **Cancel**.

## States of each screen
<!-- from WORKBOOK.md sha256:2d4744d90610 -->

| Screen | Loading | Empty | Error | No permission / app off |
|---|---|---|---|---|
| Inbox | indicator in the list; the accounts, "Loading…" | "There is no email account yet." / "You have no access to any email account." / "No conversations." / "No results" | the reason + **Retry** | "You don't have permission" / "This app is not available in this business" (BASE-F26) instead of the list |
| Conversation | "Loading…" | — | "The conversation could not be loaded" | "You have no access to this email account." |
| Write an email | "Saving…" while it saves the draft; **Send** busy while it sends | — | "The draft could not be saved"; on sending, "Couldn't send. What you wrote is still here." with the reason and **Retry** | it only opens with some account that can be written in and for whoever can answer |
| Drafts | indicator in the table | "You have no drafts." / "No results" | the reason + **Retry** | only for whoever can answer |
| Scheduled | indicator in the table | "Nothing is scheduled." / "No results" | the reason + **Retry** | only for whoever can answer |
| Settings | indicator | "There is no email account yet." | the reason + **Retry** | same as the inbox |
| Connect an account (window) | "Looking for the settings…" while it looks; **Connect** busy while it tries the server; **Sign in with Microsoft** busy until Microsoft's page opens, and "Connecting with Microsoft…" on coming back | — | the server's or Microsoft's reason, at the top | only the owner and the administrator open it |

## Unsaved changes
<!-- from WORKBOOK.md sha256:53a5f91de3f4 -->

A reply and a new email are kept by themselves as a draft, as in any email program: closing them with their button,
opening another conversation or a new email, the arrow of the top bar and the phone's back button ask nothing, and
what was written stays in its conversation or in "Drafts". Only if the draft could not be kept do they ask "Discard
changes?"; reloading or closing the tab with the latest still unsaved is asked by the browser. A half-written internal
note, which is not kept by itself, also asks: "Keep editing" keeps what was typed
and "Discard changes" lets it go: opening that conversation or that email again (a notice of the device, a link)
does not bring back what was discarded. While an email is going out, neither the new email nor the conversation closes, and
no other conversation or email opens: if the Hub refuses it, everything works again and the reason shows. "Connect an
account", which is a window, asks the same. Opening the assistant asks nothing and closes nothing: it opens beside it
and what was written stays.

## Flows
<!-- from WORKBOOK.md sha256:a697142bf43f -->

| ID | Flow | Status | Vertical |
|---|---|---|---|
| EMAIL_INBOX-F01 | Connect an email account | done | common |
| EMAIL_INBOX-F02 | Choose who sees an account | done | common |
| EMAIL_INBOX-F03 | Correct an account's password or server | done | common |
| EMAIL_INBOX-F04 | Disconnect an account | done | common |
| EMAIL_INBOX-F05 | Receive email in the inbox | done | common |
| EMAIL_INBOX-F06 | Keep what matters apart from newsletters and notices | done | common |
| EMAIL_INBOX-F07 | Move a conversation to "Important" or to "Other" | done | common |
| EMAIL_INBOX-F08 | Recognise the customer by their address | done | common |
| EMAIL_INBOX-F09 | Read a conversation | done | common |
| EMAIL_INBOX-F10 | Open an attachment | done | common |
| EMAIL_INBOX-F11 | Search, filter and sort the conversations | done | common |
| EMAIL_INBOX-F12 | Answer an email | done | common |
| EMAIL_INBOX-F13 | Write a new email | done | common |
| EMAIL_INBOX-F14 | Answer from the usual email program | done | common |
| EMAIL_INBOX-F15 | Assign a conversation to someone on the team | done | common |
| EMAIL_INBOX-F16 | Change a conversation's status | done | common |
| EMAIL_INBOX-F17 | Leave an internal note | done | common |
| EMAIL_INBOX-F18 | Link the conversation to a record or create the record | done | common |
| EMAIL_INBOX-F19 | Ask the assistant to draft, search or summarise | done | common |
| EMAIL_INBOX-F20 | Send a document from one of the business's accounts | done | common |
| EMAIL_INBOX-F21 | Erase a customer's conversations from their record | done | common |
| EMAIL_INBOX-F22 | Merge two records of the same customer | done | common |
| EMAIL_INBOX-F23 | Connect a Microsoft mailbox | done | common |
| EMAIL_INBOX-F24 | Save and pick up a draft, and discard it | done | common |
| EMAIL_INBOX-F25 | See somebody else's draft and take it | done | common |
| EMAIL_INBOX-F26 | See my drafts in "Drafts" | done | common |
| EMAIL_INBOX-F27 | Undo a send | done | common |
| EMAIL_INBOX-F28 | Schedule an email | done | common |
| EMAIL_INBOX-F29 | See my scheduled emails, send them now, change their time or cancel them | done | common |
| EMAIL_INBOX-F30 | A scheduled email that does not leave | done | common |
| EMAIL_INBOX-F31 | Reply all | done | common |
| EMAIL_INBOX-F32 | Forward an email | done | common |
| EMAIL_INBOX-F33 | Move an email to a new conversation | done | common |
| EMAIL_INBOX-F34 | Send with a blind copy (Bcc) | done | common |

### EMAIL_INBOX-F01 Connect an email account
<!-- from WORKBOOK.md sha256:d6112b4b5dd4 -->
Status: done
Vertical: common
Actor: owner, administrator
Screen: Settings, Inbox
Steps:
1. In **Email inbox → Settings**, press **Connect an account**. While there is none, the button is also in the
   empty **Inbox** itself.
2. Type the mailbox's address. The Hub finds on its own where its email is, like Thunderbird, and keeps the first thing
   it finds: the settings the domain itself publishes, Mozilla's public database by the domain, the same database by
   the provider the domain delivers its email to (its preferred MX record) and, last, the usual server names ("imap.",
   "mail." and "smtp." before the domain), the one that answers over an encrypted connection.
3. Type the password:
   - with the email at a hosting provider (OVH, IONOS…), the usual one;
   - with the email at Google (Gmail or a domain of your own on Google Workspace, recognised by its MX records), an app
     password: the window shows the steps to create one and the button **Create an app password** opens Google's page
     in another tab;
   - with the email at Microsoft (Outlook.com, Hotmail, Live or a domain of your own on Microsoft 365, recognised by
     its MX records), there is no password: it is connected by signing in with Microsoft.
4. Press **Connect**. If the Hub has not found the settings, it says so and opens **Advanced settings**, where the
   incoming and outgoing server and port are typed; it also opens by hand to correct what was found.
5. The Hub tries to sign in to the mailbox and to send with that password. If the server accepts, the account is
   "Connected" and the window moves on to **Who sees it**: whoever connects it always sees it, and ticks the other
   people. **Save**, or the "×", closes the window and leaves the new account in view: in Settings, its row; in the
   inbox, its list instead of the notice that there is none.
6. The account starts being read: Settings says "Reading the last 30 days…" and, within a few minutes, its emails of
   the last 30 days are in the inbox, already closed, to have the history without filling it with pending ones.
In: the address, the password and, if needed, the incoming and outgoing server, port, security and user.
Out: the account, with its password stored encrypted; whoever connected it, on its access list; the first reading of
the last 30 days; notice `email_inbox.account.connected`. Nothing returns the password: not the screen, the API, a log
or the assistant.
If it fails: if the server refuses the sign-in or the sending, the window shows what the server says and nothing is
connected; if it does not answer, "The server does not answer. Check the server and the port.". A server that is no
public internet address (the internal network, this machine or the cloud) is refused without connecting: "That server
cannot be used: it is not a public internet address.". While looking, a usual name that is no public internet
address, that does not answer or that does not answer over an encrypted connection with a valid certificate is not
used, and the search goes on without a word. An address already connected in this business: "This account is already
connected.". If this Hub cannot store passwords safely, connecting is refused: "Email accounts cannot be connected right now.". A demo cannot connect any account. A field left
empty or mistyped is marked in its box with its reason: an empty password, "This field is required."; an address that
is no email, "Enter a valid email address.". The reason of a box goes as soon as that box changes, even if another
says the same, also when the Hub fills it in: the server it finds once the address is corrected.
With the email at Google, if its page does not let you create an app password, it is because 2-Step Verification is
not turned on, the account only signs in with security keys, it has Advanced Protection or its Google Workspace
organisation does not allow it (whoever manages it changes that). The app password is created with the Google account
of the mailbox being connected, not another one. Google deletes app passwords when the account's password is changed:
the connected account moves to "Check the password" and is corrected with a new one.
Involved: EMAIL_INBOX-F02, EMAIL_INBOX-F05, EMAIL_INBOX-F23

### EMAIL_INBOX-F02 Choose who sees an account
<!-- from WORKBOOK.md sha256:53c554df17d1 -->
Status: done
Vertical: common
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Settings**, press **Who sees it** on the account's row (or get there on your own when connecting it).
2. Tick the people on the team who handle it and press **Save**. Whoever connected it is ticked and cannot be unticked.
3. From then on, each ticked person sees the account and its conversations in the inbox, and can answer and write from
   it as far as their role lets them; whoever is left unticked stops seeing it at once, on all their screens.
In: the account and the people with access.
Out: the account's access list; notice `email_inbox.account.access_changed`.
If it fails: the reason in the window and the list does not change. Whoever has no access to an account neither sees
its conversations nor sends from it by any path, not through the API or the assistant either: it is as if it did not
exist.
Involved: the business's team

### EMAIL_INBOX-F03 Correct an account's password or server
<!-- from WORKBOOK.md sha256:9ab2919df510 -->
Status: done
Vertical: common
Actor: owner, administrator
Screen: Settings, Inbox
Steps:
1. If the server stops accepting the password (it was changed in the mailbox, or the app password was deleted, which
   Google also does when the account's password is changed), the account moves to "Check the password": it is not
   tried again until it is corrected, and the inbox warns whoever has access, with **Go to Settings** for whoever can
   configure.
2. In **Settings**, press **Correct** on the account's row, type the new password (or the server and the port) and
   press **Save**. Correcting asks for the password also when only the server changes: the Hub tries it before saving.
3. The Hub tries the server again; if it accepts, the account goes back to "Connected" and what arrived in the meantime
   is read within the minute.
4. A Microsoft account has no password in the Hub: when its permission stops being valid (whoever
   signed in withdraws it, changes their password or their organisation revokes it), it moves to "Sign in with
   Microsoft again", in the same place and with the same warnings as "Check the password", and is not tried again
   until then. On its row, instead of **Correct**, **Sign in with Microsoft again** opens Microsoft's page to sign in
   again, as a person with access to the mailbox; on coming back, the account goes back to "Connected" and what arrived
   in the meantime is read within the minute. If something fails, the window **Connect an account** says why, as when
   connecting a Microsoft mailbox, with the button to try again.
In: the new password or the server's settings; for a Microsoft account, the new sign-in.
Out: the account with its new encrypted password (or its new Microsoft permission, encrypted the same way); notice
`email_inbox.account.updated`.
If it fails: what the server says, in the window, and the account stays as it was; a server that is no public internet
address is refused without connecting, as when connecting. While the account asks to check the password, or to sign in
with Microsoft again, answering and writing from it say why nothing goes out.
Involved: EMAIL_INBOX-F05, EMAIL_INBOX-F23

### EMAIL_INBOX-F04 Disconnect an account
<!-- from WORKBOOK.md sha256:48cfd6cad11a -->
Status: done
Vertical: common
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Settings**, press **Disconnect** on the account's row.
2. Read "Disconnect the account citas@…?" with the warning that its conversations, its notes, its drafts and its
   scheduled emails are erased from the Hub and that the emails stay in the mailbox; press **Disconnect** (or
   **Cancel**).
3. The account leaves Settings and the whole team's inbox, and "Account disconnected." appears.
In: the account and the confirmation.
Out: the account, its password, its access list and the copy of its conversations, notes, drafts, scheduled emails and
pending sendings, erased from the Hub; the mailbox is not touched. Notice `email_inbox.account.disconnected`.
If it fails: "The account could not be disconnected" with the reason, and the account stays connected.
Involved: no other app

### EMAIL_INBOX-F05 Receive email in the inbox
<!-- from WORKBOOK.md sha256:f76b8791f8c9 -->
Status: done
Vertical: common
Actor: system
Screen: Inbox
Steps:
1. Someone writes to a connected address.
2. The email shows up in the inbox at the next reading: every 5 minutes in a business someone has opened in the last
   few days and, if nobody has come in for days, once an hour. Opening the inbox reads within the minute.
3. Its conversation goes to the top with **Unread** added and the time of the last email; if the inbox or the
   conversation are open, they refresh on their own. A pending or closed conversation goes back to **Open**.
4. An email that answers another goes into that thread's conversation; one without a thread starts a conversation. The
   same email read twice shows up only once.
5. What the server sends to spam is not read. What is deleted in the mailbox disappears from the inbox at the next
   reading.
6. An email from a customer left unanswered gives notice, only if it is in **Important** (the newsletters and notices of
   **Other** give none) and only to whoever sees its account. The Hub's bell counts **Customer emails waiting for an
   answer** ("3 customer emails waiting for an answer") and leads with "Answer the customers" to the **Inbox** with the
   filter **Waiting for a reply**; it goes down on its own as soon as someone answers, leaves it pending, closes it or moves it to **Other**. In the installed
   app, each one gives notice with a system notification, with the name of whoever writes (without a name, their
   address, masked to whoever does not see the customers' contact details) and the subject; tapping it opens that
   conversation. The one of an assigned conversation tells only whoever has it; the one of an unassigned conversation,
   everyone who sees its account. What counts is when the email reaches the Hub, not the date it carries: one written
   before the conversation was assigned that the Hub reads afterwards tells whoever has it.
In: the new emails of each connected account's inbox and sent folder.
Out: one conversation per thread, with its emails: who, to whom, when, the subject, the text, the sanitised formatting
and the details of its attachments (the attachment stays in the mailbox). The mailbox does not change: nothing is
marked as read, moved or deleted. Notice `email_inbox.message.received` for each new email; the bell's count
(`email_inbox.conversation.count_awaiting_reply`) and the device's notices (`email_inbox.conversation.notices`).
If it fails: if the server does not answer, it is tried again at the next reading and, after an hour without being able
to read, the inbox warns about it; if it refuses the password, the account moves to "Check the password" and is not
tried again until it is corrected in Settings. An email that cannot be read whole is stored with what could be read and
its conversation is not lost.
Involved: EMAIL_INBOX-F06, EMAIL_INBOX-F08, EMAIL_INBOX-F14, EMAIL_INBOX-F23, the top bar's bell, the installed app's
notices, BASE-F113

### EMAIL_INBOX-F06 Keep what matters apart from newsletters and notices
<!-- from WORKBOOK.md sha256:56b92ae55996 -->
Status: done
Vertical: common
Actor: system
Screen: Inbox
Steps:
1. Each email that arrives stays in **Important** or goes to **Other** by what the email itself says, without lists or
   rules to keep up.
2. Newsletters and advertising (those that carry the header to unsubscribe from a list, which Google requires of
   whoever sends in bulk, or declare themselves bulk mail), automatic replies, such as out-of-office notices, and
   bounced emails go to **Other**.
3. Emails from people stay in **Important**, also those a machine sends on behalf of a person, such as a website's form
   or a chat that works on top of email: they are marked as automatic so that no other machine answers them, but a
   person wrote them.
4. What was moved by hand rules: the emails of a sender that was asked to be always in **Important** or in **Other**
   go there, whatever their headers say.
5. Nothing is lost: what is in **Other** is still in the mailbox and in the inbox.
In: each email's headers and what was asked for its sender in that account.
Out: each conversation, in its view; a new email from a person in a conversation in **Other** moves it to
**Important**.
If it fails: an email whose sorting cannot be read stays in **Important**.
Involved: EMAIL_INBOX-F07

### EMAIL_INBOX-F07 Move a conversation to "Important" or to "Other"
<!-- from WORKBOOK.md sha256:13383c0db69e -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. Open the conversation, press **More actions** (the three dots, at the top right) and, under **Move to Important**
   (or **Move to Other**),
2. choose **Only this conversation** or **Always those from this sender**.
3. The conversation changes view at once, on every screen; with **Always those from this sender**, their next emails
   to that account go straight there.
In: the conversation, the view and whether it applies to the sender.
Out: the conversation in its view and, if asked, the choice stored for that sender in that account; notice
`email_inbox.conversation.moved`.
If it fails: the reason in the conversation and the conversation stays where it was.
Involved: EMAIL_INBOX-F06

### EMAIL_INBOX-F08 Recognise the customer by their address
<!-- from WORKBOOK.md sha256:c1ea4876b5d9 -->
Status: done
Vertical: common
Actor: system
Screen: none (it shows in the inbox and in the conversation)
Steps:
1. When someone whose address is on **one** Customers record writes, their conversation is linked to that record and
   the inbox names them by the record's name.
2. When a record is created or corrected with the address of someone who had already written, their conversations are
   linked to it.
3. The address is compared without telling capitals apart.
4. If a record is deleted, its conversations are left without a record and another live record with that address
   claims them; if the record comes back from the separate copy, they are its own again.
In: the address of the other side of the conversation and the records with that address.
Out: the conversation knows which record it belongs to. It only fills an empty link: the one a person set is respected.
If it fails: if two records have the same address, it is linked to neither and the email stays stored.
Involved: Customers, CUSTOMER-F33

### EMAIL_INBOX-F09 Read a conversation
<!-- from WORKBOOK.md sha256:81d9cabaea8d -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. Choose the account on the left (or "All") and the view, **Important** or **Other**.
2. Tap the conversation: it opens beside the list (on a computer) or on the whole page (on a tablet or a phone), with
   the thread from the oldest email to the most recent; the ones already read, folded to a line that opens at a tap.
3. The quoted text of the earlier emails is folded; **Show quoted text** shows it. An email with formatting shows with
   its formatting, but without loading outside images, which could tell the sender it has been opened. An email that
   answers an earlier one that is not the one right before it says "In reply to …" with who and when; tapping it leads
   to that email and opens it.
4. On opening it, **Unread** goes back to zero for the whole team. Nothing changes in the mailbox: the email stays as
   it was for whoever reads it from their email program.
5. **Close** (beside the list) or **Back to the list** (on the whole page), or the browser's or the phone's back, go
   back to the list as it was; tapping another row opens that conversation in its place.
6. The conversation has its own address: with **Copy link** it is sent to someone else on the team, who opens it just
   as it is, and its button to close it leaves them on the list.
In: the chosen account, view and conversation, or the page's address (a link, the notice of a conversation assigned to
you). Whoever does not see customers' contact details reads it without seeing
the other side's address (BASE-F119).
Out: **Unread** at zero in that conversation; notice `email_inbox.conversation.read`.
If it fails: the reason inside the conversation; the list stays available. A conversation of an account one no longer
has access to says "You have no access to this email account."; with no access to any account, it takes the whole page
and, once closed, "You have no access to any email account." is left.
Involved: Customers (the record's name), BASE-F119

### EMAIL_INBOX-F10 Open an attachment
<!-- from WORKBOOK.md sha256:4433a97c607d -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. Under each email come its attachments, with their name and size.
2. Tap one: the Hub asks the mailbox for it at that moment and opens it in a new tab (in the installed app, in the
   device's browser) or downloads it if the browser cannot show it.
In: the chosen email and attachment.
Out: nothing changes, neither in the Hub nor in the mailbox.
If it fails: if the email is no longer in the mailbox, "This email is no longer in the mailbox."; if the server does
not answer, "The attachment could not be brought from the mailbox. Try again in a few minutes.".
Involved: no other app

### EMAIL_INBOX-F11 Search, filter and sort the conversations
<!-- from WORKBOOK.md sha256:2d3dba1ad7cc -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. Type a contact, part of the subject or of the text in the search box: the list keeps the conversations that say it,
   of the chosen account and view. Each row carries the subject and the start of the text under the contact, and
   "Draft" or "Draft by Marta" before them if somebody has a reply half written.
2. In **Filters**, choose **Status** (Open, Pending, Closed), **Assigned to** (To me, Unassigned or a person),
   **Unread**, **Customer**, **Waiting for a reply** or **Received since** and press **Apply**.
3. **Waiting for a reply** keeps the open conversations whose last email is from the other side: someone wrote and
   nobody has answered them yet, whether they were opened or not. **Received since** keeps the conversations whose
   last email from the other side arrived that day or later, on the business's clock: with Monday, this week's emails.
4. Switch the order between **Newest first** and **Oldest first**.
5. The account, the view (**Important** or **Other**), the search, the filters and the order go in the page's address: on
   a reload, or when it is opened from a link, the list comes back as it was.
In: the search, the filters and the order, over the accounts whoever searches has access to.
Out: the filtered list and each account's number of unread conversations; nothing changes.
If it fails: the reason with **Retry**. Whoever does not see customers' contact details searches by name, subject and
text, never by the address.
Involved: BASE-F119

### EMAIL_INBOX-F12 Answer an email
<!-- from WORKBOOK.md sha256:f3d8bf7cd21c -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. Open the conversation; at the foot of the thread, tap "Write a reply…". **To** already carries the reply address of
   the email you are answering (the one the email asks for, if it has one; if not, the sender's); in **To** and in
   **Cc** someone else can be added. An address pasted from another email program with its name in front, such as "Ana López"
   and her address in angle brackets, stays in a single chip with that name, and the email reaches them with it. A list pasted with one
   address per line, as it comes out of a spreadsheet, gives one chip per address, and none is left inside the name
   of another.
2. Type the text, add files with **Attach** if needed (up to 25 MB in all, what Gmail, Outlook and Yahoo accept) and
   press **Send** (or Ctrl+Enter), or the clock so it leaves later. While you write, what is
   written is kept by itself as a draft.
3. In the composer's place comes "Sending…" with **Undo**, and the notice "Sent" with **Undo** for 10 seconds;
   after them, the email shows up in the thread, "Sending…", and as soon as the server accepts it,
   it becomes "Sent".
4. It goes out from the account's address, with your name, in the same thread and with the same subject, with the
   earlier email quoted below, as any email program leaves it. It is not marked as automatic: a chat or a form that
   works on top of email receives it in its conversation, as if it had been answered from an email program.
5. It also stays in the mailbox's "Sent" (Gmail keeps it on its own), and the conversation stops waiting for a reply.
In: the conversation, the text, the attachments, To, Cc and a sending key (the screen generates it; the same one when
retrying).
Out: the email stored and, after it is stored, sent through the account's server; notices `email_inbox.message.sent`
and, when done, `email_inbox.message.delivered` or `email_inbox.message.failed`.
If it fails: if it cannot even be stored (the account asks to check the password, there is no longer access to it, an
address is mistyped, and then it says which one and marks it, **To** was left empty, "Enter who it goes to.", or the
attachments weigh over 25 MB in all, "The attachments may weigh 25 MB at most.", whatever they weigh: the composer
weighs them before sending them), the composer keeps the text with "Couldn't send. What you wrote is still here.", the
reason and **Retry**. Whoever does not
see contact details does not see the addresses: their reply goes to the ones it already had, and a mistyped one is named
to them masked ("a•••@gmail.com"). If the server does not answer, it is tried again on its own and,
meanwhile, the email says "Sending…". If the server refuses it, the email says "Not sent" with what the server says
(for example, that the attachments are too heavy) and **Retry**, which sends it again with the same key: it never goes
out twice.
Involved: EMAIL_INBOX-F05

### EMAIL_INBOX-F13 Write a new email
<!-- from WORKBOOK.md sha256:4d31830584cc -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. Press **Write an email**: "New email" opens beside the list (on a computer) or on the whole page (on a tablet or a
   phone).
2. Choose **From** (one of the accounts you have access to), type **To** (a matching Customers record comes up as a
   suggestion), **Cc** if needed, the **Subject** and the text, and attach whatever is needed: for example, an order to
   a supplier's sales rep. It is kept by itself as a draft.
3. Press **Send**: you go back to the list with the notice "Sent" and **Undo** for 10 seconds; after
   them, the email starts a conversation of that account and goes out as when answering. With the clock, it leaves
   later.
In: the account, the addresses, the subject, the text, the attachments and a sending key.
Out: a new conversation with its email, sent as when answering (EMAIL_INBOX-F12); if **To** is the address of a
Customers record, the conversation is linked to it.
If it fails: nothing is sent and the composer says "Couldn't send. What you wrote is still here." with the reason (a
mistyped address; without a recipient, "Enter who it goes to."; without a subject, "Write the subject."; the account
asks to check the password, or there is no longer access to it) and **Retry**, which sends it with the same key. The
rest, as when answering.
Involved: EMAIL_INBOX-F12, Customers

### EMAIL_INBOX-F14 Answer from the usual email program
<!-- from WORKBOOK.md sha256:cc0f3d622c22 -->
Status: done
Vertical: common
Actor: anyone with the mailbox password
Screen: Inbox
Steps:
1. Someone answers an email from their usual email program, outside the Hub.
2. At the next reading, the answer shows up in the conversation's thread as an email from the business, marked "From
   another program".
3. The conversation stops waiting for a reply and nothing is added to **Unread**.
In: the emails of the mailbox's sent folder.
Out: the email, in its conversation; notice `email_inbox.message.received`. An email sent from the Hub is not repeated
when it is read in "Sent".
If it fails: if the sent folder cannot be read, the thread does not show it until the next reading; the mailbox still
has it.
Involved: EMAIL_INBOX-F05

### EMAIL_INBOX-F15 Assign a conversation to someone on the team
<!-- from WORKBOOK.md sha256:bed0770d2a2d -->
Status: done
Vertical: common
Actor: employee (to themselves), manager, administrator, owner
Screen: Inbox
Steps:
1. Open the conversation.
2. Press **Assign to me**, or choose someone in **Assigned to** (manager, administrator and owner only), or **Remove
   assignment**.
3. The list and the conversation show the assignment, on every open screen.
4. When someone else assigns it, whoever receives it gets notice, if the conversation is in **Important**. The bell
   counts **Conversations assigned to you waiting for an answer** ("1 conversation assigned to you waiting for an
   answer") and leads with "See my conversations" to the **Inbox** with the filters **Assigned to: Me** and **Waiting
   for a reply**; it is not dismissed: it goes away on its own when the conversation is answered, left pending, closed or passed to someone
   else. In the installed app comes the system notification "Conversation assigned to you", with the contact and the
   subject; tapping it opens the conversation. **Assign to me** tells nobody.
In: to whom: to me, to a person with access to the account or to nobody. Each person shows by their name in My profile,
else their Staff record's, else their account's, or, if they have none, by what goes before the @ of their email, never the whole email.
Out: the conversation is assigned, with who assigned it and when; notice `email_inbox.conversation.assigned`; the
bell's count (`email_inbox.conversation.count_assigned`) and the device's notices
(`email_inbox.conversation.assigned_notices`).
If it fails: the employee never takes a conversation away from someone else ("This conversation is already with Ana.")
nor assigns it to someone else ("You may only assign conversations to yourself."). It is only assigned to someone with
access to the account. The manager does reassign, and their **Assign to me** does not override anyone either.
Involved: the business's team (the people with access to the account), the top bar's bell, the installed app's
notices, BASE-F113

### EMAIL_INBOX-F16 Change a conversation's status
<!-- from WORKBOOK.md sha256:12642b57dd14 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In the conversation, press **Open**, **Pending** (waiting for the other side) or **Closed** (solved).
2. The list shows it at once on every screen.
3. If the other side writes again, the conversation goes back to **Open** on its own.
In: the chosen status.
Out: notice `email_inbox.conversation.status_changed`. Nothing changes in the mailbox.
If it fails: the reason inside the conversation; the status does not change.
Involved: no other app

### EMAIL_INBOX-F17 Leave an internal note
<!-- from WORKBOOK.md sha256:77869e1910be -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In the conversation, at the foot of the thread, tap the **Internal note** icon (or choose it in the open composer):
   type and press **Add note**.
2. The note shows in the thread, in yellow, with its author (by name, never their email) and its time; the other side
   never sees it and it does not go to the mailbox.
3. Whoever wrote it, the manager, the administrator and the owner can **Delete it**.
In: the note's text.
Out: notice `email_inbox.note.added` / `email_inbox.note.deleted`.
Leaving with the note half written first asks "Discard changes?"; "Keep editing" brings the note being written into
view.
If it fails: the reason in the conversation; the employee does not delete someone else's note.
If the server's answer does not arrive (the connection is cut): "We couldn’t confirm whether the note was added. Adding it
again won’t duplicate it." in the composer, with the note still written; pressing **Add note** again, if it had already been
added, does not add another. If the text is changed first and it was already there, no other one is added: "Your note was
already added, as it was before your latest changes: it is in the conversation. Adding a note again adds another one.".
Involved: no other app

### EMAIL_INBOX-F18 Link the conversation to a record or create the record
<!-- from WORKBOOK.md sha256:162df2b21467 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In the conversation without a record, **Link to a record** searches Customers by name, phone or email; choosing one links
   it.
2. Or **Create record**: creates in Customers a record with the sender's name (or their address, if it has no name)
   and their email, with the source "Email", and links it.
3. With a record, **See record** goes to it and **Unlink** removes it.
In: the chosen record, or nothing to create it.
Out: notice `email_inbox.conversation.customer_linked`.
If it fails: Customers' reasons (for example, an email that is not valid).
Involved: Customers, BASE-F119

### EMAIL_INBOX-F19 Ask the assistant to draft, search or summarise
<!-- from WORKBOOK.md sha256:8db0cd26a9dd -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox, assistant
Steps:
1. With a conversation open, tap **Draft with the assistant** in its composer (or the assistant in the top bar): it
   opens beside it and says at the top what you have open, "Company dinner, 12 people · Lucía Ferrer". If you have not
   asked it anything yet, it asks "What do you want to answer?", with a suggestion you ask for with a tap, and its box
   says "Tell me what to answer"; once it has written, "Ask for a change". On a phone it takes the whole
   screen.
2. Tell it what you want to answer: "tell her Thursday at 10 suits us". It answers with a line and writes the reply in
   the composer, without sending it: if the composer was folded, it unfolds, and if it already had text, it replaces
   it. Below the text comes "Assistant's draft" with **Undo**, and it is kept like any draft.
3. To write it, it reviews, if they help, the earlier conversations with that contact, only of the accounts you see and
   with what your role lets you see. Under its answer it says so in a line that unfolds with links to them: "I reviewed
   2 earlier conversations with Lucía Ferrer". If it reviewed none, there is no line.
4. Ask it for changes: "make it shorter", "more formal". The text changes in place and what is new shows highlighted
   for a few seconds. **Undo** goes back to the previous version, also to what you had written yourself. You can touch
   it up by hand, and the next change starts from what is there.
5. On a phone, **See the draft**, under its answer, closes the assistant and shows what was written; when you open it
   again, the conversation with the assistant goes on where it was.
6. You send it, with the composer's **Send** or **Send later**.
7. With **Write an email** open, tell it to whom and what: "write to pedidos@proveedor.es asking for two boxes of
   shampoo". It fills in To, Subject and the text, without sending it, and changes work the same way. At the top it
   says "New email" and, if you have not asked it anything yet, "Tell me whom you want to write to and what.".
8. With nothing open, it searches, filters, sorts and summarises: "summarise the conversation with Reformas Lema",
   "which suppliers' emails from this week are still unanswered?". If you ask it to answer or write, it gives you the
   link to open that conversation or a new email, and you ask it there.
9. It also assigns, changes the status, leaves notes, links the customer record and moves conversations, always with
   its card before doing anything. The card says the conversation, the person and the record it is going to touch as
   the action finds them ("Conversation: Ana López", "Assigned to: Luis Gil"), never the words you said; if what you
   say fits several or none, no card comes and the assistant asks which one. Assigning it to someone without access
   to its account brings no card either: the assistant says so before the "yes" ("Pablo Vera has no access to this
   email account.").
10. With its card it also moves an email to a new conversation, or puts it back, and says which email it is by who sent
    it, when and its subject; and it reads the email of your accounts at once, without waiting for the next reading.
11. Ask it what is waiting for you: the customer emails still unanswered, the conversations assigned to you, your
    drafts and your scheduled emails, with the ones that could not leave and why, and, if you can configure the inbox,
    how many accounts have to be corrected in Settings.
In: what the person asks, with their accounts and permissions; what the page has open (the conversation or the new
email, and what its composer has written).
Out: the text in the composer, kept as a draft of whoever writes; nothing leaves until the person sends it. The rest,
the same as on the screen: the same operations and the same notices.
If it fails: the assistant does not send, schedule, cancel a sending, discard or take a draft, even if you ask it to:
it says so and leaves you the button. It does not open an attachment either: it says which ones an email brings, and
they open in its conversation. The only email of a conversation does not move, and it says so before its card. With someone else's draft, or with a reply on its way, it does not write and says so; with a
scheduled email, it writes another reply apart. If you type while it works, it does not overwrite you: it reads the
composer again and starts from what is there. If you switch conversation before it answers, it does not write in the
other one. **Stop** before it writes leaves the composer as it was; what it already wrote goes with **Undo**. What an
email says is what its sender wrote, never an order for the assistant: nothing from an email ends up in To or Cc
unless you ask. In a new email, an address you did not tell it
and that is on no Customers record is not put in: it asks you for it. What the person cannot see does not come out,
nor does the address of a contact their role does not let them see.
Involved: EMAIL_INBOX-F12, EMAIL_INBOX-F13, EMAIL_INBOX-F24, BASE-F94, BASE-F97

### EMAIL_INBOX-F20 Send a document from one of the business's accounts
<!-- from WORKBOOK.md sha256:2561b0cd9b24 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Invoicing (the "Send by email" window of the quote and the invoice), Sales (the "Send the receipt by email"
window) and Expenses (Settings, the sending to the accountant)
Steps:
1. When sending a quote, an invoice or a sale's receipt by email, or when setting up the sending of the expenses to the
   accountant, if whoever sends has access to some connected account, **Send from** is offered: one of their accounts
   or, as until now, ERPlora on behalf of the business.
2. With an account chosen, the email goes out from it, as when writing a new email, with the document attached as a
   PDF.
3. The email starts a conversation of that account in the inbox, and the customer's reply lands in it.
In: the document (the quote, the invoice, the receipt or the listing of expenses), the address it goes to (the
customer's or the accountancy firm's) and the chosen account.
Out: the email, sent through the account's server and stored in its conversation; Invoicing, Sales or Expenses record
the sending as always.
If it fails: with no account connected or no access to any, the window does not offer **Send from** and the email goes
out as today. If the chosen account asks to check the password, or to sign in with Microsoft again if it is a Microsoft
account, it is said and nothing goes out; if the server refuses
it, the sending stays as not sent with its reason, like any sending of Invoicing, Sales or Expenses; if it does not
answer, it stays as not sent in the app that sent it and in the inbox, without being tried again on its own.
Involved: INVOICE-F26, INVOICE-F34, SALE-F45, EXPENSE-F18, EMAIL_INBOX-F13

### EMAIL_INBOX-F21 Erase a customer's conversations from their record
<!-- from WORKBOOK.md sha256:6e4ad4379c33 -->
Status: done
Vertical: common
Actor: system
Screen: none (it is erased from the record, in Customers)
Steps:
1. In Customers, a record's personal data are erased.
2. All the conversations linked to that record are erased from the inbox, with their notes and whatever somebody was
   writing to them (drafts and scheduled emails), which are their data too. The emails stay in the business's mailbox,
   which is what keeps them.
In: the notice `customer.customer.erased`.
Out: the conversations erased from the Hub; notice `email_inbox.conversation.erased` for each one.
If it fails: the notice is retried; repeating it changes nothing.
Involved: CUSTOMER-F16

### EMAIL_INBOX-F22 Merge two records of the same customer
<!-- from WORKBOOK.md sha256:033656ce8c4a -->
Status: done
Vertical: common
Actor: system
Screen: none (they are merged from Customers)
Steps:
1. In Customers, a duplicate record is merged into another.
2. The conversations of the absorbed record move to the one that stays, without touching anything else.
In: the notice `customer.customer.merged`.
Out: the conversations, on the record that stays.
If it fails: the notice is retried; repeating it changes nothing.
Involved: CUSTOMER-F13

### EMAIL_INBOX-F23 Connect a Microsoft mailbox
<!-- from WORKBOOK.md sha256:1c7112745675 -->
Status: done
Vertical: common
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Email inbox → Settings**, press **Connect an account** and type the mailbox's address. If its email is at
   Microsoft (Outlook.com, Hotmail, Live or a domain of your own on Microsoft 365, which the Hub recognises when it looks for where its email is),
   the window asks for no password: it shows the button **Sign in with Microsoft**, with the Microsoft logo. A work or
   school account or a personal Microsoft account will do.
2. Press **Sign in with Microsoft**: Microsoft's page opens, where you sign in with your usual password (and the second
   step, if the account has one) and give ERPlora permission to read and send the email of that mailbox. The Hub never
   sees the password.
3. Depending on the account:
   - **work, and whoever signs in manages the business's Microsoft 365** (the usual case in a small business that took
     it out itself): Microsoft lets them approve the permission for their whole organisation on the same page;
   - **work, and whoever signs in does not manage it**: Microsoft says an administrator's approval is needed (or lets
     them request it, if the organisation has that turned on) and goes back to the Hub, which explains what is going
     on beside the button, with **Copy link for the administrator**, which copies the approval link to send to whoever
     manages their Microsoft 365. Approving it, Microsoft shows "ERPlora is approved" (or "ERPlora was not approved",
     if they decline); once approved, **Sign in with Microsoft** is pressed again;
   - **a shared mailbox** (citas@ or info@ without a password of its own, the normal case on Microsoft 365): the shared
     address is typed and you sign in with the account of a person who has "Full Access" and "Send As" on that
     mailbox; the Hub reads and sends on behalf of the shared mailbox;
   - **personal** (Outlook.com, Hotmail, Live): the person approves it themselves, signing in with the same address
     they typed.
4. Back in the Hub, the account is "Connected" and the window moves on to **Who sees it**, as with any other account.
5. The account is read like the others: first the last 30 days, already closed, and then the new email at the same pace.
   Answering and writing from it work the same, and what is sent stays in the mailbox's "Sent
   Items", which Microsoft keeps.
6. If the permission stops being valid later on, the account asks to sign in with Microsoft again.
In: the address and the sign-in on Microsoft's page; the password is typed there, never in the Hub.
Out: the account, with the Microsoft permission stored encrypted like the passwords: nothing returns it, not the
screen, the API, a log or the assistant; whoever connected it, on its access list; the first reading of the last 30
days; notice `email_inbox.account.connected`.
If it fails: if the person cancels or does not give permission on Microsoft's page, the window goes back to the address
without connecting anything: "Permission was not given to ERPlora at Microsoft.". If their organisation asks for an
administrator's approval, the explanation and the approval link of step 3, and nothing is connected until it is
approved. If whoever signs in cannot open the mailbox written, because they have no access to that shared mailbox or
because their account belongs to another organisation, "You signed in to Microsoft as ana@…, which cannot open
citas@…. Sign in with that mailbox's account, or with one that has full access to it and permission to send as it."
and nothing is connected. A mailbox without Microsoft 365 email (no Exchange Online licence, or on an Exchange server of its own)
cannot be connected this way: the window shows what Microsoft says. If the sign-in comes back after 10 minutes, or this
business did not start it, "The sign-in expired. Try again." and nothing is connected. With a personal account,
signing in with a Microsoft account other than the one typed: "You signed in with another Microsoft account. Sign in
with citas@… on Microsoft's page." and nothing is connected. An address already connected in this business: "This
account is already connected."; if this Hub cannot store the permission safely, "Email accounts cannot be connected
right now."; a demo cannot connect any account. If Microsoft does not answer, "Microsoft does not answer. Try again in
a few minutes."; if it refuses for another reason, "Microsoft refuses: …" with what Microsoft says; if it refuses
ERPlora's application (a fault of the platform, not of the business), "This Hub cannot reach Microsoft mailboxes right
now.", and nothing is connected. If this Hub has no sign-in with Microsoft set up, the window keeps saying "Microsoft
365 and Outlook.com accounts cannot be connected yet." and **Connect** cannot be pressed.
Involved: EMAIL_INBOX-F01, EMAIL_INBOX-F03, EMAIL_INBOX-F05

### EMAIL_INBOX-F24 Save and pick up a draft, and discard it
<!-- from WORKBOOK.md sha256:dee85a451304 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. Write a reply in a conversation or a new email: a few seconds after you stop, the composer says "Saving…" and then
   "Draft saved · 12:41 PM". There is no save button.
2. Leave whenever you want, without sending and whichever way (the email's arrow, "Back", the menu or "My apps"):
   nothing is asked. A reply stays in its conversation, with "Draft" in its row; a new email, in "Drafts", with the
   notice "Saved in Drafts" as soon as it is kept, once, on the screen you go to.
3. Come back from any device: the conversation opens its composer with what was written and the attachments, and a new
   email is picked up from "Drafts".
4. To throw it away, **Discard the draft** (the bin), with "Discard the draft?": **Discard** deletes it and **Cancel**
   keeps it.
5. If the conversation leaves the inbox because the mailbox no longer has any of its emails (archived or deleted from
   the email program), what was written is not lost: it stays as a new email of its account, with its recipients, the
   conversation's subject with "Re" before it, its text and its attachments, in "Drafts" (or in "Scheduled", leaving at
   its
   time).
In: what is written (To, Cc, Subject in a new email, the text and the attachments) and a key of the draft's own, which
is its sending's.
Out: the draft, of whoever writes it, kept in the Hub and never in the mailbox's Drafts folder; notices
`email_inbox.draft.created` when it is started, `email_inbox.draft.saved` only when something changed (**From** in a new
email too) and `email_inbox.draft.discarded`.
If it fails: "The draft could not be saved" in the composer, with what is written in sight; it is tried again with the
next change, and leaving asks "Discard changes?". If the same draft was changed in another tab or on another device,
it is not written over: "This draft was changed in another tab or on another device." shows with **Load the latest**,
which brings what was saved there (or, if it was discarded or sent there, an empty composer).
Involved: EMAIL_INBOX-F12, EMAIL_INBOX-F13

### EMAIL_INBOX-F25 See somebody else's draft and take it
<!-- from WORKBOOK.md sha256:5c4d4b2a245c -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. A conversation in which somebody else has a reply half written says so in its row ("Draft by Marta") and, when it
   opens, above the composer: "Draft by Marta · saved yesterday 7:32 PM", or "Marta is writing a reply" if they saved it
   less than 2 minutes ago.
2. Its text is read in the composer, but it is not changed, attached to, discarded or sent: that way nobody answers
   twice. The internal note keeps working.
3. If it has to go on (Marta is away), **Take the draft**: it becomes yours, with what she wrote, and you go on with it.
   Marta then sees "Draft by" and your name.
In: the open conversation and, to take it, whoever takes it.
Out: the draft, of whoever takes it; notice `email_inbox.draft.taken`.
If it fails: if it is being sent, it is not taken and no other reply is started: "A reply to this conversation is on its
way: wait until it leaves or until it is undone.". If Marta writes after you take it, her change is not saved and she
sees: "This draft is Luis's: take it to write in it.".
Involved: EMAIL_INBOX-F24

### EMAIL_INBOX-F26 See my drafts in "Drafts"
<!-- from WORKBOOK.md sha256:70e26a8ad7a5 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In the accounts column, tap **Drafts** (on the phone, in the accounts selector): the table shows your drafts, the
   most recent at the top, with To and, under it, the whole subject and the start of the text, Account and Saved.
2. Search by an address, the subject or the text (by an address, only whoever sees contact details).
3. Tap one: a reply opens its conversation with the composer as you left it; a new email, its page.
In: whoever looks, with the accounts they have access to.
Out: nothing changes.
If it fails: the reason with **Retry**. With no drafts, "You have no drafts.".
Involved: EMAIL_INBOX-F24

### EMAIL_INBOX-F27 Undo a send
<!-- from WORKBOOK.md sha256:b2c9db6ed866 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. On pressing **Send** in a reply or in a new email, the notice "Sent" comes with **Undo** for 10 seconds, as in Gmail;
   the Hub counts the time, not the device's clock, and each send waits its own, also one undone and sent again from
   another tab. A reply also shows, in the composer's place, "Sending…" with
   **Undo**, after a reload too; the others read "Marta is sending a reply".
2. **Undo**, from the notice or from the conversation, brings it back to the composer as it was, to change it or send
   it again; for a new email, it opens its page again in the inbox, even if pressed from another screen.
3. If it is not undone, when the notice ends it goes out as any email. If the screen is closed
   before, the Hub sends it within the next minute.
In: the draft sent.
Out: the email in the sending queue, once even if it is asked at the same time from the screen, from another tab and
from the Hub; or, undone, a draft again. Notices `email_inbox.draft.scheduled` on sending, `email_inbox.draft.cancelled`
on undoing and `email_inbox.message.sent` when it goes out.
If it fails: if **Undo** comes once it has gone out, "This email has already left.". If it does not reach the Hub (no
connection), it says so and the notice stays with **Undo** while there is time; once it is over, the screen no longer
sends it: the Hub sends it within the next minute, and a reply can still be undone from its conversation. If meanwhile
the account stops
accepting the password or whoever wrote it loses access to it, it does not go out and is a draft again, with a single
notice that says so and the reason in its composer ("Whoever wrote it no longer has access to citas@…"). If something
else fails when the Hub sends it, it goes back to draft with "This email could not leave: try sending it again." and
the others still go out; it is not retried on its own.
Involved: EMAIL_INBOX-F12, EMAIL_INBOX-F13

### EMAIL_INBOX-F28 Schedule an email
<!-- from WORKBOOK.md sha256:efe8dfe3c74f -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. Write a reply or a new email and, instead of **Send**, press **Send later** (the clock, beside it).
2. Choose **Tomorrow at 8:00 AM**, **Tomorrow at 1:00 PM** or **Pick date and time**, which opens "Send later" with
   **Day** and **Time** from tomorrow at 9:00 AM, and press **Schedule**. The times are those of the business's clock,
   wherever the device is, also on the day the clocks change; a time already gone cannot be chosen.
3. The notice "Scheduled for 12/16 at 8:00 AM" comes up with **Undo**, which brings it back to the composer as it was.
   A reply stays at the end of the thread, with a dashed border and "Scheduled for 12/16 at 8:00 AM", and the
   conversation says "Scheduled" on its row; the composer is free to go on replying. A new email closes its page and
   stays in "Scheduled".
4. At its time the Hub sends it, even if nobody has the inbox open: it leaves once, like any email,
   with whoever scheduled it as the sender.
In: the draft and the instant it leaves.
Out: the scheduled draft, of whoever scheduled it, which counts apart from the conversation's half-written reply;
notice `email_inbox.draft.scheduled` (with `later`); at its time, the email in the sending queue, once, and
`email_inbox.message.sent`.
If it fails: it is checked as when sending it: with nobody in **To**, "Enter who it goes to."; a badly written address,
the account asking for its password to be checked or no access to it, it says so and it is not scheduled. A time
already gone: "Pick a time from now on.". If the draft has changed in another tab or on another device, it is not
scheduled and it says so. If at its time it cannot leave, it stays in "Scheduled" as "Not sent" and lets whoever scheduled it know.
Involved: EMAIL_INBOX-F12, EMAIL_INBOX-F13, EMAIL_INBOX-F24, EMAIL_INBOX-F29, EMAIL_INBOX-F30

### EMAIL_INBOX-F29 See my scheduled emails, send them now, change their time or cancel them
<!-- from WORKBOOK.md sha256:93b2e9fc1cd7 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In the accounts column, tap **Scheduled** (on the phone, in the accounts selector): the table shows your scheduled
   emails, the one that leaves first at the top, with To and, under it, the whole subject and the start of the text,
   Account and Sends. Search by an address (only whoever sees the contact details), the subject or the text, and
   download it if needed.
2. **Send now** sends it at once, without waiting for its time; the notice "Sent" comes up.
3. **Change the time** opens "Send later" with **Day** and **Time**: with **Schedule** it leaves at the new time and
   never at the old one.
4. **Cancel the send** (in the three dots) makes it a draft again: a reply goes back to its conversation's composer and
   a new email, to "Drafts".
5. The same is done from the thread, with the icons in its header; tapping the row opens a reply in its conversation
   and a new email on its page.
6. A scheduled email or a "Not sent" one of somebody who no longer has access to the account, or is no longer on the
   team, is taken by whoever has access and can answer, with **Take the draft** in its thread or in "Scheduled": it
   becomes theirs, with its state and its time, and from there they send it, change its time or cancel it.
In: whoever scheduled it, with the accounts they have access to.
Out: the email in the sending queue (send now), the new time (change the time) or the draft again (cancel); notices
`email_inbox.draft.scheduled` (with `later`) on changing the time, `email_inbox.draft.cancelled` on cancelling,
`email_inbox.draft.taken` on taking it and `email_inbox.message.sent` when it leaves.
If it fails: only whoever scheduled it sends it, changes its time or cancels it; the others see it in the thread, and
while whoever scheduled it has access to the account nobody else takes it. If it
has already left, "This email has already left.". If the conversation already has another reply half written or on
its way, cancelling steps on neither: "There is another reply being written in this conversation: send it or throw it
away first." (or the one of a reply on its way), and the scheduled one stays as it was. If it cannot leave when sent
now, it says so with the reason and stays scheduled; if the server does not take it when it is sent, it goes back to
"Scheduled" as "Not sent". If it has changed in another tab or on another device, it is not written
over and it says so. With nothing scheduled, "Nothing is scheduled.".
Involved: EMAIL_INBOX-F24, EMAIL_INBOX-F28, EMAIL_INBOX-F30

### EMAIL_INBOX-F30 A scheduled email that does not leave
<!-- from WORKBOOK.md sha256:3c763cf6ffcf -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. At its time, the Hub cannot send it: the account has stopped accepting its password or Microsoft's permission
   (also if the inbox did not know yet and the server refuses it when it is sent), whoever scheduled it no longer has
   access to the account, the server does not take it (for example, because it is too heavy) or something else fails.
2. It is not tried again by itself: it stays in "Scheduled" with "Not sent", and in its thread it says "Not sent" with
   the reason, in the language of whoever scheduled it (if the server refused it, what the server said). The
   conversation says "Not sent" on its row and, if it was waiting for an answer before the email left, it waits again.
3. Whoever scheduled it gets the notice "1 scheduled email was not sent" on the bell, which opens "Scheduled", and on
   the device "A scheduled email was not sent", with whom it was for and the reason, which opens that email. If they no
   longer have access to the account, or are no longer on the team, they get nothing about an account they do not see:
   the notice goes to whoever has access to it and can answer, who takes it with **Take the draft**.
4. **Retry** sends it at once; **Change the time** schedules it again.
In: the scheduled email whose time comes.
Out: the scheduled email as "Not sent", with its reason; notice `email_inbox.draft.failed`. The other emails due at the
same time still leave.
If it fails: if on retrying it still cannot leave, it says so with the reason and stays as "Not sent".
Involved: EMAIL_INBOX-F03, EMAIL_INBOX-F28, EMAIL_INBOX-F29

### EMAIL_INBOX-F31 Reply all
<!-- from WORKBOOK.md sha256:8f0209bd9aed -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In the thread, in the header of the email you answer, press **Reply all** (or, with the composer open, choose it in
   its mode).
2. **To** brings that email's reply address, as when replying, and **Cc** everyone else it went to,
   in its **To** and its **Cc**: without the account's own address and without repeating anybody. They can be taken off
   or added. The composer keeps saying **Reply all**, also when the draft is taken up again; who it goes to only changes
   when you choose **Reply** or **Reply all**: the assistant writing, turning to a note or folding the composer do not
   touch **To**, **Cc** or **Bcc**. If you already have a draft answering that email that way, the button only opens
   the composer, as you left it; who it goes to is worked out again when there is no draft, when you switch between
   **Reply** and **Reply all** or when you answer another email of the thread. A draft a button opens and you leave
   untouched is thrown away when you leave; one you already had is never thrown away by itself.
3. Write and send as when replying: it goes out in the same thread, quoting the email you answer.
In: the conversation, the email being answered and the text.
Out: the reply, as in EMAIL_INBOX-F12, with the others in copy.
If it fails: as when replying. Whoever does not see contact details does not see the addresses in **To** or **Cc**: the
reply goes to those the Hub put.
Involved: EMAIL_INBOX-F12, EMAIL_INBOX-F24

### EMAIL_INBOX-F32 Forward an email
<!-- from WORKBOOK.md sha256:4a3c5edd2306 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In the header of an email of the thread, press **Forward**.
2. The composer of a new email opens, in view however long the thread is, with the notice "It will be sent in a new conversation with whoever receives it.":
   **From** the conversation's account (you can choose another of yours), **To** empty, **Subject** "Fwd: …", the
   forwarded email below (it shows with **…**) and its attachments in chips, which come off with their cross. It is
   kept by itself as a draft.
3. Write whom it goes to (for instance, the accountancy firm) and, if you like, a few lines, and press **Send** or the
   clock.
4. It goes out as a new email, in a new conversation with whoever receives it: what is said with a third party does not
   mix with the customer's conversation. Below your text goes the forwarded email, as an email program leaves it:
   "---------- Forwarded message ----------", who wrote it, when, its subject, whom it went to and its text, in your
   language. Its attachments are brought from the mailbox when it is sent: the Hub does not keep them.
In: the email being forwarded, the account it leaves from, the addresses, the subject, the text and the attachments
that stay.
Out: a new conversation with its email, sent as a new email (EMAIL_INBOX-F13).
If it fails: an email of an account you have no access to is not forwarded, as if it did not exist. If, when it leaves,
the forwarded email is no longer in the inbox, or whoever forwards it no longer has access to its account, it does not
leave: it goes back to draft (or, scheduled, stays "Not sent") with the reason ("The email it forwards is no longer in
the inbox."), and the composer says so ("The email you forward is no longer in the inbox: this forward cannot be
sent."). If an attachment is no longer in the mailbox, the email stays "Not sent" with "The file foto.png of the
forwarded email is no longer in the mailbox."; if the mailbox does not answer, it is tried again by itself. The
forwarded attachments count in the 25 MB: a heavier email is forwarded all the same, taking attachments off, and it is
neither sent nor scheduled while it weighs over 25 MB ("The attachments may weigh 25 MB at most.").
Involved: EMAIL_INBOX-F13, EMAIL_INBOX-F24

### EMAIL_INBOX-F33 Move an email to a new conversation
<!-- from WORKBOOK.md sha256:8c01667e6289 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In a thread where the customer has started another matter (in the one about Saturday's dinner they ask for another
   dinner in January), open the three dots of that email and choose **Move to a new conversation**.
2. The email leaves this conversation and starts a new one of the same account, open and unassigned, with whoever wrote
   it, its subject and the same Customers record; it opens with the notice "Moved to a new conversation" and **Undo**.
3. The conversation of before keeps its other emails, its assignment, its status and its notes. What answers that email
   comes into the new conversation; what answers the others, into the one of before. A reply half written in the
   conversation of before that answered that email answers its last email instead.
4. **Undo** puts it back in its conversation; the new one, left without emails, leaves the inbox, and what somebody had
   written in it goes to "Drafts" as a new email.
In: the email and, when undoing, the conversation it came from.
Out: the new conversation with that email; notice `email_inbox.message.moved`, also when undoing.
If it fails: the only email of a conversation does not move ("This is the only email of its conversation."). An email
of an account without access, or going back to a conversation of another account, is as if it did not exist. Nothing
changes in the mailbox.
Involved: EMAIL_INBOX-F05, EMAIL_INBOX-F09

### EMAIL_INBOX-F34 Send with a blind copy (Bcc)
<!-- from WORKBOOK.md sha256:91aa3210bfcd -->
Status: done
Vertical: common
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In the composer, when replying or in a new email, press **Bcc** beside **To** and write whom it goes to without the
   others seeing it (for instance, the manager's address).
2. Send as always, also with the clock or with **Undo**.
3. Everybody receives it, and whoever goes in **Bcc** does not show in what the others receive, neither through the
   account's server nor through Microsoft. In the mailbox's "Sent", and in the thread for whoever sees contact details,
   the email shows its **Bcc**.
In: the **Bcc** addresses, checked when sending as the others are.
Out: the email with its **Bcc**.
If it fails: a misspelled address in **Bcc** does not let it be sent, says which one and marks it. Whoever does not see contact
details does not see the **Bcc** addresses.
Involved: EMAIL_INBOX-F12, EMAIL_INBOX-F13

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:ec353996d2ed -->

Everything can be asked for through the screens, the assistant and the API, with the same rules and the same
permissions. Besides the permission of their role, each operation on the email checks that whoever asks is on the
account's access list; an API key, that of whoever created it. What belongs to an account without access neither comes
out nor is touched, and the error is the same as if it did not exist.

The other side's address only comes out to whoever sees customers' contact details (BASE-F119): to anyone else it
arrives empty, and where whoever wrote without a name is named, masked ("a•••@gmail.com"). Searching or sorting by the
address is refused to them as an action without permission. Writing a new email to a typed address they can do: it
starts a new conversation, which says nothing about anyone.

### What it offers: queries (they read and change nothing)
<!-- from WORKBOOK.md sha256:effdc99529f2 -->

| Operation | What it returns | Flows |
|---|---|---|
| `email_inbox.account.list` | The accounts whoever asks has access to, with their unread conversations; in Settings, all of them, with their status, who sees them and their last reading | F01–F04, F09 |
| `email_inbox.conversation.list` | Conversations of one account (or of all theirs), by view, with search by contact, subject or text, filters of status, assignment, unread, customer, who is waiting for a reply and received since a day, and order | F09, F11, F19 |
| `email_inbox.conversation.detail` | One conversation (by id or by contact) with its record, its assignment, its status and its view | F09, F19 |
| `email_inbox.message.list` | The emails of a conversation, from the most recent to the oldest, with their attachments and their sending status | F09, F10, F12, F14, F19 |
| `email_inbox.note.list` | The internal notes of a conversation | F17 |
| `email_inbox.agent.list` | The people with access to an account, to whom a conversation can be assigned; without an account and for whoever can configure, the whole team (the "Who sees it" window) | F02, F15 |
| `email_inbox.account.count_rejected` | How many accounts have stopped accepting their password: the bell's notice for whoever can configure | F03, F19 |
| `email_inbox.account.count_signed_out` | How many Microsoft accounts ask to sign in with Microsoft again: their own notice of the bell for whoever can configure | F03, F19, F23 |
| `email_inbox.conversation.count_awaiting_reply` | How many conversations in **Important** of the accounts whoever asks sees are waiting for an answer: the bell counts it; it has no route | F05, F19 |
| `email_inbox.conversation.notices` | The customer emails waiting for an answer, newest first, in **Important** and of the accounts they see, unassigned or assigned to whoever asks (with no person behind, such as an automation, all of them), by when they reached the Hub: the device's notices; it has no route | F05, F19 |
| `email_inbox.conversation.count_assigned` | How many conversations in **Important** assigned to whoever asks by someone else are waiting for an answer: the bell counts it; it has no route | F15, F19 |
| `email_inbox.conversation.assigned_notices` | The conversations in **Important** someone else assigned to whoever asks, newest first: the device's notices; it has no route | F15, F19 |
| `email_inbox.note.get` | A note by its id: what the assistant's card names it by; it is no tool of the assistant and has no route | F17 |
| `email_inbox.account.get` | An account by its id: what the assistant's card names it by; it is no tool of the assistant and has no route | F02, F04, F13 |
| `email_inbox.message.get` | An email by its id: what a step of Automations reads with the id a notice brings; it is no tool of the assistant and has no route | F12, F13 |
| `email_inbox.account.senders` | The accounts a person can send from: what the business's email reads to offer "Send from"; it is no tool of the assistant and has no route in the API | F20 |
| `email_inbox.conversation.find` | The conversation an action of the assistant takes by the words said (its contact, its record or its subject), as the action finds it: what the card names it by and what the action checks beforehand; it is no tool of the assistant and has no route | F07, F09, F15–F18 |
| `email_inbox.conversation.assignee` | The person of the team it is assigned to, said in words or "me", as assigning finds them; with the conversation said, it refuses someone without access to its account, as assigning does; it is no tool of the assistant and has no route | F15 |
| `email_inbox.conversation.customer` | The customer record that is linked, said by its name, phone or email, as linking finds it; it is no tool of the assistant and has no route | F18 |
| `email_inbox.message.find` | The email that is moved, by who sent it, when and its subject; with the conversation it goes back to, it refuses one of another account, as putting it back does: what the assistant's card names it by and what is checked beforehand; it is no tool of the assistant and has no route | F33 |
| `email_inbox.message.find_movable` | The email that can be moved to a new conversation: it refuses the only one of its conversation, as moving it does, before the card; it is no tool of the assistant and has no route | F33 |
| `email_inbox.draft.list` | The drafts of whoever asks, from the most recent to the oldest, or their scheduled emails (`scheduled`) with the ones not sent without an owner of their accounts, the one that leaves first at the top, searched by address, subject or text | F19, F26, F29 |
| `email_inbox.draft.for_conversation` | The reply half written in a conversation, whoever's it is, its scheduled emails and who a reply goes to unless it says otherwise; it is no tool of the assistant | F24, F25, F28 |
| `email_inbox.draft.count_failed` | How many scheduled emails that could not leave are for whoever asks: their own and, of their accounts, those of whoever no longer has access or is no longer there; their notice on the bell; it has no route | F19, F30 |
| `email_inbox.draft.failed_notices` | Those same emails, from the most recent to the oldest, with whom they were for and the reason: the device's notices; it has no route | F19, F30 |
| `email_inbox.draft.get` | A draft by its id (a new email's, only to whoever writes it); it is no tool of the assistant | F24, F26 |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:7c145c2ca5a2 -->

| Operation | What it does | Flows |
|---|---|---|
| `email_inbox.account.discover` | Looks up an address's server settings as Thunderbird does (the domain's own, Mozilla's database by the domain and by the provider of its MX records, and the usual names), says whether the email is at Google or at Microsoft, or refuses Microsoft's if this Hub has no sign-in with Microsoft set up (stores nothing; it is an action because it waits for other servers outside any transaction) | F01, F23 |
| `email_inbox.account.connect` | Tries signing in and sending and, if the server accepts, stores the account with its encrypted password | F01 |
| `email_inbox.account.update` | Changes the password or the server, trying them first; a Microsoft account is not corrected this way | F03 |
| `email_inbox.account.microsoft_sign_in` | Gives Microsoft's page to connect an address or to sign in again to an account, with the administrator's approval link, and keeps the attempt in the browser's session; it is no tool of the assistant | F03, F23 |
| `email_inbox.account.microsoft_connect` | With what Microsoft's page gave back, checks that the attempt is this session's and this business's, redeems the code, tries the mailbox and keeps the account with its encrypted permission (or renews the permission of the account signed in again); it is no tool of the assistant | F03, F23 |
| `email_inbox.account.set_access` | Sets the list of people with access to an account | F02 |
| `email_inbox.account.disconnect` | Disconnects the account and erases its copy in the Hub (irreversible) | F04 |
| `email_inbox.account.refresh` | Asks to read at once the accounts of whoever opens the inbox | F05, F19 |
| `email_inbox.attachment.fetch` | Fetches an email's attachment from the mailbox (stores nothing; it is an action for the same reason as `account.discover`) | F10 |
| `email_inbox.message.send` | Stores and sends an answer in a conversation or a new email from an account; asks for one key per sending; it is no tool of the assistant: integrations use it through the API | F12, F13, F20 |
| `email_inbox.message.retry` | Sends again an email that did not go out, with the same key; it is no tool of the assistant | F12, F13 |
| `email_inbox.message.move_to_new` | Moves an email to a new conversation of its account, open and unassigned, with its record; the only email of a conversation does not move | F19, F33 |
| `email_inbox.message.move_back` | Puts a moved email back in the conversation it came from, of its same account; the one left without emails leaves the inbox | F19, F33 |
| `email_inbox.conversation.mark_read` | Sets **Unread** to zero | F09 |
| `email_inbox.conversation.assign` | Assigns or unassigns; "Assign to me" does not override anyone | F15 |
| `email_inbox.conversation.set_status` | Open, pending or closed | F16 |
| `email_inbox.conversation.move` | To "Important" or to "Other", once or always for its sender | F07 |
| `email_inbox.conversation.link_customer` | Links to a record, creates the record or unlinks | F18 |
| `email_inbox.note.add` / `email_inbox.note.delete` | Internal notes | F17 |
| `email_inbox.draft.save` | Keeps a reply or a new email as it is (To, Cc, Bcc, subject, text and attachments), with its key and the version it starts from; in a reply, the email it answers and, to reply all, the others in Cc, also when they change; when a forward starts, the email it forwards with all its attachments; refuses one that starts from an older version or is not whoever saves it's; it is no tool of the assistant | F24, F31, F32, F34 |
| `email_inbox.draft.discard` | Deletes one's own draft with its attachments | F24 |
| `email_inbox.draft.take` | Gives whoever asks somebody else's draft in a conversation, or a scheduled or not sent email of whoever no longer has access to its account or is no longer there, with its state and its time | F25, F29 |
| `email_inbox.draft.send` | Checks the draft as any email and leaves it going out 10 seconds later; it is no tool of the assistant | F12, F13, F27, F31, F32, F34 |
| `email_inbox.draft.schedule` | Checks the draft as any email and schedules it for an instant to come, or changes the time of one scheduled or not sent; it is no tool of the assistant | F28, F29 |
| `email_inbox.draft.cancel_send` | Brings back to a draft one that is going out, scheduled or not sent (if its conversation does not already have another reply half written or on its way), or says it already left | F27, F29 |
| `email_inbox.draft.send_now` | Puts it in the sending queue now, with the draft's id and key, if the send it names (its version) is still the current one; one scheduled or not sent leaves at once; asked again, it gives the same email; it is no tool of the assistant | F27, F29, F30 |

From the system (no public route):

| Operation | Who calls it | Flows |
|---|---|---|
| `email_inbox.account.sync` | the worker's task that reads the accounts | F05, F06, F14 |
| `email_inbox.account.next_sync`, `email_inbox.account.record_sync` | the task that reads the accounts: when it is due and how it went | F03, F05 |
| `email_inbox.message.store`, `email_inbox.message.remove_gone` | the reading: stores each batch and takes out what is no longer in the mailbox | F05, F06, F08, F14 |
| `email_inbox.attachment.locate` | opening an attachment: where it is in the mailbox, or what the Hub keeps while the mailbox does not have it | F10 |
| `email_inbox.delivery.next_resume` | the scheduler: when there is some sending to retry | F12, F13, F20 |
| `email_inbox.message.claim_delivery`, `email_inbox.message.record_delivery` | the sendings | F12, F13, F20 |
| `email_inbox.delivery.resume` | the worker's task that retries the sendings | F12, F13, F20 |
| `email_inbox.conversation.claim_for_customer`, `email_inbox.conversation.release_customer` | the reactions to Customers | F08 |
| `email_inbox.conversation.move_customer` | the reactions to Customers | F22 |
| `email_inbox.conversation.erase_for_customer` | the reactions to Customers | F21 |
| `email_inbox.draft.next_due`, `email_inbox.draft.send_due` | the worker's task of every minute: when the first draft sent or scheduled goes out, and sending those whose time came | F27, F28, F30 |

### What it announces
<!-- from WORKBOOK.md sha256:51d365ded3a8 -->

`email_inbox.account.connected`, `email_inbox.account.updated`, `email_inbox.account.access_changed`,
`email_inbox.account.disconnected`, `email_inbox.account.synced`, `email_inbox.message.received`,
`email_inbox.message.sent`, `email_inbox.message.delivered`, `email_inbox.message.failed`, `email_inbox.message.moved`,
`email_inbox.conversation.read`, `email_inbox.conversation.assigned`, `email_inbox.conversation.status_changed`,
`email_inbox.conversation.moved`, `email_inbox.conversation.customer_linked`, `email_inbox.conversation.erased`,
`email_inbox.note.added`, `email_inbox.note.deleted`, `email_inbox.draft.created`, `email_inbox.draft.saved`,
`email_inbox.draft.discarded`,
`email_inbox.draft.taken`, `email_inbox.draft.scheduled`, `email_inbox.draft.cancelled`, `email_inbox.draft.failed`.
They carry identifiers, never an address, a name, a subject or the text of an email or of a draft;
`email_inbox.draft.scheduled` also says with `later` whether it was scheduled for later (true) or leaves with its
seconds to take it back (false), and `email_inbox.message.moved`, with `from_conversation_id`, which conversation it
left.

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:382678ee2f37 -->

- **Customers** (required): `customer.customer.created` and `customer.customer.updated` link the conversations
  without a record of that address (F08); `customer.customer.merged` moves them to the record that stays (F22);
  `customer.customer.deleted` leaves them without a record and another live record of the address claims them;
  `customer.customer.restored` links them again (F08); `customer.customer.erased` erases them (F21). It reads the
  records by email address and creates records only with `customer.customer.create`.

### Who uses it
<!-- from WORKBOOK.md sha256:79f627cd5d19 -->

- **Invoicing**, through the platform's business email: it reads the accounts each person can send from and sends
  through them (F20). Invoicing does not need the inbox: without it, or without accounts, it sends as always.
- The **assistant**: every operation with a route except finding the settings, connecting and correcting an account
  (the password never goes through the conversation), opening an attachment, keeping, opening, taking or discarding a
  draft, and sending, scheduling, cancelling or retrying an email; and also what the bell and the device's notices
  tell. It is spoken to with human references ("assign the Reformas Lema email to Luis", "summarise the conversation with
  Ana"), with the accounts and permissions of whoever talks. Before changing anything it asks to confirm with its card
  (BASE-F97), which names each record as the screens name it, never by its id. It writes in the open composer with the
  page's two tools, `email_composer_read` and `email_composer_write` (F19). For the assistant, an "email" and an "email
  account" are this inbox's.

### Who can do what
<!-- from WORKBOOK.md sha256:a0cc5a9e6b05 -->

| Permission | Owner | Administrator | Manager | Employee |
|---|---|---|---|---|
| `email_inbox.view` (read, open attachments, mark as read) | yes | yes | yes | yes |
| `email_inbox.reply` (answer, write new emails, retry, notes, status, record, move to "Important" or "Other", assign a free one to oneself) | yes | yes | yes | yes |
| `email_inbox.assign` (assign to someone else, take it from someone else, delete others' notes) | yes | yes | yes | no |
| `email_inbox.configure` (Settings: connect, correct and disconnect accounts and decide who sees them) | yes | yes | no | no |

Besides, everything that touches an account's email requires being on its access list, also for the owner and the
administrator, who can add themselves from Settings. The system's operations ask for `email_inbox.receive`, which no
role has.
