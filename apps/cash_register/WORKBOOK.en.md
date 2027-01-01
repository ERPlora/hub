## What it is for and who it is for
<!-- from WORKBOOK.md sha256:ae52b8468139 -->

Cash register keeps track of the drawer's cash by shifts. You open the shift with the money in the drawer, the
charges from Sales are recorded by themselves and, at closing, you count the drawer: Cash register compares what
there should be with what you counted and keeps the difference.

### In detail
<!-- from WORKBOOK.md sha256:22dc3d66f89b -->

Cash register keeps track of the **drawer's cash by shifts**. A session is opened with the float that is
in the drawer; during the shift, the charges, voids and refunds from Sales show up by themselves, and the
cash brought in and taken out (change brought from the safe, a payment to a supplier, a drop to the bank)
is recorded by hand; the drawer is counted by notes and coins, and at closing what there should be
(**expected**) is compared with what has been counted: the **difference** is kept for good. It works the
same for the hair salon and for the restaurant.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:e988fec6fa72 -->

- The **employee** acting as cashier: opens, records, counts and closes. They see their own shifts (the ones they
  opened or closed) and the open one, which is the drawer of everyone who charges.
- The **manager**: the same and, besides, sees the expected cash even when the count is blind and everyone's shifts.
- The **owner** and the **administrator**: everything, and they also set up the cash register and add
  the drawers.

### What it does not do
<!-- from WORKBOOK.md sha256:b6e9ac2117ca -->

Cash register does not charge (that is Sales), does not open the physical drawer (Printing will) and does
not invoice.

## Reference adopted
<!-- from WORKBOOK.md sha256:b8b31322ee89 -->

ERPlora does not invent flows: it adopts the ones the market has already proven.

