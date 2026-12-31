## What it is for and who it is for
<!-- from WORKBOOK.md sha256:11613a5ae6bd -->

Chat lets your customers write to you from your website or by scanning a QR code, without an account: they give their
email and their message reaches you at once. Your team answers from Chat's screen and finds out through the bell, a
sound and the app's notice; if nobody reads it within 5 minutes, an email reaches them. With each answer, the customer gets an email with the link to continue the conversation.

### In detail
<!-- from WORKBOOK.md sha256:bfa090ddac05 -->

- **A single chat page**, on your business's address, which the QR code you download in the settings and put wherever
  you like (the counter, the table or the shop window) and the link of each email lead to; if you turn its button on,
  your website opens it in a window over the website, without leaving it, from the button and from "Chat" in its bar
  and its footer. The customer writes their message and their email, without an account or a code, and the message arrives at
  once; they can also send photos or files. It looks right on a mobile and on a computer, in the language of their
  browser.
- **The browser remembers their conversation.** When they come back from the same browser they see it without giving
  anything else. On another device, or if their browser has forgotten it, they open it with the link of any email with
  an answer.
- **One email, one conversation.** Each email has a single conversation with your business, with a link that does not
  change and only reaches that email. Whoever starts it chats at once from their browser, without going to the email
  first; as soon as somebody opens that email's link, or writes with it without the link, that browser stops seeing it
  and is told that the link to continue it is in their email. Writing with an email that already has one, without its
  link, leaves the message in it without showing it, and the link to continue it reaches that email.
- **A single chat per business.** Everyone with Chat's permission sees all the conversations and answers them, with no
  inbox per person, no assigning and no internal notes. Each conversation carries the customer's email and is open or
  closed; a new message from the customer reopens it. Opening it marks it as read for the whole team.
- **You answer from any screen.** The chat's button on the top bar, the bell and the app's notice open the
  conversations in a window over whatever you are doing (the till, the diary), and on closing it you are where you
  were, with the check half done.
- **You ask the assistant.** The Hub's assistant reads the conversations, tells you who wrote and what, and answers,
  closes or blocks for you: say whose conversation it is by the customer's name or their email ("reply to Raúl in the
  website chat that we open at nine"). Before each change it shows you a card with who it goes to and the whole text, and
  it does nothing without your yes.
- **You find out at once.** The Hub's bell counts the conversations with something unread, every open Hub rings with
  the chime of the Kitchen screen and the installed ERPlora app shows a notice while it is open. If a message has gone 5
  minutes without anyone reading it, an email goes to those who answer the chat.
- **The customer finds out.** With the chat open, their browser rings with each answer of your team. Also, each
  answer reaches them in an email with the link to continue the conversation, and with its text once they open that
  link from their email: until then the email only says that you answered, because anybody can write any email on the
  page and ERPlora does not send what your team writes to an email nobody has confirmed. The answer is given in the chat, not by replying to the email. Each email carries a link to
  unsubscribe: once they confirm it, no more emails of that conversation reach them, and the conversation keeps working
  on the page, where they can ask for them again. The unsubscribe link also works with the chat closed.
- **You answer, you do not chase.** Your team can send at most 3 messages in a row while the customer does not answer;
  when the customer writes again, the count starts from zero. The conversation says how many are left.
- **The conversation is linked to the customer's record** whose email matches, in Customers. Erasing a customer's data
  also erases their conversations.
- **Against abuse**, the check that a person is writing, limits on messages in a row and a hidden field for robots, as
  in Online booking. If someone is a nuisance, you block them from their conversation: neither it nor anyone who gives
  their email can write again, until you unblock them from the same conversation. The page only sends an email when
  someone writes without the link with an email that already has a conversation: the link to continue it, to that
  email and at most one an hour; the others the customer gets are your team's answers. The chat's files count towards
  your plan's file space.

It serves the hair salon (the client asks whether there is a slot on Saturday and sends a photo of the colour she wants)
and the restaurant (a group asks about a set menu) alike: what changes is what is answered, not how.

Who uses it:

- The whole team with Chat's permission (to begin with, the **owner**, the **administrator**, the **manager** and the
  **employee**) sees the conversations and answers them.
- The **owner** and the **administrator**, in addition, the settings: opening or closing the chat to customers, the link
  and the QR code, and the website's button.
- On the other side, the **customer**, who uses the chat page without an account.

## Adopted reference
<!-- from WORKBOOK.md sha256:692c231bf33e -->

| Product | How it solves it | Source |
|---|---|---|
| Intercom | The chat opens in a window over the website; the email to start is optional (requiring it loses around 30 % of the conversations); the answer reaches the customer by email, and the team is notified with the screen open and by email | https://www.intercom.com/help/en/articles/2301967-require-leads-to-give-their-email-to-start-a-conversation · https://www.intercom.com/help/en/articles/250-push-email-chat-and-post-notifications-for-customers · https://www.intercom.com/help/en/articles/187-how-teammates-get-notifications |
| Crisp | The chat in a window over the website; remembers the device with a 6-month cookie and notifies the team by email of what it has not seen | https://help.crisp.chat/en/article/crisp-chatbox-cookie-and-ip-policy-1147xor/ · https://help.crisp.chat/en/article/how-do-email-notifications-work-q3gel4/ |
| LiveChat | Its own chat page, with its link and a QR code to download; blocking a visitor who bothers | https://www.livechat.com/help/direct-chat-link/ · https://www.livechat.com/help/dealing-with-confused-or-abusive-visitors/ |
| Tidio | A chat window over the website; blocking a visitor; notice emails to the team | https://www.tidio.com/features/ · https://help.tidio.com/hc/en-us/articles/5463328751516-Banning-visitors · https://help.tidio.com/hc/en-us/articles/5464880720284-Send-emails-from-Tidio |
| tawk.to | A pre-chat form with the email, optional and unverified | http://help.tawk.to/article/using-the-pre-chat-form |
| HubSpot | The email the visitor gives creates or joins a contact, without verifying it | https://knowledge.hubspot.com/inbox/create-contacts-in-your-conversations-inbox |
| Smartsupp | Warns that the first message held back after a form is lost if the visitor closes it | https://help.smartsupp.com/chatbox/contact-form |
| Shopify Inbox | Requires signing in to talk to the staff, to confirm that the email belongs to whoever writes | https://help.shopify.com/en/manual/inbox/chat-settings-and-appearance/settings |
| Chatwoot | A 6-digit code by email to recover the conversation on another device | https://github.com/chatwoot/chatwoot/pull/16202 |
| Meta (WhatsApp Business Platform) | Only lets the business write freely to whoever has written in the last 24 hours | https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages |
| Google | Requires one-click unsubscribe in the header from whoever sends bulk email | https://support.google.com/a/answer/81126 |

**Wins:** writing and giving the email without confirming it, with the message arriving at once (Intercom, tawk.to,
HubSpot); the chat in a window over the website (Intercom, Crisp, Tidio) and a chat page with its link and its QR code
(LiveChat); the answer by email with the link to continue (Intercom); for the team, the notice with the screen open and
an email a few minutes later (Intercom, Crisp, Tidio); blocking a visitor (LiveChat, Tidio); and that the business
answers without chasing, like WhatsApp's 24-hour window (Meta): at most 3 messages in a row, because sometimes a
catalogue or more information has to be sent.
**Why not the others:** confirming the email or signing in before writing (Shopify Inbox) holds back the first message,
which is lost if the visitor closes (Smartsupp) or if the confirmation lands in spam; remembering the device with a
cookie (Crisp) or a code by email (Chatwoot) are extra pieces when the link of each email already opens the
conversation; running the chat on top of a connected mailbox forces a small business to connect one; recovering the
conversations by typing only the email lets whoever knows someone's address read theirs; and one-click unsubscribe in
the header is for bulk sending (Google), not for the answer of a conversation.

