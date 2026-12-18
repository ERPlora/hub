## What it is for and who it is for
<!-- from WORKBOOK.md sha256:1c3861a0769b -->

Payments keeps the money that goes out of the business: what is paid to a supplier, a transfer or a refund that is
not a sale's. Each payment carries its reference and moves from draft to approved, sent and completed, or is
cancelled with its reason, and keeps who recorded it, who approved it and when each step happened. It moves no money
and talks to no bank: you mark each step once it has happened.

### In detail
<!-- from WORKBOOK.md sha256:0430e0040776 -->

Payments records the **money that goes out** of the business: what is paid to a supplier, a transfer,
a refund that is not a sale's. Each payment carries its own reference (`PAY-YYYYMMDD-NNNN`) and goes
up a ladder of statuses — **Draft**, **Approved**, **Sent**, **Completed** — or is **Cancelled** —,
and keeps who recorded it, who approved it and when each step happened.

It is the opposite of the till's charge. A **payment method** in this app is **where the business pays
from** (its bank account, its company card, the cash in the drawer), not how the customer pays: the
till's tenders (Cash, Card…) belong to **Sales** and have nothing to do with these. **Payments moves no
money**: it talks to no bank, generates no SEPA files and runs no transfers; "Sent" and "Completed" are
marked by a person once the bank has done it.

Who uses it:

- The **employee** does not open Payments (by its address, "No access" (BASE-F118)).
- The **manager**, the **administrator** and the **owner**: also record payments, mark them as sent and
  as completed, approve and cancel them, and manage the payment methods.
- The **assistant** (by voice or by text, with the session of whoever speaks) does the same. Before an
  action it asks to confirm with its card (BASE-F97), which names each record as the screens name it,
  never by its identifier: the payment by its reference ("Payment: PAY-20261014-0003"), as
  "Cancel payment — PAY-20261014-0003", and the method by its name ("Method: BBVA account"), as
  "Editing method — BBVA account". What the person asking may not see, or what no longer exists, is
  left out.

## Reference adopted
<!-- from WORKBOOK.md sha256:a446d930770e -->

- **The till's tenders are settings of the till; paying suppliers is another piece** (accounts
  payable): Odoo separates the Point of Sale payment methods (Point of Sale → Configuration) from the
  vendor payments with their bank or cash journal; Square, Lightspeed and WooCommerce set up their
  tenders in the checkout settings, and paying supplier bills is a separate product (Toast with xtraCHEF
  Bill Pay, Shopify with Shopify Bill Pay, Holded with its Wallet account). That is why Payments does not
  touch the Sales tenders and Sales does not depend on Payments.
- **Approval by statuses, with separation by permissions** (Odoo, Business Central with its payment
  journal and its approval workflows; xtraCHEF only lets you pay approved bills). The ladder and the
  separation of permissions (record ≠ approve) are copied; there is no bank reconciliation and no
  remittances. **Whoever has both permissions can approve what they recorded**, as in QuickBooks (a bill
  created by its own approver is approved:
  https://quickbooks.intuit.com/learn-support/en-us/help-article/manage-workflows/set-use-bill-approval-and-payment-release-workflows/L1IOLL9hv_US_en_US);
  Odoo has no payment approval out of the box (separate modules provide it, by groups). Blocking it
  would leave a one-person business unable to pay. What always stays is the trail: who recorded, who
  approved and when each step happened.
- **A payment method or a tender is never deleted: it is deactivated** (Lightspeed: the built-in tenders
  are not deleted, they are deactivated; Square: they are moved to "deactivated" and can be recovered).
  The payments that used it keep it.

Research and links in the Spanish WORKBOOK, "Para quien lo mantiene · Decisión: Pagos no es Ventas".

## Before you start
<!-- from WORKBOOK.md sha256:f312d8690d34 -->

1. Payments is not turned on with any type of business: it is turned on from the app store. It turns on
   no other app and needs none: it can be turned on and off on its own.
2. When it is turned on **there is no payment method**. Go to **Payments → Methods** and create at least
   one (PAYMENT-F01), for example "BBVA account" (Bank transfer) or "Till" (Cash).
3. The currency of the payments is that of the business's country, the one "Settings › Business" shows (in
   Spain, euros; in Poland, złoty). A payment already recorded keeps its own.

