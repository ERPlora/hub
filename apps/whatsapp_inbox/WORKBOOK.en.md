## What it is for and who it is for
<!-- from WORKBOOK.md sha256:bbc6ad7ac4a4 -->

The WhatsApp inbox puts the business's WhatsApp inside the Hub: each customer who writes to your number has a
conversation, and your team reads it and answers from here, without picking up the phone. It links it to their
Customers card and lets you assign it to someone, mark it open, pending or closed and leave internal notes. Once 24
hours have passed since the customer's last message, you can only write to them with a template approved by Meta.

### In detail
<!-- from WORKBOOK.md sha256:728306f7ac0e -->

The WhatsApp inbox puts the business's WhatsApp inside the Hub: each customer who writes to the business's number
has **one conversation**, with all their messages, and the team reads it and **answers from the Hub**, without
picking up the phone. It recognises the person by their number and links the conversation to their card in
Customers; it lets you **assign** each conversation to someone on the team, mark it **open, pending or closed** and
leave **internal notes** the customer never sees. Once 24 hours have passed since the customer's last message,
WhatsApp only lets you write with a **template approved by Meta**: the inbox knows it and offers the business's
templates, which are created, edited and deleted in its Settings.

It serves the hair salon (the customer asking for an appointment) and the restaurant (the guest asking about a
table) alike: what changes is what is answered, not how.

Who uses it:

- The **owner** and the **administrator**: everything, including seeing the number's status, managing the
  templates (Settings) and erasing a number's data.
- The **manager**: reads, answers, assigns to anyone, changes the status and leaves notes.
- The **employee**: reads, answers, assigns to themselves, changes the status and leaves notes.
- On the other side, the **customer** only uses their WhatsApp.

The owner can keep answering from the WhatsApp Business app on their phone: what they write there shows in the
conversation as a message from the business (Meta's coexistence).

## Reference adopted
<!-- from WORKBOOK.md sha256:5e3e6509da67 -->

| Product | How it solves it | Source |
|---|---|---|
| Square Messages | Inbox in the dashboard and in the POS: you pick the conversation and answer; asks for consent before writing first to a mobile | https://squareup.com/help/us/en/article/8415-reply-to-customers-with-square-messages |
| Shopify Inbox | Open/closed conversations, closed and reopened by hand; assigned only to whoever has chat permission | https://help.shopify.com/en/manual/inbox/conversations |
| Fresha (Client Connect) | Client inbox: answer, open/closed, unread and internal notes for the team | https://www.fresha.com/help-center/knowledge-base/messaging/102320-manage-client-messages-in-client-connect |
| Vagaro Connect | Two-way messages with clients from the dashboard | https://www.vagaro.com/en-au/pro/updates/vagaro-connect |
| Odoo (WhatsApp) | Free reply within 24 h of the customer's last message; after that, only an approved template. Templates are written in Odoo and sent to Meta with "Submit for Approval" | https://odoo.com/pt_BR/forum/ajuda-1/v183-how-can-i-send-a-whatsapp-message-to-my-customer-after-24-hours-285255 |
| Zendesk | Open / pending (waiting for the customer) / solved; when the customer answers, it goes back to open | https://www.eesel.ai/blog/zendesk-ticket-status-lifecycle |
| Intercom | Internal notes in the conversation that do not change its status; open, snooze, close | https://community.intercom.com/inbox-9/snoozed-conversations-reopen-when-adding-a-note-8095 |
| Front | Internal comments inline with the conversation, for the team only | https://www.getmacha.com/blog/front-comments-and-mentions-explained |
| Meta (WhatsApp Business Platform) | 24 h window from the customer's last message; outside it, only templates | https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages |
| SleekFlow / Chakra (WhatsApp inboxes) | Mandatory opt-in before writing; "I'll take it" with a warning when agents clash | https://help.sleekflow.io/whatsapp/whatsapp-message-opt-in · https://chakrahq.com/article/whatsapp-shared-inbox-for-customer-support-teams/ |
| ManyChat, Intercom, Zendesk, Gorgias, Callbell, Chat Data, Jelou, Moveo (automatic answer and person) | They silence the automatic answer when a person answers, also from the phone in Chat Data, Jelou and Moveo; it comes back after a while (30 minutes to 24 hours in ManyChat, 15 minutes to 4 hours in Jelou), when the conversation is closed (Zendesk, Callbell) or with a button (ManyChat) | https://docs.jelou.ai/en/connect/settings/coexistence · https://community.manychat.com/general-q-a-43/ai-stop-when-manager-5828 · https://www.eesel.ai/blog/ai-support-agent-human-takeover |
| WATI, Respond.io, Twilio, Gupshup, AiSensy, Interakt, Zoko (templates) | Create, edit and delete the template in their own dashboard, with examples of the variables, and see Meta's verdict in the list | https://support.wati.io/en/articles/11463217-how-to-create-a-whatsapp-template-message |

**Wins:** an inbox you answer from (Square, Shopify, Fresha, Vagaro, Odoo), with three statuses (open, pending,
closed) where a new message from the customer reopens the conversation (Zendesk), assignment to whoever can read the
inbox with "Assign to me" that never overrides someone else (Shopify, Chakra), internal notes in the thread (Fresha,
Intercom, Front), Meta's 24-hour rule enforced on the server and the templates managed in the app itself (Odoo, WATI
and Respond.io).
**Why not the others:** answering only from the phone forces you to pick up the phone and
leaves the inbox read-only; two statuses (Shopify) do not tell "waiting for the customer" from "it is done";
assigning by typing an identifier is used by nobody; sending the owner to WhatsApp Manager to
create the templates takes them out of the app for something they do every day.

## Before you start
<!-- from WORKBOOK.md sha256:34081be3e1f0 -->

1. Turn on **Customers**: the inbox does not turn on without it (it links each conversation to its card).
2. Connect the business's WhatsApp Business number in **WhatsApp inbox → Settings → Connect WhatsApp**: Meta's
   window opens, you sign in with Facebook and choose the number (the WhatsApp account and the link with Meta are
   kept by erplora.com).
3. Create the templates in **Settings → Meta templates → Add template** (or in WhatsApp Manager) and wait for Meta
   to approve them: the ones from WhatsApp Manager show up by themselves in the same list.
4. Write to the number from another phone and check that the conversation shows up in the inbox.

## Screens
<!-- from WORKBOOK.md sha256:7c7582f8acc8 -->

### Inbox
<!-- from WORKBOOK.md sha256:a26bf3f9f987 -->
Here are the conversations with your customers, the most recent activity first, with their status, who they are
assigned to and how many messages are unread. Search by contact or phone (by phone, only whoever sees the customers'
contact details), or filter by status, assignment or unread.
When you open one, its thread shows in a panel on top of the list: from there you answer, send a template, assign
it, change its status or leave an internal note. Above the list, the warnings about the number.

