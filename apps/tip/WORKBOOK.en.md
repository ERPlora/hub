## What it is for and who it is for
<!-- from WORKBOOK.md sha256:8e72563b210e -->

Tips keeps the tip the customer leaves when paying, by card or in cash, and whose it is. It is chosen in the Sales
Charge sheet with one tap: a suggestion, another amount or "Keep the change". A cash tip goes into the cash register
and is paid later to whoever it belongs to; in the restaurant, tips can go into a pool shared among the team. A tip is
not a sale: it carries no VAT and does not change the ticket.

### In detail
<!-- from WORKBOOK.md sha256:816054ba4b06 -->

Tips keeps **the tip the customer leaves when paying**, by card or in cash, and **whose it is**.
A tip is not a sale: it carries no VAT, does not change the ticket and does not reach the AEAT. It is recorded in
the Sales charge itself, with one tap (a suggested percentage, another amount or "keep the change"), goes into the
cash register if it is in cash and is paid later to whoever it belongs to. It serves both businesses:

- In the **restaurant**, the tip belongs to the waiter who serves the table or, if the business decides so, goes
  into a pool shared among the floor, the bar and the kitchen by clocked hours or by points.
- In the **hair salon**, the tip belongs to the professional who served the client.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:6316ece66258 -->

- The **employee** who charges: records the tip when charging or afterwards on the ticket, and sees their own.
- The **manager**: also adjusts or voids a tip, defines the distribution, approves it and pays out the
  tips, and sees the report of the whole team.
- The **owner** and the **administrator**: everything, plus the settings.

### What it does not do
<!-- from WORKBOOK.md sha256:090e33dbe7cd -->

Tips does not charge (that is Sales), does not balance the cash register (that is Cash register: Tips records
in it what comes in and goes out) and does not do payroll.

## Reference adopted
<!-- from WORKBOOK.md sha256:2254761acdba -->

ERPlora does not invent flows: it adopts the ones the market has already proven (consulted on 2026-11-14).