## Before you start
<!-- from WORKBOOK.md sha256:79ea726953c0 -->

1. Turn on **Chat** in **Apps → Add apps** (it also turns on Customers if it was not): the chat is open to customers.
2. Open **Chat → Settings** and copy the chat page's link or download its QR code. For your website to carry the chat's
   button, turn on **Chat button on the website**, which starts off.
3. Open the link on a mobile, write a message with an email and see it arrive in **Chat → Conversations**.

## Screens
<!-- from WORKBOOK.md sha256:7c7582f8acc8 -->

### Conversations
<!-- from WORKBOOK.md sha256:83b014238c65 -->
For the whole team with Chat's permission. Here are the conversations with your customers, open and closed, the one with
the latest message on top; search by the customer's email or name, or filter by status or by unread. When you open one,
its thread shows in a window: from there you answer, also with photos or files, and close or reopen it. From any other
screen, the chat's button on the top bar, the bell and the app's notice open the same conversations in a window.

#### Detail
<!-- from WORKBOOK.md sha256:8e58f056c652 -->
Menu **Chat → Conversations** (title "Chat"). The list is the table of the three sizes, 50 per page. Each row says the
**customer** (the name of their Customers record or, without a record, their email), the beginning of the **last
message**, its **time** (the time if it is today, "Yesterday", or the date, on the business's clock), the **status**
(Open or Closed, and "Blocked" if you blocked the customer) and whether there is anything **unread**. Search by email or name; **Filters**, beside the search (on a
mobile, in a sheet over the list), with **Status** and **Unread**, and **Apply**. Tapping the row opens the
conversation. On a mobile the table leaves the customer and the time in sight; the rest shows on opening the row with
its arrow.

When a message arrives, its conversation goes up to the top on its own, with the unread mark, on every open screen.

#### Conversation (window)
<!-- from WORKBOOK.md sha256:7262c9854700 -->
It opens over the list, which stays underneath; the screen's address carries the open conversation. At the top, the
customer (the name of their record, with the link to it, or their email) and their email, the status buttons **Open /
Closed** and the "⋮" menu, with **Block** or, if they are blocked, **Unblock**. If the customer has unsubscribed from the
emails, under their email: "Gets no emails from this conversation"; if you blocked them, beside their email: "Blocked".
Below, the thread: the
customer's messages on the left and the team's on the right, with the name of whoever answered on the first of each run,
the time on each one and a separator per day ("Today", "Yesterday" or the date). Photos are seen in place and, when one
is tapped, it opens whole in a viewer over the conversation; other files are a link with their name and size, and a PDF or a text opens in the same viewer. **See earlier ones** if there are more. At the bottom, "Write a message…" with
**Attach** and **Send**, only with their icon; up to 5 files and 20 MB per message. Above the box, how many messages the
team can still send until the customer answers; with none left, **Send** cannot be pressed. It is the same conversation
window the customer sees, from the team's side.

#### From the top bar
<!-- from WORKBOOK.md sha256:92c5a490f9d6 -->
With Chat on, the top bar of any screen carries the chat's button, only with its icon, without a number (the number is
on the bell); on a narrow screen it is in the bar's "⋮" menu, as **Chat**. It opens a window over the screen with the
conversations, the one with the latest message on top with its unread mark; on tapping one, its thread, the same as in
the conversation's window, with **Back** to the list. On a mobile it fills the screen. The bell and the app's notice
open this same window; the notice, straight on its conversation. On closing it, or with the browser's Back, you stay on
the screen you were on, with what you had half done (the till's check included); the next time it opens on the list.

#### The bell, the sound and the app's notice
<!-- from WORKBOOK.md sha256:65bbb42b8c25 -->
The bar's bell counts the conversations with something unread ("2 unread chat conversations"); its **Read the
conversations** button, on the bell and on the card of the notice that arrives, opens the top bar's chat window over
the screen you are on, without leaving it. Every Hub opened by someone with Chat's permission rings when a customer's
message arrives, with the chime of the Kitchen screen, as soon as someone has touched the page since it was opened. The
installed ERPlora app, on the computer and on Android, shows a system notice while it is open, with who wrote and what
they wrote; tapping it opens that conversation in the same window, over the screen you are on.

#### The email to the team
<!-- from WORKBOOK.md sha256:e2ecba5c7360 -->
When a customer's message has gone 5 minutes without anyone opening its conversation, each person with Chat's permission
who has an email gets one from ERPlora's email (noreply@erplora.com), with who wrote, what they wrote and the link to
the conversation in the Hub, in each person's language.

### Settings
<!-- from WORKBOOK.md sha256:7348fceabd91 -->
Only for the owner and the administrator. Here you open or close the chat to your customers, share the link and the QR
code of its page and decide whether your website shows the chat's button.

#### Detail
<!-- from WORKBOOK.md sha256:6348bae4ce6c -->
Menu **Chat → Settings** (title "Chat"), owner and administrator only. Two cards, one under the other:

- **Chat page**: the switch **Open to customers**, with its status written under it, "Open" or "Closed"; open to begin
  with. Its address, `<business>.erplora.com/chat`, with **Copy link** beside it, and, beside the title, **QR code of
  the chat page**, which opens the window of its QR card: "Scan to write to us", the QR code and the business's name.
- **Chat button on the website**: a switch, with its status written under it, "Visible" or "Hidden"; hidden to begin
  with. The website only shows it if it is published and the chat open, and it opens the chat page in a window over
  the website; with it, the website's bar and footer carry "Chat", which opens the same window.

At the bottom, **Save**, which can be pressed as soon as something changes. On saving: "Settings saved.".

#### Chat page (the customer, without a session)
<!-- from WORKBOOK.md sha256:1cc603faceb6 -->
Page `/chat` on the business's address (`<business>.erplora.com/chat`), for anyone, without signing in or seeing
anything of the team; the link of an email opens it at `<business>.erplora.com/chat/<link>`, and the website's button,
in a window over the website. It is a single card with a single header: at the top, the business's logo and name and
"Chat". In the browser's language (English or Spanish), and in Spanish when it asks for neither.

If the business has its website published, the page wears its look, like its menus' page: its design, its palette
(light, dark or the device's, like the website), its background and its letters, with the website's bar at the top,
which says whose it is, and its footer below, the website's own, with the same links, "Chat" marked in the bar and in
the footer, and "Log in". The
card's header has an arrow, only with its icon ("Back to the website" in its label), which leads to the website (to its
own domain if the website uses it), and "Chat". Without a published website, the card wears the browser's own look,
light or dark like the device. The website's window is the same card, with the website's colours, letters and rounded
corners and a single background: in its header, in one row, the logo and the name of the website's bar, "Chat" and the
close button, only with its icon ("Close" in its label), white or black depending on the website's theme; without the
bar, the footer or the arrow. **Esc** closes it too, and on closing it the focus goes back to the button that opened
it. On a phone it fills the whole screen, without a border; on a computer, the round button stays where it was as it
opens and as it closes. While the chat page loads, or if it does not answer, the window carries its own close button in
that same corner.

1. **The first time**, the empty conversation, "How can we help you?", with **Email** above the box to write in. Below,
   who uses their data: "Your details will be used by <business> to answer you, and ERPlora will process them on behalf
   of <business>. Read the privacy policy.", with the link to the policy. The email and the first message go out
   together with **Send**, and the email is not asked for again in that conversation.
2. **The conversation**: the customer's messages on the right, in the website's main colour, and the business's on the
   left, with the name of whoever answers on the first of each run, the time on each one and a separator per day. Photos
   are seen in place; other files are a link with their name and size. At the bottom, "Write a message…" with **Attach**
   and **Send**, only with their icon. Up to 5 files and 20 MB per message. With the reCAPTCHA check switched on,
   Google's notice shows under the box, "This site is protected by reCAPTCHA and the Google Privacy Policy and Terms of
   Service apply.", with its two links, instead of its badge.
3. With the page open, what the team answers appears on its own, within a few seconds, and rings once, also with the
   tab in the background.
4. **The emails**: opened with the link of an email, under the conversation, "We send each answer to your email." or,
   if they have unsubscribed, "You get no emails from this conversation.", with **Get them again**. The browser that
   started it without the link does not see it: unsubscribing or asking for them again only works with the email's
   link.
5. **On coming back** in the same browser, their conversation opens, with what the team answered meanwhile.

On a mobile it fills the whole screen; on a computer, a centred reading column. With the website's bar, the
conversation fills the screen under it and the footer is further down, on scrolling down the page; on a phone, with
the bar's menu open, the conversation keeps its height under the menu and the page scrolls down to the rest; on tapping
the box to write in, the page keeps what the keyboard leaves in sight and the box stays above the keyboard,
with nothing covering it; when the keyboard closes, the page is still at the top, with the bar and the conversation in
sight.

If the business blocked the conversation, above the box it says "You cannot write in this chat." and **Send** cannot be
pressed; what was written stays in the box. Once it is unblocked, it lets them write again within a few seconds.

The link of an email with an answer opens the same page with that conversation, on any device; the unsubscribe link
opens the conversation with the question "Stop getting emails from this conversation?", **Stop getting them** and
**Cancel**.

If the email already has a conversation with the business and the browser does not have its link, the message goes in
it, but the page neither shows it nor keeps its link: above the email it says "Message sent. We have emailed <email>
the link to continue this conversation.", and the box is left empty to write another.

The browser that started the conversation follows it without the link until somebody opens it with the email's link
or writes with that email from a browser without it. From then on, within a few seconds, the page goes back to the
start, with nothing of the conversation, and above the email it says "The link to continue this conversation is in
your email.". If it is the same browser that opens the link, it stays in the conversation without noticing anything.
Whoever follows it on the phone and on the computer opens the link on both.

With the chat closed, under the logo and the name: "<business>'s chat is not available", with **Go to the website** if
the business has its website published, without conversations. Opened with the unsubscribe link of an email, the same
question shows below and, once answered, whether they get the emails of that conversation or not.

#### The email the customer gets
<!-- from WORKBOOK.md sha256:edc3bb50f47b -->
With each answer of the team, at once, an email from ERPlora's email (noreply@erplora.com), with the business's name,
the answer (who wrote it, when and its text; its files open in the chat) and **Continue in the chat**, which opens that
conversation on any device (`<business>.erplora.com/chat/<link>`). At the bottom it says that the answer is given in the chat (replying to the email reaches
nobody) and carries "Stop receiving these emails". It goes in the language of their conversation.

While the customer has never opened their conversation's link from one of those emails (their email unconfirmed), the
email of each answer does not carry the answer: "<business> answered you in the chat. Read the answer and continue the
conversation here:", with the link, "If you did not write in <business>'s chat, there is nothing you need to do." and
"Stop receiving these emails". Once they open that link, the emails carry the answer, as above.

If someone writes without the link with an email that already has a conversation, that email gets, at most one an
hour, "Your conversation with <business>": "You wrote in <business>'s chat with this email. Continue the conversation
here:", with the conversation's link, "If it was not you, there is nothing you need to do." and "Stop receiving these
emails". With the unsubscribe on, it does not go out.

## States of each screen
<!-- from WORKBOOK.md sha256:534d1327e4da -->

| Screen | Loading | Empty | Error | No permission / app off |
|---|---|---|---|---|
| Conversations | indicator | "No conversations yet."; with a search or filters, "No conversation matches." | the reason + **Retry**; in the window, the reason inside it; a message that does not go out, the reason above the box with what was written and its files kept | "You do not have permission" / "This app is not available in this business" (BASE-F26) |
| Settings | indicator | — | the reason + **Retry**; on saving, the reason above **Save** | "You do not have permission" / "This app is not available in this business" (BASE-F26) |
| Chat page | an indicator while the conversation arrives | "How can we help you?" | a message that does not go out: above the box, the reason, with what was written and its files kept; the conversation that does not load: the reason + **Retry**; a blocked conversation: "You cannot write in this chat." above the box, without being able to send | chat closed: "<business>'s chat is not available"; with the app off, the page does not exist |

## Flows
<!-- from WORKBOOK.md sha256:23080ee69441 -->

| ID | Flow | Status | Vertical |
|---|---|---|---|
| CHAT-F01 | Turn on Chat and open or close it to customers | done | common |
| CHAT-F02 | See the conversations | done | common |
| CHAT-F03 | Open a conversation, which is then read for the whole team | done | common |
| CHAT-F04 | Share the page: the link and the QR code | done | common |
| CHAT-F05 | Show or hide the button on the website | done | common |
| CHAT-F06 | Start chatting with the email, without confirming it | done | common |
| CHAT-F07 | Write and send photos or files | done | common |
| CHAT-F08 | Answer from the Hub | done | common |
| CHAT-F09 | Close and reopen a conversation | done | common |
| CHAT-F10 | The customer gets each answer by email | done | common |
| CHAT-F11 | Come back to the conversation in the same browser or with the email's link | done | common |
| CHAT-F12 | Too many messages in a row | done | common |
| CHAT-F13 | The chat closed to customers | done | common |
| CHAT-F14 | Finding out: the bell, the sound and the app's notice | done | common |
| CHAT-F15 | The email to the team if nobody reads within 5 minutes | done | common |
| CHAT-F16 | Link the conversation to the record by the email | done | common |
| CHAT-F17 | Erasing a customer's data erases their conversations | done | common |
| CHAT-F18 | Unsubscribe from the emails and ask for them again | done | common |
| CHAT-F19 | At most 3 messages in a row from the business | done | common |
| CHAT-F20 | Open the chat in a window from the website | done | common |
| CHAT-F21 | Open the chat from the Hub's top bar | done | common |
| CHAT-F22 | Block and unblock a visitor | done | common |
| CHAT-F23 | Conversations are erased 365 days after their last message | done | common |
| CHAT-F24 | The customer hears each answer with the chat open | done | common |

### CHAT-F01 Turn on Chat and open or close it to customers
<!-- from WORKBOOK.md sha256:9055c44605e7 -->
Status: done
Vertical: common
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Apps → Add apps**, turn on **Chat** (it also turns on Customers if it was not). From then on the chat is open
   to customers, with nothing else to set up.
2. Open **Chat → Settings**: in **Chat page**, the switch **Open to customers** is on, with the page's link and QR
   code.
3. To close it, turn the switch off and press **Save**: "Settings saved.". The chat page stops letting anyone write and
   the website stops showing the chat's button.
4. To open it again, turn the switch on and press **Save**.
5. Through the assistant ("close the website chat to customers"), the card says whether it is left open to customers,
   and the change is saved with your yes.
In: the chat page's switch.
Out: the settings saved; notice `chat.settings.updated`. The conversations do not change: the team keeps seeing and
answering them with the chat closed.
If it fails: if it cannot be saved, the reason above **Save**, with what was changed kept.
Involved: CHAT-F05, CHAT-F13

### CHAT-F02 See the conversations
<!-- from WORKBOOK.md sha256:eebc1c4a729f -->
Status: done
Vertical: common
Actor: owner, administrator, manager, employee
Screen: Conversations
Steps:
1. Open **Chat → Conversations**: the list of the conversations with the customers, the one with the latest message on
   top, with the customer (the name of their Customers record or, without a record, their email), the beginning of the
   last message, its time, whether it is open or closed and whether it has anything unread.
2. Search by the customer's email or name, or open **Filters**, choose **Status** or **Unread** and press **Apply**.
3. When a message arrives, its conversation goes up to the top on its own, with the unread mark.
4. Through the assistant ("show me the conversations of the website chat"), the answer says who each one is with, the
   last thing written and which ones are unread or closed.
In: the search and the filters. Whoever does not see the customers' contact sees the list without anybody's email
(BASE-F119).
Out: nothing changes.
If it fails: the reason with **Retry**.
Involved: BASE-F119

### CHAT-F03 Open a conversation, which is then read for the whole team
<!-- from WORKBOOK.md sha256:31b240adcea3 -->
Status: done
Vertical: common
Actor: owner, administrator, manager, employee
Screen: Conversations
Steps:
1. In the list, tap a conversation: its window opens over the list, with the customer, their email, their Customers
   record (with the link to it) if it is linked, its status, whether the customer gets the answers' emails and the
   thread, from the oldest message to the newest.
2. The customer's messages go on the left and the team's on the right, with the name of whoever answered and the time
   of each one, split by days ("Today", "Yesterday" or the date), on the business's clock as in the list; photos are
   seen in place and other files are a link with their name and size. **See earlier ones** brings the older ones. When
   a photo, a PDF or a text is tapped, it opens in the viewer of Files, over the conversation, with its name on top,
   **Download**, which saves it under that name, and **Close**; any other file is downloaded under its name. In the
   installed app, the device's Back button closes the viewer and leaves the conversation.
3. On opening it, the unread mark goes away for the whole team, the bell goes down on every screen and the email to the
   team no longer goes out for that conversation.
4. **Close** the window to go back to the list.
5. Through the assistant, ask for what the customer wrote ("what did Raúl write in the website chat?") or for a file they
   sent, which shows under the answer to download. The assistant reading it does not mark it as read: ask for it ("mark
   Raúl's website chat as read") and confirm its card.
In: the chosen conversation. Whoever does not see the customers' contact reads it without seeing the customer's email
(BASE-F119).
Out: the conversation read for the whole team; notice `chat.conversation.read`.
If it fails: the reason inside the window; the list stays available. A conversation that no longer exists (the
customer's data was erased) says "This conversation no longer exists.". A photo that cannot be downloaded says why in a
notice.
Involved: CHAT-F14, CHAT-F15, CHAT-F18, BASE-F74, BASE-F119

### CHAT-F04 Share the page: the link and the QR code
<!-- from WORKBOOK.md sha256:bbfd4067c167 -->
Status: done
Vertical: common
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Chat page**, press **Copy link**: "Link copied".
2. **QR code of the chat page** (the QR icon, beside the title) opens the window of a QR card with the card "Scan to
   write to us", the QR code and the business's name ("Chat" if the business has no name yet): **Download
   PDF** downloads it as a PDF, **Print on A4** prints it on the device's printer and **Print on the
   receipt printer** sends it to the business's receipt printer, for the counter, the table or the shop window.
3. At the foot of the window, as well, **Copy link** and the QR code as **PNG** or **SVG**, to put it wherever you like.
4. Whoever scans the QR code or opens the link reaches the chat page and writes with their email; if that email already
   has a conversation, they continue it with the link that reaches that email.
5. Through the assistant ("give me the QR code of the website chat"), the QR code shows under the answer, as PNG or
   SVG, to download; it also tells you the link.
In: the chat page's address, which does not change, and the business's name.
Out: the QR card, printed or as a PDF ("Chat page QR code.pdf"), or its image ("chat-qr-<business>.png" or ".svg",
"qr-chat-…" in Spanish). Nothing else changes in the Hub.
If it fails: if the device does not let you copy, "The link could not be copied: select it and copy it by hand." (in the
window, "The link could not be copied."); if the image does not arrive, "The QR could not be downloaded."; what
fails when printing or downloading the PDF, the window says with its reason.
Involved: CHAT-F06, CHAT-F11, BASE-F141

### CHAT-F05 Show or hide the button on the website
<!-- from WORKBOOK.md sha256:9b9f0464054c -->
Status: done
Vertical: common
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Chat button on the website**, move the switch ("Visible" or "Hidden"; hidden to begin with) and press
   **Save**.
2. On the business's published website, when visible and with the chat open, a round button with the chat icon appears
   at the bottom right, without text (with the business's name in its label and its title), which opens the chat page
   in a window over the website; the website's bar and footer carry "Chat", which opens the same window.
3. Hidden, with the chat closed or with Chat off, the website shows neither the button nor "Chat".
4. Through the assistant ("put the chat button on the website"), the card says how the button is left, and it is saved
   with your yes.
In: the published website (Website) and whether the chat is open.
Out: the setting saved; notice `chat.settings.updated`. The website shows or hides it within a minute.
If it fails: without a published website there is nowhere to show it: the switch is saved anyway and applies when it is
published.
Involved: CHAT-F20, WEBSITE-F10

### CHAT-F06 Start chatting with the email, without confirming it
<!-- from WORKBOOK.md sha256:58d2201fe476 -->
Status: done
Vertical: common
Actor: customer (without an account)
Screen: Chat page
Steps:
1. The customer opens the chat page: with the website's button, by scanning the QR code or with its link.
2. With no conversation in that browser, the empty conversation appears, "How can we help you?", with **Email** above
   the box to write in and, below, the notice of who uses their data, with the link to the privacy policy.
3. They write their email and their message (and, if they want, attach photos or files) and press **Send**: their
   message appears on the right and reaches the business at once, without confirming the email.
4. In **Chat → Conversations** a new conversation appears, open and unread, with their email, or with the name of their
   Customers record if that email is a single record's.
5. The browser remembers the conversation: on coming back to the page they see it, until somebody opens it with the
   email's link or writes with that email without the link.
6. If that email already has a conversation with the business, the message goes in it and reaches the business all the
   same, but the page neither shows it nor keeps its link: above the email it says "Message sent. We have emailed
   ana@example.com the link to continue this conversation.", with their email, and the link reaches that email.
In: the customer's email, text and files; their browser's language.
Out: the conversation with its first message and its provisional key, which the browser keeps (the email's link only
goes out in the emails); notices `chat.conversation.started` and `chat.message.received`. The bell, the sound and the
app's notice (CHAT-F14). With an email that already had a conversation, the message in it, the notice
`chat.message.received` and the email with its link, with no key for the browser, and the provisional key of the
browser that started it no longer opens it.
If it fails: an empty email says "Enter your email." and one that is not an address, "Enter a valid email address.",
under its field, with what was written kept. If the message does not go out, above the box "The message could not be
sent. What you wrote is still here: try again.", with the text and the files kept; repeating does not duplicate it, and
if you change the text or the files first, it goes out as a new message. If the invisible reCAPTCHA check does not
see a person, above the box "We could not check that you are a person. Try again.", with what was written kept; if
Google does not answer, the message goes out anyway. Too many messages in a row or the chat closed say so above the box.
Involved: CHAT-F11, CHAT-F12, CHAT-F13, CHAT-F14, CHAT-F16

### CHAT-F07 Write and send photos or files
<!-- from WORKBOOK.md sha256:ac6848bb9de9 -->
Status: done
Vertical: common
Actor: customer (without an account)
Screen: Chat page
Steps:
1. In their conversation, the customer writes and, if they want, presses **Attach** and chooses photos or files (up to
   5 and 20 MB per message): they are seen before sending and are removed one by one.
2. They press **Send** (on a computer, also Enter): the message appears on the right, with its photos in place and its
   files as a link with their name and size.
3. In **Chat → Conversations**, the conversation goes up to the top with the unread mark and, if it was closed, goes
   back to **Open**; the team can send up to 3 messages in a row again.
4. Tapping a photo or a file opens or downloads it.
In: the text and the files; their conversation's key.
Out: the message in the conversation, with its files in the business's file space; notice `chat.message.received`.
If it fails: more than 5 files or 20 MB says so when choosing them. If the business's plan has no space for more files,
above the box "This chat cannot take files right now. Send the message without them.", with what was written
kept. If the message does not go out, as when starting to chat.
Involved: CHAT-F06, CHAT-F09, CHAT-F14, CHAT-F19

### CHAT-F08 Answer from the Hub
<!-- from WORKBOOK.md sha256:7e12277c6b85 -->
Status: done
Vertical: common
Actor: owner, administrator, manager, employee
Screen: Conversations, Chat page
Steps:
1. In the conversation window, write in "Write a message…" and, if you want, press **Attach** and choose photos or files
   (up to 5 and 20 MB per message).
2. Press **Send** (on a computer, also Enter): the answer appears on the right, with your name.
3. With the chat page open, the answer appears to the customer on the left within a few seconds, with the name of
   whoever answers, and their browser rings.
4. At once it also reaches them by email, with the link to continue the conversation, unless they have unsubscribed
   from that conversation's emails.
5. What is written and not sent stays in its conversation while you are on **Conversations**: closing the window (with
   its button or with the browser's Back) or opening another conversation does not erase it, and when you come back it
   is there, with its files. Leaving **Conversations** with something half written, in whichever conversation, asks
   "Discard changes?", with **Keep editing** and **Discard changes**; on reloading or closing the tab the browser asks.
   The Hub keeps no drafts.
6. Through the assistant ("reply to Raúl in the website chat: we open at nine"), the card says who it goes to, the whole
   text and the name of the files you attached to the assistant. It goes out once you type the word it asks for and
   accept, signed with your name. If the name fits several conversations or none, it asks which one.
In: the answer's text and files.
Out: the answer in the conversation, signed with the name of whoever answers, and its files in the business's file
space; notice `chat.message.sent`. The email to the customer (CHAT-F10).
If it fails: if it does not go out, the reason above the box, with what was written and its files kept; repeating does
not duplicate it, not even after closing the window and opening it again, and if you change the text or the files first,
it goes out as a new answer. Without space in the plan for its files, "There is no space left for that file: your plan includes
…". With 3 messages in a row from the team without the customer having answered, it does not go out until the customer
writes again, and the assistant tells you so without showing the card.
Involved: CHAT-F10, CHAT-F19, CHAT-F24

### CHAT-F09 Close and reopen a conversation
<!-- from WORKBOOK.md sha256:e5655772b708 -->
Status: done
Vertical: common
Actor: owner, administrator, manager, employee
Screen: Conversations
Steps:
1. In the conversation window, press **Closed** (solved) or **Open**.
2. The list shows it at once on every screen.
3. If the customer writes again, the conversation goes back to **Open** on its own.
4. Through the assistant ("close Raúl's website chat"), the card says whose it is and how it is left; it is done once you
   type the word it asks for and accept.
In: the chosen status.
Out: notice `chat.conversation.status_changed`. The customer does not see the status and can keep writing.
If it fails: the reason inside the window; the status does not change.
Involved: CHAT-F07

### CHAT-F10 The customer gets each answer by email
<!-- from WORKBOOK.md sha256:760d1232a358 -->
Status: done
Vertical: common
Actor: system
Screen: none (it is seen in the customer's email)
Steps:
1. Someone in the team answers in a conversation.
2. At once an email reaches the customer from ERPlora's email (noreply@erplora.com), with the business's name, the
   answer (who wrote it, when and its text) and **Continue in the chat**, which opens that conversation on the chat
   page, on any device.
   While the customer has never opened their conversation's link from one of their emails, the email does not carry the
   answer: only "<business> answered you in the chat" and the link to read it in the chat. Once they open it, the
   emails carry the answer. Neither the browser that started the conversation nor writing with the email without the
   link confirms anything: anybody can write any email on the page.
3. Each answer carries its email, even if the customer has the page open; as the team sends no more than 3 messages in
   a row, at most 3 emails in a row reach them.
4. The email says that the answer is given in the chat: replying to that email reaches nobody. At the bottom it carries
   "Stop receiving these emails".
5. If the customer has unsubscribed from that conversation's emails, none goes out.
6. If someone writes without the link with the conversation's email, that email gets its link (CHAT-F11), with "Stop
   receiving these emails", at most one an hour.
In: the team's answer, or the message written without the link, whether the customer wants that conversation's
emails and whether they already opened its link.
Out: the email, in the conversation's language; the conversation does not change.
If it fails: if the email does not go out, it is tried again the next minute and then further and further apart (2, 4,
8… minutes), up to 8 tries in about two hours, without repeating what already went out; an address that takes no mail
is not tried again.
Involved: CHAT-F06, CHAT-F08, CHAT-F11, CHAT-F18

### CHAT-F11 Come back to the conversation in the same browser or with the email's link
<!-- from WORKBOOK.md sha256:d63e812a7fc3 -->
Status: done
Vertical: common
Actor: customer
Screen: Chat page
Steps:
1. The customer comes back to the chat page in the same browser: their conversation opens, with what the team answered
   meanwhile.
2. From another device, or if their browser has forgotten it, they tap **Continue in the chat** in any email with an
   answer: that conversation opens, and that browser remembers it from then on.
3. If in another browser, without the link, they write with their email, the message goes in their conversation, but
   the page does not show it: it says "Message sent. We have emailed ana@example.com the link to continue this
   conversation.", with their email, and that email gets "Your conversation with" and the business's name, with the
   link, at most one an hour. That link
   opens the whole conversation, with that message. Whoever writes with an email that is not theirs sees nothing of the
   conversation.
4. Opening the email's link confirms that email: from then on the emails of the answers carry their text,
   also if that browser already remembered the conversation. Opening it, or writing with the email without the link
   (step 3), makes the browser that started the conversation without the link stop seeing it within a few seconds,
   with what was written afterwards, and its page goes back to the start with "The link to continue this conversation
   is in your email.". If it is the same browser that opens the link, it stays in the conversation without noticing
   anything.
5. The link is always the same for that email, also if its conversation was erased and they write again: then it opens
   the new one.
In: the key the browser keeps or the link's; or their email without the link.
Out: the conversation, to read and keep writing; with their email without the link, the message in it and the email
with the link. With the link or with the email without it, the provisional key of the browser that started it no longer
opens it.
If it fails: a link that no longer opens anything (the customer's data was erased) says "This link no longer opens any
conversation. You can start another.", with what is needed to start another, also in the browser that already followed
that conversation, which forgets it; one that had another still remembers it. If the conversation cannot be loaded,
the reason with **Retry**, and writing can go on.
Involved: CHAT-F06, CHAT-F10, CHAT-F17, CHAT-F23

### CHAT-F12 Too many messages in a row
<!-- from WORKBOOK.md sha256:840ac57adfb1 -->
Status: done
Vertical: common
Actor: customer
Screen: Chat page
Steps:
1. From one connection many messages are sent in a row, or many conversations are started in an hour.
2. The next one does not go out: above the box, "You have sent many messages in a row. Wait a few minutes and try
   again.", with what was written and its files kept.
3. If the business receives in an hour many more messages than usual, from any customer, above the box the business's
   name shows with "… is receiving many messages right now. Try again in a few minutes.".
4. After a few minutes, the same message goes out with **Send**.
In: the customer's connection (a fingerprint of its network address, never the address) and the business's messages.
Out: nothing enters the conversation while the limit lasts.
If it fails: —
Involved: CHAT-F06, CHAT-F07

### CHAT-F13 The chat closed to customers
<!-- from WORKBOOK.md sha256:9105d17999d5 -->
Status: done
Vertical: common
Actor: customer; owner, administrator
Screen: Chat page, Settings
Steps:
1. With the chat closed in its settings, the chat page shows the business's logo and name and that its chat is not
   available, with **Go to the website** if the website is published; it shows no conversations and does not let
   anyone write.
2. The website stops showing the chat's button.
3. The team keeps seeing and answering the conversations there already were; their answers reach the customer by email.
4. The "Stop getting these emails" link of those emails keeps working: under the closed chat's notice, the page asks and
   unsubscribes as with the chat open, without showing the conversation.
5. On opening it again, the page lets people write again and the button comes back to the website.
In: the chat page's switch.
Out: the closed page. With the app turned off in **Apps**, the page does not exist, like the other public pages of
an app that is off.
If it fails: a message that was going out while it closed is not stored, and the page goes on to say that the chat is
not available. An unsubscribe link that no longer opens anything says so under the notice; if its conversation cannot
be read, the reason with **Retry**.
Involved: CHAT-F01, CHAT-F05, CHAT-F10, CHAT-F18

### CHAT-F14 Finding out: the bell, the sound and the app's notice
<!-- from WORKBOOK.md sha256:84af66a729ca -->
Status: done
Vertical: common
Actor: owner, administrator, manager, employee
Screen: Conversations
Steps:
1. When a customer's message arrives, the Hub's bell counts the conversations with something unread ("2 unread chat
   conversations") and a card with the notice arrives; its **Read the conversations** button, on the card and on the
   bell, opens the top bar's chat window over the screen you are on.
2. Every open Hub rings with the chime of the Kitchen screen. The browser only lets a page ring once someone has touched
   it since it was opened: until that first touch or key, the sound waits.
3. In the installed ERPlora app, on the computer and on Android, a system notice shows while it is open, with who wrote
   and what they wrote; tapping it opens that conversation in the same window, over the screen you are on.
4. As soon as someone opens the conversation, the bell goes down on every screen. On closing the window you stay on the
   screen you were on, with what you had half done: at the till, the check and its total are still there.
5. Through the assistant ("do I have messages in the website chat?"), the answer says how many conversations are unread,
   whose they are and the last thing they wrote.
In: the customers' messages.
Out: the bell's counter and the device's notices; nothing changes.
If it fails: without a connection, the bell and the notices catch up on coming back; a sound missed meanwhile is not
repeated.
Involved: CHAT-F03, CHAT-F06, CHAT-F07, CHAT-F21, the top bar's bell, the installed app's notices

### CHAT-F15 The email to the team if nobody reads within 5 minutes
<!-- from WORKBOOK.md sha256:5cfd17c1ff60 -->
Status: done
Vertical: common
Actor: system
Screen: none (it is seen in the email of each person in the team)
Steps:
1. A customer's message has gone 5 minutes without anyone in the team opening its conversation.
2. Each person with Chat's permission who has an email gets one from ERPlora's email (noreply@erplora.com), with who
   wrote, what they wrote and the link to the conversation in the Hub.
3. One goes out per conversation and person, and it is not repeated until someone opens it and another unread message
   arrives.
4. If someone opens the conversation before the 5 minutes, it does not go out.
In: the unread messages and the team with Chat's permission.
Out: the email, in each person's language; the conversation does not change. Whoever does not see the customers'
contact gets the email without the customer's (BASE-F119).
If it fails: if the email does not go out, it is tried again the next minute; it is not repeated to whoever already got
it.
Involved: CHAT-F03, CHAT-F14, BASE-F119

### CHAT-F16 Link the conversation to the record by the email
<!-- from WORKBOOK.md sha256:6bfa1fdc15e3 -->
Status: done
Vertical: common
Actor: system
Screen: none (it is seen in Conversations)
Steps:
1. On starting a conversation, it is linked to the Customers record with the email the customer gave, case
   insensitively, if there is a single live record with that email: the list names it by the record and the window
   links to it.
2. If there is no record with that email, or there are several, the conversation stays without a record and none is
   created.
3. A record created, corrected or recovered later is linked to the conversations of its email that have no record.
4. On merging two records of the same customer, their conversations go to the one that stays; on deleting a record, its
   conversations stay without a record and another live record with that email can claim them.
In: each conversation's email and the Customers records, with their notices.
Out: the conversation linked to its record, or without one; notice `chat.conversation.customer_linked`.
If it fails: the Customers notice is tried again; repeating it changes nothing.
Involved: CUSTOMER-F01, CUSTOMER-F04, CUSTOMER-F07, CUSTOMER-F13, CUSTOMER-F33

### CHAT-F17 Erasing a customer's data erases their conversations
<!-- from WORKBOOK.md sha256:8477caca2e5b -->
Status: done
Vertical: common
Actor: system
Screen: none (it is erased from the record, in Customers)
Steps:
1. In Customers, the personal data of a record is erased.
2. All the chat conversations linked to that record are erased, with their messages and their files, and leave the
   list. If their email was blocked, the block is removed too.
3. If the customer writes again, a new conversation starts, which the same link of their emails opens.
In: the notice `customer.customer.erased`.
Out: the conversations, their messages and their files, erased; notice `chat.conversation.erased` for each one.
If it fails: the notice is tried again; repeating it changes nothing.
Involved: CUSTOMER-F16

### CHAT-F18 Unsubscribe from the emails and ask for them again
<!-- from WORKBOOK.md sha256:b518d5c4030b -->
Status: done
Vertical: common
Actor: customer
Screen: Chat page
Steps:
1. In an email with an answer, the customer taps "Stop getting these emails": the chat page opens with their
   conversation and the question "Stop getting emails from this conversation?".
2. They press **Stop getting them**: under the conversation, "You get no emails from this conversation.", with **Get
   them again**. From then on no email of that conversation reaches them, and the conversation keeps working on the
   page.
3. Opening the link does not unsubscribe on its own: if they press **Cancel** or close the page, everything stays as it
   was.
4. Unsubscribing, or asking for them again, only works with the link of an email: the browser that started the
   conversation without the link neither sees nor can change whether they go out, so nobody who writes with somebody
   else's email keeps the link and the answers from reaching that email.
5. In the Hub, the conversation says "Gets no emails from this conversation" under their email.
6. To ask for them again, they press **Get them again**: the email of the next answer reaches them, not those of the
   meantime.
7. With the chat closed the link works the same: the page says the chat is not available, does not show the
   conversation and, below, asks and unsubscribes.
In: the key of the link of the conversation's emails and what the customer chooses.
Out: the conversation with its emails or without them; with the unsubscribe on, the email with its link does not go out
either (CHAT-F11).
If it fails: if it cannot be saved, the reason above the question or the status, without changing anything, and it can
be repeated. A link that no longer opens anything, as when coming back to the conversation.
Involved: CHAT-F03, CHAT-F10, CHAT-F11, CHAT-F13

### CHAT-F19 At most 3 messages in a row from the business
<!-- from WORKBOOK.md sha256:4aa518360274 -->
Status: done
Vertical: common
Actor: owner, administrator, manager, employee
Screen: Conversations
Steps:
1. In the conversation window, above the box to write in, it shows how many messages the team can still send until the
   customer answers: 3 after each message from the customer, and one fewer with each answer, whoever sends it.
2. With 3 messages in a row from the team, above the box: "The team has sent 3 messages in a row. You can write again
   when the customer answers.", and **Send** cannot be pressed.
3. When the customer writes again, the count starts from zero and the team can answer again.
In: the conversation's messages.
Out: nothing changes while none is left: the fourth message is neither stored nor sends an email.
If it fails: if another person of the team sends the third one while you are writing, yours does not go out: above the
box, the reason, with what was written and its files kept.
Involved: CHAT-F07, CHAT-F08, CHAT-F10

### CHAT-F20 Open the chat in a window from the website
<!-- from WORKBOOK.md sha256:d5b6c1f32302 -->
Status: done
Vertical: common
Actor: customer (without an account)
Screen: Chat page
Steps:
1. On the business's published website, on its address at erplora.com, with the chat's button visible and the chat
   open, the visitor taps the round chat button at the bottom right, or "Chat" in the bar or in the footer.
2. The chat opens in a window over the website, without leaving it: a single card, the same chat page, with the
   website's colours, letters and rounded corners and without its bar or its footer; in its header, in one row, the
   website's name, "Chat" and the close button, without the arrow back to the website. On a phone, the window fills the
   screen.
3. They write and follow the conversation as on the chat page; on closing the window, with its button, with **Esc**
   or with the browser's Back, they stay on the website, at the same place on the page and with the keyboard on the button that opened it, and on
   opening it again, their conversation is still there.
4. The chat loads when the pointer comes near the button or "Chat", when they are touched or reached with the keyboard,
   so that it is ready when the window opens; a visit that does not come near does not load it.
5. On the business's own domain there is no window: the button and "Chat" lead to the chat page, on the business's
   address at erplora.com, with the website's look, whose arrow goes back to the
   website on its own domain.
In: the published website, the button visible and the chat open.
Out: the same as on the chat page.
If it fails: inside the window, the same notices as on the chat page; if the chat page is slow or does not answer, the
window carries its own close button and **Esc** closes it; with the button hidden or the chat closed, the website
carries neither the button nor "Chat".
Involved: CHAT-F05, CHAT-F06, CHAT-F24, WEBSITE-F10

### CHAT-F21 Open the chat from the Hub's top bar
<!-- from WORKBOOK.md sha256:d0246c24e966 -->
Status: done
Vertical: common
Actor: owner, administrator, manager, employee
Screen: Conversations (from the top bar's button, the bell or the app's notice, on any screen)
Steps:
1. With Chat on, on any screen of the Hub, tap the chat's button on the top bar, only with its icon; on a narrow screen
   it is in the bar's "⋮" menu, as **Chat**. The bell and the app's notice open the same window.
2. A window opens with the conversations, the one with the latest message on top with its unread mark.
3. Tap one: its thread, with its files and **Open / Closed**; answer as on Chat's screen, and **Back** goes back to the
   list. What is written and not sent stays in its conversation while the Hub is open: **Back**, closing the window or
   going to another screen does not erase it, and on reloading or closing the tab with something half written the
   browser asks.
4. On closing the window, or with the browser's Back, you stay on the screen you were on, with what you had half done
   (the till's check included).
In: Chat's permission.
Out: the same as on Chat's screen: opening a conversation marks it as read and answering sends the answer.
If it fails: if the conversations do not load, the reason with **Retry** inside the window; a message that does not go
out, the reason above the box, with what was written kept. Without Chat's permission or with the app off, the button
does not show.
Involved: CHAT-F02, CHAT-F03, CHAT-F08, CHAT-F09

### CHAT-F22 Block and unblock a visitor
<!-- from WORKBOOK.md sha256:273e23b65f7d -->
Status: done
Vertical: common
Actor: owner, administrator, manager, employee
Screen: Conversations
Steps:
1. In the conversation window, open the "⋮" menu, press **Block** and confirm it in "Block this visitor?": "Blocked"
   shows beside their email and in their row of the list.
2. From then on, neither that conversation nor anyone who gives that email, with capitals or without them, can write:
   on the chat page, **Send** cannot be pressed and above the box it says "You cannot write in this chat.", with what was
   written kept; whoever writes with that email from another browser sees it under the email field.
3. The conversation stays in the list, with what was written, and the team can go on answering it.
4. To unblock them, open the "⋮" menu of the same conversation and press **Unblock**: they can write again.
5. Erasing the customer's data in Customers also removes their block.
6. Through the assistant ("block Raúl in the website chat", "unblock Raúl in the website chat"), the card says whose
   conversation it is; it is done once you type the word it asks for and accept.
In: the conversation and its email.
Out: the email blocked, with who blocked it and when, or unblocked; notice `chat.conversation.blocked` or
`chat.conversation.unblocked`. Blocking it again changes nothing.
If it fails: the reason inside the window; nothing changes.
Involved: CHAT-F06, CHAT-F07, CHAT-F17

### CHAT-F23 Conversations are erased 365 days after their last message
<!-- from WORKBOOK.md sha256:d460ca243afa -->
Status: done
Vertical: common
Actor: system
Screen: none (it is seen in Conversations)
Steps:
1. Once a day, the conversations whose last message turned 365 days old are erased, with their messages and their
   files, without sending the transcript to anyone. If their email was blocked, the block is lifted too.
2. They leave the list, and the link of their emails no longer opens anything until that email writes again.
3. If the customer writes again, a new conversation starts.
In: the date of each conversation's last message.
Out: the conversations, their messages and their files, erased; notice `chat.conversation.erased` for each one.
If it fails: what could not be erased is erased on the next run.
Involved: CHAT-F11, CHAT-F22

### CHAT-F24 The customer hears each answer with the chat open
<!-- from WORKBOOK.md sha256:e7fd134022fb -->
Status: done
Vertical: common
Actor: customer (without an account)
Screen: Chat page
Steps:
1. With the chat page open, or the website's chat window, each new answer of the team rings once, with the chime of
   the Kitchen screen, also with the tab in the background.
2. Their own messages do not ring, nor what was already there on opening the conversation or coming back to it, nor
   those **See earlier messages** brings.
3. With the website's chat window closed nothing rings, and what arrived meanwhile does not ring on opening it.
4. The browser only lets a page sound once the person has touched it since it opened: until that first touch or key,
   the sound waits. On the website, the tap that opens the window is enough.
In: the team's answers.
Out: the sound; nothing changes.
If it fails: after a connection cut, what arrived meanwhile rings only once on coming back. In a browser without sound
nothing rings, without any notice.
Involved: CHAT-F08, CHAT-F14, CHAT-F20

## Services: what comes in and what goes out
<!-- from WORKBOOK.md sha256:3491c6961f6f -->

The assistant does the same as the team on its screens, with the permissions of whoever asks. A conversation is said by
the name of the customer's record or by their email, whole or in part: if it fits several, it says which ones and asks.
The chat page calls its own operations through the Hub's public door, without a session, and only those; none of them is
the assistant's.

The customer's email only goes to whoever sees the customers' contact (BASE-F119): anyone else gets it empty, the list
names a conversation without a record by the masked email ("a•••@gmail.com") and the search only looks at the records'
names. The assistant hears the same as whoever asks sees on screen, and its cards name the conversation as the list does.

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:ebbed64944a0 -->

| Operation | What it returns | Flows |
|---|---|---|
| `chat.settings.get` | Whether the chat is open to customers, its page's address and whether the website shows the button | F01, F04, F05 |
| `chat.page.cards` | The QR card of the chat page, "Scan to write to us" with the business's name and its address, which the common QR window shows, downloads as a PDF and sends to the receipt printer | BASE-F141 |
| `chat.page.qr` | The chat page's QR code as an image, PNG or SVG | F04 |
| `chat.conversation.list` | The conversations, the one with the latest message on top, with search by email or the record's name and filters by status and unread, and whether the customer of each one is blocked | F02, F21, F22 |
| `chat.conversation.get` | One conversation: the customer, their email, the linked record, the status, whether it has anything unread, whether the customer gets the emails, whether they are blocked and how many messages the team has left until the customer answers | F03, F09, F18, F19, F21, F22 |
| `chat.message.check` | Whether the answer can be sent: that its conversation exists and that the team has not already sent 3 in a row. The assistant's card uses it before it shows; it has no route | F08, F19 |
| `chat.message.list` | A conversation's messages by pages, from the newest backwards, with who wrote them and their files | F03, F08, F21 |
| `chat.attachment.get` | A message's file, to open or download it | F03 |
| `chat.conversation.count_unread` | How many conversations have something unread: the bell counts it | F14 |
| `chat.conversation.notices` | The conversations with something unread, from the newest to the oldest, with who wrote, what they last wrote and when: the device's notice and the sound | F14 |
| `chat.public.page` | For the page and for the website: the business's name and logo, whether it is open, whether the website shows the button, the privacy policy's link and the published website's address | F05, F06, F13, F20 |
| `chat.public.messages` | The messages of a key's conversation, by pages, with their files, whether the customer gets its emails and whether the business blocked it | F07, F08, F11, F13, F18, F20, F22, F24 |
| `chat.public.attachment` | A file of a key's conversation | F07, F08 |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:716793a1d091 -->

| Operation | What it does | Flows |
|---|---|---|
| `chat.settings.update` | Opens or closes the chat to customers and decides whether the website shows the button | F01, F05, F13 |
| `chat.message.send` | Stores an answer of the team with its text and its files, signed with the name of whoever answers, and once stored sends its email to the customer if they want it; refuses the fourth in a row without the customer having answered; asks for one key per message, and repeating does not duplicate it; refuses the same key with another text or other files | F08, F10, F19, F21 |
| `chat.conversation.read` | Marks the conversation as read for the whole team and keeps the waiting email to the team from going out | F03, F21 |
| `chat.conversation.set_status` | Open or closed | F09, F21 |
| `chat.conversation.block` | Blocks the conversation's email, with who and when: neither its conversations nor anyone who gives it writes again; repeating changes nothing | F22 |
| `chat.conversation.unblock` | Unblocks the conversation's email; repeating changes nothing | F22 |
| `chat.public.send` | Stores a customer's message with its files; the first one of an email starts its conversation, links it to that email's record and gives the key the page keeps; one without a key with an email that already has a conversation goes in it without giving anything of it and sends that email its link, at most one an hour; a new one reopens the closed conversation and gives the team 3 messages again; asks for one key per message, and repeating does not duplicate it; refuses the same key with another text or other files; refuses the one of a blocked conversation and the one that gives a blocked email | F06, F07, F11, F12, F16, F19, F20, F22 |
| `chat.public.confirm` | With the key of an email's link, confirms that email: the provisional key of the browser that started the conversation no longer opens it and the emails of the answers carry their text; repeating it changes nothing; with the provisional key it changes nothing | F10, F11 |
| `chat.public.set_emails` | With the key of the emails' link, never with the provisional key, stores whether the customer wants its answers' emails or not, also with the chat closed | F13, F18 |

From the system (no public route):

| Operation | Who calls it | Flows |
|---|---|---|
| `chat.reply_email.claim`, `chat.reply_email.record` | the email of each answer to the customer, and the one with their conversation's link: takes it with its lease and notes how it ended | F10, F11 |
| `chat.reply_email.next_due` | the scheduler: when the email of an answer that did not go out has to be tried again | F10 |
| `chat.reply_email.run` | the scheduled task that tries again the emails to the customer that did not go out | F10, F11 |
| `chat.team_alert.next_due` | the scheduler: when the next email to the team is due | F15 |
| `chat.team_alert.run` | the scheduled task of every minute that sends the emails to the team | F15 |
| `chat.team_alert.claim`, `chat.team_alert.record` | each email to the team: takes it and notes whom it went out to | F15 |
| `chat.conversation.claim_for_customer`, `chat.conversation.release_customer` | the reactions to Customers | F16 |
| `chat.conversation.move_customer` | the reactions to Customers | F16 |
| `chat.conversation.erase_for_customer` | the reactions to Customers | F17 |
| `chat.conversation.next_expiry` | the scheduler: when the oldest conversation turns 365 days since its last message | F23 |
| `chat.conversation.expire` | the scheduled task of every day that erases the conversations whose last message turned 365 days old | F23 |

### What it announces
<!-- from WORKBOOK.md sha256:339212a3a40d -->

`chat.settings.updated`, `chat.conversation.started`, `chat.message.received`, `chat.message.sent`,
`chat.conversation.read`, `chat.conversation.status_changed`, `chat.conversation.customer_linked`,
`chat.conversation.emails_changed` (with `emails`, whether the customer wants the emails), `chat.conversation.erased`,
`chat.conversation.blocked` and `chat.conversation.unblocked`. They carry identifiers, never an email, a name or a text of the customer.

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:c2f11545ca83 -->

- **Customers** (required): `customer.customer.created`, `customer.customer.updated` and `customer.customer.restored`
  link the conversations without a record of that email (F16); `customer.customer.merged` moves them to the record that
  stays (F16); `customer.customer.deleted` leaves them without a record and another live record of the email claims
  them (F16); `customer.customer.erased` erases them with their messages and their files (F17). It reads the records by
  their email and never creates one.
- **Website**, only if it is active: it reads `chat.public.page` to know whether it shows the button (F05), which leads
  to the chat page. Chat does not need it.

### Who uses it
<!-- from WORKBOOK.md sha256:90735580ff69 -->

- **Automations**: its notices can start an automation (FLOW-F21). Answering a customer, closing or reopening a
  conversation and blocking or unblocking a visitor are not steps of an automation: a person does them.

### Who can do what
<!-- from WORKBOOK.md sha256:19a5db1a4fb2 -->

| Permission | Owner | Administrator | Manager | Employee |
|---|---|---|---|---|
| `chat.reply` (see the conversations, open their files, answer them, close and reopen them, and block and unblock a visitor) | yes | yes | yes | yes |
| `chat.manage` (Settings: opening or closing the chat, the link and the QR code, the website's button) | yes | yes | no | no |
| `chat.public` (the chat page, without a session) | yes | yes | no | no |

The system's operations ask for `chat.receive`, which no role has.