#### Detail
<!-- from WORKBOOK.md sha256:c27ea00df6e0 -->
Menu **WhatsApp inbox → Inbox** (title "WhatsApp inbox"). Every role sees it. Table with **Contact** (the card's
name, or the WhatsApp one, or the number), **Phone** (written as in Customers, "+34 611 222 333"), **Status** (Open, Pending, Closed), **Assigned to**,
**Unread** and **Last message** (the time if it is from today, "Yesterday", or the date, on the business's clock);
search box "Filter contact or phone…"; filters **Status**, **Assigned to** (Me, Unassigned), **Unread** and
**Waiting for a reply** behind **Filters**, next to the search box (on the phone they open in a sheet over the list)
and with **Apply**; 50 per page; the most recent activity first. On the phone the table keeps the contact and the time
of the last message in sight; the rest shows when the row opens with its arrow. Row action **Open** (or tap the row): the conversation opens in a panel on top
of the list, which stays underneath. The open conversation has its own address: on reloading or opening its link,
also in another tab, it comes back open; in the panel, **Copy link** (just the icon) copies that address and says "Link
copied", and the browser's or the phone's back closes it and leaves the list as it was. Whoever does not see the customers' contact details works the inbox the same
(reads, answers, assigns and changes the status), but without the number: the table has no "Phone", the search box
says "Filter contact…" and only looks at the names, the panel does not show the number, and whoever wrote without a
name is seen by their masked number, with the first three digits and the last four ("+346••••2333"), as shared
inboxes mask it. Nobody sorts the list by the phone: the order would tell the number to whoever does not see it.

The panel shows: the contact, their number and their status; the linked card in Customers (with a link) or **Link
to a card** / **Create card**; **Assigned to** with the team picker and **Assign to me**; the status buttons
**Open / Pending / Closed**; when the automatic answer is paused in it, the notice with **Resume the automatic answer**
(F41); the thread, from the oldest message to the newest (the customer's on the left, the
business's on the right with their status —Sending…, Sent, Delivered, Read, Not delivered, or Not sent with
**Retry**—, photos and voice notes inside their bubble, videos and documents with **Open the attachment**, internal
notes in yellow with their author); **View earlier** if there are more; and below, the composer with two
tabs: **Reply** (the text, which grows as you write, until when WhatsApp lets you write
freely and a bar with **Template**, **Discard** and **Send**, these two only with their icon) and **Internal note**
(**Cancel** and **Add note**). It has no attachments, drafts or assistant: over WhatsApp the Hub only sends text or
templates. **Discard** and **Cancel** fold it into the line "Write a message…", with the internal note's icon beside
it, which open it again. With the 24-hour window closed, the composer says so above ("More than 24 hours have passed
since the customer's last message: WhatsApp only lets you write to them with an approved template.") or, if the
customer has never written because the business wrote to them first, from the phone or with a template, "This customer
hasn't written to you yet: WhatsApp only lets you write to them first with an approved template. Once they reply, you
can write to them freely for 24 hours.". In both cases only
**Template** sends: the reply is read only, with nothing inviting you to write, and what was already written when the
window closed stays in sight. With the number not connected or to reconnect or without
erplora.com, the same, and **Template** is off too. An **Internal note** can always be left. Only the owner and the
administrator see **Erase this number's data**.

Notices above the list: "Reconnecting…" while the live connection comes back; the number not connected ("WhatsApp is
not connected. Connect the business’s number in Settings to receive and send messages.") or to be reconnected
("WhatsApp asks to reconnect the number in Settings: until then nothing can be sent."), both with **Go to Settings**
for whoever can configure.
Empty: "No conversations.", in view below the search box on the phone too; with a search or a filter: "No results";
loading: an indicator; list error: the reason with **Retry**; panel error: the reason the Hub gives or "Could not load
the conversation"; a photo or a voice note that does not load: "The image could not be loaded." or "The voice note
could not be loaded.", with **Open the attachment**.

### Settings
<!-- from WORKBOOK.md sha256:e483473658ca -->
For the owner and the administrator only. In **Your number** you connect, reconnect or disconnect the business's
WhatsApp and see that Meta charges you for the messages; in **Your messages** you decide whether each message a person
of the team writes starts with their name, so the customer knows who is answering; in **What do you use it for?** you
turn on the automatic answer that books appointments, that books tables or that only answers questions; and in **Meta
templates** you create, edit and delete the templates and see what Meta says about each one.

#### Detail
<!-- from WORKBOOK.md sha256:0d6d30ef0264 -->
Menu **WhatsApp inbox → Settings** (title "Channel settings"), owner and administrator only. Four blocks: **Your
number** ("Connected" with the number and the business's name, "Not connected" or "Needs reconnecting"; underneath,
always, "Meta charges your business for its WhatsApp messages: to send templates, your Meta account needs a payment
method."; not connected or to be reconnected, "Checking with erplora.com…" and then **Connect WhatsApp** or
**Reconnect**, or the reason it cannot be done yet; connected or to be reconnected, **Disconnect**, which asks first);
**Your messages**, with the switch **Sign messages with the name of whoever writes them**, off from the start (F40);
**What do you use it for?**, one card per automatic answer (**Book appointments**, with Appointments; **Book a table**,
with Reservations; **Answer questions**, always); and **Meta templates**: a
table with **Name**, **Language**, **Category** (Utility, Marketing, Authentication), **Status in Meta** (Not sent to
Meta, Approved, In review, Rejected, Paused by Meta, Disabled by Meta, Deleted in WhatsApp Manager; underneath, when
it applies, "Sending to Meta…", "Not accepted: …", "Changes not sent: …" or "Being deleted at Meta") and **Text**,
with search box "Search template…", Meta's reason on the rejected ones and the **Add template** button. Row actions:
**Edit** (or tap the row; only the ones the Hub knows how to write), **Send to Meta again** (the one that did not get
there or was not accepted) and **Delete**. Empty: "No templates." with "Create one with «Add template»: Meta reviews
it. The ones made in WhatsApp Manager appear here too.".

#### Template (sheet)
<!-- from WORKBOOK.md sha256:f731e8226378 -->
It opens with **Add template** ("New template") or **Edit** ("Edit template — name"), on top of Settings. The one
being edited has its own address: on reloading or opening its link it comes back open, on the phone it fills the
screen and, next to close, **Copy link** (just the icon) copies that address and says "Link copied"; back closes it.
Fields:
**Name** ("Lowercase letters, numbers and underscores. It cannot be changed later."), **Language** and **Category**
(Utility or Marketing), **Header type** (Text, Photo, Video or Document) with **Header (optional)** if it is text or,
if it carries a file, **Choose file** (its cloud; "No file chosen"; once chosen, its name and size with **Change file**, the same cloud, what it
accepts, e.g. "JPEG or PNG, up to 5 MB.", and "Meta reviews the template with this file."), **Text** ("Where a
variable goes, write its number between double braces, starting with 1."), an **Example for variable n** for each
variable ("Meta reviews the template with these examples."), **Footer (optional)** and **Buttons** (**Add button**, its +:
Quick reply, Link or Call, with its text and its address or its number; **Remove button**). Final button **Send to
Meta for review** (new) or **Save and send to Meta** (edit). When editing an approved one it warns: "Until Meta
approves the changes, the approved one keeps being sent."; the category of one Meta has not rejected cannot be
touched ("Meta only lets you change the category of a template it rejected.").

## States of each screen
<!-- from WORKBOOK.md sha256:2cd165c48094 -->

| Screen | Loading | Empty | Error | No permission / app off |
|---|---|---|---|---|
| Inbox | indicator in the table; the panel, "Loading…" | "No conversations." / "No results" | the reason + **Retry**; the panel, its reason | "You do not have permission" / "This app is not available in this business" (BASE-F26) instead of the list |
| Conversation panel | "Loading…" | "No messages yet." | "Could not load the conversation" | — |
| Settings | indicator | "No templates." | the reason + **Retry** | same as the inbox |
| Template (sheet) | the final button busy while it saves | — | the reason under its field, or at the top the one the Hub gives | only the owner and the administrator open it |

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:c61b243d5a8c -->

In "New template", "Edit template" and "Send a template", the phone's Back button asks "Discard changes?" when
something typed or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window
without saving. With the window as it opened, Back closes it without asking (BASE-F05).

## Flows
<!-- from WORKBOOK.md sha256:ee19772fb11b -->

| ID | Flow | Status | Vertical |
|---|---|---|---|
| WHATSAPP_INBOX-F01 | Connect the business's WhatsApp number | done | common |
| WHATSAPP_INBOX-F02 | Disconnect or reconnect the number | done | common |
| WHATSAPP_INBOX-F03 | Receive a message in the inbox | done | common |
| WHATSAPP_INBOX-F04 | Recognise the customer by their number | done | common |
| WHATSAPP_INBOX-F05 | Read a conversation | done | common |
| WHATSAPP_INBOX-F06 | See a photo, a voice note or a document | done | common |
| WHATSAPP_INBOX-F07 | Assign a conversation to someone on the team | done | common |
| WHATSAPP_INBOX-F08 | Answer from the WhatsApp Business app on the phone | done | common |
| WHATSAPP_INBOX-F09 | See who is waiting for an answer | done | common |
| WHATSAPP_INBOX-F10 | Erase the data of a number with no card | done | common |
| WHATSAPP_INBOX-F11 | Erase a customer's data from their card | done | common |
| WHATSAPP_INBOX-F12 | Merge two cards of the same customer | done | common |
| WHATSAPP_INBOX-F14 | Turn on "Book appointments" | done | hair salon |
| WHATSAPP_INBOX-F15 | Turn on "Book a table" | done | restaurant |
| WHATSAPP_INBOX-F16 | Decide whether WhatsApp bookings confirm by themselves | done | common |
| WHATSAPP_INBOX-F17 | Turn off an automatic answer | done | common |
| WHATSAPP_INBOX-F18 | Update an automatic answer to its improved version | done | common |
| WHATSAPP_INBOX-F19 | Choose the slot by writing instead of tapping | done | common |
| WHATSAPP_INBOX-F20 | When the assistant cannot answer | done | common |
| WHATSAPP_INBOX-F21 | The customer asks for an appointment on WhatsApp | done | hair salon |
| WHATSAPP_INBOX-F22 | The customer cancels or moves her appointment on WhatsApp | done | hair salon |
| WHATSAPP_INBOX-F23 | The customer gets the notice when the salon confirms | done | hair salon |
| WHATSAPP_INBOX-F24 | The guest asks for a table on WhatsApp | done | restaurant |
| WHATSAPP_INBOX-F25 | The guest cancels or changes their table on WhatsApp | done | restaurant |
| WHATSAPP_INBOX-F26 | The guest gets the notice when the restaurant confirms | done | restaurant |
| WHATSAPP_INBOX-F27 | See the templates and what Meta says about each one | done | common |
| WHATSAPP_INBOX-F28 | Bring in the templates created in WhatsApp Manager | done | common |
| WHATSAPP_INBOX-F29 | Create a template and send it for review | done | common |
| WHATSAPP_INBOX-F30 | Edit a template | done | common |
| WHATSAPP_INBOX-F31 | Delete a template | done | common |
| WHATSAPP_INBOX-F32 | Answer from the inbox | done | common |
| WHATSAPP_INBOX-F33 | Send a template | done | common |
| WHATSAPP_INBOX-F34 | Know whether a message got there and was read | done | common |
| WHATSAPP_INBOX-F35 | Change a conversation's status | done | common |
| WHATSAPP_INBOX-F36 | Leave an internal note | done | common |
| WHATSAPP_INBOX-F37 | Link the conversation to a card or create the card | done | common |
| WHATSAPP_INBOX-F38 | Know which question what the customer taps answers | done | common |
| WHATSAPP_INBOX-F39 | The appointment reminder goes out by WhatsApp with Confirm and Cancel | not done | hair salon |
| WHATSAPP_INBOX-F40 | Sign messages with the name of whoever writes them | done | common |
| WHATSAPP_INBOX-F41 | The automatic answer goes quiet when a person answers | done | common |
| WHATSAPP_INBOX-F42 | Turn on "Answer questions" | done | common |
| WHATSAPP_INBOX-F43 | The customer asks about the business on WhatsApp | done | common |
| WHATSAPP_INBOX-F44 | The customer asks for the menu or the prices on WhatsApp | done | common |

### WHATSAPP_INBOX-F01 Connect the business's WhatsApp number
<!-- from WORKBOOK.md sha256:25eb050951bc -->
Status: done
Actor: owner, administrator
Screen: Settings
Steps:
1. Open **WhatsApp inbox → Settings**: **Your number** says "Not connected" and, after "Checking with
   erplora.com…", offers **Connect WhatsApp**.
2. Press **Connect WhatsApp**: Meta's window opens ("Finish in Meta’s window…"); you sign in with Facebook and
   choose or add the business's number. If it is already used in the WhatsApp Business app on the phone, you scan
   the code with that phone and keep using WhatsApp on it as always.
3. When you finish in the window, **Your number** says "Connecting…" and straight away "Connected" with the number
   and the business's name, without reloading. If the number came from the phone app, it warns that its contacts
   and chats reach the inbox within a few minutes.
In: the one-time code Meta's window returns and erplora.com's answer, which asks Meta which WhatsApp Business
account and which number were chosen.
Out: the number connected to this business, without touching anyone else's; notice
`whatsapp_inbox.channel.connected`.
If it fails: if erplora.com does not answer, **Your number** says so with **Retry**; if WhatsApp is not available in
ERPlora yet, it says so and does not offer to connect. If the browser does not let the window open, it asks you to
allow pop-ups; if the window closes before finishing or Meta does not finish, nothing is connected and it says why.
If Meta refuses the code (it expires after 30 seconds) or shared no account with a number, it says so and nothing is
connected. A demo cannot connect any number, and says so; a business erplora.com does not recognise is asked to
contact ERPlora's support. If erplora.com
does not confirm, in a moment **Your number** says whether it ended up connected and, if it is, the notice goes away
by itself.
Involved: erplora.com (the business's WhatsApp Business account), Meta

### WHATSAPP_INBOX-F02 Disconnect or reconnect the number
<!-- from WORKBOOK.md sha256:6b97cd52fc33 -->
Status: done
Actor: owner, administrator
Screen: Settings, Inbox
Steps:
1. If WhatsApp withdrew the permission, **Your number** says "Needs reconnecting" and the inbox warns that
   nothing can be sent, with **Go to Settings** for whoever can configure.
2. **Reconnect** opens Meta's window, as when connecting.
3. **Disconnect** asks first ("Disconnect the WhatsApp number?": it stops receiving and sending until it is
   connected again; the saved conversations are not touched). On confirming, **Your number** says "Not
   connected" and "WhatsApp disconnected.".
4. With the number back, the notices go away by themselves, without reloading.
In: the number's status erplora.com sends to the Hub and its answer when disconnecting.
Out: the saved conversations are not touched; notice `whatsapp_inbox.channel.disconnected`.
If it fails: if erplora.com does not answer or does not confirm, the dialog says so and the number stays as it was
(in a moment **Your number** says how it ended up); if erplora.com had no number connected for this business, it
says so and **Your number** stays "Not connected". While it is still "Needs reconnecting", **Send** says why it does
not go out ("The number needs reconnecting in Settings to send.") and a message not delivered because of it says
"Needs reconnecting" with **Reconnect**; what is saved can still be read.
Involved: erplora.com

### WHATSAPP_INBOX-F03 Receive a message in the inbox
<!-- from WORKBOOK.md sha256:25314b005403 -->
Status: done
Actor: customer, system
Screen: Inbox
Steps:
1. The customer writes to the business's number.
2. Within a few seconds her conversation comes up at the top of the inbox with **Unread** increased and the time in
   **Last message**; if the inbox or her conversation are open, they refresh by themselves.
3. A message that arrives twice shows up once and counts once.
4. The history messages the connection brings show up with the time they were said and do not count in
   **Unread**; if one arrived empty (a history photo announced too early) and later arrives complete, it is
   completed in its place.
5. If the conversation was pending or closed, it goes back to **Open**.
In: each message erplora.com receives from Meta for this business.
Out: one conversation per number and the message saved; notice `whatsapp_inbox.message.received`.
If it fails: if the Hub does not answer, erplora.com keeps the message and delivers it again; a number that is not a
number is not saved.
Involved: erplora.com, Customers (recognises the customer, F04)

### WHATSAPP_INBOX-F04 Recognise the customer by their number
<!-- from WORKBOOK.md sha256:82f0b0cd9276 -->
Status: done
Actor: system
Screen: none
Steps:
1. When someone whose number is on **one** card in Customers writes, their conversation is linked to that card.
2. When a card is created or corrected with the number of someone who had already written, their conversation is
   linked to it.
3. The number is compared as a number: written with spaces, with the country prefix or with "00" in front it is the
   same person in a business in Spain, and a foreign number that keeps its zero (a landline in Italy) too; the same
   digits with another country's prefix are another person.
4. When ERPlora's staff recover from the separate copy a card the business deleted (the same card comes back,
   CUSTOMER-F33), the conversations of its number that are still without a card are linked to it again within a
   few seconds, without waiting for the customer to write again.
In: the conversation's number and the cards with that number.
Out: the conversation knows which card it belongs to. It only fills an empty link: the one a person set is
respected. A deleted card counts as empty: its conversation is left without a card and another live card with the
same number claims it; if the card comes back from the separate copy and no other claimed it, it is hers again.
If it fails: if two cards have the same number, it is linked to neither and the message stays saved.
Involved: Customers, CUSTOMER-F33

### WHATSAPP_INBOX-F05 Read a conversation
<!-- from WORKBOOK.md sha256:4ef6c487cdca -->
Status: done
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. Search by contact or phone (the phone written any way, also just a part of it) or, in **Filters**, filter by
   status, assignment or unread. The assistant names it as people say it: "Ana Lopez", "ana lópez" or "Zoé 🌸" lead
   to the same conversation if only one matches.
2. Press **Open** on the row (or tap the row).
3. The thread shows up on top of the list, from the oldest to the newest; a message with no text or attachment shows
   its type in the reader's language ("Location", "Button reply"…), one of a type the screen does not know says "A
   message WhatsApp does not show here", in the list too, a reaction (👍) shows on the message it answers,
   without counting in **Unread**, and what answers a message of the business quotes it on top, in three lines at
   most, as WhatsApp does. Opened from the list or by its link, the last message is in sight, also while the
   photos finish loading; whoever goes up to read is not moved when another arrives, and what is sent or noted shows
   at the end.
4. On opening it, **Unread** goes back to "—"; a message that arrives with the thread open is left read too, even when
   several come in a row.
5. **Close**, or back, goes back to the list. The conversation has its own address: with **Copy link**, in the panel,
   it is sent to another person on the team, who opens it as it is.
In: the search, the filters and the chosen conversation. Whoever does not see the customers' contact details
(BASE-F119) searches and names the conversation only by the name of the contact or of their card, and reads and
answers it without seeing the number: whoever wrote without a name is seen by their masked number ("+346••••2333").
Out: **Unread** at zero in that conversation; nothing else changes.
If it fails: the reason inside the panel; the list stays available. While the list loads, the table says so (never
"0 conversations").
Involved: Customers (the card's name), BASE-F119

### WHATSAPP_INBOX-F06 See a photo, a voice note or a document
<!-- from WORKBOOK.md sha256:d020659c9b65 -->
Status: done
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. A message with an attachment shows its type (Photo, Voice note, Video, Document, Sticker), the file's name and its
   text.
2. A photo or a sticker show inside their bubble, without spilling out of it; tapping them opens them full size in a
   new tab (in the installed app, in the device's browser).
3. A voice note is listened to with its player, in the same bubble.
4. A video or a document: pressing **Open the attachment** opens it in a new tab (in the installed app, in the
   device's browser).
5. Only attachments from erplora.com, over https, are shown and opened.
In: the attachment erplora.com keeps: its link, its type, its name and its caption.
Out: nothing changes in the Hub.
If it fails: if erplora.com does not deliver the photo or the voice note (also when the browser does not have the
erplora.com session of whoever signed in on the device: erplora.com only serves them to whoever has it), the bubble
says "The image could not be loaded." or "The voice note could not be loaded." and leaves **Open the attachment**;
if erplora.com no longer keeps it, the tab says so.
Involved: erplora.com (keeps the attachments)

### WHATSAPP_INBOX-F07 Assign a conversation to someone on the team
<!-- from WORKBOOK.md sha256:53efe2bbb6bc -->
Status: done
Actor: employee (to themselves), manager, administrator, owner
Screen: Inbox
Steps:
1. Open the conversation.
2. Press **Assign to me**, or choose someone on the team in **Assigned to** (manager, administrator and owner
   only), or **Remove assignment**.
3. The list and the panel show the assignment, on every open screen. The automatic answer stops answering in it.
4. When someone else assigns it, whoever receives it gets notice. The bell counts **WhatsApp conversations assigned to
   you waiting for an answer** ("1 WhatsApp conversation assigned to you waiting for an answer") and leads with "See
   my conversations" to the **Inbox** with the filters **Assigned to: Me** and **Waiting for a reply**; it is not
   dismissed: it goes away on its own
   when the conversation is answered, left pending, closed or passed to someone else. In the installed app comes the
   system notification "WhatsApp conversation assigned to you", with the contact and the last thing the customer
   wrote; tapping it opens the conversation. **Assign to me** tells nobody.
In: to whom: to me, to a person on the team or to nobody. Each person shows by their name in My profile, else their
Staff record's, else their account's, or, if they have none, by what goes before the @ of their e-mail, never the whole e-mail; they
are sorted, searched and assigned by that name, also from the assistant.
Out: the conversation is assigned, with who assigned it and when; notice `whatsapp_inbox.conversation.assigned`; the
bell's count (`whatsapp_inbox.conversation.count_assigned`) and the device's notices
(`whatsapp_inbox.conversation.assigned_notices`).
If it fails: whoever cannot assign to others (the employee) never takes a conversation away from someone else: "This
conversation is already with Ana.", also if it was assigned to them an instant before; nor can they assign it to
someone else ("You may only assign conversations to yourself."). The manager does reassign, and their **Assign to
me** does not override anyone either.
Involved: the business's team (the people with access to the inbox), the bell in the top bar, the installed app's
notifications, BASE-F113, WHATSAPP_INBOX-F41

### WHATSAPP_INBOX-F08 Answer from the WhatsApp Business app on the phone
<!-- from WORKBOOK.md sha256:49de2630c58d -->
Status: done
Actor: owner
Screen: Inbox
Steps:
1. Answer as always from the WhatsApp Business app on the phone.
2. The answer shows in the thread as a message from the business, marked "From the phone".
3. It does not count in **Unread**, and the automatic answer stops answering in that conversation.
   The away or greeting message the app sends by itself also shows in the thread, but it is not an answer: the customer
   is still waiting and the automatic answer keeps answering.
4. When you write from the phone to someone who has never written to the business, their conversation shows all the same,
   and the composer says "This customer hasn't written to you yet…": from the Hub only **Template** sends until they
   reply.
In: the echo of what the owner writes on the phone, which erplora.com sends.
Out: the message saved in its conversation; notice `whatsapp_inbox.message.received`.
If it fails: if it does not arrive, the thread does not show it; the phone still has it.
Involved: erplora.com, the WhatsApp Business app on the phone, WHATSAPP_INBOX-F41

### WHATSAPP_INBOX-F09 See who is waiting for an answer
<!-- from WORKBOOK.md sha256:a27a822f6b15 -->
Status: done
Actor: everyone
Screen: Inbox
Steps:
1. In **Filters**, choose **Waiting for a reply: Yes** and press **Apply**: the same customers the bell counts are
   left, the open conversations whose last message is the customer's or marked "Needs attention", whether they were
   opened or not. **Unread** is something else: opening a conversation leaves it read, but the customer is still
   waiting until someone answers.
2. The Hub's bell counts **WhatsApp customers waiting for an answer** ("3 WhatsApp customers waiting for an answer",
   with "Answer within 24 hours of their last message: after that, WhatsApp only lets you send an approved
   template.") and leads with "Answer the customers" to the **Inbox** with the filter **Waiting for a reply**; it also
   counts the
   conversations an automatic answer could not answer, marked "Needs attention" next to the name. It goes down
   by itself as soon as someone answers (from the Hub or from the phone), leaves it pending or closes it, and it does
   not show when nobody is waiting. The phone's away or greeting message does not count as an answer.
3. In the installed app, each message from a customer that is left unanswered alerts with a system notification,
   with their name and what they wrote (without a name, their number, masked to whoever does not see the customers'
   contact details); tapping it opens that conversation in the **Inbox**. The one of an assigned conversation tells
   only whoever has it (what the customer wrote before it was assigned is already told by the assignment's notice);
   the one of an unassigned conversation, everyone who sees the inbox. The bell still counts everyone waiting.
4. When sorting by any column, the rows without that datum go last, in both directions.
In: the filters and the order; the customers' messages.
Out: the filtered list and the counts (`whatsapp_inbox.conversation.summary`,
`whatsapp_inbox.conversation.count_awaiting_reply`) and the notices (`whatsapp_inbox.conversation.notices`); nothing
changes.
If it fails: the reason with **Retry**.
Involved: the bell in the top bar, the installed app's notifications, BASE-F119, BASE-F113, WHATSAPP_INBOX-F07

### WHATSAPP_INBOX-F10 Erase the data of a number with no card
<!-- from WORKBOOK.md sha256:8cd14fea8f75 -->
Status: done
Actor: owner, administrator
Screen: Inbox
Steps:
1. Open the conversation of the person who asks to erase their data.
2. Press **Erase this number's data**; read "Erase this number's data?" with the number and the warning that it
   cannot be undone; press **Erase data** (or **Cancel**).
3. The panel closes, the conversation leaves the list and a notice that floats and leaves on its own,
   without moving the list, says "The data of this number has been erased."
In: the conversation and the confirmation.
Out: number, name, texts, attachments and notes emptied in the Hub at once; conversation closed and erased. The
automatic answers half way, also those in **Waiting for your answer**, are cancelled and forget what was said
(FLOW-F16). If they write again, a new conversation starts. Notice `whatsapp_inbox.conversation.erased` with the identifier (no notice of
the app carries the number, the name or what was said, so the internal history keeps nothing of theirs). After
saving, the Hub asks erplora.com to forget that number and its messages (attachments included, which live there);
until it confirms, the number is kept apart only to ask for it.
If it fails: "Could not erase the data of this number" (or the reason). If erplora.com does not confirm, it is asked
again, always for the business that erased it: on pressing it again (from whichever business) and by itself, every 5 minutes while it does not
confirm it; pressing it twice erases nothing more.
Involved: erplora.com

### WHATSAPP_INBOX-F11 Erase a customer's data from their card
<!-- from WORKBOOK.md sha256:ada7972dbbe9 -->
Status: done
Actor: system
Screen: none (it is erased from the card, in Customers)
Steps:
1. In Customers, a card's data is erased.
2. Every conversation linked to that card is emptied and closed as in F10.
In: the notice `customer.customer.erased`.
Out: the conversations emptied and closed; notice `whatsapp_inbox.conversation.erased` for each one.
If it fails: the notice is retried; repeating it changes nothing.
Involved: Customers, erplora.com

### WHATSAPP_INBOX-F12 Merge two cards of the same customer
<!-- from WORKBOOK.md sha256:2f5ed3dff5b3 -->
Status: done
Actor: system
Screen: none (they are merged from Customers)
Steps:
1. In Customers, a duplicate card is merged into another one.
2. The conversations of the absorbed card move to the one that stays, without touching anything else.
In: the notice `customer.customer.merged`.
Out: the conversations, on the card that stays.
If it fails: the notice is retried; repeating it changes nothing.
Involved: Customers

### WHATSAPP_INBOX-F14 Turn on "Book appointments"
<!-- from WORKBOOK.md sha256:a1d398088330 -->
Status: done
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Settings → What do you use it for?**, the **Book appointments** card explains what it does: "WhatsApp answers by
   itself: it checks the free times, books, moves or cancels the appointment of the customer who writes once you say
   yes, and answers her. It also answers her questions about your business.".
2. Press **Turn on**: "WhatsApp will answer by itself: it checks the free times, books, moves or cancels the appointment
   of the customer who writes once you say yes, and answers her. It also answers her questions about your business.
   Turn it on?" shows, with **Turn on** and **Not now**. If another one is on, "Book a table" for example, below it says "Only one automatic answer can answer on your number: turning this one on
   turns «Book a table» off.".
3. Press **Turn on**: first the one that was on turns off with its notice, if it has one, and then the
   card turns "On" with **Turn off** and says "Done. Write to yourself from another phone: “I want an appointment
   tomorrow”.".
4. The switch that decides whether appointments confirm themselves appears underneath.
5. If two end up on from Automations, each card that is on warns: "“Book a table” is on too: each message gets two
   automatic answers. Turn off the one you do not use." (or naming "Book appointments"); turning one off removes
   the warning.
In: that Appointments, Customers and Automations are active in the business; the assistant is provided by
erplora.com.
Out: the automations "WhatsApp → appointment booked" and "Tell the customer by WhatsApp when their appointment is
confirmed" turned on (the first time, with exactly the permissions they ask for) and, if it was on, the other answer paused: only one automatic answer answers on the number. They show in Automations, under **Comes with "WhatsApp
inbox"**, and pausing them there leaves this card off. "WhatsApp → appointment booked" asks the assistant with "Ask me
first": it can only look at the free times and book, move or cancel the appointment of whoever writes; what it wants to
do waits for you first in **Waiting for your answer** (F21, F22).
If it fails: the card says the reason, pauses what it got to turn on and turns back on the answer it had turned off, so
the number is never left without an answer; without permission, "Only an owner or an admin can turn it on."; without
Automations or without Customers, the card says "“Book appointments” needs the app …", naming Automations (or
"Customers") with
**See apps** and does not offer **Turn on**; without Appointments, the card does not show.
Involved: APPOINTMENT-F18, APPOINTMENT-F19, CUSTOMER-F26, FLOW-F33, FLOW-F34, FLOW-F35, FLOW-F37, FLOW-F38,
WHATSAPP_INBOX-F15, WHATSAPP_INBOX-F21, WHATSAPP_INBOX-F22, WHATSAPP_INBOX-F23

### WHATSAPP_INBOX-F15 Turn on "Book a table"
<!-- from WORKBOOK.md sha256:29eedba9d5af -->
Status: done
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Settings → What do you use it for?**, the **Book a table** card explains what it does: "WhatsApp answers by
   itself: it checks the free tables, books the table of whoever writes once you say yes, and answers them. It also answers
   their questions about your business.".
2. Press **Turn on**: "WhatsApp will answer by itself: it checks the free tables, books the table of whoever writes
   once you say yes, and answers them. It also answers their questions about your business. Turn it on?" shows, with
   **Turn on** and **Not now**. If another one is on, "Book appointments" for example, below it says "Only one automatic answer can answer on your number: turning this one on turns «Book appointments»
   off.".
3. Press **Turn on**: first the one that was on turns off with its notice, if it has one, and then
   the card turns "On" with **Turn off** and says "Done. Write to yourself from another phone: “I want a table for two
   tomorrow”.".
4. The switch that decides whether reservations confirm themselves appears underneath.
5. If two end up on from Automations, each card that is on warns that each message gets two automatic answers;
   turning one off removes the warning.
In: that Reservations, Customers and Automations are active in the business; the assistant is provided by
erplora.com.
Out: the automations "WhatsApp → table booked" and "Tell the customer by WhatsApp when their reservation is
confirmed" turned on (the first time, with exactly the permissions they ask for) and, if it was on, the other answer paused: only one automatic answer answers on the number. They show in Automations, under
**Comes with "WhatsApp inbox"**, and pausing them there leaves this card off. "WhatsApp → table booked" asks the
assistant with "Ask me first": it can only look at how the day is going and the free tables, and book, change the
reservation or put on the waiting list whoever writes; what it wants to do waits for you first in **Waiting for your
answer** (F24).
If it fails: the card says the reason, pauses what it got to turn on and turns back on the appointments answer it had
turned off; without permission, "Only an owner or an admin can turn it on."; without Automations or without Customers,
the card says "“Book a table” needs the app Automations." (or "Customers") with **See apps** and does not offer **Turn
on**; without Reservations, the card does not show, and without Appointments or Reservations, **What do you use it
for?** does not either.
Involved: RESERVATION-F17, CUSTOMER-F26, FLOW-F33, FLOW-F34, FLOW-F35, FLOW-F37, FLOW-F38, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F24,
WHATSAPP_INBOX-F26

### WHATSAPP_INBOX-F16 Decide whether WhatsApp bookings confirm by themselves
<!-- from WORKBOOK.md sha256:75f6854a8f8f -->
Status: done
Actor: owner, administrator
Screen: Settings
Steps:
1. With the card "On", choose below **Appointments confirm by themselves** (or **Reservations confirm by themselves**)
   or **I review them first**; each option takes its whole row and its text wraps to the next line on the phone, never
   cut.
2. With "I review them first", where they wait shows: "Each new appointment waits for you in the Diary with “Confirm”."
   or "Each new reservation waits for you in Reservations with “Confirm”.".
3. The change is saved at once in Appointments or in Reservations, not in this app.
4. The switch does not cover the same in both businesses: in Appointments it only decides the appointments the customer
   books herself; in Reservations it decides every new reservation, also the one taken by hand.
In: how the app that keeps the bookings confirms today. Without changing it, Appointments confirms by itself and
Reservations reviews.
Out: the rule changed in Appointments or in Reservations; the automatic answer reads it before each booking and tells
the assistant, which tells whoever writes whether it is confirmed or the business will confirm it. With "Appointments
confirm by themselves" (or "Reservations confirm by themselves"), what the automatic answer books is born confirmed and
whoever writes gets a single confirmation, that answer: the notice of F23 (or of F26) goes out when the business
confirms later, or when it is born confirmed another way.
If it fails: "Could not save how appointments confirm. Try again." (or "Could not save how reservations confirm. Try
again."), and the switch goes back to how it was.
Involved: APPOINTMENT-F18, APPOINTMENT-F19, RESERVATION-F04, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F15, WHATSAPP_INBOX-F23,
WHATSAPP_INBOX-F26

### WHATSAPP_INBOX-F17 Turn off an automatic answer
<!-- from WORKBOOK.md sha256:ee563d6a7cd1 -->
Status: done
Actor: owner, administrator
Screen: Settings
Steps:
1. On the "On" card, press **Turn off**.
2. The card turns "Off" with **Turn on**; WhatsApp stops answering by itself.
In: the chosen card.
Out: the notices that go with it are paused first and the automatic answer last, so that an answer is never left on
behind a card that is off. Turning off is pausing, never deleting: in Automations it stays in its list as "Paused",
with its permissions and its history, and pausing it from there leaves this card off all the same.
If it fails: the card says the reason and is painted again with what is really still on.
Involved: FLOW-F34, WHATSAPP_INBOX-F15

### WHATSAPP_INBOX-F18 Update an automatic answer to its improved version
<!-- from WORKBOOK.md sha256:9e8097c6f9d2 -->
Status: done
Actor: owner, administrator
Screen: Settings
Steps:
1. If the app brings a better version than the one that was turned on, the card says "There is an improved version
   of this automatic answer." with **Update**.
2. Press **Update**: "The new one replaces the current one, also the changes made by hand, and it stays on or paused
   as it is." shows.
3. Confirm with **Update**: "Done: this automatic answer already works with the latest version.".
In: which automations of the card have a new version.
Out: only those automations go back to the version the app brings today, keeping whether they are on and their
history: it is the same as "Restore the factory one" in Automations.
If it fails: "This automatic answer no longer exists here: turn it on again." or "Could not update. Try again."; the
notice stays while something is left without updating.
Involved: FLOW-F35, WHATSAPP_INBOX-F15

### WHATSAPP_INBOX-F19 Choose the slot by writing instead of tapping
<!-- from WORKBOOK.md sha256:68e22c18a61e -->
Status: done
Actor: customer
Screen: WhatsApp: the customer's chat
Steps:
1. The automatic answer offers them a short numbered list of times (F21, F24).
2. They write `el 2`, `la segunda` or `21:30`: the list goes written in the message, with no options to tap.
3. If what they write points to exactly one of the options offered, it is checked that it is still free and proposed
   as if they had written it in full: it waits for you in **Waiting for your answer** and, with your **Approve**, it
   is booked. If it is not clear which one, the list is offered to them again.
In: their message and what was said before in the conversation (F24), which is where the list is: the last one offered
to them counts.
Out: the booking of the option they point to, as in F24. The list is forgotten after 24 hours.
If it fails: with no list from the last 24 hours, or if what they write does not point to exactly one option, it is
offered to them again.
Involved: APPOINTMENT-F02, RESERVATION-F05, WHATSAPP_INBOX-F21, WHATSAPP_INBOX-F24, WHATSAPP_INBOX-F38

### WHATSAPP_INBOX-F20 When the assistant cannot answer
<!-- from WORKBOOK.md sha256:7eeb7da6fe36 -->
Status: done
Actor: system
Screen: WhatsApp: the customer's chat; Inbox
Steps:
1. If the assistant fails, says nothing or does not get to hand over its message (also with the booking already
   approved and made), the customer gets a fixed text: "Sorry, I cannot answer you right now. Someone from the team will
   write to you here as soon as they can.".
2. Their conversation is marked "Needs attention", which shows next to their name in the inbox, and the bell counts
   it among the customers waiting for an answer.
3. Nothing else is sent to them in that turn.
4. The mark is set in that case (also when the assistant does not answer because its messages of the plan for this month
   are spent), when the automatic answer does not answer because the number is not connected, when they were told to wait
   and nobody approves what they asked for and when the assistant answers that it does not know something and that
   someone from the team will reply as soon as possible.
5. The mark is removed as soon as someone from the business answers them (from the inbox or from the phone) or
   leaves it pending or closed.
In: what the assistant answered in that turn.
Out: an apology (or what the assistant does know) and the attention mark (`whatsapp_inbox.conversation.flagged`).
If it fails: if the mark cannot be set, the apology goes out all the same and the message stays unread in the inbox.
Involved: WHATSAPP_INBOX-F09, WHATSAPP_INBOX-F24, WHATSAPP_INBOX-F43, BASE-F104

### WHATSAPP_INBOX-F21 The customer asks for an appointment on WhatsApp
<!-- from WORKBOOK.md sha256:423694a7738a -->
Status: done
Actor: customer, owner
Screen: WhatsApp: the customer's chat; Automations
Steps:
1. The customer writes, for example, `¿Tenéis hueco mañana por la tarde para un corte?`, or says it in several messages
   (`Quiero cita`, `Para un corte`, `Mañana a las 17`).
2. If that message starts the conversation (nobody wrote in the 24 hours before), she gets a fixed acknowledgement at
   once: that it is being looked at and she will be answered right now. With the conversation under way it is not
   repeated.
3. If she has no card, one is created for her with WhatsApp as its source.
4. The assistant follows the conversation: it puts together what she said in this message and in the ones before, asks
   only for what is missing and looks at the slots that are really free. With service, day and time said and that time
   free, it proposes booking it with the professional who works at that time; if not, it answers with a short numbered
   list of slots (F19). The assistant never chooses the time for her nor proposes twice what she already asked for (F24).
5. The appointment it wants to book waits for you in Automations, in **Waiting for your answer**, with whom it is
   for, with whom and which services, by their name ("Services: Haircut"). Meanwhile she gets a message to wait, one per
   proposal and in the language she writes in, such as "Let me check it with the salon, I will confirm shortly."; with
   **Approve** it is booked and she gets the answer: that the appointment is booked (day, time and
   professional) if the salon confirms by itself, or that she has been put down and the salon will confirm it, as
   F16 says. The appointment is in the Agenda.
6. With **No**, or if nobody answers within 72 hours, nothing is booked and her conversation is left marked "Needs
   attention": answer her from the inbox. It is not marked if someone on the team already wrote to her after the message
   to wait.
In: the written message and what was said before in the conversation, as in F24.
Out: a new card if needed (Customers), the conversation linked to the card, the proposal in **Waiting for your
answer** and, after the yes, an appointment confirmed or pending (Appointments, `appointment.appointment.created`)
with WhatsApp as its source and an answer by WhatsApp; never on someone else's card even if the message names it: the
card is set by the automation and the assistant cannot change it. The services and their length come from the Services
catalogue; the free times, from Appointments, those of a customer (the minimum notice counts and nothing overlaps).
If it fails: F20; with no slot, she is told why and offered others.
Involved: APPOINTMENT-F02, APPOINTMENT-F18, CUSTOMER-F10, CUSTOMER-F26, FLOW-F37, FLOW-F38, WHATSAPP_INBOX-F16,
WHATSAPP_INBOX-F19, WHATSAPP_INBOX-F20

### WHATSAPP_INBOX-F22 The customer cancels or moves her appointment on WhatsApp
<!-- from WORKBOOK.md sha256:d55ffc345bf1 -->
Status: done
Actor: customer, owner
Screen: WhatsApp: the customer's chat; Automations
Steps:
1. The customer writes `no puedo ir` or `¿me la cambias al jueves?`.
2. Her next appointment still standing is looked up by her number: pending or confirmed and not over yet. A cancelled one
   does not count, even on the same day and time. With none, or when she means another one on another day or time,
   nothing changes: she is told which one is seen, if any, and that someone from the team will answer her, and her
   conversation is marked "Needs attention".
3. Cancel: the cancellation waits for you in **Waiting for your answer**; with **Approve** from someone who can change
   any professional's appointments, it is cancelled with the salon's rules (whether it is allowed and how far ahead);
   outside the deadline she is told and the appointment stays.
4. Move: she is offered slots and the change of the same appointment, with the same professional and the same
   service, waits for you in **Waiting for your answer**; with **Approve** it is moved.
5. While it waits for you she gets the message to wait (F21); then, the answer with what happened. Without your
   **Approve**, her conversation is left marked "Needs attention", as when asking for an appointment (F21).
In: the message, what was said before in the conversation (F24) and that customer's next appointment: `quiero cambiar
la cita` and, later, `al jueves a las 12` moves it too.
Out: the appointment cancelled or moved in Appointments as if she cancelled or moved it herself
(`appointment.appointment.cancelled`, `appointment.appointment.rescheduled`); never someone else's.
If it fails: F20; if Appointments refuses it, it is explained to her.
Involved: APPOINTMENT-F04, APPOINTMENT-F06, FLOW-F28, FLOW-F38, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F20

### WHATSAPP_INBOX-F23 The customer gets the notice when the salon confirms
<!-- from WORKBOOK.md sha256:b46a4b9f70d0 -->
Status: done
Actor: owner, manager, customer
Screen: Automations; WhatsApp: the customer's chat
Steps:
1. In Automations, below the gallery, under **Comes with "WhatsApp inbox"**, turn on "Tell the customer by WhatsApp
   when their appointment is confirmed" (FLOW-F33). To notify after the 24 hours, create in **Settings** the Utility
   template `appointment_confirmed` with four data (the day, the time, the service and the professional) and wait for
   Meta to approve it (F29).
2. With "I review them first", the person in charge presses **Confirm** in the Agenda.
3. If the customer has a WhatsApp conversation with the business, she gets "Confirmed! We are expecting you on {day}
   at {time} for your {service} with {professional}.", with the day and the time in the business's language and on
   its clock.
4. The conversation is looked up with the phone on the customer's card, and only the exact international number of a
   conversation of this business counts: an incomplete phone notifies nobody, and the notice never goes out to
   someone else's conversation.
5. Outside the 24 hours since the customer's last message, the notice goes out with the approved Utility template,
   because WhatsApp does not let free text through.
6. The notice goes out with any confirmation of an appointment with a conversation, also that of an appointment born
   already confirmed because **Confirm bookings made by the customer automatically** is on in Appointments
   (APPOINTMENT-F18), except the one booked in the WhatsApp conversation itself: the automatic answer already replies
   to that one (F21) and the customer gets a single confirmation.
In: the confirmed appointment (Appointments), the customer's card (Customers) and the conversation whose number is
exactly the one on her card.
Out: a WhatsApp to the customer, which shows in her conversation in the inbox (`whatsapp_inbox.message.sent`); the
same notice never goes out twice.
If it fails: the reason stays in the automation's history and nothing shows in the Agenda. With no phone on the card
or no conversation with that number, the automation stops at its step, without an error; outside the 24 hours without
the approved template or with the number not connected, it stops with the reason.
What Meta refuses later shows in the conversation ("Not delivered").
Involved: APPOINTMENT-F03, APPOINTMENT-F18, CUSTOMER-F11, FLOW-F31, FLOW-F33, WHATSAPP_INBOX-F14,
WHATSAPP_INBOX-F29, WHATSAPP_INBOX-F33

### WHATSAPP_INBOX-F24 The guest asks for a table on WhatsApp
<!-- from WORKBOOK.md sha256:b96a872f7790 -->
Status: done
Actor: customer, owner
Screen: WhatsApp: the customer's chat; Automations
Steps:
1. The guest writes, for example, `Mesa para 4 el sábado a las 21`, or says it in several messages (`Quiero reservar una
   mesa`, `El sábado a las 21`, `Somos 4`).
2. If that message starts the conversation (nobody wrote in the 24 hours before), they get a fixed acknowledgement at
   once: "Thanks for writing! Let me look and I will come straight back to you.". With the
   conversation under way it is not repeated.
3. If they have no card, one is created for them with WhatsApp as its source.
4. The assistant follows the conversation: it puts together what they said in this message and in the ones before and
   asks only for what is missing. It is checked whether that day opens, the slots and the free tables; the time and how
   many they are are said by the guest, never by the assistant. What they already asked for is not proposed twice
   because they then say thanks or ask something: the assistant knows how each thing it proposed in that conversation
   stands (waiting for you, you said no, nobody answered in time or already done), answers what it is asked and speaks of it
   only if they ask. After a **No** it does not propose it again, unless the customer asks for it again.
5. If there is room, the assistant proposes booking it; if not, it offers them other times in a short numbered list
   (F19) or to put them on the waiting list.
6. The booking (or the entry on the waiting list) waits for you in Automations, in **Waiting for your answer**, and they
   get a message to wait, one per proposal and in the language they write in, such as "Let me check it with the
   restaurant, I will confirm shortly."; with
   **Approve** it is made and they get the answer: that the table is booked, or that they have been put down and the
   restaurant will confirm it, as F16 says. With **No**, or if nobody answers within 72 hours, nothing is booked and
   their conversation is left marked "Needs attention": answer them from the inbox. It is not marked if someone on the
   team already wrote to them after the message to wait. Only the message written for them reaches them, never what
   the assistant says to itself (FLOW-F38).
In: the written message, the card of their phone if they already have one and what was said before in that conversation,
on both sides: the last 20 written turns of the 24 hours before (what the business writes in a row, as a menu, counts as
one), also what you answered them from the inbox or from
the phone. Photos and voice notes with no text, reactions, what did not reach them and the old chats that connecting the
number brought are left out.
Out: a reservation with WhatsApp as its source, confirmed or pending, or an entry on the waiting list (Reservations,
`reservation.reservation.created`), with the phone they write from and the name they give in the message (if they
give none, their WhatsApp one), linked to their card or, if their phone has none, to a new one with WhatsApp as its
source (Customers), and an answer by WhatsApp; never on someone else's card even if the message names it, nor with
another phone even if the message gives it: the card and the phone are set by the automation and the assistant
cannot change them.
If it fails: F20; with no places or with too many guests, it is explained to them.
Involved: RESERVATION-F05, RESERVATION-F14, RESERVATION-F17, CUSTOMER-F10, FLOW-F37, FLOW-F38,
WHATSAPP_INBOX-F16, WHATSAPP_INBOX-F19, WHATSAPP_INBOX-F20

### WHATSAPP_INBOX-F25 The guest cancels or changes their table on WhatsApp
<!-- from WORKBOOK.md sha256:9ed4d04dac88 -->
Status: done
Actor: customer, owner
Screen: WhatsApp: the customer's chat; Automations
Steps:
1. The guest writes `no podemos ir` or `¿podemos pasarla a las 22?`.
2. They are answered as when asking for a table (F24), with the acknowledgement only if the conversation starts, and
   their next reservation still standing is looked up by their number: pending or confirmed, and not past its time by more
   than the restaurant waits for a reservation (RESERVATION-F03). A cancelled one does not count, even on the same day and
   time. With none, or when they mean another one on another day or time, nothing changes: they are told which one is seen,
   if any, and that someone from the team will answer them, and their conversation is marked "Needs attention".
3. The change or the cancellation of that same reservation waits for you in Automations, in **Waiting for your
   answer**, with the reservation named by its guest, its day and its time, and they get the message to wait (F24). A cancellation can only be approved by
   whoever can cancel reservations.
4. With **Approve** it is done with the restaurant's rules and they are answered with what happened. With **No**, or
   if nobody answers within 72 hours, nothing is changed or cancelled and their conversation is left
   marked "Needs attention", as when asking for a table (F24).
In: the message, what was said before in the conversation (F24) and that guest's next reservation: `quiero cambiar la
reserva` and, later, `a las 22` changes it too.
Out: the reservation changed (`reservation.reservation.updated`) or cancelled
(`reservation.reservation.status_changed`) in Reservations, and the answer by WhatsApp; never someone else's: the
change and the cancellation always go on behalf of the card of their number, which the automation sets and the
assistant cannot change or remove, so Reservations refuses that of a reservation that is not theirs even if it is
approved, and the card in **Waiting for your answer** says whose reservation it is before your **Approve**.
If it fails: F20; if Reservations refuses it, it is explained to them.
Involved: RESERVATION-F09, RESERVATION-F18, FLOW-F28, FLOW-F38, WHATSAPP_INBOX-F20, WHATSAPP_INBOX-F24

### WHATSAPP_INBOX-F26 The guest gets the notice when the restaurant confirms
<!-- from WORKBOOK.md sha256:d6b4d6f5308b -->
Status: done
Actor: owner, manager, customer
Screen: Automations; Reservations; WhatsApp: the customer's chat
Steps:
1. In Automations, below the gallery, under **Comes with "WhatsApp inbox"**, turn on "Tell the customer by WhatsApp
   when their reservation is confirmed" (FLOW-F33). To notify after the 24 hours, create in **Settings** the Utility
   template `reservation_confirmed` with three data (the day, the time and the guests) and wait for Meta to approve it
   (F29).
2. With "Confirm new reservations automatically" off, the person in charge presses "Confirm" on the Pending
   reservation, in Reservations.
3. If the guest has a WhatsApp conversation with the business, they get "Confirmed! We are expecting you on {day} at
   {time}, table for {guests}.", with the day and the time in the business's language and on its clock.
4. The conversation is looked up with the reservation's phone (the one of their conversation, if the reservation came
   by WhatsApp), and only the exact international number of a conversation of this business counts: an incomplete
   phone notifies nobody, and the notice never goes out to someone else's conversation.
5. Outside the 24 hours since the guest's last message, the notice goes out with the approved Utility template,
   because WhatsApp does not let free text through.
6. The notice goes out with any confirmation of a reservation with a conversation, also that of a reservation born
   already confirmed because "Confirm new reservations automatically" is on, except the one booked in the WhatsApp
   conversation itself: the automatic answer already replies to that one (F24) and the guest gets a single
   confirmation. Seating it, completing it, cancelling it or marking it as a no-show do not notify.
In: the confirmed reservation (Reservations) and the conversation whose number is exactly the reservation's.
Out: a WhatsApp to the guest, which shows in their conversation in the inbox (`whatsapp_inbox.message.sent`); the
same notice never goes out twice.
If it fails: the reason stays in the automation's history and nothing shows in Reservations. With no phone on the
reservation or no conversation with that number, the automation stops at its step, without an error; outside the
24 hours without the approved template or with the number not connected, it stops
with the reason. What Meta refuses later shows in the conversation ("Not delivered"). A business without Reservations
does not see this automation.
Involved: RESERVATION-F07, RESERVATION-F19, FLOW-F31, FLOW-F33, WHATSAPP_INBOX-F15, WHATSAPP_INBOX-F29,
WHATSAPP_INBOX-F33

### WHATSAPP_INBOX-F27 See the templates and what Meta says about each one
<!-- from WORKBOOK.md sha256:9bb19587f887 -->
Status: done
Actor: owner, administrator
Screen: Settings
Steps:
1. **Settings → Meta templates** lists the templates with their status in Meta; a rejected one shows "Meta's reason:
   …" in the reader's language: its format is not valid, its content does not match its category or breaks WhatsApp's
   policies; with a reason the Hub does not know, "see it in WhatsApp Manager".
2. When Meta changes its verdict, the table changes by itself.
In: the list erplora.com sends to the Hub each time it changes.
Out: nothing; a template Meta no longer lists stays "Deleted in WhatsApp Manager" and cannot be sent.
If it fails: if the table does not load, the reason with **Retry**; if erplora.com does not send the list, the last
one it sent stays.
Involved: erplora.com, Meta

### WHATSAPP_INBOX-F28 Bring in the templates created in WhatsApp Manager
<!-- from WORKBOOK.md sha256:d00c7c7f081c -->
Status: done
Actor: system
Screen: Settings
Steps:
1. The business creates a template in WhatsApp Manager.
2. It shows in **Settings → Meta templates** as soon as erplora.com sends it, with its text, its variables, its
   buttons and its status.
3. The ones the Hub cannot fill in when sending (a header with a location or with a variable; variables with a name
   instead of a number; verification codes) show with their status and "Can't be sent or edited here: it is managed in
   WhatsApp Manager.", but are not offered for sending nor edited here; they can be deleted.
4. The ones with a photo, a video or a document in the header are sent from the inbox choosing the file, but
   are edited there: they say "Edited in WhatsApp Manager.".
In: the list of templates erplora.com brings from Meta.
Out: each template saved as Meta has it.
If it fails: it never overwrites a Hub template still on its way to Meta nor brings back one deleted here.
Involved: erplora.com, WhatsApp Manager

### WHATSAPP_INBOX-F29 Create a template and send it for review
<!-- from WORKBOOK.md sha256:93dc70666646 -->
Status: done
Actor: owner, administrator
Screen: Settings, Template (sheet)
Steps:
1. In **Settings → Meta templates**, press **Add template**.
2. Write the name, choose language and category (Utility or Marketing) and write the text with the number of each
   variable between double braces where it goes, starting with 1, with an example of each one; if you want, header, footer and buttons (quick replies
   together, up to two links and one call; ten at most).
3. For a header with a photo, a video or a document, choose "Photo", "Video" or "Document" in **Header type** and
   press **Choose file** (a JPEG or PNG photo up to 5 MB, an MP4 video up to 16 MB or a PDF up to 25 MB): it is saved
   at once in the business's files and the sheet shows its thumbnail (the photo, or the video's first frame with the
   play sign; a document, its icon) next to its name and its size. Meta reviews the template with that file; without
   it, it is not sent for review.
4. Press **Send to Meta for review**: the template shows in the list as "Not sent to Meta" with "Sending to Meta…"
   and turns "In review" as soon as Meta receives it. One with a file in its header names its file ("Photo: …").
5. When Meta decides, it turns by itself to "Approved" (it can be sent from the inbox now) or to "Rejected" with its reason.
In: name, language, category, header (a text, or a photo, a video or a document), text, examples, footer, buttons and
a saving key (the same one when retrying).
Out: the header's file saved in the business's files when it is chosen (notice
`whatsapp_inbox.template_sample.uploaded`); the template saved and, after saving, handed to erplora.com with its file
for it to register it in Meta; notice `whatsapp_inbox.template.created`.
If it fails: what is missing when **Send to Meta for review** is pressed is marked in its field ("Fill in this field.") or said on top ("Choose the file of the header."), and nothing is sent; what Meta would not accept is said under its field (a name with capital letters or spaces, variables not
numbered in order or with a name, a variable without an example, a variable in the header or the footer, more than
60 characters in the header or the footer, mixed buttons or too many); the same name in the same language: "There is
already a template “…” in that language.", which goes when the name or the language changes. A file that is not of the chosen type is said underneath and not saved
("Choose a JPEG or PNG photo.", "Choose an MP4 video.", "Choose a PDF document."), and one that weighs too much too
("This file weighs more than 5 MB: choose a lighter one."); one that does not fit in the plan's space for files (the
business's files and the headers' count together), as in Files: "There is no space left for that file…" with the
space your plan includes; if it could not be uploaded: "The file could not be uploaded. Try again.". If the photo or the video cannot
be shown, the sheet says so under its name ("The photo could not be shown.", "The video could not be shown.") and it
can still be sent. If, when it is handed over, the file is no longer in the business's files, the list says "Not
accepted: The header's file is no longer in the business's files: choose it again with Edit.". If Meta does not
accept it or asks to wait, the list says "Not accepted: …" with Meta's reason ("Meta did not answer. Try again in a
few minutes." when Meta does not answer: it never blames ERPlora) and it is corrected with **Edit** or repeated with
**Send to Meta again**. If erplora.com does not answer, the list says so and **Send to Meta again** hands it over
again with the same key (also by itself, a few minutes later, while erplora.com does not answer): it is never registered twice.
On pressing it, a notice says what it is now: "recordatorio: Approved · Sending to Meta…".
Involved: erplora.com, Meta

### WHATSAPP_INBOX-F30 Edit a template
<!-- from WORKBOOK.md sha256:bc7b489a3139 -->
Status: done
Actor: owner, administrator
Screen: Settings, Template (sheet)
Steps:
1. In **Settings → Meta templates**, press **Edit** on the row (or tap it). The sheet has its own address: with **Copy
   link** it is sent to another person, who opens it as it is, and back closes it.
2. Change the text, the examples, the header (also its file, which the sheet shows with its thumbnail, with **Change
   file**), the footer or the buttons (the category, only if Meta rejected it; the name and the language do not
   change) and press **Save and send to Meta**.
3. An approved template keeps being sent as Meta approved it while the change is on its way ("Until Meta approves the
   changes, the approved one keeps being sent."); as soon as Meta receives it, it turns "In review" with the new text.
In: the change and a saving key (the same one when retrying).
Out: the change kept apart until Meta receives it, so that its verdict never falls on a text changed afterwards;
notice `whatsapp_inbox.template.updated`.
If it fails: a template in review is not changed ("Meta is reviewing this template: wait for its verdict to change
it."), nor one on its way ("This template is on its way to Meta: wait a moment."); the one with something the Hub
cannot write, or disabled or deleted in WhatsApp Manager, is changed there ("This template is changed in WhatsApp
Manager: the Hub cannot change it."); the category of an approved one: "Meta only lets you change the category of a
template it rejected.". If the change does not reach Meta, the row says "Changes not sent: …" with **Send to Meta
again**; the rest, as when creating it. The link of a template that can no longer be edited (in review, from WhatsApp
Manager or being deleted) does not open the sheet and says "This template can't be edited now."; that of one that no
longer exists, "That template no longer exists.".
Involved: erplora.com, Meta

### WHATSAPP_INBOX-F31 Delete a template
<!-- from WORKBOOK.md sha256:d6b728183f79 -->
Status: done
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Settings → Meta templates**, press **Delete** on the row.
2. Read "Delete this template?" with its name and its language and the warning "An approved template takes days to be
   approved again."; press **Delete template** (or **Cancel**).
3. It can no longer be sent. It leaves the list as soon as Meta confirms; meanwhile the row says "Being deleted at
   Meta".
In: the template.
Out: the template deleted here and, after saving, the deletion of that template in that language asked of
erplora.com (one Meta never had is deleted without asking); notice `whatsapp_inbox.template.deleted`.
If it fails: if Meta no longer had it, it counts as deleted; if erplora.com or Meta do not answer, the row says "Being
deleted at Meta" with the reason and **Send to Meta again** asks for it again. The list Meta sends never brings it
back, even if it keeps listing it until deleting it; a new one with the same name can be created.
Involved: erplora.com, Meta

### WHATSAPP_INBOX-F32 Answer from the inbox
<!-- from WORKBOOK.md sha256:237eda931fa6 -->
Status: done
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. Open the conversation, tab **Reply**.
2. Write and press **Send** (or Ctrl+Enter).
3. The message shows in the thread, on the right, "Sending…"; **Unread** stays at zero. As soon as erplora.com
   accepts it, it turns "Sent". The automatic answer stops answering in that conversation.
4. **Discard** (the bin) deletes what was written and folds the composer; with something written it asks first
   ("Discard the draft?", with **Cancel** and **Discard**).
5. What is written and not sent stays in its conversation while the person is in the inbox: opening another
   conversation or pressing **Close** does not delete it, and it is there on coming back. Leaving the inbox with
   something half written, in whichever conversation, asks "Discard changes?", with **Keep editing** and **Discard
   changes**; on reloading or closing the tab the browser asks. The Hub keeps no drafts.
In: the text (up to 4096 characters) and a message key (the screen and the assistant generate it; the same one when
retrying the same message, another one for another).
Out: the message saved in the queue and, after saving, handed to erplora.com; notices `whatsapp_inbox.message.sent`
and, when erplora.com answers, `whatsapp_inbox.message.status_changed`.
A text with Markdown's marks goes out with WhatsApp's, also the one the assistant or an automatic answer writes (F21,
F22, F24, F25): the bold `**like this**` as `*like this*`, the strikethrough with one tilde on each side instead of two
and a heading as a bold line. The bubble shows the text as the customer gets it, with the signature of whoever writes if
it is on (F40).
If it fails: if it cannot even be saved, the composer keeps the text with "Couldn’t send. What you wrote is still
here.", the reason and **Retry**, which sends it with the same key: more than 24 hours have passed since the
customer's last message ("More than 24 hours have passed…"), the customer has not written yet ("This customer hasn't
written to you yet…"), or the number is not connected or
the Hub does not reach erplora.com (the composer says so before you write). If the connection drops right after
**Send**, the message may have been saved: the same text sent again carries the same key and does not go out twice,
and another text written over it is another message, with a key of its own, and goes out too. The same key with
another text, another template or other values is refused ("Another message was already sent with this message's key.
Send this one with a key of its own.", `whatsapp_inbox.attempt_key_reused`), never answering the earlier message as if
it were the new one. If erplora.com refuses it (number
blocked…), the bubble says "Not delivered" and its reason; if erplora.com does not have the business's number
connected, the Hub says so in its own words ("WhatsApp is not connected: connect the number in Settings to send."),
never as Meta's reason. If erplora.com does not answer, does not confirm or asks to go slower, the bubble says "Not
sent" with **Retry**, which hands it over again with the same key: it never goes out twice. It always goes out
through the business's number, whoever retries it.
Involved: erplora.com, Meta, WHATSAPP_INBOX-F40, WHATSAPP_INBOX-F41

### WHATSAPP_INBOX-F33 Send a template
<!-- from WORKBOOK.md sha256:bca6f2c6f018 -->
Status: done
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In **Reply**, press **Template**: "Send a template" opens with the **approved** templates the Hub can fill in
   (name, language, category and text).
2. Choose one and fill in its variables (1, 2…); the preview shows the final text.
3. If its header carries a photo, a video or a document, the one made here already brings its own (its thumbnail,
   its name and its size, with **Change file**) and the one made in WhatsApp Manager asks for **Choose file** ("No
   file chosen"): it is saved at once in the business's files and its thumbnail shows, with what it accepts ("JPEG or
   PNG, up to 5 MB.") and "The customer receives the template with this file."; a photo or a video that cannot be
   shown says so under its name, as when creating the template.
4. Press **Send**: the message shows in the thread like an answer; the one with a file in its header names it ("Photo ·
   carta.jpg").
Also through the assistant or the API to a number that has not written yet ("send the reminder template to this
number"): its conversation is created. An automation does not use this send but a narrower one, which never
creates a conversation: it only writes to the one that already exists with the exact international number.
The exception is the appointment reminder: it goes out by this template send, with its approved
template and only to the exact international number on the card, and opens the conversation if that number has none.
A number written by hand belongs to the business's country unless it carries its prefix.
In: the template (name and language), its variables, its header's file (if it carries a photo, a video or a document:
its own or the chosen one), a message key and the conversation or the number. An automation sends the same ones the
inbox knows how to fill in: one with a file in the header goes with the one its step **Send a message** chose
(FLOW-F32) or, if it chose none, with its own; with neither, it does not go.
Out: the message saved and handed over as in F32; notice `whatsapp_inbox.message.sent`.
If it fails: a **Marketing** template is only sent to a customer with a card and with the marketing consent by
WhatsApp given in Customers ("This customer has not agreed to receive marketing by WhatsApp."); a template not
approved, deleted or that the Hub cannot fill in cannot be chosen; missing variables: "Fill in every variable of the
template."; an incomplete number: "This is not a phone number." and nothing is saved; without its header's file:
"Choose the header's file: the template is sent with it."; a file of the wrong type or that weighs too much is said
underneath ("Choose a JPEG or PNG photo.") and not saved, just like one that does not fit in the plan's space.
If, when it is handed over, the file is no longer in the business's files, the message says "The header's file is no
longer in the business's files: send the template again choosing its file."; if Meta does not take the file or does
not answer, "Meta did not answer. Try again in a few minutes." and it is handed over again with the same key (it
never blames ERPlora). Sent again after a drop, the same template with the same values and the same file carries the
same key; another template, other values or another file, another one. The rest, as when answering from the inbox.
Involved: Customers (the marketing consent), erplora.com, Meta, FLOW-F32, WHATSAPP_INBOX-F39

### WHATSAPP_INBOX-F34 Know whether a message got there and was read
<!-- from WORKBOOK.md sha256:5a7714c64808 -->
Status: done
Actor: everyone
Screen: Inbox
Steps:
1. Each message sent carries its status: **Sending…**, **Sent**, **Delivered**, **Read**, **Not delivered** (with
   Meta's or erplora.com's reason said in the Hub's words, in the reader's language: "The customer's number cannot
   receive WhatsApp messages…", that more than 24 hours have passed since their last message, that Meta does not
   deliver it so that the customer does not get too many marketing messages and, for a reason with no name, "Meta did
   not deliver the message. If it happens again, contact support."; never Meta's text in English) or **Not sent**
   (with **Retry**). If it was not delivered because WhatsApp
   withdrew the number's permission, it says "Needs reconnecting" with **Reconnect**, which leads to **Your number**
   in **Settings** (only whoever can configure; without **Retry**, which would fail again); with the number back, the
   message stays with "WhatsApp's permission for your number had expired.".
2. It changes by itself, without reloading, when erplora.com tells it.
In: each status erplora.com receives from Meta for a message of the Hub.
Out: the status only moves forward (a "Delivered" that arrives late does not undo a "Read"); a status that arrives
before erplora.com's answer is matched with the message by its key and is not lost; notice
`whatsapp_inbox.message.status_changed`.
If it fails: a status of a message the Hub does not know is ignored without an error.
Involved: erplora.com, Meta

### WHATSAPP_INBOX-F35 Change a conversation's status
<!-- from WORKBOOK.md sha256:ac0fc815a3a2 -->
Status: done
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In the panel, press **Open**, **Pending** (waiting for the customer) or **Closed** (solved).
2. The list shows it at once on every screen.
3. If the customer writes again, the conversation goes back to **Open** by itself.
4. When it is left **Closed**, the automatic answer answers in it again.
In: the chosen status.
Out: notice `whatsapp_inbox.conversation.status_changed`.
If it fails: the reason inside the panel; the status does not change.
Involved: WHATSAPP_INBOX-F41

### WHATSAPP_INBOX-F36 Leave an internal note
<!-- from WORKBOOK.md sha256:b08e689e6320 -->
Status: done
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In the panel, tab **Internal note**, also when nothing can be sent: write and press **Add note** (**Cancel** folds
   the composer). A half-written note stays in its conversation and asks on leaving the inbox, as a reply
   does.
2. The note shows in the thread, in yellow, with its author (by the name the rest of the Hub calls them by, never
   their e-mail) and its time; the customer never sees it.
3. Whoever wrote it, the manager, the administrator and the owner can **Delete** it.
In: the note's text.
Out: notice `whatsapp_inbox.note.added` / `whatsapp_inbox.note.deleted`.
If it fails: the reason in the panel; the employee does not delete someone else's note.
If the server's answer does not arrive when adding it (the connection is cut): "We couldn’t confirm whether the note was
added. Adding it again won’t duplicate it.", with the text in its place; when **Add note** is pressed again, if the note had
already been added, that one stays and no other shows.
Involved: no other app

### WHATSAPP_INBOX-F37 Link the conversation to a card or create the card
<!-- from WORKBOOK.md sha256:05803ef83de4 -->
Status: done
Actor: employee, manager, administrator, owner
Screen: Inbox
Steps:
1. In the panel with no card, **Link to a card** searches Customers by name, phone or email; choosing one links it.
2. Or **Create card**: it creates a card in Customers with the WhatsApp name (or the number) and the number, with
   "WhatsApp" as its source, and links it. With no WhatsApp name and made by whoever does not see the customers'
   contact details, the card is named by the masked number ("+346••••2333") and keeps the number in its phone.
3. With a card, **View card** leads to it and **Unlink** removes it.
In: the chosen card, or nothing to create it.
Out: notice `whatsapp_inbox.conversation.customer_linked`.
If it fails: Customers' reasons (for example, a number that is not valid).
Involved: Customers, BASE-F119

### WHATSAPP_INBOX-F38 Know which question what the customer taps answers
<!-- from WORKBOOK.md sha256:a67375eb59f5 -->
Status: done
Actor: customer, system
Screen: Inbox
Steps:
1. The business sends a template with quick replies ("Yes", "No") or a message with buttons.
2. The customer taps an option: in the thread it shows with the option's text, marked "Button reply" ("Reply to a
   menu" if she chose it from a list) and, on top, the business's message it answers, in three lines at most, as
   WhatsApp quotes a reply: with two open questions you can tell which is which. If the thread does not have that
   message (this Hub did not send it, or it is older than what is loaded until **View earlier** is pressed), it carries
   only the mark.
3. The app waiting for that answer (an appointment reminder) knows which of its messages it answers, even if there
   are two open questions.
In: the option tapped (its identifier and its text) and the message it answers, which erplora.com sends or the Hub
reads from what Meta sent.
Out: the option saved with the message; notice `whatsapp_inbox.message.received` with the Hub's message it answers and
the option, empty (never missing) when it does not answer anything this Hub sent.
If it fails: if it answers a message this Hub did not send (or quotes one of its own), the notice points to none.
Involved: erplora.com; the appointment the reminder names (APPOINTMENT-F30), the reminder with Confirm and Cancel (WHATSAPP_INBOX-F39)

### WHATSAPP_INBOX-F39 The appointment reminder goes out by WhatsApp with Confirm and Cancel
<!-- from WORKBOOK.md sha256:f27284dd2ed6 -->
Status: not done — the factory recipe, the template with buttons that opens a conversation and the reply to the buttons
are missing (hub#2859)
Actor: owner, manager, customer
Screen: Automations; WhatsApp: the customer's chat
Steps:
1. In Automations, below the gallery, under **Comes with "WhatsApp inbox"**, turn on "Tell the customer by WhatsApp
   before their appointment" (FLOW-F33). Appointments asks for the notice when the appointment enters the 24-hour
   window (APPOINTMENT-F30). For it to go out, create in **Settings** the Utility template `appointment_reminder` with
   four values (the day, the time, the service and the professional) and two quick-reply buttons, "Confirm" and
   "Cancel", and wait for Meta to approve it (F29).
2. The reminder always goes out with the approved template, also within the 24 hours of the customer's last message:
   it goes out about 24 hours before the appointment, almost always outside that window, and outside it —and to open a
   conversation— WhatsApp only lets an approved template through; a single send works inside and outside. It goes out
   by the inbox's template send (WHATSAPP_INBOX-F33), the one that opens the conversation if the number has none, not
   by the automations' narrow send (`whatsapp_inbox.message.notify`, FLOW-F31), which only writes to the live
   conversation. It goes to the exact international number on the customer's card and never to someone else's
   conversation.
3. The customer taps **Confirm**: the **«Confirmed by the customer»** mark is left on their appointment
   (APPOINTMENT-F30), with its own notice `appointment.appointment.customer_confirmed`; the state does not change (a
   Pending one is confirmed by the team, APPOINTMENT-F03) and they get the reply with what happened. They tap
   **Cancel**: it is cancelled with the customer's policy (APPOINTMENT-F06); out of time, or with cancellation off, it
   is explained and the appointment stands. It is the customer's tap on their own appointment: it does not go through
   the assistant or wait in **Waiting for your answer**, unlike what they write freely (F22).
4. The button acts on the appointment the reminder named (F38), never on another of the customer's. If the
   confirmed-by-the-customer mark was already there, or the appointment was already cancelled or completed, they are
   told and the button changes nothing.
5. The reply goes out in the business's language, with the day and the time on its clock, like the other notices (F23).
In: the notice `appointment.appointment.reminder_due` from Appointments, the appointment, the customer's card
(Customers) and the approved template with its buttons.
Out: a WhatsApp to the customer, which shows in their conversation in the inbox (`whatsapp_inbox.message.sent`); the
same reminder never goes out twice; the «Confirmed by the customer» mark (`appointment.appointment.customer_confirmed`)
or the customer's cancellation (`appointment.appointment.cancelled`) (APPOINTMENT-F30) and the reply in their
conversation.
If it fails: the reason stays in the automation's history and nothing shows in the Agenda. With no phone on the card,
without the approved template or with the number not connected, it stops with
the reason. What Meta refuses later shows in the conversation ("Not delivered").
Involved: APPOINTMENT-F03, APPOINTMENT-F06, APPOINTMENT-F30, CUSTOMER-F11, FLOW-F31, FLOW-F33,
WHATSAPP_INBOX-F22, WHATSAPP_INBOX-F23, WHATSAPP_INBOX-F29, WHATSAPP_INBOX-F33,
WHATSAPP_INBOX-F38

### WHATSAPP_INBOX-F40 Sign messages with the name of whoever writes them
<!-- from WORKBOOK.md sha256:3b37b937c02a -->
Status: done
Actor: owner, administrator; employee, manager (when answering); customer
Screen: Settings; Inbox
Steps:
1. In **Settings → Your messages**, turn on **Sign messages with the name of whoever writes them**. It is off from the
   start, it is saved at once and it applies to the whole business.
2. From then on, each text a person sends from the inbox reaches the customer with their name in bold on the first
   line and the message underneath. The name is the one the Hub shows for them: the one in "My profile"; if not, the one
   on their Staff record; if not, their account's. The bubble shows it as the customer gets it.
3. What no person writes in the inbox goes out unsigned: the automatic answers and the notices, what the assistant sends,
   what an API key sends and the templates, whose text Meta approves.
4. When it is turned off, the next messages go out without a name; the ones already sent do not change.
In: the switch, on or off.
Out: the setting saved; notice `whatsapp_inbox.settings.updated`. The message is saved already signed, so **Retry** hands
over the same text, with a single signature.
If it fails: "Could not save the setting. Try again.", and the switch goes back to how it was. The signature counts towards
the 4096 characters WhatsApp takes: if the message goes over with it, nothing is sent, the composer keeps the text and
says how many characters fit.
Involved: WHATSAPP_INBOX-F32, STAFF-F01

### WHATSAPP_INBOX-F41 The automatic answer goes quiet when a person answers
<!-- from WORKBOOK.md sha256:4d1a3c17de4e -->
Status: done
Actor: employee, manager, administrator, owner
Screen: Inbox; WhatsApp: the customer's chat
Steps:
1. With an automatic answer turned on, someone on the team steps into a conversation: they write to the
   customer from the inbox or from the phone, take it or assign it to someone else.
2. From then on the automatic answer does not answer in that conversation, not even what the assistant had half done. It
   keeps answering in the others. What the automatic answer itself, another automation, the assistant or an API
   key sends does not pause it.
   Neither does the away or greeting message the WhatsApp Business app sends by itself from the phone. WhatsApp does not
   say which message is automatic, so one that leaves the phone within 15 seconds of a message from the customer is taken
   for automatic: a person has no time to read it and answer. If someone on the team already has the conversation, such a
   quick message counts as their answer, but it does not make the pause longer.
3. Opening the conversation shows, above the thread, "The automatic answer is paused in this conversation. The pause
   ends: 18:30." (with the day, if it is not today), with **Resume the automatic answer** (only the icon).
4. It comes back by itself 4 hours after the last thing the team did in it (each message counts from zero again) or when
   the conversation is left **Closed**. With **Resume the automatic answer** it comes back at once.
5. Once back, it answers from the customer's next message on, with what was said before, also what the team wrote
   them: what came during the pause is not answered afterwards.
In: who writes or assigns. To take a conversation without writing yet, **Assign to me** is enough.
Out: the pause of that conversation and when it ends; on resuming it, the notice
`whatsapp_inbox.conversation.auto_reply_resumed`. While it lasts, a customer who writes counts among those waiting for an
answer (F09).
If it fails: the reason inside the panel, and the pause stays. A proposal that was already waiting in **Waiting for your
answer** is still there: with **Approve** it is made and the customer is answered, even if the conversation is paused.
Involved: WHATSAPP_INBOX-F07, WHATSAPP_INBOX-F08, WHATSAPP_INBOX-F09, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F15,
WHATSAPP_INBOX-F21, WHATSAPP_INBOX-F22, WHATSAPP_INBOX-F24, WHATSAPP_INBOX-F25, WHATSAPP_INBOX-F32, WHATSAPP_INBOX-F33,
WHATSAPP_INBOX-F35, FLOW-F36

### WHATSAPP_INBOX-F42 Turn on "Answer questions"
<!-- from WORKBOOK.md sha256:96ec26cf1cf9 -->
Status: done
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Settings → What do you use it for?**, the **Answer questions** card explains what it does: "WhatsApp answers the
   questions about your business by itself (opening hours, address, menu or services and prices). It does not book: what it
   does not know is left to you.". It is for the business that does not want bookings by WhatsApp; "Book appointments" and
   "Book a table" already answer these questions.
2. Press **Turn on**, read what it will do and confirm with **Turn on** (or **Not now**). If another answer is on, it warns
   that it turns off.
3. The card turns "On" with **Turn off** and says "Done. Write to yourself from another phone: “what time do you open?”.".
In: that Automations is active; the assistant is provided by erplora.com.
Out: the automation "WhatsApp → questions answered" turned on and the one there was, paused with its notice: only one
automatic answer answers on the number. It is turned off and updated like the others (F17, F18).
If it fails: the card says the reason and turns back on the answer it had turned off; without Automations, it says "“Answer questions” needs the app …", naming
Automations.
Involved: FLOW-F33, FLOW-F34, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F15, WHATSAPP_INBOX-F17, WHATSAPP_INBOX-F18,
WHATSAPP_INBOX-F43, WHATSAPP_INBOX-F44

### WHATSAPP_INBOX-F43 The customer asks about the business on WhatsApp
<!-- from WORKBOOK.md sha256:75908f38445a -->
Status: done
Actor: customer
Screen: WhatsApp: the customer's chat
Steps:
1. With any of the three automatic answers turned on, the customer asks, for example, `Are you open on Monday?`, `Where are
   you?`, `How much is a haircut?` or `Is there gluten in the croquettes?`.
2. The assistant answers in their language, briefly, only with what your business already shows its customers: the opening
   hours of the next 14 days (Schedule, with holidays and changes) or, without them, those of your website; the address, the
   map, the phone, the email, the social profiles and the "About us" of your published website; and the products or services
   with their price, their description and their allergens.
3. What is not there (`Do you have a terrace?`) it does not make up: it says it does not know and that someone from the team
   will answer as soon as possible, without saying when, and the conversation is left "Needs attention" (F20).
4. With "Book appointments" or "Book a table" they can ask and book in the same conversation. With "Answer questions", whoever
   asks for a booking is told that the team will answer, and the conversation is left "Needs attention".
In: their message, what was said before in the conversation (F24) and what the business makes public, read at that moment. Of
the menu, what your published website shows, and nothing if the website shows nothing of it or hides it; without a published website, the services you offer and the products on sale you
have not taken off the website.
Out: the answer on WhatsApp. The diary, the bookings and data of other customers, the sales or anything internal never go out
this way: the assistant does not get them.
If it fails: F20. What is missing from your website or from Schedule, the assistant does not know: write it there.
Involved: SCHEDULE-F11, WEBSITE-F05, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F15, WHATSAPP_INBOX-F20, WHATSAPP_INBOX-F41,
WHATSAPP_INBOX-F42, WHATSAPP_INBOX-F44

### WHATSAPP_INBOX-F44 The customer asks for the menu or the prices on WhatsApp
<!-- from WORKBOOK.md sha256:e9245960364f -->
Status: done
Actor: customer
Screen: WhatsApp: the customer's chat
Steps:
1. The customer asks `Can you send me the menu?`, `What services do you have?` or only for a part (`What desserts are there?`).
2. They get the assistant's answer and, after it, the menu in separate messages, one per category and in your catalog's
   order: the category's name in bold and each product or service with its price. If they asked for a part, only that one.
3. If it does not fit in 10 messages, they get the list of categories, with the link to your website if it is published, and
   are asked which one they want; when they answer, that one arrives.
4. If they ask for it again within an hour and it is already in the conversation, instead of repeating the messages they are
   told it is a little further up. A single part that fits in one message is repeated, and so is the menu if anything changed.
In: what they ask for and the business's catalog, as in F43. The names and the prices are written by the Hub from your
catalog, never by the assistant; without prices if your website hides them.
Out: the messages, in order: if one gets no answer from WhatsApp, the next ones wait until it goes. A category that does not fit in one WhatsApp message (4096 characters) goes on in the next.
If it fails: with no catalog to show, they are told it is not there and the conversation is left "Needs attention" (F20). If a
person has the conversation, none goes out (F41).
Involved: WEBSITE-F05, INVENTORY-F27, SERVICE-F10, WHATSAPP_INBOX-F20, WHATSAPP_INBOX-F41, WHATSAPP_INBOX-F43

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:c13fabced482 -->

The customer's number only reaches whoever sees the customers' contact details (BASE-F119): anyone else gets it empty
in the conversations and in a message, and where whoever wrote without a name is named, masked ("+346••••2333"). The
search and a reference ("the conversation of 600 111 222") only match the names for them; asking whose conversation a
number is (`whatsapp_inbox.conversation.by_phone`) is refused to them as an action without permission (403
`permission_denied`), and so is writing to a typed number (`to` of `message.send`, and `message.notify`): the answer
would tell whose it is. They answer by choosing the conversation. Sorting by the phone does not exist for anyone. An automation carries the data permissions
(FLOW-F12), so its notices and answers by WhatsApp keep reading the number.

### What it offers: reads (they read, they change nothing)
<!-- from WORKBOOK.md sha256:a4bdb693f7a6 -->

| Operation | What it returns | Flows |
|---|---|---|
| `whatsapp_inbox.conversation.list` | Conversations, with search by contact or phone and filters by status, assignment, unread, who is waiting for an answer and card | F05, F09 |
| `whatsapp_inbox.conversation.detail` | A conversation (by id, number or name) with its card, its assignment, whether the 24 h window is open and until when the automatic answer is paused in it | F05, F41 |
| `whatsapp_inbox.conversation.by_phone` | The conversation of an exact number (international format), or none: to notify from another app | F23, F26 |
| `whatsapp_inbox.conversation.summary` | Open, unread and waiting for an answer | F09 |
| `whatsapp_inbox.conversation.count_awaiting_reply` | How many customers are waiting for an answer (open with the customer's last message or marked "Needs attention"): the bell counts it | F09 |
| `whatsapp_inbox.conversation.notices` | The customers waiting for an answer in a conversation unassigned or assigned to whoever asks (with no person behind, such as an API key or an automation, all of them), from the newest to the oldest, with who, what they last wrote and when: the device's notifications | F09 |
| `whatsapp_inbox.conversation.count_assigned` | How many conversations assigned to whoever asks by someone else are waiting for an answer: the bell counts it; it is no tool of the assistant and has no route | F07 |
| `whatsapp_inbox.conversation.assigned_notices` | The conversations someone else assigned to whoever asks, from the newest to the oldest, with who and what the customer last wrote: the device's notifications; it is no tool of the assistant and has no route | F07 |
| `whatsapp_inbox.message.list` | A conversation's messages, from the newest to the oldest | F05, F06, F34 |
| `whatsapp_inbox.message.get` | A message by its id (the one that started an automation): what it says, who and when, the exact international number of its conversation, what to call the customer, whether they can be written to now and the last thing the business wrote them from the Hub in the 24 hours before (the list they may be answering, F19) | F19–F22, F24, F25 |
| `whatsapp_inbox.note.list` | A conversation's internal notes | F36 |
| `whatsapp_inbox.template.list` | The templates (filters by status, category, language, name and whether they can be sent), with their way to Meta | F27, F28, F33 |
| `whatsapp_inbox.template_sample.detail` | A header's file by its id, as it was returned when saved (name, photo, video or document and size); only the asking business's | F29, F30 |
| `whatsapp_inbox.note.get` | An internal note by its id, with its text: what the assistant's card reads to name it (BASE-F97); no tool of the assistant and no route in the API | F36 |
| `whatsapp_inbox.template.get` | A template of the business by its id with its name and its language ("recordatorio (es)"), also one deleted here that Meta still has: what the assistant's card reads to name it (BASE-F97); no tool of the assistant and no route in the API | F30, F31 |
| `whatsapp_inbox.channel.get` | The number's status, the number and its name | F01, F02 |
| `whatsapp_inbox.channel.health` | Whether the number is connected (`ok`), WhatsApp asks to reconnect it (`no_signal`) or there is no number (`not_configured`): what the Home's row of how the business is working reads, with "Connect WhatsApp" towards the settings (`WhatsappInboxConfig.health`); it is not a tool of the assistant and has no route in the API | BASE-F02 |
| `whatsapp_inbox.public_info.get` | What the business shows its customers, as text: who it is, where it is, when it opens and its menu or its services with prices. It is the only thing of the business the automatic answer reads; no tool of the assistant and no route in the API | F43, F44 |
| `whatsapp_inbox.agent.list` | The business's people a conversation can be assigned to | F07 |
| `whatsapp_inbox.settings.get` | Whether the messages go out signed with the name of whoever writes them | F40 |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:83fe72048cff -->

| Operation | What it does | Flows |
|---|---|---|
| `whatsapp_inbox.message.send` | Saves and hands over a text (within 24 h) or an approved template, to a conversation or to a number; asks for a key per message | F32, F33 |
| `whatsapp_inbox.message.retry` | Hands over again a message that did not go out, with the same key | F32, F33 |
| `whatsapp_inbox.message.notify` | The send an automation can have (FLOW-F31): only to the live conversation of the exact international number, never a new one; text within 24 h and the approved template outside them; same way out as `message.send`. The exception is the appointment reminder (F39), which goes out by the inbox's template send (F33) and opens the conversation if the number has none | F19–F26, F39 |
| `whatsapp_inbox.message.auto_reply` | What an automatic answer sends: the send of `message.notify`, text only and, after it, the menu by categories when asked for (`catalog`), in order, unless the conversation is paused because a person has it (then it sends nothing and says so), or it answers an **Approve**; no tool of the assistant and no route in the API | F19–F22, F24, F25, F41 |
| `whatsapp_inbox.conversation.flag_unanswered` | Marks "Needs attention" the conversation of whoever got the message to wait and did not get your **Approve**, unless the last thing the business wrote them is a person's; only the automatic answers use it: no tool of the assistant and no route in the API | F20–F22, F24, F25 |
| `whatsapp_inbox.conversation.resume_auto_reply` | The automatic answer answers again in a paused conversation | F41 |
| `whatsapp_inbox.conversation.mark_read` | Leaves **Unread** at zero | F05 |
| `whatsapp_inbox.conversation.assign` | Assigns or unassigns; "Assign to me" does not override someone else | F07 |
| `whatsapp_inbox.conversation.set_status` | Open, pending or closed | F35 |
| `whatsapp_inbox.conversation.link_customer` | Links to a card, creates the card or unlinks | F37 |
| `whatsapp_inbox.conversation.erase` | Erases a number's data (irreversible) | F10 |
| `whatsapp_inbox.conversation.flag` | Marks an open conversation "Needs attention" (the automatic answer could not answer, F20); it goes away by itself when answering, leaving it pending or closing it | F20 |
| `whatsapp_inbox.note.add` / `whatsapp_inbox.note.delete` | Internal notes | F36 |
| `whatsapp_inbox.template_sample.upload` | Saves the file of a header with a photo, a video or a document in the business's files and returns its id | F29, F30 |
| `whatsapp_inbox.template.create` | Creates a template and hands it to erplora.com for Meta; asks for a key per save | F29 |
| `whatsapp_inbox.template.update` | Changes a template; the approved one keeps being sent until Meta receives the change | F30 |
| `whatsapp_inbox.template.retry` | Hands over again the template (or its deletion) that did not reach Meta; a rejection goes with a new key | F29, F30, F31 |
| `whatsapp_inbox.template.delete` | Deletes a template here and in Meta (irreversible) | F31 |
| `whatsapp_inbox.channel.prepare` | Asks erplora.com what to open Meta's window with and says whether it can be opened yet (it saves nothing; it is an action because it waits for erplora.com outside any transaction) | F01 |
| `whatsapp_inbox.channel.connect` | Connects the number Meta's window chose, with its one-time code just as it arrived | F01, F02 |
| `whatsapp_inbox.channel.disconnect` | Disconnects the business's number; the conversations stay | F02 |
| `whatsapp_inbox.settings.update` | Turns the signature of the messages on or off | F40 |

The system's (with no public route):

| Operation | Who calls it | Flows |
|---|---|---|
| `whatsapp_inbox.message.receive` | erplora.com, through `/internal` | F03, F04, F08, F38 |
| `whatsapp_inbox.message.update_status` | erplora.com, through `/internal` | — |
| `whatsapp_inbox.channel.sync` | erplora.com, through `/internal` | F01, F02, F28 |
| `whatsapp_inbox.message.claim_delivery`, `whatsapp_inbox.message.record_delivery` | the deliveries | F32, F33 |
| `whatsapp_inbox.conversation.claim_erasure`, `whatsapp_inbox.conversation.record_erasure` | the deliveries | F10, F11 |
| `whatsapp_inbox.template.claim_submit`, `whatsapp_inbox.template.record_submit` | the deliveries | F29, F30 |
| `whatsapp_inbox.template.claim_delete`, `whatsapp_inbox.template.record_delete` | the deliveries | F31 |
| `whatsapp_inbox.delivery.resume` | the worker's task | F10, F11, F29–F33 |
| `whatsapp_inbox.conversation.claim_for_customer`, `whatsapp_inbox.conversation.release_customer` | the reactions to Customers | F04 |
| `whatsapp_inbox.conversation.move_customer` | the reactions to Customers | F12 |
| `whatsapp_inbox.conversation.erase_for_customer` | the reactions to Customers | F11 |

### What it announces
<!-- from WORKBOOK.md sha256:237bd5c7c45b -->

`whatsapp_inbox.message.received` (with the Hub's message it answers and the option tapped, F38, and whether the
automatic answer is paused in its conversation, F41),
`whatsapp_inbox.message.sent`, `whatsapp_inbox.message.status_changed`, `whatsapp_inbox.conversation.read`,
`whatsapp_inbox.conversation.assigned`, `whatsapp_inbox.conversation.status_changed`,
`whatsapp_inbox.conversation.customer_linked`, `whatsapp_inbox.conversation.flagged`,
`whatsapp_inbox.conversation.auto_reply_resumed`, `whatsapp_inbox.conversation.erased`,
`whatsapp_inbox.note.added`, `whatsapp_inbox.note.deleted`, `whatsapp_inbox.channel.synced`,
`whatsapp_inbox.channel.connected`, `whatsapp_inbox.channel.disconnected`, `whatsapp_inbox.template.created`, `whatsapp_inbox.template.updated`, `whatsapp_inbox.template.deleted`,
`whatsapp_inbox.template_sample.uploaded`, `whatsapp_inbox.settings.updated`.
They carry identifiers, never a number, a name or a text of the conversation.

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:b2f40239a322 -->

- **Customers** (required): `customer.customer.created` and `customer.customer.updated` link the conversations with no
  card of that number (F04); `customer.customer.merged` moves them to the card that stays (F12);
  `customer.customer.deleted` leaves them without a card and another live card of the number claims them;
  `customer.customer.restored` (the deleted card coming back from the separate copy, CUSTOMER-F33) links them again,
  as a new card does (F04); `customer.customer.erased` erases them (F11). It reads the cards by number and the marketing consent by WhatsApp; it
  creates cards only with `customer.customer.create`.

| From | What for | Flows | Service |
|---|---|---|---|
| Automations | Whether an automatic answer is on and whether it brings a better version | F14, F15, F17, F18, F42 | `flow.recipe.list` |
| Automations | Whether the automatic answer is on, to say it is paused in a conversation | F41 | `flow.recipe.automation` |
| Automations | Turn an automatic answer on | F14, F15, F42 | `flow.recipe.enable` |
| Automations | Pause it, also when the other one is turned on | F14, F15, F17, F42 | `flow.recipe.disable` |
| Automations | Take it back to the version the app brings | F18 | `flow.recipe.restore` |
| Website | What it shows once published: contact, address, opening hours and catalog | F43, F44 | `website.public.site`, `website.public.catalog` |
| Schedule | When it opens each day | F43 | `schedule.week.get`, `schedule.hours.for_range` |
| Inventory and Services | The menu or the services, without a published website | F43, F44 | `inventory.product.list_for_sale`, `service.service.list_for_sale` |
| Appointments | Whether appointments confirm by themselves | F16 | `appointment.settings.get`, `.update` |
| Reservations | Whether reservations confirm by themselves | F16 | `reservation.settings.get`, `.update` |

### Who uses it
<!-- from WORKBOOK.md sha256:670e49f2135c -->

- **Automations**: this app's recipe "Tell the customer by WhatsApp when their appointment is confirmed" (F23) reads
  the card, looks up the conversation with `conversation.by_phone` and notifies with `message.notify`; the business's
  automations use the same `message.notify` (FLOW-F31). To know what the customer answered, the notice
  `message.received` (F38). The automatic answer "WhatsApp → table booked" (F24) starts on `message.received`, reads
  the message with `message.get` and marks the conversation with `conversation.flag` (F20).
- The **assistant**: every operation, with human references ("answer Ana", "assign Ana's conversation to Luis", "send
  the reminder template to the number I dictate", "create a reminder template"), except the two reads of its card
  (`note.get`, `template.get`). Before changing anything it asks to confirm with its card (BASE-F97), which names each
  record as the screens name it, never by its id: the conversation as the inbox calls it ("Conversation: Ana López"),
  the card joined to it, the message retried and the note deleted by their text, and the template by its name and its
  language ("Template: recordatorio (es)"). What the person asking cannot see is left out. Each tool knows how a
  person asks for it, in English and in Spanish: "open Ana's last message", "retry the template that did not reach
  Meta" or "which people can take this WhatsApp conversation?" reach their operation (before, opening one message, retrying a
  message or a template, sending, changing a template and seeing who a conversation can be assigned to did not reach
  it and it said it could not). For the assistant, a "template" and a "message" are this inbox's.

### Who can do what
<!-- from WORKBOOK.md sha256:c2c830565661 -->

| Permission | Owner | Administrator | Manager | Employee |
|---|---|---|---|---|
| `whatsapp_inbox.view` (read, mark as read) | yes | yes | yes | yes |
| `whatsapp_inbox.reply` (send, also choosing the file of a template's header; notify an exact number, resume the automatic answer, retry, notes, status, card, assign a free one to yourself) | yes | yes | yes | yes |
| `whatsapp_inbox.assign` (assign to someone else, take it from someone else, delete other people's notes) | yes | yes | yes | no |
| `whatsapp_inbox.configure` (Settings; connect, reconnect and disconnect the number; sign the messages; create, edit, resend and delete templates) | yes | yes | no | no |
| `whatsapp_inbox.erase` (erase a number's data) | yes | yes | no | no |

The system's operations ask for `whatsapp_inbox.receive`, which no role has.