## Screens
<!-- from WORKBOOK.md sha256:849b8d9f57bb -->

Payments opens from the **Payments** menu and has two tabs: **Payments** and **Methods**. What a person
cannot do does not show, and the app refuses it even if they try through the API or the assistant.

### Payments
<!-- from WORKBOOK.md sha256:89adca9b7420 -->

Title "Outgoing payments". The table of the payments, with their reference, date, beneficiary, amount and status,
the most recent on top; you search by the reference, the beneficiary or the supplier invoice, and the toolbar's
funnel filters by date, amount and status. Each row offers the step that is due: **Approve**, **Mark as sent** or
**Mark as completed**, and **Cancel payment** while it is not finished. **New payment** opens the form to record
one.

#### Payments table
<!-- from WORKBOOK.md sha256:09094d0f2ba0 -->

A table with the columns **Reference**, **Date**, **Beneficiary**,
**Amount** and **Status** (and **Method**, which waits under the opened row until the column picker puts it in the
table). Search box
"Search reference…" (it also searches the supplier invoice reference), column filters
behind the toolbar's funnel — reference and beneficiary by a piece of the text, the date "from / to", the
amount "from / to" in the business's currency, the status from a list; they apply with "Apply" and the funnel counts the ones
in use —, sorting by column and 50 rows per page. It is the same table on the phone: when it does not fit, the
date and the beneficiary leave first and the status and the amount last; what leaves waits under the opened row. It is sorted by the
**payment date**, the most recent on top (not by the date it was entered).

Each row offers the action that is due, named after what it does: **Approve** (Draft), **Mark as sent**
(Approved) or **Mark as completed** (Sent), and **Cancel payment** while it is neither completed nor
cancelled. A completed or cancelled payment offers none. A cancelled payment shows its reason under the
status; an approved one (and later sent or completed), who approved it ("Approved by …"). While a row
action is working, its button spins and a second tap does nothing.

#### New payment
<!-- from WORKBOOK.md sha256:0a6515da3c35 -->

