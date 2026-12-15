## What it is for and who it is for
<!-- from WORKBOOK.md sha256:1ea0321801fa -->

Cart & Checkout is an **internal notebook of carts and orders**: it keeps the carts of a customer or of
an anonymous visit and turns them into orders with their number and their status. **It is not the till
and it charges nothing**: a person marks "Paid" after charging some other way, and nothing it does is
fiscal. To charge at the counter there is **Sales**.

### What it keeps
<!-- from WORKBOOK.md sha256:60433b97b2fa -->

It keeps **carts** — of a person (their email and their name) or of an anonymous visit, told apart by a
**session code** — with their lines (product, quantity and price), and turns them into **orders** with a
number, addresses, a shipping and a payment method and a status: **Initiated**, **Paid** or **Failed**,
and **Completed**.

### What it does not do
<!-- from WORKBOOK.md sha256:381e9420b005 -->

An order paid and completed here does **not** create a sale, an invoice, a VeriFactu record, a cash
movement or a stock movement, and nothing charged here reaches the AEAT. "Paid" is a status that **a
person marks** after charging some other way: the app charges nothing, talks to no payment gateway and
asks for no amount or receipt.

It has no shop and no public page: only staff with a session in the Hub use it.

### Who uses it
<!-- from WORKBOOK.md sha256:762cec0307f1 -->

- The **employee**: only looks at the carts and the orders.
- The **manager**, the **administrator** and the **owner**: they also create, abandon and delete
  carts, and mark the orders as paid, completed or failed.
- The **assistant**: does the same as the person talking to it and, besides, what the screen does not
  offer: adding and changing lines, emptying a cart, starting an order and expiring the overdue carts.

## Reference adopted
<!-- from WORKBOOK.md sha256:526d7e8b11d6 -->

The cart and order model of an online shop (Shopify Checkout, WooCommerce, Odoo eCommerce): a cart
with a session code, an order with a consecutive number and the statuses initiated → paid or failed →
completed. **Only the status model** is adopted: the public shop, the payment gateway, the taxes,
shipping and stock of those references **do not exist here**.

## Before you start
<!-- from WORKBOOK.md sha256:d63f49895b7a -->

1. Cart & Checkout does not come turned on with any type of business: it is turned on from the app store.
   It turns on no other app and needs none: it can be turned on and off on its own.
2. It has no settings. The currency of a new cart is the business's, its country's (the one
   **Settings › Business** shows), unless whoever creates it through the assistant or the API says another one.
3. A cart may carry an expiry date; without one it never expires.

## Screens
<!-- from WORKBOOK.md sha256:d928230cfdfb -->

Cart & Checkout opens from the menu and has two tabs, at the bottom: **Carts** and **Orders**. The top
bar says "Cart & Checkout" and the tab you are on. What a person cannot do does not show, and the app
refuses it even if they try it through the API or the assistant.

### Carts
<!-- from WORKBOOK.md sha256:23e819f51d8e -->

A table with the carts, the most recent on top: **Cart** (its customer's email or, without one, its
session code), **Session**, **Status** (Active, Abandoned, Converted, Expired), **Items** and **Total**,
in each cart's currency. The search box searches the session, the email and the name, and the funnel of
the bar opens "Filters", with a box for the session, the status, the items, the total and the email.
**New cart** creates one; each row offers **Abandon** (only an active cart) and **Delete**. The lines of
a cart are not seen nor added on this screen: the assistant does that.

#### The table of carts
<!-- from WORKBOOK.md sha256:d3de54b76b4e -->

