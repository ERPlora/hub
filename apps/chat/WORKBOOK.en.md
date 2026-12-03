## What it is for and who it is for
<!-- from WORKBOOK.md sha256:c7e315b66301 -->

Chat lets your customers write to you through a chat, from your website, by scanning a QR code in your premises or from
their own email, and your team answers it in the Email inbox, like any email. The customer sees it as a chat and also
gets every answer in their email. Chat uses one of the accounts you already have connected in the inbox: it asks for no
other password.

### In detail
<!-- from WORKBOOK.md sha256:3bf9393010db -->

- **A single chat page**, on your business's address, which the button of your website and the QR code you print for
  the counter, the table or the shop window lead to. The customer writes their name and email, without an account or a
  code, and can already write and send photos or files. It looks right on a mobile and on a computer, in the language of
  their browser.
- **Everything lands in the Email inbox.** Each chat conversation enters the account you chose, with the "Chat" mark,
  and is handled like one more email: assigning it, its status, the internal notes, the Customers record and the
  assistant are the inbox's. That account goes first in the inbox.
- **The customer gets the answer in the chat and in their email.** Each answer also reaches them by email, in the same
  thread, with a link to continue in the chat; if they answer from their email, what they write appears in the chat.
- **The customer's message also stays in your mailbox**, as a website form leaves it: you can answer it from your usual
  email program and the answer also reaches the chat.
- **The conversation stays in their browser.** When they come back it is there; from another browser they continue it
  with the link of any answer. Typing only their email in another browser never shows anything: nobody reads someone
  else's conversation by knowing their address.
- **Limits against abuse**, per customer and per business, like those of Online booking.

It serves the hair salon (the customer asks whether there is a slot on Saturday and sends a photo of the colour she
wants) and the restaurant (a group asks about a set menu) alike: what changes is what is answered, not how.

Who uses it:

- The **owner** and the **administrator**: Chat's settings (the account, the link and the QR code, and the website's
  button).
- Whoever has **access to the chat's account** in the Email inbox answers its conversations, whatever their role: Chat
  has no other screen for the team.
- On the other side, the **customer**, who uses the chat page or their email, without an account.

## Adopted reference
<!-- from WORKBOOK.md sha256:781b8df60e1d -->

| Product | How it solves it | Source |
|---|---|---|
| Crisp | Direct link to a chat page, which may carry the visitor's email | https://help.crisp.chat/en/article/how-to-create-and-customize-a-direct-link-to-your-crisp-chatbox-174pche/ |
| LiveChat | Its own chat page, with its link and a QR code to download | https://www.livechat.com/help/direct-chat-link/ |
| REVE Chat | Direct chat page, with its link and its QR code | https://docs.revechat.com/reve-chat-docs/integrations/direct-chat-page |
| Help Scout (Beacon) | Asks for the email before chatting; the copy of the conversation arrives by email | https://docs.helpscout.com/article/1233-manage-contact-settings · https://docs.helpscout.com/article/1238-chat-with-customers |
| Intercom | Form that requires the email to start the conversation | https://www.intercom.com/help/acquire-customers/capture-high-value-prospects/require-leads-to-give-their-email-to-start-a-conversation |
| HubSpot | The website's chat lands in the same inbox as the team's email | https://knowledge.hubspot.com/inbox/use-the-conversations-inbox |
| Brevo | Whoever already left the website gets the chat's answers by email | https://help.brevo.com/hc/en-us/articles/360011213679 |
| Tidio | A chat window of its own customers are sent to, besides the website's button | https://www.tidio.com/features/ |

**Wins:** a single chat page with its link and its QR code (LiveChat, REVE Chat, Crisp), which the website's button also
leads to (Tidio); name and email before the first message, without a code (Help Scout, Intercom); the conversation in
the browser and the answers by email with their link (Crisp, Help Scout, Brevo); and everything in the same inbox as the
team's email (HubSpot), with the chat working on top of email so it can also be answered from an email program (Help
Scout, Crisp, Freshdesk).
**Why not the others:** a code by email before writing forces the customer to leave the chat to start; a separate inbox
for the chat splits the team's work in two places; recovering the conversation by typing only the email lets whoever
knows someone's address read their conversation.