The **New payment** button opens the "New payment" form: **Method**, **Date** (today's comes filled
in), **Amount** (it says the business's currency: "Amount (EUR)", "Amount (PLN)"), **Beneficiary**,
**Concept** and, if wanted, **Beneficiary IBAN** and **Supplier invoice** (its number).

### Methods
<!-- from WORKBOOK.md sha256:1d94bb2295db -->

The methods are where the business pays from: its bank account, its company card or the cash in the drawer. A table
with their name, their type, the account (covered except for its last four characters) and whether it is active.
**New method** creates one, a row opens it to change it and each row offers **Deactivate** or **Activate**.

#### Methods table
<!-- from WORKBOOK.md sha256:bd8d8ac6b3db -->

A table with **Name**, **Type** (Cash, Bank transfer, Card, SEPA, Cheque or Other), **Account** (the
reference of the bank account, covered except for its last four characters: an IBAN shows as
`ES** **** **** **** **** 1332`; whole when editing the method) and **Status** (Active or Deactivated).
Search box "Search method…", type and status filters, 50 rows per page, sorted by name. **New method**
opens the form; a row (or its **Edit**) opens "Editing method — {name}"; each row offers **Deactivate**
or **Activate**.
A method opens in a window over the list, with its own address: on a reload or when its link is opened, also in
another tab, it comes back open, and on a phone it takes the whole screen. At the top, beside close, **Copy link**
(the icon alone) copies that address and says "Link copied". The browser's or the phone's Back closes it and leaves
the list as it was.

## States of each screen
<!-- from WORKBOOK.md sha256:6013c6421c3b -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" while the first result arrives. |
| Empty | "No payments." or "No payment methods."; with a search or a filter, "No results". |
| Error | The table's notice with "Retry". A refusal of the form shows inside the form, each reason under its field, without losing what was typed, and each refused field loses its reason as soon as that field is corrected, even if another one says the same (hub#888); that of a row action, in a notice that floats and leaves on its own, without moving the table. |
| Reconnecting | What is painted stays; a strip warns "Reconnecting…". |
| App inactive | "This app is not active in this business". |
| No permission | What they cannot do does not show; if they arrive through another door, "You do not have permission". |

Amounts and dates show in the format of the language of whoever looks; the amount, in the payment's
currency.

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:cfb1ff9cfaf5 -->

In this app's create and edit windows, the phone's Back button asks "Discard changes?" when something typed
or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window without saving.
With the window as it opened, Back closes it without asking (BASE-F05); the whole account read when editing a method is no change.

## Flows
<!-- from WORKBOOK.md sha256:02fcf64378c5 -->

| ID | Flow | Status |
|---|---|---|
| PAYMENT-F01 | Create a payment method | done |
| PAYMENT-F02 | Record a payment | done |
| PAYMENT-F03 | Approve a payment | done |
| PAYMENT-F04 | Mark a payment as sent and as completed | done |
| PAYMENT-F05 | Cancel a payment | done |
| PAYMENT-F06 | Search and review the payments | done |
| PAYMENT-F07 | Announce a completed payment | done |
| PAYMENT-F08 | Edit, deactivate and reactivate a payment method | done |

### PAYMENT-F01 Create a payment method
<!-- from WORKBOOK.md sha256:e6a031a0943a -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Methods
Steps:
1. In **Methods** tap **New method**.
2. Type the **Name**, pick the **Type** (**Bank transfer** comes selected) and, if wanted, the
   **Account** (the reference of the bank account, for example the last digits of the IBAN).
3. Tap **Create method**: the form closes and the method shows in the table as **Active**.
4. From then on it can be picked in the **Method** of "New payment".
In: name, type and account, from the person.
Out: an active method (`payment.method.created`).
If it fails: inside the form, under its field: an empty name; a name that another method already has,
whatever the case ("There is already a payment method with that name. Pick another name."); a type
outside the list. What was typed is kept. With no active method, "New payment" warns "No active payment
methods yet. Create one in Methods before recording a payment.".
Involved: FLOW-F11, FLOW-F21

### PAYMENT-F02 Record a payment
<!-- from WORKBOOK.md sha256:8801dc029ca0 -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Payments
Steps:
1. In **Payments** tap **New payment**.
2. Pick the **Method** (only the active ones show), leave today's **Date** or set another, type the
   **Amount** in the business's currency, as you would write it by hand (12.50; 1,250.00; €12.50; in
   Poland, 12.50 zł), the **Beneficiary** and, if
   wanted, the **Concept**, the **Beneficiary IBAN** and the **Supplier invoice**.
3. Tap **Record payment**.
4. The form closes and the payment shows in the list as **Draft**, with its reference. The list goes by
   the payment date: one with an old date does not show on top.
5. If the connection drops and you tap **Record payment** again in the same form, the payment is
   recorded only once.