- **The tip is recorded at the charge, with suggestions and another amount.** Square (in Spain) offers three
  suggestions, "custom amount" and "no tip", in fixed amounts for small bills and in percentages
  for large ones ([Square — settle payments and manage tips](https://squareup.com/help/es/es/article/8375-settle-payments-and-manage-tips));
  Shopify POS, up to three suggestions and a free amount ([Shopify — tips at the POS](https://help.shopify.com/manual/sell-in-person/transactions/tips));
  Odoo, the "Tip" button of the payment screen ([Odoo — tips](https://www.odoo.com/documentation/17.0/applications/sales/point_of_sale/restaurant/tips.html));
  Lightspeed, "Add tip" at payment ([Lightspeed K-Series — tips](https://k-series-support.lightspeedhq.com/hc/articles/4415116773403)).
- **Suggestions by payment method**: Revo XEF asks for a tip depending on the payment method and, since its version
  5.0, suggests tips per method ([Revo — payment methods](https://support.revo.works/es/articles/66),
  [Revo XEF 5.0](https://support.revoxef.works/es/articles/1096)); Ágora lets you set the suggested tip
  when charging by card ([Ágora Payments](https://www.agorapos.com/agora-payments/)).
- **The change, as a tip, if the employee confirms it**: Revo "turns the change into a tip" (also "with
  confirmation"), SumUp offers "Use for tip" when what was paid exceeds the bill
  ([SumUp — tips management](https://help.sumup.com/en-GB/pos/articles/75000112645-tips-management)) and
  Lightspeed works out the tip from what was tendered.
- **The tip belongs to whoever serves or charges**: Square attributes it to whoever processes the payment and, by
  default, "each employee keeps the ones they receive"
  ([Square — tip out team members](https://squareup.com/help/es/es/article/8141-tip-out-team-members-with-square-for-restaurants));
  Toast, to whoever holds the check ([Toast — how Toast handles tips](https://support.toasttab.com/en/article/How-Toast-Handles-and-Distributes-Tips));
  SumUp and Lightspeed, to whoever charges. The pool and the distribution among roles are **optional** (Square and
  Toast turn them on by hand; Toast with its Tips Manager).
- **The cash tip that does not go through the POS is declared when closing the shift**, with a warning if it is low,
  as in Toast ([Toast — declaring cash tips](https://support.toasttab.com/en/article/Declaring-Cash-Tips)).
- **The cash register counts the tip apart**: SumUp puts it in the X and the Z report; Square gives, in the shift
  report, the card tips and the cash owed to the staff
  ([Square — shift report](https://squareup.com/help/es/es/article/8140-run-shift-report-with-square-for-restaurants)).
  And paying out in cash the tips charged by card is recorded as a cash out, or the drawer looks short: it is
  the repeated complaint in the Square forums
  ([Square community — tips and the till](https://community.squareup.com/t5/Archived-Discussions-Read-Only/How-do-I-track-cash-in-my-till-and-pay-out-and-account-for-tips/td-p/2511/page/3))
  and in the Toast ones ([Toast community — deposits and end-of-night tips](https://community.toasttab.com/t5/back-office-team/server-bartender-tip-logs-and-end-of-night-deposits/m-p/3863)).
- **In Spain people leave little**: 63 % of those who tip leave less than 5 % of the bill, 35 % between 5 and
  10 % and only 2 % more (TheFork Lab, in
  [Finantres](https://finantresnoticias.com/negocios-y-autonomos/propina-se-enfria-en-restaurantes-dato-deben-mirar-pequenos-negocios/)).
  Hence the default suggestions: 3 %, 5 % and 10 %.
- **A voluntary tip carries no VAT** (see "Why the tip is not on the ticket" in "For whoever
  maintains it"): [Garrigues — how tips are taxed](https://www.garrigues.com/es_ES/noticia/como-tributan-las-propinas)
  and Ágora's blog ([should we declare tips?](https://www.agorapos.com/blog/debemos-declarar-las-propinas/)).

## Before you start
<!-- from WORKBOOK.md sha256:6c27eae2ad7f -->

- **Sales & POS**, **Cash register** and **Staff** are turned on with Tips: the tip goes with its sale, the cash one
  goes into the cash register and it belongs to a person of the team.
- **Time clock**: declaring the shift's tips and sharing them out come from the clocked working days (TIP-F07 to
  TIP-F10); turn it on if the business shares out its tips.
- **Settings**: by default, tips are **off** (as in Square, SumUp, Revo or Odoo). They are turned on in
  **Tips → Settings** (TIP-F01).
- **Who serves**: the tip belongs to the person of the check's "Served by" chip (SALE-F16); with "Me", to whoever
  charges. For it to count for someone, that person has to have a record in Staff.
- **Currency**: the business's, with its decimals; a percentage is rounded to the smallest unit of the currency
  (the cent in euros, the whole yen in Japan), half up.

Initial setup, step by step:

1. As administrator, open **Tips → Settings**, turn on "Ask for a tip when charging" and review the
   suggestions of each payment method (TIP-F01).
2. If the business shares out the tips, define the distribution in **Tips → Tip pooling** (TIP-F08, TIP-F09) and
   look at its preview (TIP-F10). Without a distribution, each tip belongs to whoever served.
3. Make a test charge with a card tip and another one in cash, and check the tip lines in **Cash register**
   (CASH_REGISTER-F18) and, in **Tips**, that they carry the name of whoever served.

## Screens
<!-- from WORKBOOK.md sha256:24aa4c2f760b -->

Tips opens from the **Tips** menu. Whoever manages has **Tips**, **Tip pooling**, **Report**, **Settings** and
also **My tips**; whoever cannot manage sees only **My tips**.

### Tips
<!-- from WORKBOOK.md sha256:04ba55f04713 -->
The list of the tips recorded, from the newest to the oldest, with their sale, who they go to, the payment method, the
amount and their status. Choose the period, search by sale or person, filter, and sort by date, person, amount
or status. With **+** you record one that was not
set when charging or one of the pool with no ticket; on each row you adjust it or void it, with its reason, as long as
it has not gone into an approved distribution.

#### Detail
<!-- from WORKBOOK.md sha256:75ace0c10b1a -->
Title "Tips", period ("Today", "7 days", "30 days"), table (Date, Sale, For, Payment method, Amount,
Status) with the search "Search sale or person…", filters (person, payment method, status), 50 per page; on a
phone the date and the amount show, and the rest shows when the row opens. **+** "Record tip" and, per row, "Adjust" and "Void" (only on an active tip that
has not gone into an approved distribution, TIP-F11). Empty: "There are no tips yet."; loading: "Loading tips…". The period goes in the address, like the search
and the filters: on reloading, going back or opening the link it stays the same.

### Tip pooling
<!-- from WORKBOOK.md sha256:8ee226ff23e3 -->
This is where you decide how tips are shared when they do not belong only to whoever served. In "Rules" you create
the pool, with the roles that join it and their points, and the tip-outs to another role, such as a percentage of the
waiter's sales for the kitchen. In "Preview" you choose a day and see what each person contributes, receives and is
left with; when it adds up, you approve it to fix it, and if something needs correcting, you reopen it.

#### Detail
<!-- from WORKBOOK.md sha256:6ba4f9bb8b2c -->
At the top, "Rules" and "Preview". The one chosen and the day of the preview go in the address: on reloading, going
back or opening the link they stay the same.

- **Rules** (TIP-F08, TIP-F09): one row per rule with its name, how it is shared ("By clocked
  hours" or "In equal parts"), the roles of the pool with their points ("Waiter 1 · Kitchen 0.5") and the tip-outs to
  another role ("Waiter → Kitchen: 2% of sales"). **+** "New rule" and, per rule, "Edit" and "Delete" (it asks first).
  The rule's window has "Name", "How it is shared", "Roles of the pool" (each with its role and its points, and "Add
  role") and "Tip-outs to another role" (the role that gives, the one that receives, the % and whether it is of their
  sales without VAT or of their tips, and "Add a tip-out to another role"); what the server refuses shows inside the
  window, next to its field. Without rules: "No distribution: each tip belongs to whoever served."; loading: "Loading
  the rules…".
- **Preview** (TIP-F10): the day (today by default); at the top, the day's figures, "Tips", "Declared" and
  "Unassigned"; below, one line per person with their role, their clocked hours, their tips, what they declared, what
  they contribute, what they receive and what they are left with (on a phone, the person, their tips and what they are
  left with; the rest, when the row opens). Without rules, above it, "No
  distribution: each tip belongs to whoever served.". A day without tips is not an error: "That day has no tips." shows
  as the empty state (the query answers it with the code `tip.day_without_tips`); loading: "Loading the preview…".
  Above the table, the day's state (TIP-F11). Not approved, "Not approved: each person's share still follows the tips
  and the rules." with "Approve", which asks first. Approved, the table and the figures are what was fixed when
  approving, not the preview, and the strip says "Approved on <date and time> by <who>." with "Reopen". What the server
  would refuse is not offered: with some working day of the day not closed or pending review, instead of "Approve" it
  says "Some working days of that day are not closed or are pending review: correct them in Time clock before
  approving."; on a day with tips already paid out (not approved, up to the last payout made without rules; approved,
  with a payout to someone of that day after approving it), "That day already has tips paid out.", with neither
  "Approve" nor "Reopen". Without rules, without tips or with Time clock off there is no day state: the notices above
  say so. What the server refuses on pressing shows in the same strip.

### Report
<!-- from WORKBOOK.md sha256:df64dd0d89da -->
The tips of a period, by person or by clocked shift, with what was taken by card, in cash and in other ways. In "To
pay" you see what is owed to each person and pay it with "Pay", in cash from the cash register or another way.
"Export" downloads what is shown as CSV.

#### Detail
<!-- from WORKBOOK.md sha256:4c2d8b299126 -->
The period ("Today", "7 days", "30 days") and the view, "By person", "By shift" or "To pay" (TIP-F13), which go in
the address: on reloading, going back or opening the link they stay the same. At the top,
the period's figures: "Total", "By card", "In cash" and "Other ways", with how many tips they are. Below, one line per
person (or per clocked working day) with "Tips", "By card", "In cash", "Other ways" and "Total" (on a phone, the
person, their tips and the total; the rest, when the row opens), and "Export", which downloads what is shown as CSV. "To pay" does not go by period: at the top, "Pending
payout", what is owed to the team as of today, and below one line per person with "Paid" and "Pending" and, if
something is left to pay them, "Pay" (TIP-F12). Empty: "No tips in this period." (in "To pay", "No tips to pay.");
loading: "Loading the report…".

### My tips
<!-- from WORKBOOK.md sha256:e90fefb3ff4a -->
Your tips of today and of the week, by card, in cash and in other ways, and what the business has already paid you
and what it still owes you. With **+** you record the tip of a sale that was not entered when charging, and with
"Declare shift tips", the cash ones you were handed during the shift.

#### Detail
<!-- from WORKBOOK.md sha256:b568abe18f2e -->
The person's own, today's and this week's (TIP-F14): for each, "Total", "By card", "In cash" and "Other ways". Below,
"Payouts": "Paid" and "Pending", what the business has already paid them and what it still owes them (TIP-F12). In the
bar, **+** "Record tip", only of a sale (TIP-F03, TIP-F04), and "Declare shift tips", with its icon and its text
(TIP-F07); on a phone they go in the bar's «⋮», each as a row with its icon and its name.
Empty: "You have no tips this week yet.".

### Settings
<!-- from WORKBOOK.md sha256:fd02fb421c4b -->
This is where you decide whether the Charge sheet asks for a tip and what it suggests. Each payment method the POS
offers has three suggestions, and each one is a percentage of the check's total before discounts or a fixed amount; by
default, 3 %, 5 % and 10 %. You also choose which one comes marked when the charge opens and whether another amount can be
typed.

#### Detail
<!-- from WORKBOOK.md sha256:6e2c0d1aa2bb -->
"Ask for a tip when charging" and, for each payment method the POS offers, its three suggestions (each one in "%" or as
an amount), which one comes marked, "Allow other amount" and "Save".

#### The "Tip" step in the Sales Charge
<!-- from WORKBOOK.md sha256:f10d410d84cf -->
What the Sales **Charge** sheet (SALE-F39) paints with these settings, only with tips turned on: the "Tip" row with the
three suggestions of the chosen payment method ("3 %", "5 %", "10 %", each with its amount below), "Other amount" and
"No tip"; the one marked by default is "No tip". Below, "For <name>": whoever serves the check, who the tip goes to, or
"Unassigned" if they have no record in Staff. In cash, the "Keep the change" button, which can be pressed when what is
tendered exceeds the total. With a tip set, "+ <tip> tip" shows below the big amount. When splitting the payment, the
row is that of the payment being taken, and each payment taken says its own.

## States of each screen
<!-- from WORKBOOK.md sha256:ea1939d01fd8 -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" (or its screen's text) while the first result arrives. |
| Empty | Its screen's text, with **+** if they can record. |
| Error | The notice with "Retry"; the refusal of an action shows inside its window, next to its field. |
| Reconnecting | What is drawn stays; a strip warns "Reconnecting…" until the connection is back. |
| App inactive | "This app is not available in this business" (BASE-F26); the **Charge** sheet does not paint the step. |
| No permission | What they cannot do does not show; if they get there another way, "You do not have permission". |

## Flows
<!-- from WORKBOOK.md sha256:cb139cc65353 -->

| ID | Flow | Vertical | Status |
|---|---|---|---|
| TIP-F01 | Set up tips | common | done |
| TIP-F02 | Suggest the tip when charging | common | done |
| TIP-F03 | Record a card tip | common | done |
| TIP-F04 | Record a cash tip | common | done |
| TIP-F05 | Put a tip with no ticket into the pool | restaurant | done |
| TIP-F06 | Adjust or void a tip | common | done |
| TIP-F07 | Declare the shift's cash tips | restaurant | done |
| TIP-F08 | Define the distribution | restaurant | done |
| TIP-F09 | Share with another role (tip-out) | restaurant | done |
| TIP-F10 | See the distribution preview | restaurant | done |
| TIP-F11 | Approve the distribution of a day | restaurant | done |
| TIP-F12 | Pay out the tips | common | done |
| TIP-F13 | See the report by person and by shift | common | done |
| TIP-F14 | See my tips | common | done |

### TIP-F01 Set up tips
<!-- from WORKBOOK.md sha256:4a6c44890398 -->
Status: done
Vertical: common
Actor: owner, administrator, assistant
Screen: Settings
Steps:
1. Open **Tips → Settings** and turn on "Ask for a tip when charging".
2. In each payment method the POS offers (Cash, Card, Bizum…) review its three suggestions: each one is a
   percentage of the check's total before discounts ("5 %") or an amount ("€2.00"). By default, 3 %, 5 % and 10 % in
   all of them.
3. Choose which one comes marked when the charge opens (by default, "No tip") and whether "Other amount" is allowed.
4. Press "Save". "Settings saved." shows.
5. Asked of the assistant, its card says the one that comes chosen as this screen does ("Chosen suggestion:
   Suggestion 1", "No tip"), never its position, and each payment method that changes by its name and its three
   suggestions, under the name this screen gives them ("Suggestions by payment method: Card: 5%, 10%, €2.00"), never
   how many payment methods change.
In: the payment methods of Sales.
Out: the settings; the next charge already uses them. The percentage is worked out on the check's total before
discounts, as in Toast, and rounded to the currency's unit.
If it fails: an empty, zero or negative suggestion, or one over 100 %, is said below its field and nothing is
saved; two equal suggestions in the same payment method, "That suggestion is already there.". Without permission,
the screen shows locked with "You do not have permission to change these settings.".
Involved: SALE-F37

### TIP-F02 Suggest the tip when charging
<!-- from WORKBOOK.md sha256:f8845c4fe25d -->
Status: done
Vertical: common
Actor: employee, manager
Screen: Charge
Steps:
1. With tips turned on, press "Charge · <total>": the **Charge** sheet shows the "Tip" row with the
   suggestions of the chosen payment method and their amount below. The row comes with the sheet: the payment
   methods and the keypad wait for the suggestions and do not move when they come. On a phone and on a tablet
   upright, the suggestions go in a single line that slides sideways, so that on a low phone the cash keypad fits
   whole above "Charge". Without "Ask for a tip when charging", the sheet never shows it.
2. Below the suggestions, "For <name>" says who the tip goes to: whoever serves the check (SALE-F16) or, with
   "Served by me", whoever holds the session. If that person has no record in Staff, it says "Unassigned". To give it
   to someone else, change who serves before charging.
3. Tap the one the customer says, or "Other amount" and type the amount, or "No tip". Changing the payment method
   changes the suggestions and keeps the chosen one if it is an amount.
4. The big amount becomes "<total> + <tip> tip" and the button, "Charge <total + tip>".
5. Charge as always (SALE-F01, F02): by card, TIP-F03; in cash, TIP-F04.
6. With "Split the payment" (SALE-F03), the row is that of the payment being taken: its suggestions are worked out on
   that payment's amount and its payment method. "Add this payment" takes the chosen tip with it and the row opens again
   as at the start for the next one. Each payment taken says its own ("+ €0.75 tip") and "Remaining" counts only the
   sale.
In: the check's total, the payment method and whoever serves (SALE-F16).
Out: the sale, the same as without a tip, and the tip saved with its sale, its payment method, its amount and the
person it belongs to (announces: `tip.tip.added`); when splitting, one tip for each payment that carries one, with that
payment's method.
If it fails: a negative or unreadable amount is said below its field and it does not charge. If the sale is charged
and the tip is not saved (the network drops), the sheet says "The sale is charged, but the tip has not been
saved." with "Retry" and "Close", and behind it the check is already empty, as in any charge; the retry does not
duplicate it, and it can also be recorded afterwards (TIP-F03, TIP-F04).
If after an update of ERPlora the row does not reach the sheet, the page loads again by itself with the same check, or
the sheet says it could not load with "Retry" (SALE-F39); the row is never missing without a word.
When whoever serves has no record in Staff, the tip is saved as "Unassigned" and goes into the distribution or is
assigned when it is adjusted (TIP-F06). With the day's distribution already approved, the tip is saved all the same, apart
from what is fixed (TIP-F11).
Involved: SALE-F39, SALE-F16, CASH_REGISTER-F18

### TIP-F03 Record a card tip
<!-- from WORKBOOK.md sha256:c81f4cb08061 -->
Status: done
Vertical: common
Actor: employee, manager, assistant
Screen: Charge, Tips, My tips
Steps:
1. In the card charge, with the tip chosen, the sheet says how much to charge on the card terminal, the total plus
   the tip, and asks to confirm it: the card terminal charges the bill and the tip together.
2. If the customer adds it on the card terminal afterwards (or it was forgotten at the charge), in **Tips** (the
   employee, in **My tips**) press **+** "Record tip", choose the sale by its number, "Card" and the amount the card terminal charged on top, and
   "Save".
In: the sale and what the card terminal charged on top (ERPlora does not talk to the card terminal).
Out: the card tip. In the open cash session it shows as "Tips by card", without touching the expected cash
(CASH_REGISTER-F18).
If it fails: recording it on a voided or fully refunded sale, "That sale is voided: it takes no tip."; an
amount that cannot be read or is not above zero is said under its field and goes as soon as it is corrected.
If in the "Record tip" window the server's answer does not arrive (the connection is cut): "We couldn’t confirm whether
the tip was recorded. Saving again won’t record it twice."; pressing "Save" again, if it had already been recorded, keeps
that one and nothing else enters the cash register. If something is changed first and it had already been recorded, no
other is recorded: "This tip was already recorded, as it was before your latest changes. Saving again records another
one.".
Involved: CASH_REGISTER-F18

### TIP-F04 Record a cash tip
<!-- from WORKBOOK.md sha256:6d8dabe75333 -->
Status: done
Vertical: common
Actor: employee, manager, assistant
Screen: Charge, Tips, My tips
Steps:
1. In the cash charge with a tip, what is tendered has to cover the total plus the tip; the change is what is
   tendered minus both. When splitting the payment, if what is tendered does not reach what is left, the tip comes out
   of it and the rest pays the check.
2. Or enter what is tendered: in cash, the "Tip" row has "Keep the change" from the moment it opens (so the keypad
   does not move), and it can be pressed as soon as what is tendered leaves change. Press it if the customer leaves the
   change: the tip is all that is left over the total and the change stays at 0. When splitting the payment, it applies
   to the cash payment being taken.
3. After the charge, in **Tips** (the employee, in **My tips**), **+** "Record tip", the sale, "Cash" and the amount.
In: the sale, what is tendered and the tip.
Out: the cash tip, which goes into the drawer: in the open cash session it shows as "Tips in cash" and raises
the expected cash (CASH_REGISTER-F18).
If it fails: with "Turn on the cash register" on and the cash register closed, "The drawer is closed: open a cash
register session to record a tip in cash."; what is tendered that does not cover the total plus the tip does not charge,
and over the keypad it says "The amount tendered does not cover the total + €0.50 tip".
If the server's answer does not arrive in the "Record tip" window, the window says so, and pressing "Save" again does not
record it twice.
Involved: SALE-F01, SALE-F39, CASH_REGISTER-F18

### TIP-F05 Put a tip with no ticket into the pool
<!-- from WORKBOOK.md sha256:19b562813f7e -->
Status: done
Vertical: restaurant
Actor: manager
Screen: Tips
Steps:
1. At the end of the service, count the bar's tip jar and, in **Tips**, press **+** "Record tip" and choose
   "To the pool, no receipt". It is only offered to whoever manages the tips.
2. Type the amount and press "Save".
In: the amount in cash.
Out: a tip with no sale and no person, of the open shift, which goes into the drawer (CASH_REGISTER-F18) and is
shared out with the day's rules (TIP-F08); without rules, it stays "Unassigned" until it is assigned (TIP-F06).
If it fails: with "Turn on the cash register" on and the cash register closed, "The drawer is closed: open a cash
register session to record a tip in cash."; an employee who asks the assistant or the API for it, "Only whoever
manages the tips records one to the pool.".
If the server's answer does not arrive (the connection is cut): "We couldn’t confirm whether the tip was recorded. Saving
again won’t record it twice."; pressing "Save" again does not put the cash in the cash register, nor in what is shared
out, twice.
Involved: TIP-F08, CASH_REGISTER-F18

### TIP-F06 Adjust or void a tip
<!-- from WORKBOOK.md sha256:fa74397ed0fc -->
Status: done
Vertical: common
Actor: manager, assistant
Screen: Tips
Steps:
1. In the tip's row, press "Adjust": change the amount or the person and write the "Reason". A tip that already went into
   the approved distribution of its day offers neither "Adjust" nor "Void" until the day is reopened.
2. Or press "Void", write the "Reason" and confirm.
3. Voiding or fully refunding a sale voids its tip by itself: the customer gets back what they paid, tip included.
   The refund window of **Sales** says so before confirming and adds it to what goes back: "€1.50 of the sale +
   €0.50 tip" and "Refund €2.00". A refund of only some lines does not touch it.
In: the tip, the new amount or person and the reason; the voids and refunds of Sales.
Out: the tip adjusted or voided, with who, when and why (announces: `tip.tip.adjusted`, `tip.tip.voided`).
In the open cash session, the difference comes in or goes out in its payment method (CASH_REGISTER-F18): a session
already closed is never touched.
If it fails: with no reason, "Write the reason."; an amount that cannot be read or is not above zero is said under its
field and goes as soon as it is corrected; a tip already voided does not change: "That tip is voided: it no longer
changes.".
Involved: SALE-F30, SALE-F31, CASH_REGISTER-F18

### TIP-F07 Declare the shift's cash tips
<!-- from WORKBOOK.md sha256:7ce57680b626 -->
Status: done
Vertical: restaurant
Actor: employee, assistant
Screen: My tips
Steps:
1. Before clocking out, in **Tips → My tips** press "Declare shift tips".
2. Write the cash tips you received in hand (those that did not go through the POS) and press "Declare": "Shift tips
   declared." shows.
3. If you make a mistake, declare again in the same working day: what you declared last is what counts.
In: your working day of today in Time clock (ATTENDANCE-F01).
Out: what is declared in that working day (announces: `tip.declaration.added`); it goes into the day's distribution
(TIP-F10), but not into the cash register: that money did not go through the drawer.
If it fails: without a clocked working day today, "You have no clocked working day today."; with Time clock off,
"Time clock is not on: the distribution comes from the clocked working days."; with the working day's day already
distributed, "That day is already distributed: reopen it to add tips."; without a linked Staff record, "Your user is
not linked to any staff record: ask a manager to link it in Staff.", and "My tips" does not offer to declare; a negative
amount or one that cannot be read is said below its field and goes as soon as it is corrected. Each warning
shows inside the window, which stays open.
Involved: ATTENDANCE-F01, TIP-F10, TIP-F14

### TIP-F08 Define the distribution
<!-- from WORKBOOK.md sha256:f9a4515c2ab7 -->
Status: done
Vertical: restaurant
Actor: manager, administrator, assistant
Screen: Tip pooling
Steps:
1. In **Tips → Tip pooling**, in "Rules", press **+** "New rule" and give it a name ("Floor pool").
2. Choose the roles of the pool (the Staff roles) and the points of each one: waiter 1, bar 1, kitchen 0.5. Into the
   pool go all the day's tips of the people of those roles, what they declared in cash and the tips of the pool with
   no ticket and unassigned.
3. Choose how it is shared among the people who clocked in that day: "By clocked hours" (their points times their
   hours) or "In equal parts" (their points).
4. Press "Save".
5. To change a rule, press "Edit" on its card; to remove it, "Delete" and confirm: it no longer counts in the
   preview.
In: the Staff roles (STAFF-F04).
Out: the rule (announces: `tip.rule.created`, `tip.rule.updated`, `tip.rule.deleted`), which counts in the preview
(TIP-F10). A role with 0 points puts its tips into the pool and receives nothing. With several rules with a pool, the
tips of the pool with no ticket and the unassigned ones are shared in equal parts among them.
If it fails: a role already in a pool (of another rule or twice in this one), "That role is already in a pool." under
that role, which goes away as soon as another one is chosen; a pool without any role with points, "Some role of the
pool has to have points."; a rule with no roles and no tip-out, "Choose the roles of the pool or add a tip-out to
another role."; a name another rule already has, "There is already a rule with that name."; a retired or missing
role, the Staff warning.
Involved: STAFF-F04, TIP-F05, TIP-F10

### TIP-F09 Share with another role (tip-out)
<!-- from WORKBOOK.md sha256:1fafc2bbab32 -->
Status: done
Vertical: restaurant
Actor: manager, administrator, assistant
Screen: Tip pooling
Steps:
1. In the window of a rule (a new one or "Edit"), press "Add a tip-out to another role".
2. Choose the role that gives (waiter), the one that receives (kitchen or bar) and what it gives: a % of its day's
   sales, without VAT, or of its day's tips. Press "Save".
In: the day's charged sales and tips of each person of the role that gives. Like their tips (TIP-F11), a sale charged
during a working day that runs past midnight counts on the day that working day began: that of its person or, if its
person was not clocked in when it was charged, that of the team begun the day before and still running (a forgotten one,
pending review, does not count until it is corrected in Time clock). The sale keeps its own day, that of its numbering
and its tax record: only the distribution counts it this way.
Out: the rule with its tip-out to another role. Each person of the role that gives hands over their part before the
pool, never more than the tips they have that day, and their part is shared among the people of the receiving role
who clocked in that day, as the rule says (by hours or in equal parts). With nobody of that role clocked in that day,
nothing is given.
If it fails: a % over 100, zero or negative is said below its field; the same role giving and receiving, "A role
cannot give and receive in the same tip-out.".
Involved: TIP-F08

### TIP-F10 See the distribution preview
<!-- from WORKBOOK.md sha256:5cc2b175ff18 -->
Status: done
Vertical: restaurant
Actor: manager, administrator, assistant
Screen: Tip pooling
Steps:
1. In **Tip pooling**, press "Preview" and choose a day (today by default).
2. It shows, per person, their tips and what they declared that day, what they contribute, what they receive and what
   they are left with under the current rules, without saving anything; and what stays unassigned.
In: the rules, and the day's tips, declarations, sales and clocked working days.
Out: nothing; it shows. Without rules, each tip belongs to whoever served and the pool's tips with no ticket stay
unassigned.
If it fails: a day with no tips nor anything declared, "That day has no tips."; with rules and Time clock off, "Time
clock is not on: the distribution comes from the clocked working days.".
Involved: TIP-F08, TIP-F09, ATTENDANCE-F01

### TIP-F11 Approve the distribution of a day
<!-- from WORKBOOK.md sha256:adafde31bc6e -->
Status: done
Vertical: restaurant
Actor: manager, administrator, assistant
Screen: Tip pooling
Steps:
1. In **Tips → Tip pooling**, press "Preview", choose the day and review each person's share.
2. Press "Approve" and confirm: "Distribution approved." shows, the table turns to what is fixed and the strip says
   when and by whom it was approved ("the platform" if it was not a person).
3. To correct something of an approved day, press "Reopen": "Distribution reopened." shows; correct it and approve it
   again.
In: the day's tips, declarations, sales and clocked working days of the whole team, even when whoever approves cannot
see every sale or working day, and the current rules. A working day that runs past midnight belongs wholly to the day
it began on, as in Time clock (ATTENDANCE-F01), and so do the tips recorded while it lasts: those of its person and, if
the tip's person has no open working day or the tip is the pool's, those recorded while some working day of the team
begun the day before is still open (a forgotten one, pending review, no longer counts). The others belong to the day
they are recorded on, from 00:00 to 24:00 in the business's time. The Report, the list of tips and My tips count each
tip on the day it is recorded. The sales of a tip-out to another role go with the same working day (TIP-F09).
Out: each person's share, fixed (announces: `tip.pool.settled`, `tip.pool.reopened`): their tips, what they declared,
what they put in, what they receive and what they are left with; changing the rules later does not touch it, and it goes
into the pending payouts (TIP-F12). While the day is approved, the tips that went into its distribution are not
adjusted or voided, nothing goes to the pool and nothing is declared in its working days: "That day is already distributed:
reopen it to add tips." and "That day is already distributed: reopen it to change its tips."; if it can no longer be
reopened, "That day already has tips paid out.". The tip of a sale is recorded, because the customer has already paid it:
it stays out of what is fixed, pending to pay to whoever served (TIP-F12), and is adjusted or voided like any other; when
the day is reopened, it goes into its distribution. Voiding or fully refunding a sale of that day still voids its tip,
because the customer gets back what they paid; what is fixed does not change until the day is reopened.
If it fails: without rules, "No distribution: each tip belongs to whoever served." (there is nothing to approve: in the
Report each person is paid their own tips); a day with no tips, "That day has no tips."; a day already approved, "That
day is already distributed."; with a working day of that day open or pending review, "Some working days of that day are
not closed or are pending review: correct them in Time clock before approving."; with Time clock off, "Time clock is not
on: the distribution comes from the clocked working days."; approving a day up to which tips were already paid without
distribution rules (they belonged to whoever served), "That day already has tips paid out."; reopening a day not
approved, "That day is not distributed."; reopening a day where someone of its distribution has already been paid, or a tip
recorded after approving it has, "That
day already has tips paid out.".
Involved: TIP-F10, TIP-F12, ATTENDANCE-F01, ATTENDANCE-F05, ATTENDANCE-F08

### TIP-F12 Pay out the tips
<!-- from WORKBOOK.md sha256:753c989eb805 -->
Status: done
Vertical: common
Actor: manager, administrator, assistant
Screen: Report
Steps:
1. In **Tips → Report**, choose "To pay" and, on the person's line, press "Pay".
2. In the window to pay them, with their name in its title, choose "In cash, from the cash register" or "Another way" (bank transfer, payroll) and
   the amount (by default, all that is pending), and press "Pay": "Tips paid out." shows and the line goes down by
   itself.
In: that person's pending amount: what they are left with on each approved day minus what they declared that day (they
already hold that cash), their tips recorded once the day was approved (TIP-F11) and those of the days not approved on
which those tips were theirs (without
distribution rules, or up to the last payout made without rules); minus what was already paid.
Out: the payout (announces: `tip.payout.paid`). In cash, it leaves the drawer as "Tips paid out" and lowers the
expected cash (CASH_REGISTER-F18), so that the cash register does not come out unbalanced. What is paid and what is
pending for each person show in the Report (TIP-F13) and in My tips (TIP-F14).
If it fails: in cash with the cash register closed, "The cash register is closed: open a cash session to pay in
cash.", which goes as soon as "Another way" is chosen; a payout that would leave the cash register negative when that is not allowed, the Cash register notice;
paying more than what is pending, or with nothing pending, "You cannot pay more than what is
pending."; that, an amount that cannot be read or one not above zero are said under the amount and go as soon as it is
corrected. Each
notice shows inside the window, which stays open. With nothing pending, the line does not offer "Pay".
If the server's answer does not arrive (the connection is cut): "We couldn’t confirm whether the tips were paid. Paying
again won’t pay them twice."; pressing "Pay" again, if they had already been paid, keeps that payout and no more money
leaves the cash register. If something is changed first and they had already been paid, nothing else is paid: "These tips
were already paid, as they were before your latest changes. Paying again makes another payment.".
Involved: TIP-F11, CASH_REGISTER-F05, CASH_REGISTER-F18

### TIP-F13 See the report by person and by shift
<!-- from WORKBOOK.md sha256:fff275da0515 -->
Status: done
Vertical: common
Actor: manager, administrator, assistant
Screen: Report
Steps:
1. In **Tips → Report**, choose the period ("Today", "7 days" or "30 days") and "By person" or "By shift" (the
   working day clocked in Time clock).
2. At the top show the period's figures: the total, by card, in cash and other ways (bank transfer, Bizum…), with
   how many tips they are. Active tips count, voided ones do not.
3. "By person", one line per person with how many tips they have and how much by card, in cash, other ways and in
   total; those of the pool and those of nobody go together at the end, in "Unassigned".
4. "By shift", one line per clocked working day (the person, the clock-in and the clock-out, or "still open") with
   the tips of that person recorded while it lasted, also the working days without tips; those recorded outside any
   working day go together at the end, in "Outside a clocked working day".
5. "To pay", what is owed to the team as of today, with no period: at the top, "Pending payout", and one line per
   person with what was paid to them and what is left to pay them, and "Pay" if something is left. The
   pending amount is negative if they declared more than was theirs, and "Pending payout" does not subtract it.
6. "Export" downloads the lines shown as CSV, with the amounts as numbers, in a file named in the language of whoever
   downloads it, after the view and the days: "tips-by-person-2026-11-19_2026-11-25.csv", "tips-by-shift-…" or
   "tips-due-2026-11-25.csv" ("propinas-por-persona-…", "propinas-por-turno-…" or "propinas-por-pagar-…" in Spanish).
In: the tips, the clocked working days and what is pending payout (TIP-F12).
Out: nothing; it shows. A tip recorded, adjusted or voided, a working day clocked or corrected, a day approved or
reopened, a distribution rule or a payout change the report by themselves.
If it fails: the loading error with "Retry". "By shift" with Time clock off says "Time clock is not active" instead
of the lines, with the period's figures at the top. Without permission to manage tips, "You do not have
permission".
Involved: ATTENDANCE-F01, TIP-F12

### TIP-F14 See my tips
<!-- from WORKBOOK.md sha256:7ec3d4b49fe1 -->
Status: done
Vertical: common
Actor: employee, assistant
Screen: My tips
Steps:
1. Open **Tips** (whoever does not manage sees **My tips** straight away).
2. They see their own, today's and this week's, since Monday: the total, by card, in cash and other ways, with how
   many tips they are. Only their own and only the active ones.
3. In "Payouts", what the business has already paid them in tips and what it still owes them, even with no tips this
   week; with nothing paid or pending, it does not show.
In: the tips of their Staff record and what is pending to pay them (TIP-F12).
Out: nothing; it shows. A tip of theirs recorded, adjusted or voided, a day approved or reopened, a distribution rule
or a payout changes it by itself.
If it fails: without a linked Staff record, "Your user is not linked to any staff record: ask a manager to link it
in Staff.". Without tips this week, "You have no tips this week yet.". The loading error, with "Retry".
Involved: STAFF-F03, TIP-F12

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:2240fcf4112d -->

Everything can be asked for through the screens, the assistant (by voice or by text) and the API, with the same
rules and the same permissions. A tip is named by its sale ("the tip of 20261114-0007") and a person, by their
name.

A rule, a sale, a payment method, a tip or a role said in words is found as the action will find it, and the
assistant's card shows what it finds: "Floor pool" when "floor pool" was said, "Card" when "card" was said, "Waiter"
when "waiter" was said. If what was said fits several or none (a sale that does not exist or is voided, two payment
methods of the type said, a sale with two tips, a role the business does not have or has retired), no card comes up:
the assistant hears which ones fit, or that it does not exist, and asks which one. Nor does one come up when
adjusting or voiding a tip that no longer changes, because it is voided or it already went into an approved distribution: the
assistant says so before the "yes". The "yes" holds only for what the card showed: if the sale gets another tip before
confirming, nothing is touched.

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:426f6035c497 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The tips settings | view tips | F01, F02 | `tip.settings.get` |
| The suggestions for a charge: total, payment method and its amount, and who the tip is for | record | F02 | `tip.suggestion.get` |
| The tips, with search, filters and pages | view tips | F03–F06 | `tip.tip.list` |
| One tip, by its id or by its sale's number (the active one) | view tips | F06 | `tip.tip.get` |
| The sale said when recording a tip: what the assistant's card reads to name it and what it checks before showing it; it is not an assistant tool and has no API route | record | F03, F04 | `tip.tip.sale` |
| The payment method said when recording a tip, likewise | record | F03, F04 | `tip.tip.method` |
| The tip said by its sale's number when adjusting or voiding it, likewise | manage | F06 | `tip.tip.find` |
| A role said on a line of a rule (of the pool, or the one that gives or receives in a tip-out), likewise | manage | F08, F09 | `tip.rule.role` |
| Every role of the lines of a rule, checked before showing the card to create or change it; it is not an assistant tool and has no API route | manage | F08, F09 | `tip.rule.roles` |
| The distribution rules | manage | F08, F09 | `tip.policy.get` |
| A distribution rule, by its id or its name | manage | F08, F09 | `tip.rule.get` |
| The distribution preview of a day | manage | F10 | `tip.policy.preview` |
| A day of the distribution: whether it is approved and each person's fixed share | manage | F11 | `tip.pool.get` |
| Each person's pending payout, or one person's: what was approved, what was paid and what is left | manage | F12, F13 | `tip.payout.due` |
| The report of a period, by person or by shift, and apart how many voided tips it has and how much they come to | manage | F13 | `tip.report.get` |
| The own tips of whoever asks, of today and of the week, and apart how many of theirs are voided and how much they come to, and what was paid to them and what is owed to them | view tips | F14 | `tip.report.mine` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:48336fe9d0fc -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Saves the settings | settings | F01 | `tip.settings.update` |
| Records a tip (of a sale or, whoever manages, into the pool) | record; into the pool, manage | F02–F05 | `tip.tip.add` |
| Adjusts a tip | manage | F06 | `tip.tip.update` |
| Voids a tip | manage | F06 | `tip.tip.void` |
| Declares the shift's cash tips | record | F07 | `tip.declaration.add` |
| Creates, changes or deletes a distribution rule | manage | F08, F09 | `tip.rule.create`, `tip.rule.update`, `tip.rule.delete` |
| Approves or reopens a day's distribution | manage | F11 | `tip.pool.settle`, `tip.pool.reopen` |
| Pays out a person's pending amount | manage | F12 | `tip.payout.add` |

`tip.pool.settle` and `tip.payout.add` are high risk: the assistant shows the full preview before
confirming.

### What it announces
<!-- from WORKBOOK.md sha256:241556dbc10b -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| Settings saved | Saving the settings | What changed | `tip.settings.updated` |
| Tip recorded | Recording it | The sale, the person, the payment method and the amount | `tip.tip.added` |
| Tip adjusted or voided | Adjusting or voiding it | What it was, what it is now and the reason | `tip.tip.adjusted`, `tip.tip.voided` |
| Tips declared | Declaring | The person, the working day, the day and the amount | `tip.declaration.added` |
| Rule created, changed or deleted | Changing the distribution | The rule | `tip.rule.created`, `tip.rule.updated`, `tip.rule.deleted` |
| Distribution approved or reopened | Approving or reopening | The day, each person's share and what was shared out | `tip.pool.settled`, `tip.pool.reopened` |
| Tips paid out | Paying | The person, the amount and the way | `tip.payout.paid` |

### What it reacts to
<!-- from WORKBOOK.md sha256:c9a022df0419 -->

- `sale.sale.voided` and `sale.sale.refunded` (full refund): voids that sale's tip (F06).
- `attendance.record.clocked_in`, `attendance.record.clocked_out` and `attendance.record.corrected`: the report by
  shift refreshes by itself, and so does the distribution preview (TIP-F10).

### What it needs from other apps
<!-- from WORKBOOK.md sha256:ad6c2d98d13b -->

- **Sales & POS** (requirement): the tip's sale, who served and its payment methods; the **Charge** sheet paints
  the "Tip" step because Tips declares it (SALE-F39), without Sales knowing about tips.
- **Cash register** (requirement): records in the open session what comes in and goes out in tips
  (`cash_register.movement.add`, CASH_REGISTER-F18).
- **Staff** (requirement): the people and their role, to know whose each tip is and to share out by role.
- **Time clock** (no requirement): the clocked working days, for the report by shift, the shift's declaration and the
  distribution (who clocked in that day and their hours). They are read if Time clock is on; if not, the report by
  shift says so and the declaration and the distribution with rules warn that it is not on.

### Who can do what
<!-- from WORKBOOK.md sha256:0c0466c24c52 -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| View tips (the employee, only their own) | yes | yes | yes | yes | `tip.view_tip` |
| Record the tip of a sale and declare | yes | yes | yes | yes | `tip.add_tip` |
| Record into the pool, adjust, void, distribution, approve, pay out and report | yes | yes | yes | no | `tip.manage` |
| Settings | yes | yes | no | no | `tip.manage_settings` |