## Before you start
<!-- from WORKBOOK.md sha256:04ddc295d0a8 -->

1. Turn on the **Email inbox** and connect in it the address the chat will use (for example, citas@), or connect it
   later from Chat's settings.
2. Turn on **Chat** in "My apps" and open **Chat → Settings**: choose the account and press **Save**.
3. Open the chat page's link on a mobile, write a message and see it arrive in the Email inbox.

## Screens
<!-- from WORKBOOK.md sha256:7c7582f8acc8 -->

### Settings
<!-- from WORKBOOK.md sha256:a8ec725574ca -->
Only for the owner and the administrator. Here you choose the Email inbox account the chat uses, share the link and the
QR code of its page and decide whether your website shows the chat's button.

#### Detail
<!-- from WORKBOOK.md sha256:909ee2945305 -->
Menu **Chat → Settings** (title "Chat"), owner and administrator only. Three cards, one under the other:

- **Chat account**: each account connected in the Email inbox, by its address, with its round box; the chat's is
  ticked. With no account in the inbox, instead "There is no account in the Email inbox" with **Connect account**,
  which opens the inbox's same "Connect an account" window; once connected, the account appears already chosen.
- **Chat page**: its status, **Open** (with an account saved) or **Closed**; its address, with **Copy link** beside it;
  and its QR code, with **Print** and **Download** under it. What is printed is a sheet with the logo, the business's
  name, the QR code and "Scan to write to us".
- **Chat button on the website**: a switch, with its status written under it, "Visible" or "Hidden"; visible to begin
  with. The website only shows it if it is published and the chat open.

With no account in the inbox only the first card shows. At the bottom, **Save**, which can be pressed as soon as
something changes. On saving: "Settings saved.".

While Chat is on without an account, closed to customers, the owner's and the administrator's bell reminds them: "The
chat is closed to your customers", with **Go to Settings**.

#### Chat page (the customer, without a session)
<!-- from WORKBOOK.md sha256:2810c7d84197 -->
Page `/p/<business>/chat` on the business's address, for anyone, without signing in or seeing anything of the team. At
the top, the business's logo and name and "Chat". In the browser's language (English or Spanish).

1. **The first time**, "Write to us" with **Name**, **Email** and **Start**. Below, who uses their data: "<business>
   will use your data to answer you, and ERPlora will process it on behalf of <business>. Read the privacy policy.",
   with the link to the policy.
2. **The conversation**: the same window as ERPlora's support chat. With no messages yet, "How can we help you?". The
   customer's messages on the right and the business's on the left, with the name of whoever answers on the first of
   each run, the time on each one and a separator per day ("Today", "Yesterday" or the date). Photos are seen in place;
   other files are a link with their name and size. At the bottom, "Write a message…" with **Attach** and **Send**, only
   with their icon. Up to 5 files and 20 MB per message.
3. With the page open, what the team answers appears on its own, within a few seconds.

On a mobile it fills the whole screen; on a computer, a centred reading column.

The personal link of each answer by email opens `/p/<business>/chat/<link>`: the same page with their conversation.

With the chat closed, under the logo and the name: "<business>'s chat is not available", with **Go to the website** if
the business has its website published.

#### The email the customer gets
<!-- from WORKBOOK.md sha256:818e35f5ae52 -->
Each answer of the team reaches them as a real email, from the chat's address and with the name of whoever answers, in
the same thread ("Re: Chat with <business>"), and with **Continue in the chat** at the bottom, which opens their
conversation.

#### In the Email inbox
<!-- from WORKBOOK.md sha256:f2e712a86ad9 -->
The chat's account goes first in the accounts column, with "Business chat" under its address. The conversations that
arrive through the page carry the "Chat" mark and their messages "Through the chat"; they are opened and answered like
any other conversation of the inbox.

## States of each screen
<!-- from WORKBOOK.md sha256:9cd9272429bc -->