In: the form's data; the business's currency, its country's (a payment that does not say its currency is
recorded in it, also through the assistant or the API). While the app does not know the business's
currency yet, the field says "Amount" and "Record payment" waits; leaving the amount keeps it as typed,
without inventing decimals for it or judging it: "¥1500" or "12,50 zł" are not marked red as "This is not an amount", and as soon as the currency arrives they are read in it (hub#945). If the currency cannot be read, the window says so ("The business's currency could not be read", with the
reason) and offers "Retry", which asks for it again; as soon as it arrives, "Record payment" lights up (hub#938).
Through the assistant or the API, the
method is given by its id or by its name, the amount goes in the currency's minor unit (cents in euros)
and, if wanted, an attempt key: repeating the same call with the same key answers the payment already
recorded instead of recording another. The assistant's card says on its line who is paid, the supplier
invoice and the amount, these two with their names ("Create in Payments: Pescados QA · Supplier invoice: F-2611 ·
Amount: €180.00"); without an invoice, the method it leaves from goes after the amount ("Pescados QA · Amount:
€180.00 · Method: Cuenta BBVA"), and the other data
follow, each one once. The method shows as the payment finds it, even when it was said in other words
("Cuenta BBVA" when "the BBVA one" was said).
Out: a draft payment with reference `PAY-YYYYMMDD-NNNN` — the date is that of the business day on which
it is recorded, not the payment's; the number counts per day and never repeats — and the notice
`payment.payment.created` (it carries the reference, the beneficiary, the amount and the currency).
If it fails: nothing is saved and no number is spent. Inside the form, under its field: an empty, 0 or
negative amount ("The amount of a payment must be greater than 0."), one that is not a figure ("This is
not an amount. Type a figure, for example 12.50."; also an amount with another currency's symbol, such as
€13.50 in a business in Poland) or that can be read in two ways ("1.250" can be
€1,250 or €1.25: the decimals must be written); an empty beneficiary; an IBAN that is not valid ("That
IBAN is not valid: check the country, the check digits and the length."); a method that does not exist
("That payment method does not exist in this business.") or is deactivated ("That payment method is
deactivated: pick an active one."). Through the assistant, a method name that matches several says
which ones ("“Till” matches several payment methods: …"); that one, one that does not exist or one that is
deactivated draw no card: the assistant hears it and asks. An attempt key that already recorded another
payment is refused ("That attempt key already recorded another payment. Make a new key for each
payment.") and nothing is saved.
Involved: FLOW-F11, FLOW-F21

### PAYMENT-F03 Approve a payment
<!-- from WORKBOOK.md sha256:ddec8824d1ee -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Payments
Steps:
1. In the row of a payment in **Draft**, tap **Approve**.
2. The row moves to **Approved**.
In: the payment (through the assistant, by its reference). Through the assistant, the card says the whole reference of
the payment it finds, searched as the action searches it ("PAY-20261014-0002" when "pay-20261014-0002" was said); a
reference that is no payment's, or only a piece of one ("0002"), draws no card: the assistant hears it and asks which
one. The "yes" holds only for the payment the card showed. Whoever approves payments without being able to see them gets
the card too.
Out: the status, who approved it and when (the row shows it: "Approved by …"); the notice
`payment.payment.approved`.
If it fails: whoever only records payments (without the approve permission) does not see the action and
the app refuses it. Approving a payment that is no longer a draft changes nothing, tells nobody and says
why ("Only a draft payment can be approved; this one is Approved."), in a notice that floats.
Involved: FLOW-F21

### PAYMENT-F04 Mark a payment as sent and as completed
<!-- from WORKBOOK.md sha256:ea1dd0598f91 -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Payments
Steps:
1. In the row of an **Approved** payment, tap **Mark as sent**: it moves to **Sent**.
2. When the bank or the supplier has received it, tap **Mark as completed**: it moves to **Completed**.
In: the payment (through the assistant, by its reference: the card names it as in PAYMENT-F03, also for whoever records
payments without being able to see them).
Out: the status; the notices `payment.payment.sent` and `payment.payment.completed`. No money is moved
and no bank is talked to.
If it fails: each step requires the previous one; skipping one changes nothing, announces nothing and
says why ("Only an approved payment can be marked as sent; this one is Draft.", "Only a sent payment can
be marked as completed; …"). A completed or cancelled payment offers no more actions.
Involved: FLOW-F21

### PAYMENT-F05 Cancel a payment
<!-- from WORKBOOK.md sha256:d8c7b8ffee4b -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Payments
Steps:
1. In the row of a payment that is neither completed nor cancelled, tap **Cancel payment**.
2. Type the **Cancellation reason** in the form that opens and tap **Cancel payment**.
3. The row moves to **Cancelled** and shows the reason under the status.
In: the payment and the reason (required). Through the assistant, the payment goes by its reference and the card names it
as in PAYMENT-F03.
Out: the cancelled status and the reason kept on the payment (nothing is deleted); the notice
`payment.payment.cancelled`.
If it fails: without a reason (or with only spaces) it cannot be tapped; through the assistant, an empty
reason is refused ("Say why this payment is cancelled: the reason stays on the payment."). A completed or
cancelled payment cannot be cancelled ("This payment can no longer be cancelled."), inside the form and
with the reason typed: nothing changes and nothing is announced. An approval is not undone: the payment
is cancelled and another is recorded.
Involved: FLOW-F21

### PAYMENT-F06 Search and review the payments
<!-- from WORKBOOK.md sha256:213ceab7fe5c -->
Status: done
Actor: manager, administrator, owner, assistant (an employee does not open Payments: by its address, "No access" (BASE-F118))
Screen: Payments
Steps:
1. Open **Payments**.
2. Type in the search box a piece of the reference (the last digits, the date), of the beneficiary or of
   the supplier invoice, or open the filters with the toolbar's funnel: the **Date** from one day, up to
   another or between the two; the **Amount** from / to in the business's currency; the **Status** from
   the list; and press
   "Apply".
3. Sort by the column you need.
In: what the person types.
Out: nothing; read only. The list updates on its own when another person records or changes a payment.
Through the assistant, "the payment PAY-20261014-0003" is read whole, with its method, concept, IBAN and
invoice. Whoever recorded, changed, approved or cancelled a payment shows by their name or, if they have
none, by what goes before the @ of their email, never the whole email, also in earlier payments.
If it fails: if the list does not load, the table says so ("The payments could not be loaded.") with
"Retry", never "No payments.". A filter amount that is not a figure does not filter (never "from 0").
Involved: FLOW-F11, BASE-F119

### PAYMENT-F07 Announce a completed payment
<!-- from WORKBOOK.md sha256:ea621bbb02e8 -->
Status: done
Actor: system
Screen: none (the automation is created in **Automations**)
Steps:
1. In **Automations**, create an automation that starts with "a payment is completed" (for example, so
   that it leaves you the task of filing the receipt) and turn it on.
2. Mark a payment as **Completed** (PAYMENT-F04).
3. Within a few seconds the automation runs, only once, with that payment's data.
In: the completed payment.
Out: the notice `payment.payment.completed`, with the id, the reference, the status, the amount and the
currency. Each automation waiting for it runs once per payment, even if the notice reaches it twice.
The other steps of a payment (record, approve, send, cancel) and the changes of a method can also be
picked as a trigger.
If it fails: it only goes out when the payment really changes: a refused "complete" announces nothing
and starts nothing. With no automation waiting for it, nothing happens. One business's notice never
starts anything in another. This app listens to no other.
Involved: FLOW-F21

### PAYMENT-F08 Edit, deactivate and reactivate a payment method
<!-- from WORKBOOK.md sha256:e2056cb3ebfd -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Methods
Steps:
1. In **Methods** tap a row (or its **Edit**): "Editing method — BBVA account" opens with what the
   row already says; **Account** and **Save** wait in grey while the whole method arrives (the list
   masks the account). That window has its own address: with **Copy link** it goes to someone else,
   who opens it as it is, and Back closes it.
2. Change the name, the type or the account and tap **Save**. The name and the type can be changed
   before the whole method arrives: what was typed stays, and the method, when it arrives, fills only
   what has not been touched.
3. To stop using it, tap **Deactivate** in its row: it moves to **Deactivated** and no longer shows in
   "New payment". **Activate** brings it back.
In: the method (through the assistant, by its name) and what changes. The assistant's card says the
method it is going to change as it finds it, even when it was said in other words ("Change in Payments:
Cuenta BBVA 4821 · Name: BBVA QA proveedores" when "the BBVA one" was said).
Out: the changed method (`payment.method.updated`, `.deactivated`, `.activated`). The payments that
already used it keep it and show its new name.
If it fails: a name that another method already has is refused under Name. Deactivating a deactivated
one or activating an active one changes nothing and says why. A method is never deleted. Through the
assistant, a name that matches several methods or none draws no card: the assistant says which ones fit
and asks which one. The link of a method that no longer exists says "That payment method does not exist in this
business." and leaves the list; whoever cannot change the methods sees the list, without the window, and the notice
"You do not have permission to open this.".
Involved: FLOW-F11, FLOW-F21

## Payments: what goes in and what comes out
<!-- from WORKBOOK.md sha256:f11d80912911 -->

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:f7122761baa6 -->

| Operation | What it gives | Permission | Flows |
|---|---|---|---|
| `payment.payment.list` | The payments, paginated (≤ 100), with search, filters (reference, beneficiary, concept by a piece; method by id or name, status, currency, IBAN and invoice exact; date and amount by range) and sorting | `payment.view_payment` | F06 |
| `payment.payment.get` | A whole payment, by its id or its reference, with its full IBAN | `payment.view_payment` | F06 |
| `payment.method.list` | The methods, paginated, with search (name or account), type, status and sorting | `payment.view_payment` | F01, F02, F08 |
| `payment.method.get` | A method, by its id or its name, with its full account | `payment.view_payment` | F08 |
| `payment.payment.check` | The active method a new payment leaves from, as recording it finds it: what the assistant checks before its card; not a tool of the assistant and with no route in the API | `payment.add_payment` | F02 |
| `payment.payment.find` | The payment that is approved, sent, completed or cancelled, by its id or its reference, as that action finds it: what the assistant checks before its card; not a tool of the assistant and with no route in the API | `payment.approve_payment` or `payment.add_payment` | F03, F04, F05 |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:f9ffa3c46821 -->

| Operation | What it does | Permission | Flows |
|---|---|---|---|
| `payment.method.create` | Creates an active method | `payment.add_payment` | F01 |
| `payment.method.update` | Changes name, type or account (only what is sent) | `payment.add_payment` | F08 |
| `payment.method.deactivate` / `.activate` | Takes it out of "New payment" / brings it back | `payment.add_payment` | F08 |
| `payment.payment.create` | Records a draft payment with its reference | `payment.add_payment` | F02 |
| `payment.payment.approve` | Draft → Approved | `payment.approve_payment` | F03 |
| `payment.payment.mark_sent` | Approved → Sent | `payment.add_payment` | F04 |
| `payment.payment.mark_completed` | Sent → Completed | `payment.add_payment` | F04, F07 |
| `payment.payment.cancel` | Any unfinished one → Cancelled, with a reason | `payment.approve_payment` | F05 |

### What it announces
<!-- from WORKBOOK.md sha256:bae59e6c8605 -->

`payment.payment.created`, `.approved`, `.sent`, `.completed`, `.cancelled` and
`payment.method.created`, `.updated`, `.deactivated`, `.activated`; each one in the same transaction as
its change and only if the change happened.

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:1b9134f16f7c -->

Nothing and from nobody: `requires = []`. No other app reads Payments except **Automations**, which
listens to all its notices and offers them as triggers (PAYMENT-F07, FLOW-F21). Its steps can also look
up payments and methods and use the Payments actions that ask for no confirmation (FLOW-F11): record a
payment and create, change, deactivate or activate a method. Approving, marking as sent or completed and
cancelling need a person: an automation does not do them.

### Who can do what
<!-- from WORKBOOK.md sha256:8d0f6a7f4727 -->

| Role | View | Record, send, complete and manage methods | Approve and cancel |
|---|---|---|---|
| Owner | yes | yes | yes |
| Administrator | yes | yes | yes |
| Manager | yes | yes | yes |
| Employee | yes | no | no |

Whoever has both permissions can approve what they recorded (as QuickBooks; see
"Reference adopted"); the payment keeps who recorded it, who approved it (`approved_by`,
`approved_at`), when it was sent and completed (`sent_at`, `completed_at`) and who cancelled it and when
(`cancelled_by`, `cancelled_at`).