A search box "Search session or email…" (it searches the session code, the email and the name), filters
per column behind the funnel of the bar, which opens "Filters" — session and email by a piece of the
text, the status from a list, the items and the total "from / to" —, sorting per column and 50 rows per
page; on a narrow screen, what does not fit shows when the row is opened (the session goes first, then the
items and last the status and the total; on a phone the cart stays). It is sorted by creation date, the most recent on top. The total shows in the cart's currency
(one created in euros stays in euros even if the business changes country); the Total filter is typed in
the business's currency ("12" is zł 12.00 in a business in Poland and ¥12 in one in Japan, where there are
no cents) and compares the amount as it is, without converting currencies. It is read as in any amount
field of the Hub and as in the other lists (hub#1196): it can be pasted with its thousands separators
("1,250.50", "1.250,50", "2 500") or with that currency's symbol or code ("zł 12.50", "PLN 12.50"); one that
cannot be read does not filter and says so under its box in the words of the amount field: "1,250", which
may be one thousand two hundred and fifty or one and a quarter, "This amount can be read in two ways…"; one
with another currency's symbol or with letters, "This is not an amount. Type a figure, for example 12.50.";
a negative one, "This amount cannot be negative.". While the business has not answered, an amount is read
with two decimals and nothing is warned; when it answers, the filter is read again in its currency from the
first page.

#### New cart
<!-- from WORKBOOK.md sha256:e8804821a8d2 -->

The **New cart** button opens the "New cart" form: **Session** (required; "Save" is not enabled
without it), **Email** and **Name**. Each row offers **Abandon** (only an active cart) and
**Delete** (asks for confirmation). **There is no screen for the lines** of a cart nor for adding them:
the assistant or the API does that.

### Orders
<!-- from WORKBOOK.md sha256:b05d9b51f72f -->

A table with the orders, the most recent on top: **Order** (its number), **Email**, **Status**
(Initiated, Paid, Failed, Completed), **Payment** (the payment method, as text) and **Total**, in the
order's currency. A failed order shows its reason under the status. Each row offers the action that
fits it: **Mark paid** (Initiated, after charging some other way), **Complete** (Paid) and **Fail**
(Initiated or Paid). Orders are not created here: they are started from a cart with the assistant.

#### The table of orders
<!-- from WORKBOOK.md sha256:d08f55b97e5e -->

A table with **Order** (its number, always whole), **Email**, **Status** (Initiated, Paid, Failed,
Completed), **Payment** (the payment method, as text) and **Total**, in the order's currency. A search box
"Search order or email…", filters per column behind the funnel of the bar (Order, Email, Status, Payment
and Total), sorting per column and 50 rows per page, the most recent on top; on a narrow screen, what does not fit
shows when the row is opened (the payment goes first, then the email and last the status and the total; on a phone the
number stays).
A failed order shows its whole reason under the status.

Each row offers the action that fits it: **Mark paid** (Initiated), **Complete** (Paid) and
**Fail** (Initiated or Paid), which opens a form asking for the **reason**. While a row action is
working, its button spins and a second tap does nothing. There is no button to create an order: they are
born from the flow CART_CHECKOUT-F08, from a cart, with the assistant or the API.

## States of each screen
<!-- from WORKBOOK.md sha256:8a616c174b42 -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" while the first result arrives. |
| Empty | "No carts." or "No orders."; with a search or a filter, "No results". |
| Error | The table's notice with "Retry". A refusal of a form shows inside the form, each reason under its field, without losing what was typed, and each refused field loses its reason as soon as that field is corrected, even if another one says the same (hub#888); that of a row action, in a notice that floats and leaves on its own, without moving the table. |
| Reconnecting | What is drawn stays; a strip warns "Reconnecting…". |
| App inactive | "This app is not active in this business". |
| No permission | What they cannot do does not show; if they get there another way, "You do not have permission". |

Amounts in the format of the language of whoever looks and in the currency of each row, with that
currency's decimals (the yen has no cents); quantities without decorative zeros ("2", "0.5").

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:8bbcfe6718c8 -->

In this app's create and edit windows, the phone's Back button asks "Discard changes?" when something typed
or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window without saving.
With the window as it opened, Back closes it without asking (BASE-F05).

## Flows
<!-- from WORKBOOK.md sha256:5db973d694ac -->

| ID | Flow | Status |
|---|---|---|
| CART_CHECKOUT-F01 | Create a cart | done |
| CART_CHECKOUT-F02 | Add a line to a cart | done |
| CART_CHECKOUT-F03 | Change the quantity of a line or remove it | done |
| CART_CHECKOUT-F04 | Empty a cart | done |
| CART_CHECKOUT-F05 | Abandon a cart | done |
| CART_CHECKOUT-F06 | Delete a cart | done |
| CART_CHECKOUT-F07 | Expire the overdue carts | done |
| CART_CHECKOUT-F08 | Start the order from a cart | done |
| CART_CHECKOUT-F09 | Mark an order as paid | done |
| CART_CHECKOUT-F10 | Record that the payment failed | done |
| CART_CHECKOUT-F11 | Complete an order | done |
| CART_CHECKOUT-F12 | Look up carts, lines and orders | done |
| CART_CHECKOUT-F13 | Tell other apps what happens | done |
| CART_CHECKOUT-F14 | Erase a customer's personal data | done |

Through the assistant, the cart and the order said in words are looked up as the action will look them up, and the
card shows the one it finds: the cart by its session, or by its customer with the full name the cart has ("Customer:
Ana García" when "ana" was said), and the order by its number. When adding a line, emptying, abandoning, deleting or
starting the order of a cart, and when marking an order paid, failed or completed, words that fit several carts or
none, or a number that is no order's, bring up no card: the assistant hears which ones fit, or that it does not
exist, and asks which one. The customer said next to the session does not show on the card, because the action takes
the cart by its session. The "yes" holds only for what the card showed: if, before confirming, what was said comes to
be another cart's or several, nothing is touched.

### CART_CHECKOUT-F01 Create a cart
<!-- from WORKBOOK.md sha256:bf8c5cc3bc7a -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Carts
Steps:
1. In **Carts** tap **New cart**.
2. Type the **Session** (the code that tells the visit apart, required) and, if you want, **Email** and
   **Name**.
3. Tap **Save**: the form closes and the cart shows in the list as **Active**, with no lines
   and a zero total.
In: session code (up to 128 characters), email and name, from the person; the assistant or the API
may also give the currency (an ISO 4217 code) and the expiry date.
Out: an active cart in the currency given or, if none is given, the business's
(`cart_checkout.cart.created`).
If it fails: inside the form, under its field: an empty session; a session another cart not deleted
already uses ("There is already a cart with that session."); an email that is not an email; through the
assistant or the API, a currency that does not exist or an expiry that has already passed. What was typed
is kept. Without permission, it is refused.
Involved: BASE-F05

### CART_CHECKOUT-F02 Add a line to a cart
<!-- from WORKBOOK.md sha256:81ce5bf00de6 -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: assistant
Steps:
1. Ask the assistant to add a product to a cart, saying the cart (its session, or the customer's email or
   name), the product's reference and name, the quantity and the unit price.
2. Confirm the assistant's card, which says the cart by its session (for example, sess_a1b2c3) or by its
   customer with their full name, never by its internal code; then the line (the product, the quantity as
   the person's language writes it and the unit price in the cart's currency) and the reference («Pedro
   García · Bravas (portion) · 4 · €6.00 · BRAVAS»). If what was said is no cart or fits several, no card
   comes up: the assistant asks which one.
3. The line is saved and the cart's totals (items and amount) are recalculated.
In: the cart; the product's reference and name (free text: they are not checked against the
catalogue), optional SKU and variant attributes (size, colour…), a quantity greater than zero and at most
1 000 000 (up to three decimals: "0.5") and a unit price in cents, which **the caller says**.
Out: the line with its total (quantity × price, rounded to the cent, half up), the cart's
totals and its last activity (`cart_checkout.item.added`).
If it fails: a cart that does not exist ("That cart does not exist in this business."); several carts for
what was said (it names them and asks which one); a cart that is not active, also an overdue one ("This
cart no longer takes changes: it is Abandoned."); an empty reference or name, a quantity of zero, negative or over
1 000 000, a negative price: each one in its field; a total of the line, or of the cart with it, above
what fits in a cart (almost one hundred billion in a currency with cents), under the quantity.
Nothing is saved.
Involved: none

### CART_CHECKOUT-F03 Change the quantity of a line or remove it
<!-- from WORKBOOK.md sha256:d590c57abda8 -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: assistant
Steps:
1. Ask the assistant to change the quantity of a line, or to remove it.
2. Confirm the card, which says the line by its product (for example, Champú), never by its internal
   code.
3. With a quantity greater than zero the line changes and its total is recalculated with the price kept
   in the line; with a quantity of zero the line is removed. There is also the order "remove line", which only removes.
4. The cart's totals are recalculated in the same operation.
In: the line (its id) and the quantity; the Hub reads the price from the line, never from the caller.
Out: the line changed or removed, the cart's totals and its last activity
(`cart_checkout.item.updated`, with `removed: true` when the quantity is zero;
`cart_checkout.item.removed` comes from "remove line").
If it fails: a line that does not exist; a cart that is no longer active; a negative quantity or one over 1 000 000; a
total above what fits in a cart, under the quantity. Nothing changes.
Involved: none

### CART_CHECKOUT-F04 Empty a cart
<!-- from WORKBOOK.md sha256:a76463300cff -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: assistant
Steps:
1. Ask the assistant to empty a cart.
2. Confirm the card, which says the cart by its session (for example, sess_a1b2c3) or by its customer
   with their full name, never by its internal code.
3. All its lines are removed and the totals go back to zero; the cart stays **Active**.
In: the cart.
Out: the cart with no lines, totals at zero (`cart_checkout.cart.cleared`). Emptying one that was already
empty changes nothing and announces nothing.
If it fails: a cart that does not exist or is not active. Nothing changes.
Involved: none

### CART_CHECKOUT-F05 Abandon a cart
<!-- from WORKBOOK.md sha256:664ca5292249 -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Carts
Steps:
1. In **Carts**, on the row of an active cart, tap **Abandon**.
2. The cart becomes **Abandoned** and keeps its lines. The assistant may give a reason, which stays
   in the cart.
In: the cart and an optional reason (up to 500 characters).
Out: status Abandoned (`cart_checkout.cart.abandoned`).
If it fails: only an active cart is abandoned; in another status it is refused saying which one it is in, above
the table, and nothing changes.
Involved: none

### CART_CHECKOUT-F06 Delete a cart
<!-- from WORKBOOK.md sha256:1154be8dc53f -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Carts
Steps:
1. In **Carts**, on the row, tap **Delete**.
2. Confirm "Delete the cart sess_a1b2c3?" with **Delete**; **Cancel** leaves it as it was.
3. The cart disappears from the list. The assistant asks for a stronger confirmation (a dangerous action)
   and says the cart by its session or by its customer with their full name.
In: the cart.
Out: the cart deleted in any status, also Converted (`cart_checkout.cart.deleted`). Its
orders still exist and its session is free for another cart.
If it fails: a cart that does not exist (or is already deleted) is refused; nothing changes.
Involved: none

### CART_CHECKOUT-F07 Expire the overdue carts
<!-- from WORKBOOK.md sha256:5f98bf3e19a3 -->
Status: done
Actor: system (scheduled task), administrator, assistant
Screen: Carts (the status)
Steps:
1. An active cart whose expiry date has already passed **reads as Expired** in the list, in the
   status filter and in what the assistant answers, and no longer takes changes or orders.
2. In the first quarter of an hour from its expiry, the app's task stores it as Expired; while no active
   cart has an expiry, it does not run. The assistant or the API can also be asked to "expire the overdue
   carts".
In: nothing; the Hub sets the time.
Out: the overdue carts become Expired and the order says how many
(`cart_checkout.cart.expired`, with the number; with none it announces nothing).
If it fails: with no overdue carts it answers "0" and announces nothing. A cart with no expiry never expires. With the
list already open, a cart that expires at that moment still shows "Active" until the list is read
again: with the pass of the task that leaves it Expired, with the next change, when it is opened again or with
the Hub's safety re-read (every 5 minutes). When the order is given by someone of the business, through the assistant or the API, the open list
is brought up to date at that moment.
Involved: none

### CART_CHECKOUT-F08 Start the order from a cart
<!-- from WORKBOOK.md sha256:9ca067770c22 -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: assistant
Steps:
1. Ask the assistant to start the order of a cart and, if you want, the customer's email, the
   shipping and billing addresses, the shipping method, the payment method and some notes.
2. Confirm the card, which says the cart by its session (for example, sess_a1b2c3) or by its customer
   with their full name, never by its internal code.
3. An **Initiated** order shows in **Orders** with the number `OS-YYYYMMDD-NNNN` (consecutive per day
   of the business, with no gaps) and the cart's total copied at that moment, in its currency.
In: the cart; the customer's email (without it, the cart's); addresses (if the billing one is missing the
shipping one is copied); shipping and payment methods (text) and notes.
Out: an Initiated order with the cart's total at that instant (`cart_checkout.checkout.initiated`).
The cart stays active, so its lines can be changed and another order started, with the
next number; the order's total no longer changes.
If it fails: a cart that does not exist, is not active (also overdue) or has no lines; an email that is missing or
is not an email. No order is created, **no number is used up** and nothing is announced.
Involved: none

### CART_CHECKOUT-F09 Mark an order as paid
<!-- from WORKBOOK.md sha256:31ab73e9aea9 -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Orders
Steps:
1. Charge the customer outside this app.
2. In **Orders**, on the row of an Initiated order, tap **Mark paid**.
3. The order becomes **Paid** with the time of the payment.
In: the order (by its number or its id).
Out: status Paid and time of the payment (`cart_checkout.order.paid`). Nothing is charged and no amount, method
or receipt is asked for, and no sale, invoice, fiscal record, cash movement or stock movement is created. The
assistant asks for a stronger confirmation and says the order by its number (OS-YYYYMMDD-NNNN).
If it fails: only an Initiated order is marked; in another status it is refused saying which one it is in. The
employee cannot.
Involved: none

### CART_CHECKOUT-F10 Record that the payment failed
<!-- from WORKBOOK.md sha256:3a69d5c17b74 -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Orders
Steps:
1. In **Orders**, on the row of an Initiated or Paid order, tap **Fail**.
2. Type the **reason** (required; "Fail order" is not enabled without it) and tap **Fail order**;
   **Keep it** leaves it as it was.
3. The order becomes **Failed** and shows its whole reason under the status.
In: the order and the reason (up to 500 characters).
Out: status Failed, the reason and the time (`cart_checkout.order.failed`). An order already Paid can also
fail: **it leaves no trace of a refund** (there are no refunds in this app). The cart
stays as it was. The assistant asks for a stronger confirmation and says the order by its number.
If it fails: a Completed or already Failed order is refused; an empty reason, under its field, without losing
what was written.
Involved: none

### CART_CHECKOUT-F11 Complete an order
<!-- from WORKBOOK.md sha256:42ce3b4ca06d -->
Status: done
Actor: manager, administrator, owner, assistant
Screen: Orders
Steps:
1. In **Orders**, on the row of a Paid order, tap **Complete**.
2. The order becomes **Completed** and its cart, **Converted**, in the same operation.
In: the order.
Out: order Completed with its time and cart Converted (`cart_checkout.order.completed`). Nothing
fiscal or of stock. If the cart was already deleted, the order is completed all the same.
If it fails: only a Paid order is completed; in another status it is refused saying which one it is in.
Involved: none

### CART_CHECKOUT-F12 Look up carts, lines and orders
<!-- from WORKBOOK.md sha256:63924ac74510 -->
Status: done
Actor: employee, manager, administrator, owner, assistant
Screen: Carts, Orders
Steps:
1. Open **Carts** or **Orders**.
2. Search by session, email or name (carts) or by order number or email (orders) and sort. To filter,
   tap the funnel of the bar: it opens "Filters" with a box per field (the Total, as it is
   typed or pasted: "12", "12.50", "1,250.50", "2 500"); **Apply** filters and closes it, and the funnel counts
   the filters in use.
3. The lines of a cart and the detail of an order (addresses, methods, dates, notes) are read with
   the assistant or the API: a cart by its session or by its customer's email or name, an order
   by its number.
In: the "view carts" permission (the employee has it).
Out: lists of 50 rows (up to 100 per request). Quantities with their decimals, amounts in the minor
unit of the row's currency (cents; the yen has none) with the currency and its decimals. Whoever created or
last changed a cart or an order shows by their name or, if their account has none, by what goes before the @ of
their email, never the whole email, also in earlier ones.
If it fails: a loading error with "Retry"; without permission, "You do not have permission"; a Total amount that
cannot be read, what the amount field would say ("This is not an amount. Type a figure, for example 12.50.", or
the two readings of "1,250") under its box, without filtering.
Involved: BASE-F119

### CART_CHECKOUT-F13 Tell other apps what happens
<!-- from WORKBOOK.md sha256:464ea8c00e9f -->
Status: done
Actor: system
Screen: none
Steps:
1. Each change of the previous flows leaves a notice in the Hub's outbox in its same transaction.
2. Both screens update by themselves with what changed.
In: the change that causes it.
Out: thirteen notices (`cart.created`, `cart.abandoned`, `cart.deleted`, `cart.cleared`, `cart.expired`,
`item.added`, `item.updated`, `item.removed`, `checkout.initiated`, `order.paid`, `order.failed`,
`order.completed` and `customer.erased`), with the prefix `cart_checkout.`.
Only Automations listens to them, and it can start an automation with any of them; no
other app of the Hub listens to them.
If it fails: a refused change leaves neither the change nor the notice.
Involved: FLOW-F21 (Automations starts with any notice of the business)

### CART_CHECKOUT-F14 Erase a customer's personal data
<!-- from WORKBOOK.md sha256:08f0bd8545a7 -->
Status: done
Actor: manager, administrator, owner, assistant; the platform staff from the admin
Screen: assistant; the Hub's admin (action "Erase the personal data of their customers")
Steps:
1. A customer asks for their data to be erased (right to erasure, GDPR).
2. Ask the assistant to erase the customer's data with their exact email, or the platform staff
   select their carts or orders in the admin and run the action.
3. Confirm the card (a dangerous action: it cannot be undone).
In: the customer's exact email (case-insensitive).
Out: every cart with that email, also the deleted ones, is left without email, name, notes or
abandon reason; every order with that email or from those carts, without email, addresses, notes or
failure reason. Number, amounts, statuses and dates stay. It says how many carts and orders it changed
(`cart_checkout.customer.erased`, with both numbers and never the email; if there was nothing, it announces nothing).
If it fails: an empty email or one that is not an email, in its field. Without the "manage carts" permission, it is refused.
In the admin, with no hub chosen it does nothing and says so.
Involved: none

## Cart & Checkout: what goes in and what comes out
<!-- from WORKBOOK.md sha256:c9b7e8d1a54f -->

### What it offers: queries (they read and change nothing)
<!-- from WORKBOOK.md sha256:9b6dede5aad1 -->

| Operation | What it gives | Flows |
|---|---|---|
| `cart_checkout.cart.list` | Carts, with search, filters, sorting and pages of up to 100. | F12 |
| `cart_checkout.cart.get` | A cart with its lines, by id, session or customer (email or name). | F12 |
| `cart_checkout.item.list` | The lines of a cart, with search, filters and pages. | F12 |
| `cart_checkout.item.get` | A line by its id. | F12 |
| `cart_checkout.order.list` | Orders, with search, filters, sorting and pages of up to 100. | F12 |
| `cart_checkout.order.get` | An order with everything (addresses, methods, dates, notes), by id or number. | F12 |
| `cart_checkout.cart.find` | The cart an action takes by what was said (id, session or customer), as the action looks it up: what the assistant's card reads to name it and what it checks before showing it. It asks for managing carts or checking out; it is no assistant tool and has no route in the API. | F02, F04, F05, F06, F08 |
| `cart_checkout.order.find` | The order an action takes by its number, likewise. It asks for checking out. | F09, F10, F11 |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:bb6c0bb02551 -->

| Operation | What it does | Permission | Flows |
|---|---|---|---|
| `cart_checkout.cart.create` | Creates a cart | manage carts | F01 |
| `cart_checkout.cart.mark_abandoned` | Abandons an active cart | manage carts | F05 |
| `cart_checkout.cart.delete` | Deletes a cart (dangerous) | manage carts | F06 |
| `cart_checkout.cart.clear` | Empties an active cart | manage carts | F04 |
| `cart_checkout.cart.cleanup_expired` | Expires the overdue carts (also the task) | manage carts | F07 |
| `cart_checkout.item.add` | Adds a line | manage carts | F02 |
| `cart_checkout.item.update` | Changes the quantity (0 removes it) | manage carts | F03 |
| `cart_checkout.item.remove` | Removes a line | manage carts | F03 |
| `cart_checkout.checkout.initiate` | Starts an order from a cart | check out | F08 |
| `cart_checkout.order.mark_paid` | Marks an order paid (dangerous) | check out | F09 |
| `cart_checkout.order.fail` | Marks an order failed with its reason (dangerous) | check out | F10 |
| `cart_checkout.order.complete` | Completes a paid order and converts its cart | check out | F11 |
| `cart_checkout.customer.erase` | Erases a customer's personal data by their email (dangerous) | manage carts | F14 |

### What it announces
<!-- from WORKBOOK.md sha256:0835c6589b5e -->

The thirteen notices of CART_CHECKOUT-F13. They only go out when the change happened.

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:a8e3c94b1705 -->

Nothing. It reads and writes nothing in other apps: product, reference, SKU and price are free text and numbers,
with no link to Inventory, and the customer is an email and a name with no link to Customers.

### Who can do what
<!-- from WORKBOOK.md sha256:c5ae03bb510a -->

| Permission | What it lets you do | Who has it |
|---|---|---|
| `cart_checkout.view_cart` | View carts, lines and orders | everyone, also the employee |
| `cart_checkout.manage_cart` | Create, abandon, delete, empty and expire carts; add, change and remove lines; erase a customer's personal data | manager, administrator, owner |
| `cart_checkout.checkout` | Start orders and mark them paid, failed or completed | manager, administrator, owner |