| Screen | Loading | Empty | Error | No permission / app off |
|---|---|---|---|---|
| Settings | indicator | "There is no account in the Email inbox" with **Connect account** | the reason + **Retry**; on saving, the reason above **Save** | "You do not have permission" / "This app is not active in this business" |
| Chat page | the conversation, in grey while it arrives | "How can we help you?" | a message that does not go out: above the box, "The message could not be sent", with what was written and its files kept; the conversation that does not load: the reason + **Retry** | chat closed: "<business>'s chat is not available"; with the app off, the page does not exist |

## Flows
<!-- from WORKBOOK.md sha256:a27be972cc3d -->

| ID | Flow | Status | Vertical |
|---|---|---|---|
| CHAT-F01 | Turn on Chat with an Email inbox account | not done | common |
| CHAT-F02 | Connect an account from Chat's settings | not done | common |
| CHAT-F03 | Change the chat's account | not done | common |
| CHAT-F04 | Share the chat page: the link and the QR code | not done | common |
| CHAT-F05 | Show or hide the chat button on the website | not done | common |
| CHAT-F06 | Start chatting | not done | common |
| CHAT-F07 | Write and send photos or files | not done | common |
| CHAT-F08 | Answer from the Email inbox | not done | common |
| CHAT-F09 | Answer from the usual email program | not done | common |
| CHAT-F10 | The customer answers from their email | not done | common |
| CHAT-F11 | Come back to the conversation | not done | common |
| CHAT-F12 | Too many messages in a row | not done | common |
| CHAT-F13 | The chat closed to customers | not done | common |

### CHAT-F01 Turn on Chat with an Email inbox account
<!-- from WORKBOOK.md sha256:4708b4292692 -->
Status: not done — Chat's settings and the chat's account in the inbox are missing
Vertical: common
Actor: owner, administrator
Screen: Settings
Steps:
1. In "My apps", turn on **Chat** (it also turns on the Email inbox and Customers if they were not).
2. Open **Chat → Settings**: **Chat account** lists the accounts connected in the Email inbox.
3. Choose the chat's address and press **Save**: "Settings saved.". The chat page becomes **Open** and its link and QR
   code appear.
4. In the Email inbox, that account goes first, with "Business chat" under it.
In: the accounts connected in the Email inbox.
Out: the chat's account (only which one it is: no address or password of its own); the account, first in the inbox;
notice `chat.settings.updated`. The bell stops reminding that the chat is closed.
If it fails: if the account was disconnected from the inbox meanwhile, "That account is no longer connected in the
Email inbox." and nothing is saved.
Involved: EMAIL_INBOX-F01, EMAIL_INBOX-F09

### CHAT-F02 Connect an account from Chat's settings
<!-- from WORKBOOK.md sha256:814f1158c632 -->
Status: not done — opening the inbox's connect window from Chat is missing
Vertical: common
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Chat → Settings**, with no account in the inbox, the **Chat account** card says "There is no account in the
   Email inbox": press **Connect account**.
2. The Email inbox's "Connect an account" window opens, the same one as in its settings: address, password and, on
   connecting, who sees it.
3. When it closes, the account appears in **Chat account**, already chosen. Press **Save**.
In: the mailbox's address and password, as in the inbox.
Out: the account connected in the inbox (with the inbox's notice) and, on saving, the chat's account, as in CHAT-F01.
If it fails: what the inbox's window says (the server refuses the password, does not answer, the address is already
connected); Chat stays closed until an account is saved.
Involved: EMAIL_INBOX-F01, EMAIL_INBOX-F02, CHAT-F01

### CHAT-F03 Change the chat's account
<!-- from WORKBOOK.md sha256:94d3386f903a -->
Status: not done — changing account while keeping the conversations already there is missing
Vertical: common
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Chat account**, choose another address and press **Save**.
2. The chat's new conversations enter the new account, which becomes the first of the inbox.
3. The conversations already there stay in their account: the customer continues them in the chat and the team answers
   them there.
In: the chosen account and the one there was.
Out: the chat's account changed; notice `chat.settings.updated`.
If it fails: as in CHAT-F01.
Involved: CHAT-F01, CHAT-F11