- [Toast — shift review](https://doc.toasttab.com/doc/platformguide/platformCompletingShiftReview.html):
  at closing, what is still open is shown and a warning is given without preventing the close; the
  drawer closes at the business day's cut-off (04:00 by default) if nobody closed it; the blind close,
  with a permission that lets the supervisor see the expected cash.
- [Lightspeed — shift checklist](https://resto-support.lightspeedhq.com/hc/en-us/article_attachments/360044738513):
  opening with a float, cash in and out, blind count and closing by shift.
- Square (cash drawer management): "expected in drawer" visible during the shift, cash in and out with a
  reason, a drawer report per session with the breakdown by payment method; partial (X) and closing (Z)
  report.
- Odoo, Shopify POS, Loyverse and Lightspeed Retail: with cash control on, no cash is charged without an
  open session; the opening screen is put in front of the POS.
- From the market in general: the drawer is cash only (cards do not count towards the expected cash), a
  closed shift is not reopened, and whatever is corrected later is corrected with another movement in the
  open shift, never by rewriting the closed one.

## Before you start
<!-- from WORKBOOK.md sha256:ca43d5f8703d -->

- **Sales & POS** is turned on with Cash register and cannot be turned off while Cash register is on: the
  charges, voids and refunds of the shift are those of Sales.
- **Settings**: the default ones apply from day one (count required to close, no negative balance, no
  blind count, no auto-close). They are changed in **Cash register → Settings**.
- **Drawers**: optional. If the business has several (bar and terrace), they are added in **Cash register →
  Settings → Drawers**; when opening the session one is chosen. With only one, it is chosen by itself.
- **Currency**: the business's, its country's, with its decimals: the euro in Spain, the zloty in Poland. Every
  amount of Cash register is in it, and the count shows its notes and coins.
- **Time zone**: the business's: the auto-close time, the business day and the session number come from it.

Initial setup, step by step:

1. As an administrator, open **Cash register → Settings**, decide on the required float, the required
   count, the negative balance, the blind count and the auto-close, and tap "Save" (CASH_REGISTER-F01).
2. If you have several drawers, add them on the same screen (CASH_REGISTER-F02).
3. In **Cash register**, tap "Open session" and open with the real float (CASH_REGISTER-F03).
4. Charge a small sale in cash in **Sales & POS → Sell** and check in **Cash register** that the expected
   cash goes up.

## Screens
<!-- from WORKBOOK.md sha256:2ba8bcbf1545 -->

The **Cash register** menu has two tabs: **Cash register** and **Settings**, this one only for whoever can change
the settings; the others, by its address, see "No access" (BASE-F118). The buttons the profile cannot use do not show.

### Cash register
<!-- from WORKBOOK.md sha256:dc76473c2951 -->
Here you open and close the cash shifts and look back at the earlier ones. At the top you see the cash there should
be in the drawer now and the latest discrepancies; below, the list of sessions, from the most recent to the oldest.
The employee sees only their own sessions (the ones they opened or closed) and the open one; the manager, the
administrator and the owner see everyone's.
Tap **Open session** to start the shift with the money in the drawer. In the row of the open session you record a
**Movement** (money that comes in or goes out by hand), do the **Count** of notes and coins and close it with
**Close** at the end of the shift. Tapping a row opens the session's detail, with its movements, its counts and the
report to print.

#### Detail
<!-- from WORKBOOK.md sha256:73be3bac2368 -->
Menu **Cash register**. At the top, the title "Cash register" and the "Open session" button (with a session
open, tapping it says "There is already an open cash session. Close it before opening another one." and does not
open the window). Below,
the cash figures: "Current session" and "Recent discrepancies" (CASH_REGISTER-F12; the same figures also show
on the **Home** panels). Then the table of
sessions, from the most recent to the oldest, 50 per page: Session, Opened on, Status ("Open", "Closed"),
Opening, Expected, Counted, Difference. Search box "Search session…" (by number), filters (status, number
and the four amounts); when it does not fit, what leaves waits under the opened row: the amounts and the date first,
the difference and the status last. The amounts "from / to" are typed as in any amount field of the
Hub and as in the other lists (hub#1196: "1.000,50", "1,000.50", "2 500", "12,50 €"; only the difference takes
a sign, "-5"); one that cannot be read does not filter and says so under its box in the words of the amount
field ("This is not an amount…", "This amount cannot be negative." or, with "1.000" in euros, "This amount can
be read in two ways…"). Per row: "Detail" always and, in the open session,
"Movement", "Count" and "Close"; tapping the row opens the detail. Each action opens its window:

- **Open cash session**: "Drawer" (optional; only if there are drawers), "Opening float", "Notes", "Open
  session" and "Cancel".
- **Cash movement · S-…**: "Type" ("Cash in" or "Cash out"), "Amount", "Concept", "Register" and
  "Cancel".
- **Cash count · S-…**: "Count type" ("Closing" by default, or "Opening"), "Notes", a box per note and per
  coin under "Bills" and "Coins", and "Total counted" live; with no table for the currency, a single
  "Total counted" field. "Register count" and "Cancel".
- **Close session · S-…**: the shift review, "Expected in the drawer" and "Difference" live (if whoever
  closes may see them, and just above them the tip lines, if there are any: CASH_REGISTER-F18), "Counted
  cash", "Closing notes", "Close session" and "Cancel".

The amounts ("Opening float", "Amount", the "Total counted" typed by hand and "Counted cash") are typed in the same
field as a price everywhere else in the Hub, and read the same way (hub#1160): the label floats inside the field, on
leaving it what was typed is rewritten in the page's format ("12.555" becomes "12555.00": €12,555.00) and, if it is
not an amount, it says so underneath ("0.515" or "abc": "This is not an amount. Type a figure, for example 12.50.";
"-5": "This amount cannot be negative."; "1,250": "This amount can be read in two ways…").

Success shows as a green notice ("Session opened", "Cash-in recorded (…)", "Count recorded · total
counted …", "Session S-… closed · expected … · counted … · difference …"); a refusal, inside the window,
with the server's words and the field marked. Empty: "No cash sessions.". Loading: "Loading…". Error while
loading: the message in the table with "Retry".

Two notices may show above the table:

- "Sale lines in no shift": how many sale lines (charges, voids, refunds) and how much cash fell in no
  shift, with "View" for their list (CASH_REGISTER-F17).
- "Session S-… was due to close by itself at 4:00 AM": the auto-close is on and the session is still open
  from an earlier day; "Open session" opens the window and, when opening, the old one closes by itself
  (CASH_REGISTER-F10). That session no longer takes movements, counts or a close: only "Detail" is left
  in its row.

#### Session detail
<!-- from WORKBOOK.md sha256:22028817c18a -->
From **Cash register**, "Detail" or tapping a row: it opens as a page, with its back arrow and its own
address, which comes back on a reload and opens from its link, also in another tab; at the top, **Copy link**
(the icon alone) copies it and says "Link copied". Title "Session detail · S-…". A summary
in two columns: Status, Drawer, Opened (when and by whom), Closed (when and by whom, or "Closed by
itself"), Movements (how many), Opening float, Sales (all payment methods) and, below, Cash sales, Card
sales and Sales with other payment methods (this one only if there were any), Refunds, Cash in, Cash out,
Comps, Expected, Counted and Difference, and the opening and closing notes. Comps go at their cost: whoever does not
see the costs sees them as "—". With the Tips app turned on, also
"Tips in cash", "Tips by card" and "Tips paid out", just before Expected (CASH_REGISTER-F18). In an open session Counted
and Difference show "—". The summary goes in its card, "Summary", and beside it on a computer (below it on a tablet
and a phone) the **Counts** card: the session's counts, from the first to the last, with no search and no pages, each
with its icon, its type ("Opening" or "Closing"), when, who made it and its notes, and the total counted at the end of
the row.
Empty: "No counts in this session.". Below, a single table, **Movements**, from the most recent to the oldest, 50 per
page, which scrolls with the page; when they do not fit, the time and the amount stay and the rest waits under the
opened row: When, Type, Amount with its sign, Method, Concept (the Type of a line another app records is the name of
that app, "Tips") and Who recorded it, or "Done by the platform" if it was not a person. Empty: "No movements in this
session.". The "Print" button prints the report on paper: "Partial report (X)" if the session is open, "Cash closing (Z)" if it is
closed (CASH_REGISTER-F16).

### Settings
<!-- from WORKBOOK.md sha256:90e166ccb6b7 -->
Here you decide how the cash register works for the whole business: whether charging in cash needs an open shift,
whether the float is required to open and the count to close, whether the cash register may go negative, whether
whoever counts sees what there should be and whether the cash register closes by itself every day at a time. Below
you add the drawers, if you have more than one (for example, the bar and the terrace). Change what you need and tap
**Save**.

#### Detail
<!-- from WORKBOOK.md sha256:827c77574801 -->
Menu **Cash register → Settings**. A "Cash register" card with "Turn on the cash register", "Require an
opening float", "Require a count to close", "Allow a negative balance", "Blind count", "Daily auto-close"
and "Auto-close time" (from 12:00 AM to 11:00 PM, on the hour), and "Save". Below, the "Drawers" card: the list
of drawers (name, active) with "Add drawer", "Rename" and "Deactivate"/"Activate". Whoever cannot change
the settings does not open them: by its address, "No access" (BASE-F118). Loading:
"Loading settings…". Error: "Could not load the settings." with "Retry"; when saving, "Could not save the
settings.". Saved: "Settings saved.".
"Save" turns on when something changes and, while the settings have never been saved, also with no
changes: that way the business keeps the default ones.

## States of each screen
<!-- from WORKBOOK.md sha256:439441876b2d -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" (or its screen's text: "Loading settings…", "Loading the cash figures…") while the first result arrives. |
| Empty | "No cash sessions.", "No movements in this session.", "No counts in this session.", "No closed sessions yet.". |
| Error | The notice with "Retry"; the refusal of an action shows inside its window, next to its field. |
| Reconnecting | What is drawn stays; a strip warns "Reconnecting…" until the connection is back. |
| App inactive | "This app is not available in this business" (BASE-F26) instead of the screen. |
| No permission | What they cannot do does not show ("Open session", "Movement", "Count", "Close", "Save"); if they get there another way, "You do not have permission". |

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:82bbaaa61941 -->

In this app's windows (drawer, opening, movement, count and closing a session), the phone's Back button asks "Discard changes?" when something typed
or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window without saving.
With the window as it opened, Back closes it without asking (BASE-F05); the drawer chosen by itself and the cash the closing proposes from the last count are no change.

## Flows
<!-- from WORKBOOK.md sha256:abecb0155ecb -->

| ID | Flow | Vertical | Status |
|---|---|---|---|
| CASH_REGISTER-F01 | Set up how the cash register works | common | done |
| CASH_REGISTER-F02 | Add, rename and deactivate a drawer | common | done |
| CASH_REGISTER-F03 | Open the cash shift with the starting float | common | done |
| CASH_REGISTER-F04 | Sell only with the cash register open | common | done |
| CASH_REGISTER-F05 | Record cash in or cash out | common | done |
| CASH_REGISTER-F06 | Count the drawer by notes and coins | common | done |
| CASH_REGISTER-F07 | Blind count: who sees the expected cash | common | done |
| CASH_REGISTER-F08 | Review what is still pending before closing | common | done |
| CASH_REGISTER-F09 | Close the shift: expected, counted and difference | common | done |
| CASH_REGISTER-F10 | Close by itself the drawer forgotten at the end of the day | common | done |
| CASH_REGISTER-F11 | Look up a session and review a discrepancy | common | done |
| CASH_REGISTER-F12 | See the cash register on the home panels | common | done |
| CASH_REGISTER-F13 | Record in the cash register each payment of a sale | common | done |
| CASH_REGISTER-F14 | Offset a voided sale in the cash register | common | done |
| CASH_REGISTER-F15 | Record a refund in the cash register | common | done |
| CASH_REGISTER-F16 | Print the session report (X or Z) | common | done |
| CASH_REGISTER-F17 | See the sale lines in no shift | common | done |
| CASH_REGISTER-F18 | See the tips in the cash register | common | done |

### CASH_REGISTER-F01 Set up how the cash register works
<!-- from WORKBOOK.md sha256:a24a523a71df -->
Status: done
Vertical: common
Actor: administrator
Screen: Home: Finish setting up your business; Settings
Steps:
1. While the cash register settings have never been saved, on the **Home** the "Finish setting up your
   business" list brings the step "Your cash drawer" ("Decide how the till opens and closes: the opening
   float, the closing count and whether charging in cash needs an open session."), marked
   "Recommended". Its "Set up" leads to **Cash register → Settings**, which also opens from the menu.
2. Turn on or off "Turn on the cash register", "Require an opening float", "Require a count to close",
   "Allow a negative balance", "Blind count" and "Daily auto-close" with its time.
3. Tap "Save". What you changed is saved; the rest stays as it was. The first time it can be saved
   without changing anything: the business keeps the default ones.
4. "Settings saved." shows and, from that moment, the required float to open, the required count to close, the
   negative balance, the blind count and the auto-close apply, whether the order comes from the screen, the
   assistant or the API. On the Home, "Your cash drawer"
   shows done without reloading.
5. Through the assistant ("I want it to ask me for the float when opening and to make me count the cash when
   closing"), the card says each setting it changes by its name and its value, as in **Cash register → Settings**:
   "Change in Cash register: Require an opening float: Yes · Require a count to close: Yes".
6. Leaving **Cash register → Settings** with a change not saved first asks "Discard changes?": "Keep editing" keeps
   it and "Discard changes" leaves without it, and the settings, opened again, show as saved.
In: the administrator's decisions.
Out: the business's cash register settings, a single row (announces: `cash_register.settings.updated`, also
the first save with no changes). Never saved, the default ones apply and "Your cash drawer" stays pending;
opening a session does not count it as done.
If it fails: "Could not save the settings." with the reason, and the settings stay as they were. If the
reading fails, the screen shows no values (never the default ones as if they were the business's) and
offers "Retry". Without the settings permission, the screen says "No access" and the
Home does not show the step "Your cash drawer".
Involved: CASH_REGISTER-F03, F05, F07, F09, F10, BASE-F97

### CASH_REGISTER-F02 Add, rename and deactivate a drawer
<!-- from WORKBOOK.md sha256:3d4acb16e139 -->
Status: done
Vertical: common
Actor: administrator, assistant
Screen: Settings
Steps:
1. In **Cash register → Settings → Drawers**, tap "Add drawer", type its name ("Bar") and tap "Save"; or
   ask the assistant ("create a drawer called Bar").
2. To change its name, tap "Rename"; to stop using it, "Deactivate".
3. The active drawer appears in "Drawer" when opening the cash register.
In: the drawer's name.
Out: the drawer (announces: `cash_register.register.created` or `cash_register.register.updated`). A
drawer is never deleted: the sessions name it.
If it fails: without a name, "Type the drawer's name."; with a name another drawer already has (whatever
the case), "There is already a drawer with that name.". Both show under the name and go as soon as
something is typed in it, without tapping "Save" again.
Involved: CASH_REGISTER-F03

### CASH_REGISTER-F03 Open the cash shift with the starting float
<!-- from WORKBOOK.md sha256:da596fd16430 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, assistant
Screen: Cash register
Steps:
1. In **Cash register**, tap "Open session". The same window opens in Sales, over the charge, on tapping
   "Open a cash session" when charging in cash with the cash register closed.
2. Choose the "Drawer" if there are several (with only one it is chosen by itself), type the "Opening
   float" as it reads ("150.50"; empty is 0) and, if you want, "Notes".
3. Tap "Open session".
4. "Session opened" shows; the session appears at the top of the table as "Open", with its number (for
   example, S-261014-0001: the business day and a sequence number, set by the system). While it stays open,
   "Open session" looks dimmed and a screen reader announces it as unavailable; tapping it says "There is already an
   open cash session. Close it before opening another one." in a notice and does not open the window.
In: drawer, float and notes; the business's settings.
Out: the open session, in the name of whoever opens it (announces: `cash_register.session.opened`). The
float counts towards the expected cash from that moment.
If it fails: "There is already an open cash session. Close it before opening another one." (one per
business, whatever the drawer; if two devices open at once, only one opens and the other gets this
notice); with the float required and the float empty or zero, "This business requires an opening float:
give the cash the drawer starts with." under the field; a deactivated drawer or one that does not exist,
"That drawer is not available."; an unreadable amount ("This is not an amount. Type a figure, for example
12.50."), a negative ("This amount cannot be negative.") or an ambiguous one ("1,250") is said under the field on
leaving it or on tapping "Open session", and nothing is sent; "12.555" is not ambiguous: it is €12,555.00, as in a
price. The notice the server puts under a field (the required float) goes as soon as that field changes, without
tapping "Open session" again; another field's stays until its own changes.
"Open session" is grey while
the business has not yet said its currency, because the float is read in it (without it, "1500" yen would
be saved as 150,000). If the currency cannot be read, the window says so ("The business's currency could not be read", with the
reason) and offers "Retry", which asks for it again; as soon as it arrives, "Open session" lights up.
Involved: CASH_REGISTER-F04, F09, SALE-F08

### CASH_REGISTER-F04 Sell only with the cash register open
<!-- from WORKBOOK.md sha256:b661fe8152fb -->
Status: done — Sales applies it when charging (SALE-F08): it asks Cash register whether the cash register
is open (see "Contract with Sales"). What is charged in cash with no shift because Cash register was off or
did not answer shows in "Sale lines in no shift" (F17), without losing anything.
Vertical: common
Actor: employee, system
Screen: Sell (from Sales)
Steps:
1. With "Turn on the cash register" on and no open session, the cashier tries to charge in cash.
2. Sales refuses it with "The cash register is closed: open a cash session to charge in cash." (409
   `sale.cash_register_closed`); by card, transfer or other it charges. A session open past its cut-off
   (F10) still lets charges through: what is charged shows in F17.
In: "Turn on the cash register" and whether there is an open session (`cash_register.session.current`).
Out: nothing of its own.
If it fails: if Cash register does not answer, Sales charges (the block gives way rather than stopping the
sales) and the charge appears in F17.
Involved: SALE-F08

### CASH_REGISTER-F05 Record cash in or cash out
<!-- from WORKBOOK.md sha256:f6a0d1e2be20 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, assistant
Screen: Cash register
Steps:
1. In the row of the open session, tap "Movement".
2. Choose "Cash in" (change brought from the safe) or "Cash out" (a payment to a supplier, a drop to the
   bank), type the "Amount" as a positive figure and the "Concept".
3. Tap "Register".
4. "Cash-in recorded (…)" or "Cash-out recorded (…)" shows; in the detail the movement appears (the cash
   out as negative) and the expected cash goes up or down.
In: type, amount and concept. From the screen the method is always cash; the assistant or the API can
also record card, transfer or other, which show in the list and in "Cash in" or "Cash out" but do not
count towards the expected cash. What another app records as its own (Tips) shows in the list, but not in
"Cash in" or "Cash out": it has lines of its own (F18).
Out: the movement, in the name of whoever records it (announces: `cash_register.movement.added`). The
sign is set by the system according to the type.
If it fails: "This cash-out would leave the drawer below zero and a negative balance is not allowed." if
the settings do not allow it; a zero ("Invalid amount"), unreadable, negative or ambiguous amount is said under the
field and nothing is sent (it is read as the float when opening the session); a field's notice goes as soon as
that field changes, without tapping "Register" again, and another field's stays until its own changes; the
session closed on another device: "That cash session is closed: a closed session takes no new
movements.". "Register" is grey while the business has not yet said its currency, because the amount is
read in it (without it, "1500" yen would be saved as 150,000). If the currency cannot be read, the window says so ("The business's currency could not be read", with the
reason) and offers "Retry", which asks for it again; as soon as it arrives, "Register" lights up.
If the server's answer does not arrive (the connection drops): "We couldn’t confirm whether the movement was recorded.
Recording it again won’t record it twice.", and the window stays open with what was written; pressing "Register"
again, if the movement had already been recorded, keeps that one and records no other. If something is changed first
and it had already been recorded, no other is recorded: "This movement was already recorded as it was before your
latest changes: it is in the session's detail. Recording again records another one.".
A wrong movement is neither edited nor deleted: the opposite one is recorded with a concept
that says why.
Involved: CASH_REGISTER-F01, TIP-F12

### CASH_REGISTER-F06 Count the drawer by notes and coins
<!-- from WORKBOOK.md sha256:b6d3db92121c -->
Status: done
Vertical: common
Actor: employee, manager, administrator
Screen: Cash register
Steps:
1. In the row of the open session, tap "Count".
2. Leave "Closing" (at the end of the shift) or choose "Opening" (to check the float); type how many of
   each note and coin there are; "Total counted" adds up as you go. With no table for the currency,
   type the total.
3. Tap "Register count".
4. "Count recorded · total counted …" shows and the count appears in the detail. If it was a "Closing"
   one, "Close session" opens straight away with "Counted cash" already filled in; the count closes
   nothing by itself.
In: the quantities per note and coin, or the total.
Out: the count with its breakdown (announces: `cash_register.count.added`). The total is added up by the
system with the currency's decimals; a total typed by hand (or sent through the API) is stored as it is
and prevails over the breakdown.
If it fails: a closed session, "That cash session is closed: a closed session takes no new movements."; a
note or coin that is not of the business's currency, under the breakdown; with neither breakdown nor
total, "Count the drawer: give its notes and coins or its total."; pieces that are no whole number ("1,5"),
"Enter a whole number of pieces." under their box, and the count is not registered; a total typed by hand that is not an amount says
so under the field on leaving it (it is read as the float when opening the session) and "Register count"
registers nothing.
If the server's answer does not arrive: "We couldn’t confirm whether the count was recorded. Recording it again won’t
record it twice."; pressing "Register count" again, if it had already been recorded, keeps that one and records no
other. If something is changed first and it had already been recorded: "This count was already recorded as it was
before your latest changes: it is in the session's detail. Recording again records another one.".
Involved: CASH_REGISTER-F09

### CASH_REGISTER-F07 Blind count: who sees the expected cash
<!-- from WORKBOOK.md sha256:3e16ff947b81 -->
Status: done
Vertical: common
Actor: administrator, manager, employee
Screen: Cash register, Session detail
Steps:
1. The administrator turns on "Blind count" in **Cash register → Settings** and saves.
2. During the shift, in the open session, the employee sees the Expected column empty; in the detail they
   see the float and "—" in Expected, Sales, Refunds, Cash in, Cash out and Comps, and in the list of
   movements only the cash in and out recorded by hand: neither the sales, nor the voids, nor the refunds,
   nor what another app records, as the tips, so there is nothing to add up the expected cash with. In
   "Counts" they see only the ones they made: a colleague's, which would give the expected cash, does not show
   to them until the session is closed. The manager,
   the owner and the administrator see everything: the table,
   the detail, the lists and the close window. Nor does the assistant tell it to whoever may not see it:
   the close's summary and its confirmation reach them without expected nor difference, and the
   assistant does not know them. If the setting is turned on with the detail open, what they may no longer
   see goes away by itself.
3. The cashier counts the drawer and closes the session without seeing the expected cash.
4. On closing, expected, counted and difference appear for everyone, and so do everyone's counts.
In: the "Blind count" setting and the permission to see the expected cash (manager, owner and
administrator).
Out: nothing new; what each one sees changes. The negative balance rule keeps working with the real
expected cash.
If it fails: nothing of its own.
Involved: CASH_REGISTER-F09

### CASH_REGISTER-F08 Review what is still pending before closing
<!-- from WORKBOOK.md sha256:a9824419fa02 -->
Status: done
Vertical: common
Actor: employee, manager, administrator
Screen: Cash register
Steps:
1. On opening "Close session", "Checking what is still pending…" shows.
2. If something is left, "Shift review" shows each pending thing: "Open checks: N" and their titles
   (Sales), "Kitchen tickets not served: N" and their tables or numbers (Kitchen: to prepare, being
   prepared or ready to serve) and "Prints not out yet: N" and their uses ("Receipts", "Kitchen", "Bar",
   "Labels"; Printing: what waits in the queue and what failed). The number counts them all, however many
   there are, and the first 20 are named; it changes by itself while the window is open. With nothing
   pending nothing shows.
3. The first "Close session" does not close: it warns "The shift will be closed anyway. Press again to
   confirm." and the button becomes "Close anyway".
4. The second click closes the session.
In: the open checks from Sales, the kitchen tickets in progress from Kitchen and the queue of Printing. If
Kitchen or Printing are not on in the business, they have nothing pending.
Out: nothing; it warns, it never prevents.
If it fails: if a reading cannot be done, "What is still pending could not be checked, so this review may
be incomplete."; if the other readings found something, it shows inside the notice and the confirmation
is asked for anyway; if not, it closes with a single click.
Involved: SALE-F17, SALE-F18, KITCHEN-F31, PRINTING-F01

### CASH_REGISTER-F09 Close the shift: expected, counted and difference
<!-- from WORKBOOK.md sha256:2c9e93f380a2 -->
Status: done
Vertical: common
Actor: employee, manager, administrator, assistant
Screen: Cash register
Steps:
1. In the row of the open session, tap "Close" (or arrive from a "Closing" count); or ask the
   assistant ("close the drawer with 250 € counted") and go on at step 5.
2. Type or check the "Counted cash" (it comes from the last closing count of that session; never from an
   opening one); if you may see the expected cash, "Expected in the drawer" and "Difference" show while
   you type. Add "Closing notes" if you want.
3. Tap "Close session" (twice if the shift review warned of something still pending).
4. "Session S-… closed · expected … · counted … · difference …" shows; the row becomes "Closed" with the
   three amounts fixed for good and "Open session" opens the window again.
5. With the assistant, before closing anything it shows you the close's summary: the session's number,
   the counted cash and, if you may see the expected cash, the expected cash and the difference (with the
   blind count it does not tell them to whoever may not see them: the assistant does not know them
   either), and whatever the shift review finds still open.
6. In that same answer, without you having to ask again, "Run this action?" shows with "Close in Cash
   register. Check each detail before you continue.", the
   session by its number (never by its internal code) and the counted cash and, in "What will happen", what closing gives: the "Session", the
   "Drawer" (if the session has one), the "Expected in the drawer" and the "Difference", in the business's
   currency (with the blind count, whoever may not see the expected cash does not get those two).
   Type "CONFIRM" and tap "Run it". That very session closes, in your name and with the three amounts,
   just as from the screen.
7. If you tap "Cancel", nothing closes: the session stays open and the assistant says so ("Not done,
   cancelled: Close in Cash register").
In: the counted cash and the notes, typed in the window or said to the assistant.
Out: the closed session with expected (float + cash sales and cash in − cash out, refunds and voids in
cash; what is charged or recorded by card, transfer or other does not count), counted and difference
(counted − expected: positive is over, negative is short), in the name of whoever closes (announces:
`cash_register.session.closed`). The Sales lines of the shift are copied into the session: whatever
happens afterwards (a void of a sale from yesterday) goes to the open shift, never to this one.
If it fails: "Type the counted cash to close the session." with the field empty (the screen always asks
for it; the required count setting enforces it on the assistant and the API too); an unreadable, negative or
ambiguous one is said under the field and closes nothing (it is read as the float when opening the session); the
server's reason under the counted cash goes as soon as it is typed again. "Close session" is grey
while the business has not yet said its currency, and the last closing count is not written in the field
until then: the counted cash is written and read in it (without it, "1500" yen would be saved as 150,000
and a count of 1500 yen would show as "15.00"). If the currency cannot be read, the window says so ("The business's currency could not be read", with the
reason) and offers "Retry", which asks for it again; as soon as it arrives, "Close session" lights up. If another device
closed it before, "That cash session is closed: a closed session takes no new movements." (two closes at
once: one closes, the other gets this notice). To the assistant, if the count is required and you do not
say how much you counted, it asks for it with that same notice and no confirmation shows; if the
summary's session is closed on another device before you confirm, no other one closes: the closed drawer
notice shows. A session closed by mistake is not reopened: another one is opened with the real cash as
its float.
Involved: CASH_REGISTER-F06, F07, F08

### CASH_REGISTER-F10 Close by itself the drawer forgotten at the end of the day
<!-- from WORKBOOK.md sha256:eccafffe3bb5 -->
Status: done — the close is applied when opening the next session, and at the cut-off time the Hub does it
on its own
Vertical: common
Actor: system
Screen: none
Steps:
1. The administrator turns on "Daily auto-close" and chooses the time (4:00 AM by default).
2. With a session open and the setting on, the Hub knows when the first cut-off since it was opened comes
   (in business time) and at that time closes the session still open from before that cut-off; one opened
   after the cut-off is not touched. With no session open or the setting off, the Hub does not enter the
   business for this. A Hub that was stopped during the cut-off closes it as soon as it is back, and so does
   whoever opens the cash register in the morning: the old one closes by itself before the new one opens.
3. In Cash register the session appears "Closed", with "Closed by itself" in the detail, its expected cash
   at the cut-off and Counted and Difference empty.
In: the setting, the time and the business's time zone.
Out: the session closed at the cut-off time, with no count and no person (announces:
`cash_register.session.closed` once per session). While it is still open past the cut-off, its figures
stop at the cut-off and whatever is charged afterwards already shows as "Sale lines in no shift" (F17),
also in the window to open the next one, to count it in its float; it never goes into the old one or the
new one.
If it fails: with the setting off nothing closes. A session past its cut-off takes no movements, counts or
close: "Session S-… was due to close by itself at 4:00 AM: open a new session (this one closes then)." (409
`cash_register.session_auto_close_due`).
Involved: CASH_REGISTER-F17

### CASH_REGISTER-F11 Look up a session and review a discrepancy
<!-- from WORKBOOK.md sha256:0165adb90ab9 -->
Status: done
Vertical: common
Actor: manager, administrator, employee
Screen: Session detail
Steps:
1. In Cash register, tap "Detail" or tap the row of a session in the list, open or closed. The employee has in the
   list their own sessions (the ones they opened or closed) and the open one, even if someone else opened it: it is
   the drawer they charge into, count and close. The manager, the administrator and the owner have everyone's.
2. Read the summary: who opened and closed, the drawer, the float, the sales by payment method, refunds,
   cash in, cash out, comps apart (they are a cost, not cash; whoever does not see the costs sees them as "—"),
   expected, counted, difference and the notes. The figures are the whole drawer's: also what a colleague
   charged while the session was open. Whoever opened, closed, counted or recorded a movement shows by their
   name or, if they have none, by what goes before the @ of their email, never the whole email, also in
   earlier sessions. What no person did (a sale paid online, an automation, a recovery from a separate copy) says
   "Done by the platform", in the movements, in the counts and in who opened and closed.
3. Go over Movements: each sale is named by its document, with the number Invoicing gave it, the one on its
   paper ("Receipt TICKET-2026-000031", "Invoice FACT-2026-000012") or, while it has none, with the sale's; a
   refund, "Refund of …", and a void, "Void of …", carry that of their sale's document; a movement recorded by
   hand shows its concept. A document issued later shows in a shift already closed too. The payment method of each
   line reads as in Sales, in the language of whoever looks at it ("Cash", "Online payment"). And go over Counts.
4. To send it to someone else, tap **Copy link**: whoever opens that link sees the same session.
5. Tap "Back": it goes back to the list as it was or, when it was opened from a link, to the list.
In: the chosen session; the number and the document of each sale, from Sales.
Out: nothing; it is read-only.
If it fails: "Could not load the session detail" or the error of each table with "Retry". Another employee's
session does not exist for whoever does not see everyone's: by its link, its number or the assistant, "That cash
session does not exist.", like one that does not exist, and the same for its
movements, its counts and its report.
Involved: SALE-F28, BASE-F119

### CASH_REGISTER-F12 See the cash register on the home panels
<!-- from WORKBOOK.md sha256:845d4cbbf465 -->
Status: done
Vertical: common
Actor: manager, administrator, employee
Screen: Home; Cash register
Steps:
1. On the **Home**, the "Cash register (current session)" panel shows by default with the expected cash in
   the drawer of the open session, in the business's currency, and moves by itself with every charge,
   every movement, the opening and the close; with no open session it says "No data". Only whoever may
   see the expected cash on a blind count has it (the owner, the administrator and the manager); the
   employee, who counts blind, does not.
2. "Recent discrepancies" is added with ⋮ ("Customize panel"), where it is grouped under "Cash register":
   a line for each of the last eight closed sessions, from the one closed latest to the oldest, with its
   number and its difference with its sign and its cents. Whoever sees the sessions has it, with the ones
   they see: the employee, their own.
3. Also, in **Cash register**, two cards show above the table. "Current session" shows the "Expected in
   the drawer" of the open session and its number, and moves by itself with every charge and every
   movement; with no open session, "No open session.".
4. "Recent discrepancies" shows the difference of the last eight closed sessions you see, from the one closed
   latest to the oldest, with its sign and its cents and a bar as long as the difference: red if short,
   green if over. A session closed by itself, with no count, shows "—".
In: the open session, the closed sessions and the business's currency.
Out: nothing.
If it fails: "The cash figures could not be loaded." with "Retry"; on the Home, a panel that cannot be
read says "Unavailable". With the blind count, whoever cannot see the expected cash sees "—" in **Cash
register** and has no expected cash panel on the Home. With no closed sessions, "No closed sessions
yet." (on the Home, "No data").
Involved: CASH_REGISTER-F07, F09

### CASH_REGISTER-F13 Record in the cash register each payment of a sale
<!-- from WORKBOOK.md sha256:c10f3af0290f -->
Status: done
Vertical: common
Actor: system
Screen: Cash register, Session detail
Steps:
1. The cashier charges in **Sales & POS → Sell**.
2. Without anyone typing anything, the open session gets a "Sale" line for each payment method of the
   charge: with a split payment, one in cash and another one by card.
3. Each line carries what that payment method covered, not what was handed over: the change has already
   left the drawer.
4. Only the cash ones raise the expected cash; the card, transfer or other ones show in the list and in
   "Card sales" or "Sales with other payment methods". The cost of the comps goes apart, once per sale, to
   "Comps".
In: the charges from Sales (the sale, its payment methods with their type and amount, and the cost of the
comps).
Out: the line in the open session, at once (the screen refreshes by itself with the notice
`sale.sale.completed`). A zero-total sale with no comps leaves nothing; an all-comp one leaves a
zero-amount line with its cost.
If it fails: with no open session, the charge is not lost: it shows in "Sale lines in no shift".
Involved: SALE-F01, SALE-F02, SALE-F03, SALE-F15

### CASH_REGISTER-F14 Offset a voided sale in the cash register
<!-- from WORKBOOK.md sha256:e67a9a761cd8 -->
Status: done
Vertical: common
Actor: system
Screen: Cash register, Session detail
Steps:
1. Someone voids in Sales a sale already charged.
2. The session open at that moment gets a "Void of …" for each payment method of the sale; the cash one
   lowers the expected cash. The line of the sale is not touched.
3. It always goes to the shift open when voiding, even if the sale is from a shift already closed: the
   closed one does not move and, in the open one, the void counts in "Refunds".
4. Voided in the same shift, the sale and its void offset each other: they count neither in "Sales", nor in
   the sales of its payment method, nor in "Refunds", nor in "Comps", neither in the detail nor in the
   printed report. "Movements" shows both.
In: the voided sale and when it was voided (`sale.sale.voided`).
Out: the void line. Each void is recorded only once.
If it fails: with no open session, the void shows in "Sale lines in no shift". Voiding corrects nothing fiscal: the
receipt stays issued.
Involved: SALE-F30

### CASH_REGISTER-F15 Record a refund in the cash register
<!-- from WORKBOOK.md sha256:27e273a4ca78 -->
Status: done
Vertical: common
Actor: system
Screen: Cash register, Session detail
Steps:
1. Someone makes in Sales a refund, total or partial, of a sale from today or from another day.
2. The open session gets a "Refund of …" for each payment method the money goes back through.
3. What counts is how the money goes back, not how it was charged: a card sale refunded in cash lowers
   the expected cash; a cash one refunded to the card does not touch it.
In: the refund with its payment methods and amounts (`sale.sale.refunded`).
Out: the refund line. Each payment method of each refund is recorded only once.
If it fails: with no open session, the refund shows in "Sale lines in no shift".
Involved: SALE-F31

### CASH_REGISTER-F16 Print the session report (X or Z)
<!-- from WORKBOOK.md sha256:bb3c6b73fa24 -->
Status: done
Vertical: common
Actor: manager, administrator, employee
Screen: Session detail
Steps:
1. In the detail of a session, tap "Print".
2. With **Printing** on and an active receipt printer, the report goes to its queue and "Sent to Till."
   shows (or "Sent to print." if it has no printer assigned); the device with that printer prints it on paper. If
   no device prints it now, the notice says the report waits in its queue until the one next to it is on and set up
   in Printing → Devices ("In Till's queue, but no device is printing now: …"), never "Sent to …". With the session
   open it is the "Partial report (X)"; closed, the "Cash closing (Z)".
3. The paper carries the session number with its X or its Z, who opened it (X) or closed it (Z; "Closed by
   itself" if it closed by itself), named as in the detail, the float, the expected cash and, line by line, the sales by payment
   method, refunds, cash in, cash out, comps (only if whoever prints sees the costs), the tips, the expected cash
   and, in the Z, the counted cash and the discrepancy.
4. With Printing not on or with no active receipt printer, the device's print dialog shows with the same
   report (in the queue it would wait forever): the browser's or, in the installed app, its print screen
   (the system's dialog, with the printer or "Save as PDF"), titled with the report and the session ("Cash
   closing (Z) · S-…").
In: the summary of the session, the same one the screen shows.
Out: a job in the receipt queue of Printing (or the device's paper). Each "Print" is a new paper.
If it fails: "Could not print." with the reason from Printing (for example, no permission to print); if the
installed app does not open its print screen, with its own ("…: this version of the ERPlora app cannot
print; update it", "…: the device's print service did not open"…). With the blind count, whoever cannot
see the expected cash does not see "Print" in an open session (the report carries the expected cash); in a
closed one they do. The report of a session they do not see (another employee's) is not printed: "That cash
session does not exist."
If the assistant is asked ("print the X report of the till"), it is only done if an active receipt printer takes it;
if not, nothing is printed and its receipt says it was not done, with the reason: "No receipt printer takes this
report: open the session to print it on this device.". If the printer takes it but no device that is on prints it,
the assistant says it stays in its queue, never that it was printed.
Involved: CASH_REGISTER-F11, PRINTING-F17, BASE-F97

### CASH_REGISTER-F17 See the sale lines in no shift
<!-- from WORKBOOK.md sha256:ee07b767e189 -->
Status: done
Vertical: common
Actor: employee, manager, administrator
Screen: Cash register
Steps:
1. In Cash register, "Sale lines in no shift: N sale lines fell in no session · … in cash" shows when a
   line from Sales fell in no shift:
   - with the cash register closed: what was charged, voided or refunded since the last shift, with no
     open session;
   - with a session forgotten past its auto-close: what came after that time;
   - with a session open: the stragglers of the previous shift, confirmed while it was being closed (its Z
     no longer picks them up).
2. Tap "View" to see the list (when, type, amount, method, document and who), 50 per page; on a phone, the
   next ones load when you reach the end of the window. It is read-only: a single button, **Close**.
3. When opening the session, count that cash in the float: it is already in the drawer (the opening window
   reminds you).
In: the charges, voids and refunds from Sales that fell in no session.
Out: nothing; it warns. With "Turn on the cash register" off there are no shifts to keep and it does not
warn.
If it fails: nothing of its own.
Involved: CASH_REGISTER-F04, F10, F13

### CASH_REGISTER-F18 See the tips in the cash register
<!-- from WORKBOOK.md sha256:e1372f7d7d4a -->
Status: done
Vertical: common
Actor: system, employee, manager
Screen: Cash register, Session detail
Steps:
1. With the Tips app turned on, someone records a tip, adjusts it or voids it.
2. Without anyone typing anything, the open session gets its line: "Tip" in cash or by card, or "Tips paid
   out" what goes out in cash, with the sale's number in the concept.
3. In the **Session detail**, the summary shows them apart from the sales, the cash in and the cash out: "Tips in
   cash", "Tips by card" (and with other payment methods, if there were any) and "Tips paid out". A tip by card or
   with another payment method that is lowered comes off its line; "Tips paid out" is what left the drawer in cash.
   With the blind count, whoever does not see the expected cash does not see them while the session is open, neither
   in the summary nor in **Movements**, as the other figures.
   In **Movements**, each of those lines says "Tips" as its type, not "Cash in" or "Cash out".
4. Only cash touches the expected cash: a cash tip raises it (it is in the drawer) and a tip paid out in cash
   lowers it (it left the drawer); a card tip does not. That way the count squares at closing.
5. The X or Z report carries the same lines, just before the expected cash, and the "Close session" window
   shows them just above "Expected in the drawer", which counts the cash tips.
In: the cash in and cash out that Tips records in the open session, marked as its own
(`cash_register.movement.add`).
Out: the lines in the session (announces: `cash_register.movement.added`), with the name of the app that
records them. The sales figures do not change: a tip is never a sale.
If it fails: with "Turn on the cash register" on and no open session, Tips refuses a cash tip with its notice; with
the cash register off, or by card with no open session, the tip is kept in Tips and goes into no session. A tip line is not corrected with a movement by hand: it is
adjusted or voided in Tips, which records the difference in the open session; the closed one is never
touched.
Involved: TIP-F02, TIP-F03, TIP-F04, TIP-F05, TIP-F06, TIP-F12, CASH_REGISTER-F09, CASH_REGISTER-F16

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:d2c19de41c95 -->

Everything can be asked for through the screens, the assistant (by voice or by text, with the person's own
session) and the API, with the same rules and the same permissions. Designed for voice: a session is named
by its number ("S-261014-0001") and, if it is not said which one, the open one is meant ("close the cash
register", "record a cash out of €20"); a drawer, by its name. The assistant's confirmation says them the
same way: the session it counts, records in, closes or prints, by its number, and the drawer it opens or
changes, by its name, never by its internal code; it reads them with the permissions of whoever asks, so
it names none to whoever may not see the sessions.

Through the assistant, the session and the drawer said in words are looked for as the action will look for them, and
the card shows what it finds: "Drawer: Barra" when "barra" was said. A number that belongs to no session, or is only
part of that of several, a session already closed when counting, recording or closing, and a name that is that of no
drawer (or only part of that of several, or that of a deactivated one when opening) bring no card: the assistant hears
that it does not exist and asks which one. The same when counting, recording or closing without saying the session
when none is open. The "yes" only holds for what the card showed: if before confirming the drawer changed its name and
another took the one said, or the open shift is already another one, nothing is touched and the new card comes up.

### What it offers: queries (they read and change nothing)
<!-- from WORKBOOK.md sha256:5eda7fc50956 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The cash register settings (the default ones if they were never saved, with no save date) | view sessions | F01 | `cash_register.settings.get` |
| The drawers, with search by name, an active filter and pages (up to 100) | view sessions | F02, F03 | `cash_register.register.list` |
| One drawer by its id, active or not: its name (the one the assistant's confirmation says) | view sessions | F02, F03 | `cash_register.register.get` |
| The sessions, from the most recent to the oldest (or by when they were closed), with search by number, filters (status, number, drawer, dates and amounts) and pages | view sessions | F03, F09, F12 | `cash_register.session.list` |
| The open session with its expected cash (if whoever asks may see it), whether the cash register is turned on and the sale lines in no shift (how many and their cash) | view sessions | F04, F10, F12–F15, F17 | `cash_register.session.current` |
| A session (by id or number) with its summary: sales by payment method, refunds, cash in, cash out, what other apps record (tips), comps, expected, counted and difference | view sessions | F11, F13–F16, F18 | `cash_register.session.get` |
| The movements of a session (or the sale lines in no shift), each sale with the number of its document, with search (by concept, document or sale number), filters and pages; with the blind count, to whoever cannot see the expected cash, only those recorded by hand in the open session | view movements | F07, F11, F13–F15, F17 | `cash_register.movement.list` |
| The counts of a session, with pages; with the blind count, to whoever cannot see the expected cash, only their own while the session is open | view counts | F06, F07, F09, F11 | `cash_register.count.list` |
| The close's summary of a session (the open one if none is said) with the counted cash: its number, the counted cash and, if whoever asks may see it, the expected cash and the difference, and what the shift review finds open; it closes nothing | close | F08, F09 | `cash_register.session.closing_summary` |
| The business's currency, its decimals and its notes and coins | view sessions | F06, F12 | `cash_register.currency.get` |
| The session a count, a cash in or out or a close goes to, as the action looks for it: the one said or, if none is said, the open one, always open and not past its cut-off; what the assistant's card reads to name it and what it checks before showing it; it is no tool of the assistant and has no route in the API; it asks for what those actions ask for, any of their three permissions | count, record or close | F05, F06, F09 | `cash_register.session.find` |
| The drawer a shift opens at, the same way: the one said, among the active ones, or the only active one if none is said; none if there are several and none is said | open | F03 | `cash_register.session.drawer` |
| The drawer that is changed, the same way: by its id or its name, also a deactivated one | settings | F02 | `cash_register.register.find` |

All of them can be followed live.

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:3a623f41843a -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Saves the settings (only what is sent) | settings | F01 | `cash_register.settings.update` |
| Adds a drawer | settings | F02 | `cash_register.register.create` |
| Changes the name of a drawer or deactivates and reactivates it | settings | F02 | `cash_register.register.update` |
| Opens a session with its float | open | F03, F10 | `cash_register.session.open` |
| Closes a session with the counted cash | close | F09 | `cash_register.session.close` |
| Closes the sessions forgotten at the cut-off of the day | close | F10 | `cash_register.session.auto_close` |
| Records cash in or cash out (also the one another app records, such as Tips, marked as its own) | record | F05, F18 | `cash_register.movement.add` |
| Registers a count | count | F06 | `cash_register.count.add` |
| Prints the X or Z report of a session on the receipt printer; without an active receipt printer, it fails and says why, and the screen prints it on the device | view sessions | F16 | `cash_register.session.print` |

### What it announces
<!-- from WORKBOOK.md sha256:4ac960fe41ee -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| Settings saved | Saving the settings (also the first save with no changes) | Which fields changed (none in that first save) | `cash_register.settings.updated` |
| New drawer | Adding a drawer | Which one | `cash_register.register.created` |
| Drawer changed | Renaming, deactivating or activating it | Which one | `cash_register.register.updated` |
| Session opened | Opening | The session, its number, the float and who | `cash_register.session.opened` |
| Session closed | Closing (by hand or by itself) | The session, its number, expected, counted, difference and whether it closed by itself | `cash_register.session.closed` |
| Movement recorded | Recording cash in or cash out | The session, the type, the amount, the method and the app that records it (empty if by hand) | `cash_register.movement.added` |
| Count registered | Registering a count | The session, the type and the total | `cash_register.count.added` |

### What it reacts to
<!-- from WORKBOOK.md sha256:2b4a9d53958f -->

To nothing: it needs nobody's notices. It reads the lines of Sales from Sales, its requirement, at the
moment they are looked at; the screens refresh with `sale.sale.completed`, `sale.sale.voided` and
`sale.sale.refunded`, and the movements also with `sale.sale.invoiced` (the document issued after the charge).
The shift review refreshes with what changes Sales' open checks, Kitchen's tickets and Printing's queue
(`PENDING_EVENTS` in `events.py`).

### What it needs from other apps
<!-- from WORKBOOK.md sha256:ab993ccacdef -->

- **Sales & POS** (requirement): the charges, the voids (the voided sale and when) and the refunds, read
  from Sales; the open checks for the shift review.
- **Kitchen** (no requirement; only if it is on): the kitchen tickets in progress for the shift review
  (KITCHEN-F31), in the close window and in the assistant's close summary.
- **Printing** (no requirement; only if it is on): what waits or failed in the queue, for the shift review
  (PRINTING-F01), and the receipt queue for the X or Z report (PRINTING-F17).
- **Platform**: the business's currency and its decimals (`base.business.get`, its country's), for the amounts,
  the count by notes and coins and the X or Z report.
- **Indexes of Sales for these readings** (done, `sale/0005_cash_register_indexes`): partial ones on
  `sale_sale(voided_at)` and `sale_refund(created_at)`, so that the readings of voids and refunds by time
  window do not go through the whole table.

### Contract with Sales (CASH_REGISTER-F04)
<!-- from WORKBOOK.md sha256:401277b25b6a -->

Cash register cannot touch Sales, and Sales does not require Cash register (it would be a cycle). The
block on charging in cash with the cash register closed is done by Sales like this (done; tested against
this app with real sales):

1. Before charging with a cash-type method, Sales calls the operation
   `cash_register.session.current` by its name (`live.operations.get`; CLAUDE.md "Apps": the operations
   of another app by name, with its permission and its active app), with the session of whoever charges.
2. If the answer carries `required: true` and `session: null`, it refuses the charge with 409
   `sale.cash_register_closed` ("The cash register is closed: open a cash session to charge in cash.").
   Only cash: card, transfer and others always charge.
3. If Cash register is off in the Hub or the call fails, Sales charges anyway (the block gives way rather
   than stopping the sales).
4. The Sell screen is not replaced: the refusal is read at the charge, with a button that opens Cash
   register's opening window over it (CASH_REGISTER-F03). Sales mounts it by its name, `OpenSessionModal`,
   without importing Cash register; if it cannot load, the button takes you to **Cash register** to open
   the session there.

What Sales says about this is in its WORKBOOK (SALE-F08). What is charged in cash with no shift because
Cash register was off or did not answer is seen in CASH_REGISTER-F17.

### Who uses it
<!-- from WORKBOOK.md sha256:0c7f5868d01d -->

| App | What for | Service |
|---|---|---|
| Sales & POS | Knowing whether it can charge in cash (F04) | `cash_register.session.current` |
| Tips | Recording what comes in and goes out of tips (F18) | `cash_register.movement.add` |

### Who can do what
<!-- from WORKBOOK.md sha256:31416925be6b -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| View sessions, settings, drawers and currency | yes | yes | yes | yes | `cash_register.view_session` |
| See everyone's sessions (without it, only the ones they opened or closed and the open one) | yes | yes | yes | no | `cash_register.view_all_sessions` |
| Open a session | yes | yes | yes | yes | `cash_register.add_session` |
| Close a session | yes | yes | yes | yes | `cash_register.close_session` |
| View movements | yes | yes | yes | yes | `cash_register.view_movement` |
| Record cash in and cash out | yes | yes | yes | yes | `cash_register.add_movement` |
| View counts | yes | yes | yes | yes | `cash_register.view_count` |
| Register counts | yes | yes | yes | yes | `cash_register.add_count` |
| See the expected cash with the blind count | yes | yes | yes | no | `cash_register.view_expected_totals` |
| Settings and drawers | yes | yes | no | no | `cash_register.manage_settings` |

The roles arrive from the SaaS with a prefix (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).
