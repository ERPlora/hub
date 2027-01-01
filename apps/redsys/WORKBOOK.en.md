## What it is for and who it is for
<!-- from WORKBOOK.md sha256:27611b48436e -->

Redsys lets the customer sitting at a table pay their check by card from their phone: they scan their table's QR, see
what they have had, pay on their bank's secure page and stop by the till to pick up their receipt. At the POS the check
is paid and the table free. It is for the business that already has its bank's online card terminal: the money goes
straight to its account and ERPlora charges nothing per payment.

### In detail
<!-- from WORKBOOK.md sha256:4e45f9c4ee70 -->

- **The whole check is paid**, what is left to charge on the table's check. Splitting it or paying a part is done with
  the staff, at the POS.
- **The card never goes through the Hub.** The customer types it on Redsys's page, which also does the bank's check (the
  code on the phone or the bank's app). If the business's bank has Bizum on in that terminal, the same page offers it.
- **Only Redsys's confirmation counts**, signed with the business's key. Whether the customer's phone comes back to the
  table's page or not does not matter: they may close it first.
- **It is charged like any check**: the sale, its receipt with its fiscal document, what goes to the kitchen and the
  table set free come from the usual charge, with the payment method "Online payment".
- **Nobody pays twice.** The check is not locked at the POS while the customer pays; if the waiter charges it or changes
  it before the confirmation arrives, the customer's payment is returned in full, on its own.
- **The receipt is picked up at the till.** It comes out of the receipt printer when the payment is confirmed; if it did
  not, the notification centre asks for it and it is printed from **Online payments**.
- **Refunding or voiding the sale at the POS** returns the money to the same card.
- **Orders ahead** for pickup and delivery are paid when collected or received, with this app or without it.
- **Nothing is charged in test**: a payment made with the test terminal shows that the details are right and the table's
  check stays open.
- The Hub keeps nothing of the customer or their card: only the amount, the order number and the bank's authorisation
  code.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:d447480c016e -->

- The **owner** and the **administrator** enter the terminal's details and turn on paying from the table.
- The **manager** decides what is done with an unconfirmed payment and with a refund Redsys has not made; the owner and
  the administrator do too.
- The **employee** sees the online payments and prints the receipt of the customer who stops by the till.
- The **assistant** (by voice or text, with the session of whoever speaks) does the same, except changing the settings
  (the terminal's details, its key and paying from the table), for which it gives the link to **Settings**: "which table
  payments are unconfirmed?", "print the receipt of what table 4 paid on the phone".
- On the other side, the **customer** only uses their phone, with no account and no installed app.

## Reference adopted
<!-- from WORKBOOK.md sha256:810e22c9803a -->

**Odoo, WooCommerce, GloriaFood and Qamarero** let the business bring its own payment gateway, which is what someone who
already has their bank's online terminal asks for; **Toast, Lightspeed, Square and Sunday** let the whole check be paid
from the phone and close it on their own at the POS (table and links in "Market decisions"). The terminal's details are
those Odoo and WooCommerce ask for with Redsys. Against a double charge, Lightspeed does not let anyone pay above what is
left: here the charge checks it and, if it does not match, the payment is returned. An unconfirmed payment is decided by
a person, like a pending WooCommerce order, and a refund the gateway does not make can be marked as made by hand, like
its manual refund. Nobody is charged in test, as in Odoo, which does not show customers a method in test mode.

## Before you start
<!-- from WORKBOOK.md sha256:d2dbbc1b6038 -->

1. Get a Redsys online terminal from your bank and have at hand the **merchant code**, the **terminal** and the **secret
   key** used to sign, shown in Redsys's portal. Ask the bank to allow refunds from outside the portal (by REST).
2. In Redsys's portal, in your merchant's details, turn on the online notification **by HTTP** and **synchronous**.
3. Turn on **Redsys**. It needs **Sales**, which it turns on with it. For tables to pay, **Online orders** is needed too,
   with each table's QR already printed.
4. In **Redsys → Settings**, enter the details with the **Test** environment, turn on **Pay the check from the table** and
   make a payment from a table's QR with one of Redsys's test cards: "Test payment" shows up in **Online payments**.
5. Change the details to those of the **Live** environment. From then on customers really pay.

## Screens
<!-- from WORKBOOK.md sha256:b0b7eaf1d8ac -->

The **Redsys** menu has two tabs: **Online payments**, which everyone who charges sees, the employee too, and
**Settings**, which only the owner and the administrator see. What the customer sees is not in the menu: it is the page
their table's QR opens on their phone, the one of Online orders.

### Online payments
<!-- from WORKBOOK.md sha256:3f03920f3d43 -->
Here are the payments customers have made or started from their table's QR, from the most recent to the oldest, each with
its status; the date, the check, the amount, the order and the status sort them when their header is tapped. From here you print the receipt of whoever stops by the till, decide what happened to a payment Redsys has
not confirmed and settle a refund that has not gone out. While there is a receipt to print or a refund to settle, the
notification centre says so and brings you here.

#### Detail
<!-- from WORKBOOK.md sha256:d5006ad234aa -->
Menu **Redsys → Online payments**. List: When (the time if it is today, "Yesterday", or the date, on the business's
clock), Check (the title of the Sales check, "Table 4"), Amount (with "Returned €5.00" below it if a part has been
returned; when its column is narrow, that is what leaves, and it reads on hovering over it or in the detail), Order (the
number the payment has in Redsys's portal), Status and Receipt ("Printed", "To print" or "—" with no sale); when it does not fit, what leaves waits under the opened row: the order and the receipt first, the amount and
the status last. The statuses:

- **Unconfirmed**: the customer went to Redsys's page and the confirmation has not arrived yet. They may be paying, may
  have left it halfway, or the notice may have been lost.
- **Paid**: the check is charged. Its sale opens from the detail.
- **Not paid**: the bank did not authorise it, the customer cancelled it or a person marked it as not paid.
- **Refund pending**: there is money to return that Redsys has not returned yet, with its reason.
- **Returned** and **Partly returned**: Redsys has returned the money, all of it or a part.
- **Test payment**: it was made with the test terminal and charged nothing.

Search "Search check or order…" and a **Status** filter; 50 per page; on the table's bar, **Download** (BASE-F138). Per row, depending on its status: **Print receipt**
(the receipt icon) on a payment with a sale; **Mark as paid** (the check mark) and **Mark as not paid** (the cross) on an
unconfirmed one; **Retry** and **Mark as returned** (the check mark) on one with a pending refund (with more than one to
settle, they open its detail to choose it). Whoever cannot decide payments only sees **Print receipt**. It updates on its own. In a business with Online orders off, a notice says "Turn on Online
orders so that tables can pay." to whoever can turn apps on.

#### Payment detail (window)
<!-- from WORKBOOK.md sha256:5e784eeb1c6b -->
It opens by touching the row: the check and what was paid, line by line with its amount and, under them, what the
check's discount took off, if there was one; the amount, the order number and
the bank's authorisation code; the environment if it is the test one; the sale, with its number, which opens its document
in Sales for whoever can see it; each refund with its amount, when and how it ended, with **Retry** and **Mark as
returned** on the one left to settle; and, if a person decided it, who and when. It has its own address: on a reload or
when its link is opened, also in another tab, it comes back open, and on a phone it takes the whole screen. At the top,
beside close, **Copy link** (the icon alone) copies that address and says "Link copied". The browser's or the phone's
Back closes it and leaves the list as it was.

### Settings
<!-- from WORKBOOK.md sha256:0ec93d7e8b01 -->
Here you enter the details of the online terminal your bank gave you, choose whether the test or the live one is used and
turn on or off customers paying their check from the table.

#### Detail
<!-- from WORKBOOK.md sha256:7a4f942c70eb -->
Menu **Redsys → Settings**. **Merchant code (FUC)**, **Terminal** and **Secret key**; below the key, "The signing key
from the Redsys portal. There, turn on the online notification by HTTP and synchronous.". Once saved, the key is not
shown again: the field says "Saved" and is only typed to change it. **Environment**: **Test** (the default) or
**Live**. **Pay the check from the table**, off by default, with "The customer sees their check on their table's page
and pays it by card." below; without the full details it cannot be turned on. **Save**, off without changes. With the
**Test** environment and paying from the table on, a notice says "You are in test: customers see the payment, but
nothing is charged.". It updates on its own if another person changes the settings.

#### Table page (the customer, without a session)
<!-- from WORKBOOK.md sha256:4913404b7d20 -->
It is the **Table page** of Online orders, the one their table's QR opens and from which they order, in the phone's
language (Spanish or English). With the table's check open with something left to charge, **See the check · €25.50**
shows at the top and opens **Your check**: each line with its quantity, what it comes with and its amount, the discount
if there is one and the total, also what the waiter noted and what another phone at the table ordered. With paying
from the table on, at the bottom, **Pay by card · €25.50**. An order that was sent and that the restaurant has not accepted yet is
not on the check. Back from the bank, at the top, **Your payment** with the amount and its status:

- **We are confirming your payment**, while the confirmation arrives; it updates on its own. After two minutes, "We do
  not have your bank's confirmation yet. Check with the staff before paying again.".
- **Payment confirmed**, with "Stop by the till to pick up your receipt.".
- **The payment was not made**, with "Try again or pay with the staff.".
- **We are going to return your payment** and, once Redsys has returned it, **We have returned your payment**, with "The
  check had changed while you were paying. Ask the staff.".
- **Test payment**, with "Nothing was charged and the check is still open. Pay with the staff.".

## States of each screen
<!-- from WORKBOOK.md sha256:0b2eedc0fb62 -->

| Screen | Loading | Empty | Error | No permission / app off |
|---|---|---|---|---|
| Online payments | the list loading; while it is being decided, printed or retried, that row's buttons wait | "No online payments yet", with "They will show up here when a customer pays from their table's QR."; with a search or a filter, "No results" | the list's with **Retry**; an action's, in a brief notice with its reason | "You do not have permission" / "This app is not available in this business" (BASE-F26) instead of the list |
| Payment detail (window) | "Loading…" | does not apply | "The payment could not be loaded." with **Retry** | whoever sees the list opens it |
| Settings | "Loading…"; while saving, **Save** waits | does not apply: until saved, the defaults | "The settings could not be loaded." with **Retry**; saving's, below its field or in a notice above **Save** | whoever cannot change the settings does not see the tab |
| Table page (the check and the payment) | "Loading your check…"; on paying, **Pay by card** waits until the bank's page opens | with no open check or nothing left to charge, the check does not show | "Your check could not be loaded." with **Retry**; paying's, above the button, with its reason; if the payment's status cannot be refreshed, "Reconnecting…" and what is shown stays | with the app or paying from the table off, the page is the usual one |

"Reconnecting…" while the live connection comes back (what is shown stays).

## Flows
<!-- from WORKBOOK.md sha256:9917f249e7fd -->

| ID | Flow | Status | Vertical |
|---|---|---|---|
| REDSYS-F01 | Enter the details of the bank's online terminal | done | restaurant |
| REDSYS-F02 | Turn on paying the check from the table | done | restaurant |
| REDSYS-F03 | The customer pays their table's check by card | done | restaurant |
| REDSYS-F04 | The customer sees whether their payment was made | done | restaurant |
| REDSYS-F05 | Charge the check when the payment is confirmed | done | restaurant |
| REDSYS-F06 | Return on its own a payment that can no longer be charged | done | restaurant |
| REDSYS-F07 | Give the receipt of an online payment at the till | done | restaurant |
| REDSYS-F08 | Look up the online payments | done | restaurant |
| REDSYS-F09 | Decide an unconfirmed payment | done | restaurant |
| REDSYS-F10 | Return to the card a refunded or voided sale | done | restaurant |
| REDSYS-F11 | Settle a refund Redsys has not made | done | restaurant |

### REDSYS-F01 Enter the details of the bank's online terminal
<!-- from WORKBOOK.md sha256:50bdb8670a21 -->
Status: done
Vertical: restaurant
Actor: owner, administrator
Screen: Settings
Steps:
1. Open **Redsys → Settings** and type the **Merchant code (FUC)**, the **Terminal** and the **Secret key** your bank gave
   you.
2. Choose the **Environment**: **Test**, with the details of the test terminal, or **Live**. On a Hub that is not the
   production one, **Live** is off and below it says "The live environment can only be chosen in the production Hub.".
3. Press **Save**. The key is no longer shown: the field says "Saved" and, to change it, another one is typed over it.
4. Make a test payment from a table's QR: if a detail is not the right one, Redsys's page says so and no "Test payment"
   arrives in **Online payments**.
5. When you have the live details, type them, choose **Live** and save. It applies from the next payment on.
In: the merchant code, the terminal, the key and the environment the person types.
Out: the settings saved, with the key encrypted, who and when; notice `redsys.settings.updated`, which says which fields
changed and never the key. Nothing returns the key: not the screen, the API, a log or the assistant.
If it fails: nothing is saved and the notice says the reason. If this Hub cannot store keys safely, "The secret key cannot
be saved right now.". The **Live** environment can only be chosen in the production Hub. The Hub does not check the
details on its own: Redsys says a wrong one on the first payment. If the assistant is asked to save the key or change
these details, it answers that it is done in **Settings** and gives the link.
Involved: REDSYS-F02, REDSYS-F05, REDSYS-F10

### REDSYS-F02 Turn on paying the check from the table
<!-- from WORKBOOK.md sha256:5142f8e7536c -->
Status: done
Vertical: restaurant
Actor: owner, administrator
Screen: Settings
Steps:
1. In **Redsys → Settings**, with the terminal's details saved, turn on **Pay the check from the table** and press
   **Save**.
2. From then on, the page of every table with an open check shows the check and lets it be paid by card.
3. To stop offering it, turn it off and save. A payment that was already on the bank's page is confirmed all the same.
4. Asked of the assistant ("let tables pay by card from their QR"), it answers that it is done in **Settings** and gives
   the link.
In: the settings and, if it is on, Online orders.
Out: the setting saved, with who and when; notice `redsys.settings.updated`.
If it fails: nothing is saved and the notice says the reason. Without the merchant code, the terminal or the key, "Enter
your terminal's details first."; with the payment on, they cannot be left empty either. With Online orders off it is
saved, but no table can pay until it is turned on.
Involved: REDSYS-F01, REDSYS-F03, ONLINE_ORDER-F03

### REDSYS-F03 The customer pays their table's check by card
<!-- from WORKBOOK.md sha256:ca025509e01e -->
Status: done
Vertical: restaurant
Actor: customer (no session)
Screen: Table page
Steps:
1. On their phone, on the page their table's QR opens, press **See the check · €25.50** and look over **Your check**:
   everything the table has had and is left to charge, with its total.
2. Press **Pay by card · €25.50**: Redsys's secure page opens, in their language, with the business's name and the amount.
3. Pay with their card or, if the business's bank has it, with Bizum. The card's details and the bank's check stay on that
   page.
4. When done, they come back to their table's page, which says how the payment ended.
In: the table's open check in Sales, with what is left to charge and its total, and the terminal's details.
Out: the payment attempt, with the check, the lines the customer had in front of them, the amount and an order number that
is never repeated, unconfirmed; notice `redsys.payment.started`. The check stays open and unlocked at the POS.
If it fails: no payment is created and the page says the reason. The check changed since it was opened ("The check has
changed. Review it and pay again."); it is already charged or nothing is left to pay ("This check is already paid.");
the table's check is split ("This table's check is split: pay it with the staff."); the business asks for a customer on
every sale and the check has none ("This check is paid with the staff."); too many attempts in a row ("Too many attempts
in a row. Wait a few minutes or pay with the staff."); a QR that no longer works ("This QR is no longer active"); no
connection ("No connection. Check it and pay again."). If the terminal's details are not right, Redsys's page says so and
nothing is paid. Every press is a new payment.
Involved: REDSYS-F02, REDSYS-F04, REDSYS-F05, ONLINE_ORDER-F03, ONLINE_ORDER-F05, SALE-F05, SALE-F22, TABLE-F17

### REDSYS-F04 The customer sees whether their payment was made
<!-- from WORKBOOK.md sha256:e03a09c50d46 -->
Status: done
Vertical: restaurant
Actor: customer (no session)
Screen: Table page
Steps:
1. Back from Redsys's page, the table's page shows **Your payment** at the top, with the amount and "We are confirming
   your payment" until the confirmation arrives. It updates on its own and is still there after reloading the page on the
   same phone.
2. With the payment confirmed it says "Payment confirmed" and "Stop by the till to pick up your receipt.". If the bank did
   not authorise it or the customer cancelled it, "The payment was not made" and they can try again.
3. If the check had been charged or changed at the POS while they were paying, it says "We are going to return your
   payment" and, once the money is back, "We have returned your payment".
4. With the test terminal it says "Test payment" and that nothing was charged.
In: the payments that phone has started from its table's QR.
Out: nothing; it only reads. The page says nothing about another phone's payments or other tables.
If it fails: after two minutes without a confirmation, "We do not have your bank's confirmation yet. Check with the staff
before paying again."; coming back from the bank marks nothing as paid on its own. If the customer comes back in another
browser, **Your payment** does not show: they see the table with no check if it is already paid, or with its check if not.
With no connection, "Reconnecting…" and what is shown stays.
Involved: REDSYS-F03, REDSYS-F05, REDSYS-F06, REDSYS-F09, ONLINE_ORDER-F06

### REDSYS-F05 Charge the check when the payment is confirmed
<!-- from WORKBOOK.md sha256:53e47b051833 -->
Status: done
Vertical: restaurant
Actor: system
Screen: Online payments
Steps:
1. Redsys tells the Hub how the payment ended, with a notice signed with the business's key.
2. If it is authorised and for that payment's amount, currency, merchant, terminal and order, the Hub charges in Sales the
   lines the customer paid, as a receipt and with the payment method "Online payment", with the order number and the
   authorisation code as reference. What was still to be sent to the kitchen goes first, as in any charge.
3. The sale, its fiscal document and its receipt come out as in any charge; the check is charged and the table, free. In
   **Online payments** the payment becomes **Paid**.
4. If something was added to the check while the customer was paying, what they paid is charged and the check stays open
   with the new items.
5. If the bank did not authorise it or the customer cancelled it, the payment becomes **Not paid** and the check stays as
   it was.
6. With the **Test** environment, the payment becomes **Test payment** and nothing is charged: anyone can pay with a test
   card.
In: Redsys's signed notice and the Sales check.
Out: the sale with its "Online payment" tender, which does not mix with the card terminal's in the cash closing; its
fiscal document and its receipt; the table free; notices `redsys.payment.paid`, `redsys.payment.declined` or, for a
**Test payment**, `redsys.payment.tested`, besides those of Sales. The same notice again does nothing. Only this charge uses "Online payment": it is not on the POS's charge sheet,
it cannot be chosen for another sale, and it does not count as a payment method the business has on.
If it fails: a notice without the business's signature, or for another amount or order, changes nothing. If Sales does not
let those lines be charged, the payment is returned. If the notice never arrives, the payment stays **Unconfirmed** and a
person decides it; with the app off while the customer pays, too.
Involved: REDSYS-F03, REDSYS-F06, REDSYS-F07, REDSYS-F09, SALE-F02, SALE-F22, SALE-F34, SALE-F37, INVOICE-F01,
INVOICE-F06, TABLE-F18, CASH_REGISTER-F13, CASH_REGISTER-F17

### REDSYS-F06 Return on its own a payment that can no longer be charged
<!-- from WORKBOOK.md sha256:7f5b72d1ae00 -->
Status: done
Vertical: restaurant
Actor: system
Screen: Online payments
Steps:
1. While the customer pays, the waiter charges the check, removes or changes one of its lines, joins it to another or
   deletes it.
2. When the confirmation arrives, Sales does not let those lines be charged: there is no sale and no receipt, and the
   payment becomes **Refund pending** with the reason.
3. The Hub asks Redsys to return the whole amount to the same card. When Redsys confirms it, the payment becomes
   **Returned** and the customer's phone says so.
4. Two phones at the same table paying at once: the first one confirmed is charged and the other is returned.
In: the authorised payment and Sales's refusal (the check changed, the total does not match, or any other reason why it
cannot be charged today).
Out: the money returned to the customer's card; notices `redsys.refund.requested` and `redsys.refund.done`. Nothing of
that payment is left in Sales, in the cash register or in Invoicing.
If it fails: if Redsys refuses the refund or does not answer, it stays **Refund pending** and the notification centre asks
a person; it is not asked for again on its own.
Involved: REDSYS-F04, REDSYS-F05, REDSYS-F11, SALE-F02, SALE-F22, SALE-F24

### REDSYS-F07 Give the receipt of an online payment at the till
<!-- from WORKBOOK.md sha256:39d44809e63f -->
Status: done
Vertical: restaurant
Actor: employee, manager, administrator, owner; the assistant, with the session of whoever speaks
Screen: Online payments
Steps:
1. When the check is charged, the receipt comes out on its own of the business's receipt printer if "Print the receipt
   when charging" is on, and the employee gives it to the customer when they stop by the till. In **Online payments**, its
   Receipt says "Printed".
2. If it did not come out, it says "To print", and the notification centre says "1 receipt of an online payment to print"
   and leads to **Online payments**.
3. On its row, press **Print receipt**: it comes out of the receipt printer, "Sent to Till." reads, for example, and
   the payment no longer counts in the notice. As the charge had not printed it, it comes out as the original; the next
   times, as "DUPLICATE". If no device prints that printer now, the notice says the receipt waits in its queue until the
   one next to it is on and set up in Printing → Devices ("In Till's queue, but no device is printing now: …"), never
   "Sent to …".
4. Without a receipt printer, it goes out through the device's print dialog, just like the sale's document in **Sales**
   and on the printer: with VeriFactu, with its "Tax QR", "VERI*FACTU" and its CSV once the AEAT accepted it; on a
   receipt, the QR to ask for the full invoice with its code under it; and the receipt footer from the Sales settings.
In: the charged payment, with its Sales sale, and what the charge said about its receipt.
Out: the paper and the payment with its receipt printed; notice `redsys.payment.receipt_printed`. Whoever sees the online
payments can print it, even if the sale is not theirs and they cannot see its invoices, the VeriFactu records or the
Sales settings: its paper carries its QRs and its footer all the same. It creates no sale and no fiscal document.
If it fails: nothing is printed, the payment is still to print and the notice says the reason. With the sale's fiscal
document still pending, "Its fiscal document is still pending: open the sale to issue it."; if its VeriFactu record
cannot be read, "Its VeriFactu record could not be read, and its paper never prints without its QR."; if the device does
not print, "It could not be printed".
Involved: REDSYS-F05, REDSYS-F08, SALE-F29, PRINTING-F07, PRINTING-F08, PRINTING-F22, INVOICE-F04, INVOICE-F06,
VERIFACTU-F19

### REDSYS-F08 Look up the online payments
<!-- from WORKBOOK.md sha256:afab8ec6c499 -->
Status: done
Vertical: restaurant
Actor: employee, manager, administrator, owner; the assistant, with the session of whoever speaks
Screen: Online payments
Steps:
1. Open **Redsys → Online payments**: each payment with when, its check, its amount, its order number, its status and its
   receipt, from the most recent to the oldest.
2. Search by the check ("table 4") or by the order number shown in Redsys's portal, or filter by status.
3. Touch a payment to see its detail: what was paid, the bank's authorisation, the sale, its refunds and who decided, if a
   person decided it. That window has its own address: with **Copy link** it goes to someone else, who opens it as it
   is, and Back closes it.
4. The sale also shows up in Sales, with "Online payment" as the payment method.
In: the online payments and their sales.
Out: nothing; it only reads.
If it fails: "The online payments could not be loaded." with **Retry**. The link of a payment that does not exist says
"That payment does not exist." and leaves the list.
Involved: REDSYS-F05, REDSYS-F07, SALE-F28

### REDSYS-F09 Decide an unconfirmed payment
<!-- from WORKBOOK.md sha256:99587ad69bf1 -->
Status: done
Vertical: restaurant
Actor: manager, administrator, owner; the assistant, with the session of whoever speaks
Screen: Online payments
Steps:
1. A customer says they have paid and their payment is still **Unconfirmed**. Look up its order number in Redsys's portal.
2. If it is authorised there, press **Mark as paid** and confirm: the check is charged just as with Redsys's confirmation,
   once only, and its receipt comes out or is left to print.
3. If it is not there or was declined, press **Mark as not paid** and confirm: the payment becomes **Not paid** and the
   check stays as it was.
4. If Redsys's confirmation arrives later, it wins: a payment already charged is not charged again, and one marked as not
   paid is charged or, if the check was already charged some other way, returned.
In: the unconfirmed payment.
Out: the sale and its receipt, or the payment as not paid, with who decided it ("Done by the platform" if it was not a person) and when; notices `redsys.payment.paid`,
`redsys.payment.declined` or, for a **Test payment**, `redsys.payment.tested`.
If it fails: nothing changes and the notice says the reason. It was already confirmed or another person decided it ("This
payment is already decided."). If Sales does not let the check be charged, the payment becomes **Refund pending** and is
returned, as with the confirmation. An unconfirmed payment nobody claims can be left: it counts in no notice.
Involved: REDSYS-F05, REDSYS-F06, REDSYS-F08

### REDSYS-F10 Return to the card a refunded or voided sale
<!-- from WORKBOOK.md sha256:cb415c7031e8 -->
Status: done
Vertical: restaurant
Actor: system
Screen: Online payments
Steps:
1. In Sales, a manager refunds a sale paid online, whole or in part, or voids it, like any other.
2. With the refund or the void already saved, the Hub asks Redsys to return to the same card what goes back by "Online
   payment": what the refund says or, on voiding, the whole payment. What the refund sends by another method, such as
   cash, is not asked of Redsys.
3. When Redsys confirms it, the payment becomes **Partly returned** or **Returned**.
In: Sales's notice of a refunded sale, with what goes back by each payment method, or of a voided sale.
Out: the money on the customer's card; notices `redsys.refund.requested` and `redsys.refund.done`. The rectifying invoice
and the cash register line are those of the refund or void in Sales.
If it fails: the refund in Sales is not undone. If Redsys refuses it or does not answer, it stays **Refund pending** and
the notification centre asks a person. The same notice from Sales again does not return twice.
Involved: REDSYS-F05, REDSYS-F11, SALE-F30, SALE-F31, CASH_REGISTER-F14, CASH_REGISTER-F15

### REDSYS-F11 Settle a refund Redsys has not made
<!-- from WORKBOOK.md sha256:d46417fee98e -->
Status: done
Vertical: restaurant
Actor: manager, administrator, owner; the assistant, with the session of whoever speaks
Screen: Online payments
Steps:
1. The notification centre says "1 refund of an online payment to settle" and leads to **Online payments**. The payment
   says why: what Redsys answered, or that it did not answer.
2. Check in Redsys's portal whether the refund is made. A payment may have more than one, and each one is settled on its
   own. If it is not, press **Retry** on it and that refund, and only that one, is asked for again.
3. If it is already made there, or you make it from the portal, press **Mark as returned** on it and confirm: once it has
   none left to settle, the payment becomes **Returned** (or **Partly returned**) and the notice goes away.
In: the pending refund.
Out: the refund made, with who settled it ("Resolved by the platform" if it was not a person) and when; notice `redsys.refund.done`.
If it fails: if Redsys refuses it again or does not answer, it stays pending with the new reason. Redsys does not let more
than what was charged be returned. If another person settled it at the same time, "This refund is already settled.".
Involved: REDSYS-F06, REDSYS-F10

## Services: what comes in and what goes out
<!-- from WORKBOOK.md sha256:9f8b3dd5ed2b -->

Everything can be asked for on the screen, the API and the assistant (by voice or text, with the session of whoever
speaks), with the same rules and permissions, except the settings, which the assistant does not change (the secret key
is only typed in **Settings** or sent through the API), and what the customer's phone and Redsys use, which comes in through the Hub's public door.

### What it offers: queries
<!-- from WORKBOOK.md sha256:6b204b388734 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The settings: the merchant code, the terminal, whether a key is saved, the environment, whether the live one can be chosen, whether a test payment charges here, whether tables can pay, whether the details are complete to charge and whether the server can store keys; never the key | change the settings | F01, F02 | `redsys.settings.get` |
| The online payments, from the most recent to the oldest or by the column asked, with search by check or order and a status filter, in pages (up to 100) | see the online payments | F06, F07, F08, F10, F11 | `redsys.payment.list` |
| A payment by its id, with its lines, its sale and its refunds | see the online payments | F08, F09 | `redsys.payment.get` |
| The document of a payment's sale, to print it on this device | see the online payments | F07 | `redsys.payment.receipt` |
| How many receipts of online payments are left to print (the notification centre's notice) | see the online payments | F07 | `redsys.payment.count_to_print` |
| A refund by its id, with its amount, the check and the order (what the assistant's card names) | see the online payments | F11 | `redsys.refund.get` |
| How many refunds are left to settle (the notification centre's notice) | decide the online payments | F11 | `redsys.refund.count_pending` |
| Whether a table's check can be paid now and, if not, why | Online orders, for the table's page | F02, F03 | `redsys.payment.offer` |
| How a payment a phone started is, by its id | Online orders, for the table's page | F04 | `redsys.payment.status` |

### What it offers: actions
<!-- from WORKBOOK.md sha256:67460dc76cd4 -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Changes the settings but the key; only what is sent changes | change the settings (never the assistant) | F01, F02 | `redsys.settings.update` |
| Saves the secret key, encrypted | change the settings (never the assistant) | F01 | `redsys.settings.set_key` |
| Starts a payment: the attempt with its order number and the three signed fields the browser sends to Redsys | Online orders, for the table's page | F03 | `redsys.payment.start` |
| Takes Redsys's signed notice: charges, marks as not paid or leaves to return | Redsys, with the business's signature | F05, F06 | `redsys.payment.notify` |
| Marks an unconfirmed payment as paid: the same charge | decide the online payments | F09 | `redsys.payment.mark_paid` |
| Marks an unconfirmed payment as not paid | decide the online payments | F09 | `redsys.payment.mark_not_paid` |
| Prints a payment's receipt and notes that it came out | see the online payments | F07 | `redsys.payment.print_receipt` |
| Asks Redsys again for a pending refund | decide the online payments | F11 | `redsys.refund.retry` |
| Marks a pending refund as made | decide the online payments | F11 | `redsys.refund.mark_done` |

Marking as paid is **high risk** for the assistant (it charges the check and issues its fiscal document); marking as
not paid, too (it is not undone: after it, only Redsys's confirmation changes it); marking as returned and retrying, too
(they move money or say it has moved). Its card names the check, the amount and the order, and no automation does them;
marking as returned and retrying name the refund, with its amount, as a payment may have more than one, and retrying
warns that a refund without an answer may have reached Redsys and go back twice.

The system's (no public route):

| What it does | Who calls it | Flows | Service |
|---|---|---|---|
| Notes the refund of a sale refunded or voided | the reactions to Sales | F10 | `redsys.refund.request` |
| Takes a refund to ask for, and notes what Redsys answered | the sending of the refunds | F06, F10, F11 | `redsys.refund.claim`, `redsys.refund.record` |

### What it announces
<!-- from WORKBOOK.md sha256:a9681e2e4844 -->

| Notice | When | What it carries |
|---|---|---|
| `redsys.settings.updated` | The settings or the key are saved | The fields that changed (`fields`; `key`, if a key was saved); never the key |
| `redsys.payment.started` | A customer is going to pay | The payment (`id`), the check (`order_id`) and the amount (`amount`) |
| `redsys.payment.paid` | The payment charges the check | The payment (`id`), the sale (`sale_id`), the check (`order_id`) and the amount (`amount`) |
| `redsys.payment.declined` | The payment is not made | The payment (`id`) and the check (`order_id`) |
| `redsys.payment.tested` | A **Test payment** is made without charging the check | The payment (`id`), the check (`order_id`) and the amount (`amount`) |
| `redsys.payment.receipt_printed` | A payment's receipt is printed | The payment (`id`) and the sale (`sale_id`) |
| `redsys.refund.requested` | There is money to return | The refund (`id`), the payment (`payment_id`) and the amount (`amount`) |
| `redsys.refund.done` | Redsys has returned it, or a person marks it as returned | The refund (`id`), the payment (`payment_id`) and the amount (`amount`) |
| `redsys.refund.failed` | Redsys refuses it or does not answer | The refund (`id`), the payment (`payment_id`) and the amount (`amount`) |

### What it reacts to
<!-- from WORKBOOK.md sha256:f11e7836bf0c -->

| Notice | From | What it does | Service |
|---|---|---|---|
| Sale refunded (`sale.sale.refunded`) | Sales | Asks Redsys for what goes back by "Online payment" (F10) | `redsys.refund.request` |
| Sale voided (`sale.sale.voided`) | Sales | Asks Redsys for the whole payment (F10) | `redsys.refund.request` |

### Who can do what
<!-- from WORKBOOK.md sha256:e4e4afe8b8d2 -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| See the online payments and print their receipt | yes | yes | yes | yes | `redsys.view_payment` |
| Decide the online payments and their refunds | yes | yes | yes | no | `redsys.change_payment` |
| Change the settings | yes | yes | no | no | `redsys.manage_settings` |
| Start a payment from a table's page and see how it goes | yes | yes | no | no | `redsys.pay` |
| Take Redsys's signed notice | yes | yes | no | no | `redsys.notify` |

Nobody on the team uses the last two, although the owner and the administrator have them, like all the others: Online
orders adds the first to that of the visitor of the table's page, and the Hub's public door hands the second to whoever
sends the notice, which is worth nothing without the business's signature.