### CHAT-F04 Share the chat page: the link and the QR code
<!-- from WORKBOOK.md sha256:8645f81d87b4 -->
Status: not done — the page's link and QR code in the settings are missing
Vertical: common
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Chat page**, press **Copy link**: "Link copied".
2. Press **Print**: the sheet with the logo, the business's name, the QR code and "Scan to write to us" is printed, for
   the counter, the table or the shop window.
3. Or press **Download**: the QR code is saved as a PNG image.
4. Whoever scans the QR code or opens the link reaches the chat page.
In: the chat page's address, which does not change.
Out: nothing changes in the Hub.
If it fails: if the QR code cannot be drawn, instead "The QR code could not be drawn.", and **Print** and **Download**
cannot be pressed; if it cannot be printed, a notice with the reason.
Involved: CHAT-F06

### CHAT-F05 Show or hide the chat button on the website
<!-- from WORKBOOK.md sha256:ac9334e982cb -->
Status: not done — the switch and the button on the website are missing
Vertical: common
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Chat button on the website**, move the switch ("Visible" or "Hidden") and press **Save**.
2. On the business's published website, when visible, a round button with the chat icon appears at the bottom right,
   without text ("Write to <business>" as its label and title), which opens the chat page.
3. Hidden, or with the chat closed or off, the website does not show it.
In: the published website (Website) and whether the chat is open.
Out: the setting saved; notice `chat.settings.updated`. The website shows or hides it within a minute.
If it fails: without a published website there is nowhere to show it: the switch is saved anyway and applies when it is
published.
Involved: WEBSITE-F10

### CHAT-F06 Start chatting
<!-- from WORKBOOK.md sha256:4c7ab896f3f5 -->
Status: not done — the chat page and the new conversation in the inbox are missing
Vertical: common
Actor: customer (without an account)
Screen: Chat page
Steps:
1. The customer opens the chat page: with the website's button, by scanning the QR code or with its link.
2. They write their **Name** and their **Email** and press **Start**: the empty conversation appears, "How can we help
   you?".
3. They write the first message (and, if they want, attach photos or files) and press **Send**: their message appears
   on the right.
4. In the Email inbox, in the chat's account, a new conversation appears with their name, the "Chat" mark and the
   subject "Chat with <business>", in "Important" and unread; if their email is that of a Customers record, it is linked
   to it.
5. The message also stays in the mailbox's inbox, from the chat's address with the customer's name and with their email
   to reply to, as a website form leaves it.
In: the customer's name, email, text and files; their browser's language.
Out: the conversation in the inbox, with its first message; the same email in the mailbox; in the customer's browser,
the key of their conversation; notice `chat.conversation.started`.
If it fails: an empty name or an email that is not an address shows under its field, with what was written kept. If the
message does not go out, above the box "The message could not be sent. What you wrote is still here: try again.", with
the text and the files kept; repeating does not duplicate it. Too many messages: CHAT-F12. Chat closed: CHAT-F13.
Involved: EMAIL_INBOX-F05, EMAIL_INBOX-F06, EMAIL_INBOX-F08, CHAT-F12, CHAT-F13

### CHAT-F07 Write and send photos or files
<!-- from WORKBOOK.md sha256:6a0fe7fd6eb2 -->
Status: not done — the following messages and the conversation's files are missing
Vertical: common
Actor: customer (without an account)
Screen: Chat page
Steps:
1. In their conversation, the customer writes and, if they want, presses **Attach** and chooses photos or files (up to
   5 and 20 MB per message): they are seen before sending and removed one by one.
2. They press **Send** (on a computer, also Enter): the message appears on the right, with its photos in place and its
   files as a link with their name and size.
3. In the inbox, the message enters the same conversation, which is open again if it was closed, and in the mailbox, in
   the same thread.
4. Pressing a photo or a file opens or downloads it.
In: the text and the files; the key of their conversation.
Out: the message in the inbox's conversation and in the mailbox.
If it fails: more than 5 files or 20 MB is said on choosing them. If the message does not go out, as in CHAT-F06. A
file no longer in the mailbox: "This file is no longer available.".
Involved: CHAT-F06, EMAIL_INBOX-F05, EMAIL_INBOX-F10

### CHAT-F08 Answer from the Email inbox
<!-- from WORKBOOK.md sha256:88a1c59dde1b -->
Status: not done — the answer in the chat and the "Continue in the chat" link in their email are missing
Vertical: common
Actor: whoever has access to the chat's account in the Email inbox
Screen: Inbox (Email inbox), Chat page
Steps:
1. In the Email inbox, open the conversation with the "Chat" mark and answer it like any email.
2. With the chat page open, the answer appears to the customer on the left within a few seconds, with the name of
   whoever answers.
3. It also reaches their email, from the chat's address, in the same thread and with **Continue in the chat** at the
   bottom.
In: the inbox's answer.
Out: the answer in the customer's chat and in their email. Chat keeps nothing of its own: it reads it from the inbox.
If it fails: if the email does not go out (the inbox says "Not sent"), the answer is shown in the chat anyway and the
inbox lets the email be retried.
Involved: EMAIL_INBOX-F12, CHAT-F11

### CHAT-F09 Answer from the usual email program
<!-- from WORKBOOK.md sha256:6d58c2625ff5 -->
Status: not done — showing in the chat what was answered outside the Hub is missing
Vertical: common
Actor: anyone with the password of the chat's mailbox
Screen: Chat page
Steps:
1. Someone answers from their email program, outside the Hub, the customer's message that stayed in the mailbox: the
   answer goes to the customer's email.
2. On the inbox's next reading, the answer enters the conversation.
3. In the customer's chat it appears on the left, with the name it was sent with.
In: the answer read from the mailbox's sent folder.
Out: the answer in the customer's chat.
If it fails: until the inbox's next reading (a few minutes) the chat does not show it.
Involved: EMAIL_INBOX-F14, EMAIL_INBOX-F05

### CHAT-F10 The customer answers from their email
<!-- from WORKBOOK.md sha256:dc6f5f45da54 -->
Status: not done — showing in the chat what the customer answers by email is missing
Vertical: common
Actor: customer
Screen: Chat page
Steps:
1. The customer answers from their email to an answer of the team.
2. On the inbox's next reading, their email enters the same conversation, marked unread.
3. In the chat it appears as a message of theirs, on the right, without the quoted text of before.
In: the customer's email, in the conversation's thread.
Out: the message in the inbox's conversation and in the chat.
If it fails: until the inbox's next reading the chat does not show it.
Involved: EMAIL_INBOX-F05, CHAT-F08

### CHAT-F11 Come back to the conversation
<!-- from WORKBOOK.md sha256:9729b46f8736 -->
Status: not done — the conversation's key in the browser and the personal link are missing
Vertical: common
Actor: customer
Screen: Chat page
Steps:
1. The customer comes back to the chat page in the same browser: their conversation is still there, with what the team
   answered meanwhile, opened at the last message.
2. From another browser or device, they press **Continue in the chat** in any answer they got by email: their
   conversation opens, and that browser keeps it from then on.
3. Typing their email on the page from another browser starts a new conversation, without showing any earlier one.
In: the key kept in the browser or the link's.
Out: the conversation, to read and keep writing.
If it fails: a link that no longer opens anything (the conversation was deleted from the inbox, or its account was
disconnected) says "This link no longer opens any conversation. You can start another.", with the first step to start
another. If the conversation cannot be loaded, the reason with **Retry**, and writing can go on.
Involved: CHAT-F06, CHAT-F08, EMAIL_INBOX-F04, EMAIL_INBOX-F21

### CHAT-F12 Too many messages in a row
<!-- from WORKBOOK.md sha256:52b1f78c39f2 -->
Status: not done — the limits per customer and per business are missing
Vertical: common
Actor: customer
Screen: Chat page
Steps:
1. One device sends many messages in a row, or starts many conversations in an hour.
2. The next one does not go out: above the box, "You have sent many messages in a row. Wait a few minutes and try
   again.", with what was written and its files kept.
3. If the business receives in an hour many more messages than usual, from any customer: "<business> is receiving many
   messages right now. Try again in a few minutes.".
4. After a few minutes, the same message goes out with **Send**.
In: the customer's device (a fingerprint of its network address, never the address) and the business's messages.
Out: nothing enters the inbox or the mailbox while the limit lasts.
If it fails: —
Involved: CHAT-F06, CHAT-F07

### CHAT-F13 The chat closed to customers
<!-- from WORKBOOK.md sha256:fe0bf019bc28 -->
Status: not done — the closed page and the bell's notice are missing
Vertical: common
Actor: customer; owner, administrator
Screen: Chat page, Settings
Steps:
1. With Chat on without an account (it was never chosen, or its account was disconnected from the Email inbox), the
   chat page shows the business's logo and name and "<business>'s chat is not available", with **Go to the website** if
   the website is published; it does not let anyone write.
2. The website stops showing the chat's button.
3. The owner's and the administrator's bell says "The chat is closed to your customers", with **Go to Settings**.
4. On saving an account (CHAT-F01), the page opens again and the notice goes away.
In: the chat's account, or that there is none.
Out: the closed page and the bell's notice. With the app off in "My apps", the page does not exist, like the other
public pages of an app that is off.
If it fails: —
Involved: CHAT-F01, CHAT-F05, EMAIL_INBOX-F04

## Services: what comes in and what goes out
<!-- from WORKBOOK.md sha256:df2fd9378824 -->

The settings are asked for through the screen, the assistant and the API, with the same rules and the same permissions;
before changing them, the assistant asks for confirmation with its card (BASE-F97), which names the account by its
address. The chat page calls its own operations through the Hub's public door, without a session, and only those.

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:22a5b4607fcb -->

| Operation | What it returns | Flows |
|---|---|---|
| `chat.settings.get` | The chat's account (its id and its address), whether the page is open, its address and whether the website shows the button | F01–F05, F13 |
| `chat.page.closed_count` | 1 if Chat is on without an account, closed to customers (the bell); otherwise, 0 | F13 |
| `chat.public.page` | For the page and for the website: the business's name and logo, whether it is open, whether the website shows the button, the privacy policy's link and the address of the published website | F05, F06, F13 |
| `chat.public.messages` | The messages of a key's conversation, from the oldest to the newest and by pages, with their files | F07–F11 |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:d5a635f7d195 -->

| Operation | What it does | Flows |
|---|---|---|
| `chat.settings.update` | Chooses the chat's account and whether the website shows the button | F01–F03, F05 |
| `chat.public.send` | Keeps a customer's message in the inbox and in the mailbox; the first, with their name and email, starts the conversation and gives its key; it asks for one key per message, and repeating does not duplicate it | F06, F07, F12 |
| `chat.public.attachment` | Brings from the mailbox a file of a key's conversation (it keeps nothing; it is an action because it waits for the email server outside any transaction) | F07 |

From the system (without a public route): `chat.settings.release`, which leaves Chat without an account when its own is
disconnected from the Email inbox (F13).

### What it announces
<!-- from WORKBOOK.md sha256:fef233c48515 -->

`chat.settings.updated` and `chat.conversation.started`. They carry identifiers, never a customer's name, email or
text. The messages are announced by the Email inbox, which is where they are kept.

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:466bbaeabc53 -->

- **Email inbox** (required): its connected accounts, to choose the chat's, and its window to connect an account (F01,
  F02); the conversation and its messages, where everything of the chat is kept (F06–F11); the chat's account, first in
  its column, and the "Chat" mark of its conversations; the "Continue in the chat" link at the bottom of each answer.
  It reacts to `email_inbox.account.disconnected`: if it was the chat's account, Chat is left without an account (F13).
- **Customers** (the inbox needs it): the conversation is linked to the record by the customer's email, like any email
  of the inbox.
- **Website**, only if it is active: it reads `chat.public.page` to know whether it shows the button (F05). Chat does
  not need it.

### Who can do what
<!-- from WORKBOOK.md sha256:23280c0ceeb3 -->

| Permission | Owner | Administrator | Manager | Employee |
|---|---|---|---|---|
| `chat.manage` (Settings: the account, the link and the QR code, the website's button) | yes | yes | no | no |
| `chat.public` (the chat page, without a session) | yes | yes | no | no |

Answering the chat's conversations belongs to the Email inbox: its permissions and its list of who sees each account.
Connecting an account from Chat also needs being able to configure the inbox, which also only the owner and the
administrator have.
