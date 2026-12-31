## What it is for and who it is for
<!-- from WORKBOOK.md sha256:96191ab74a7b -->

Sales orders is for the business that sells to other businesses through sales reps, such as a drinks or food
distributor. The rep walks into a bar, chooses the customer and puts down what they order, in boxes, from a list with
quantities. An order comes out, which is delivered and invoiced later, or delivered and invoiced on the spot. The invoice
is issued by Invoicing, the usual one, with its numbering and its sending to VeriFactu, and the stock goes down in
Inventory on delivery.

### In detail
<!-- from WORKBOOK.md sha256:1c65dd008edb -->

- **There is always a customer**, and they are chosen first: with them comes the price of their group's price list
  (Price lists) and what they still owe, which is the sum of their unpaid invoices; if one is overdue, the order says so.
- **What the customer usually orders**: the products they have ordered, with the quantity of the last time, and «Repeat
  the last order», which puts those quantities with today's prices. A new customer starts from the catalog.
- **The product is the box**: the quantity is boxes, with − and + or typed. The catalog goes by categories and the
  magnifier searches everything.
- **The products sold by weight** (meat, fish, fruit: those with a unit of weight in Inventory) are ordered the same
  way, in boxes. Their row shows the approximate weight of the box and the price per kilo, and their amount comes with
  «≈»: the order's total is an estimate until it is weighed. On delivering and invoicing, the real kilos of those lines
  are put down, and the invoice and the stock go by the real kilos.
- **Save order** leaves it pending delivery. **Deliver and invoice** asks how it is paid: on credit, with the due date
  chosen there (15, 30 or 60 days), or on the spot, in cash or by transfer. The invoice comes out issued and, on credit,
  unpaid.
- **The list of orders** shows each order with its state: pending delivery, invoiced or cancelled. From it an order is
  viewed, delivered and invoiced, changed, repeated or cancelled.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:719748110df1 -->

- Everyone, also the **employee** (the sales rep), sees the orders, takes a new one, changes or cancels it while it is
  pending, and delivers and invoices it.
- What a customer owes is seen by whoever sees invoices in Invoicing; whoever does not still takes the order, without
  that figure.
- Invoicing also needs the permission to create invoices of Invoicing, which the employee already has; whoever lacks
  it (a role of its own that takes orders and does not invoice) does not get «Deliver and invoice».
- The **assistant** (by voice or by text, with the session of whoever speaks) takes an order, finds the ones there are and
  says what they have, what a customer usually orders and at what price, changes a pending order, delivers and invoices it
  or cancels it: "put down 10 boxes of lager for Bar La Plaza for Thursday", "which orders are still to be delivered?",
  "change order P-2026-0142 to 12 boxes of beer", "deliver and invoice order P-2026-0142 at 30 days", "cancel order
  P-2026-0141". Before saving, changing, invoicing or cancelling it asks to confirm with its card.

## Adopted reference
<!-- from WORKBOOK.md sha256:51eb04631416 -->

The sales order lives outside the point of sale in management software (**Odoo, Business Central, Holded, Sage,
Factusol**), and POS makers keep it apart (**Square, Shopify, Toast, Clover**). Sales rep apps repeat the same path,
which is the one this app follows (**TeamSystem Preventa, GotelGest, Pepperi, Choco**): customer first, the usual or
repeat the last order, quantities in boxes, review and close. The variable weight of food products is the "catch weight"
of distribution software: it is ordered by the box with a nominal weight and invoiced by the real weight.

## Before you start
<!-- from WORKBOOK.md sha256:c49bcaa50b0b -->

- The app turns on **Customers**, **Inventory**, **Price lists** and **Invoicing** with it (and **Taxes**, which comes
  with them).
- Customers are added in **Customers**, with their group if they have a price list; to invoice them, their tax ID and
  their address are needed. Products, in **Inventory**, with their tax category; those sold by weight, with a unit of
  weight and, if wanted, their approximate weight per box.
- To invoice, **Invoicing** has to be able to issue: the issuer's details complete and, in Spain, VeriFactu on (the
  required step of the Home).

## Screens
<!-- from WORKBOOK.md sha256:3f369e748338 -->

Sales orders has its link in the side bar and two tabs, **New order** and **Orders**.

### New order
<!-- from WORKBOOK.md sha256:26edad56d791 -->
The customer is chosen and their order is taken: the usual or the catalog, the boxes of each product and the order with
its breakdown, which is saved or delivered and invoiced.

#### Choose the customer
<!-- from WORKBOOK.md sha256:3e8c90fba644 -->
At the top, the search "Search name or tax ID…". Below, "Recent": the three customers with the most recent order,
one tap away. Then, "Customers": a table with Customer (their name and their town), "Last order" and "Pending" (what
they owe; if they have overdue invoices, "Overdue" with its amount, in red). Tapping a customer starts their order.

#### Take the order
<!-- from WORKBOOK.md sha256:a0a0c8500424 -->
The header says the customer, their tax ID, their price list ("Tarifa Hostelería") if they have one, which stays in view
even when a search finds nothing, and "Pending" with what they owe; if they have overdue invoices, a red notice says how many and how much they add up to. The two-arrows
button ("Change customer") chooses again and keeps what was put down, at the new customer's prices; on changing a
pending order it does not show. Below, "Usual" ("Repeat the last order", with the
date and the lines of that order, and what the customer has ordered, the most ordered first, with "Last time: N"),
"Catalog" (the categories of Inventory) and the magnifier ("Search everything"). Each row says the product, its price
without VAT for that customer (sold by weight, "≈ 5 kg/box · €8.10/kg"; with its price set for several units, what
it covers, "€3.50 / 100 ud"; with boxes put down, the one for those
boxes, which changes on reaching a volume price of its price list), "N left" if it is at its minimum or below,
"Out of stock" if none is left, and the quantity with − and + (it can be typed) with the line's amount. A product out
of stock can be ordered.

#### The order
<!-- from WORKBOOK.md sha256:f0718c89cd75 -->
On a desktop it stays on the right; on a tablet and a phone, the bar at the bottom says how many lines it has (and how
many still to weigh) and how much it adds up to without VAT, and "Review order" opens it. Each line has its quantity,
its discount ("−28.57 % · Buy 2, get 1" when it is a Price lists rule's; the row of the catalog says it the same way),
the tag ("Discount") that opens "Discount (%)" and the bin ("Remove"). Below, "Delivery" (the next weekday by default)
and "Order note"; at the bottom, the breakdown by VAT rate and the total, "Save order" and "Deliver and invoice".

#### Deliver and invoice
<!-- from WORKBOOK.md sha256:32963dbbe17b -->
First, only if the order has products sold by weight, "Weigh": each one with its boxes, its price per kilo and "Real
kilos" (it takes a comma, with the numbers keyboard and the help "Approx. 10 kg"), "Rest of the order", the breakdown and
"Continue". Then, the payment: the customer and the total, "How is it paid?" with "On credit", "Cash" and "Transfer"
and, on credit, "Due date" with "15 days", "30 days" and "60 days" and "Due on …"; "Issue invoice". With products sold
by weight, "Back to weighing" goes back to the previous step.

### Orders
<!-- from WORKBOOK.md sha256:11d1070a30b0 -->
One table in the three sizes, with "Search order or customer…" and the "Status" filter ("Pending delivery",
"Invoiced", "Cancelled"). Columns: Number, Date, Customer, Sales rep, Delivery, Total and Status; those that do not fit
are seen by opening the row with its arrow. 50 orders per page (another size is chosen at the foot); on a phone the
next ones arrive at the end of the list. A pending order with lines still to weigh shows its total with "≈". Per
row, the eye ("View"), the receipt ("Deliver and invoice", on a pending one) and the "⋮" with "Repeat", "Change" and
"Cancel" (these two, only on a pending one). The list downloads in Excel, PDF or CSV as it is filtered.

#### Order
<!-- from WORKBOOK.md sha256:348cfc07399c -->
The window of an order: its number and its state; Customer, Date, Delivery, Sales rep and, if it is invoiced, Invoice
and Payment, as its invoice stands in Invoicing today ("Due on …", "Overdue since …", "Paid", or "Cancelled" if it was
rectified whole; whoever does not see that invoice does not see the Payment), and the Note if it has one. The lines
(Product, Boxes and Amount; sold by weight, their kilos and the price per kilo; with its price set for several units,
that price, "€3.50 / 100 ud") and the breakdown. On a pending one, "Deliver and invoice". It has its own address:
on a reload or when its link is opened, also in another tab, it comes back open, and on a phone it takes the whole
screen. At the top, beside close, **Copy link** (the icon alone) copies that address and says "Link copied". The
browser's or the phone's Back closes it and leaves the list as it was.

## States of each screen
<!-- from WORKBOOK.md sha256:cd53f741e7b2 -->

| State | What the person sees |
|---|---|
| Loading | The rows in grey while the customers, the products or the orders arrive. |
| No customer | The app starts by choosing one. |
| New customer | "Nothing ordered yet", with "See the catalog". |
| No results | "No customer matches "…""; "Nothing matches "…"" with "Clear the search"; "No order matches". |
| Empty | "There are no orders yet" in the list; "No lines yet" in the order. |
| Out of stock | "Out of stock" on the row; it can be ordered all the same. |
| No tax rule | The product's row, without price nor quantity, says it cannot be ordered yet and that its rule is created in Taxes › Rules. |
| Overdue invoices | A red notice in the order's header: "2 overdue invoices · €290.63". |
| Still to weigh | "N lines still to weigh" and each field without kilos says "Write the kilos": the invoice waits. |
| Saving failed | "The order could not be saved" with the reason and "Retry"; the order stays on screen. |
| Loading failed | "The customers", "the products" or "the orders could not be loaded", with "Retry". |
| VAT changed | On a pending order whose VAT changed since it was taken, its window and that of "Deliver and invoice" say "The VAT has changed since the order was taken: the total is today's, the one its invoice will have.". |
| Prices failed | "The prices for this customer could not be loaded" with "Retry" on changing the customer, changing the boxes of a line or opening a pending order; until they are, the order is not saved. |
| App inactive | "This app is not available in this business" (BASE-F26). |

## Flows
<!-- from WORKBOOK.md sha256:9e1f7be0a906 -->

| ID | Flow | Status |
|---|---|---|
| SALES_ORDER-F01 | Choose the customer and see what they owe | done |
| SALES_ORDER-F02 | Take the order from the usual or the catalog | done |
| SALES_ORDER-F03 | Repeat the last order with today's prices | done |
| SALES_ORDER-F04 | Review the order: discount, delivery and note | done |
| SALES_ORDER-F05 | Save the order to deliver it later | done |
| SALES_ORDER-F06 | Deliver and invoice an order | done |
| SALES_ORDER-F07 | Weigh the products sold by weight before invoicing | done |
| SALES_ORDER-F08 | See the orders and their state | done |
| SALES_ORDER-F09 | See an order | done |
| SALES_ORDER-F10 | Change a pending order | done |
| SALES_ORDER-F11 | Cancel a pending order | done |
| SALES_ORDER-F12 | Repeat an order from the list | done |
| SALES_ORDER-F13 | Merge two cards of the same customer | done |
| SALES_ORDER-F14 | Erase a customer's personal data (GDPR) | done |

### SALES_ORDER-F01 Choose the customer and see what they owe
<!-- from WORKBOOK.md sha256:ddef6318e229 -->
Status: done
Actor: employee, manager, administrator
Screen: New order
Steps:
1. Open **New order**: "Recent" and the table "Customers" come out, sorted by name. Also on coming back after
   leaving for another screen with an order half taken: what it had was discarded on the way out.
2. Search by name, tax ID or company in "Search name or tax ID…", or tap one of the recent ones.
3. Each customer says their last order and what they still owe; if they have overdue invoices, its amount comes out in
   red as "Overdue".
4. Tap the customer: their order starts, with their price list, what they owe and, if they have overdue invoices, the
   notice of how many and how much they add up to.
In: the cards of Customers; from Invoicing, the sum of each customer's issued unpaid invoices and of the overdue ones;
from the orders themselves, each customer's last one.
Out: the customer chosen. Nothing is saved until the order is saved.
If it fails: "The customers could not be loaded" with "Retry". Whoever does not see invoices sees the customers
without what they owe.
Involved: CUSTOMER-F02, CUSTOMER-F06, INVOICE-F16

### SALES_ORDER-F02 Take the order from the usual or the catalog
<!-- from WORKBOOK.md sha256:963ea2d68d21 -->
Status: done
Actor: employee, manager, administrator
Screen: New order
Steps:
1. With the customer chosen, **Usual** shows what they usually order with the quantity of the last time; a new customer
   says "Nothing ordered yet" with "See the catalog".
2. In **Catalog**, choose a category or "All"; with the magnifier, search the whole catalog. Each shows its own:
   **Catalog** the category chosen, also after searching with the magnifier, and the magnifier what was typed in it.
   With each customer, the catalog starts on "All".
3. Put the number of boxes of each product with − and + or by typing it, also with the thousands mark ("1.000" in
   Spanish is a thousand boxes): the line comes out in the order with its amount. Its price is the price list's for
   those boxes: with a volume price ("from 10"), the line moves to it on reaching that quantity and back to the one
   before if it goes below it. A product sold by weight counts its boxes by their approximate weight; if they do not
   reach a kilo, its price is a kilo's. A product with its price set for several units (screws at €3.50 the 100) is
   ordered by the unit; its row and its line say the price with what it covers, "€3.50 / 100 ud", and the line comes
   from that price for the share ordered, rounded to the cent only once: 250 screws, €8.75.
4. A product sold by weight shows the approximate weight of the box and the price per kilo, and its amount comes with
   "≈".
5. On a tablet and a phone, the bar at the bottom keeps adding up; "Review order" opens the order.
6. With lines put down, "Change customer" and choose another: each line takes the new customer's price, the one its row
   says, and the bar, the breakdown and the total follow it. It is the price the order is saved with.
In: the active products of Inventory with their tax category, their stock, their unit and their weight per box; each
one's price for that customer and those boxes, from Price lists (their group's price list or, without one, the catalog's), without VAT,
and the discount of the Price lists rule that applies to those boxes ("Buy 2, get 1", 10 % from 5), which the line
takes as its discount; each product's VAT rate, from Taxes.
Out: the lines on screen, not saved yet. A product out of stock can be ordered, with its notice.
If it fails: "The products could not be loaded" with "Retry". A product without a tax category, or with one that was
deactivated in Taxes, does not come out: it could not be invoiced. One whose tax category has no rule here yet (a
business of the Canary Islands, Ceuta or Melilla that has not created its own) comes out in the catalog and in "Usual"
without price nor quantity, with the notice "… cannot be ordered yet: no tax rule applies to its tax category "…" here.
Create its rule in Taxes › Rules.". If the prices of the new customer or of the boxes changed do not load, the order says "The prices for this customer could not
be loaded" with "Retry", and until they are it is neither saved nor delivered.
Involved: INVENTORY-F26, PRICING-F07, PRICING-F13, TAX-F18, TAX-F21

### SALES_ORDER-F03 Repeat the last order with today's prices
<!-- from WORKBOOK.md sha256:381686b7daa6 -->
Status: done
Actor: employee, manager, administrator
Screen: New order
Steps:
1. In **Usual**, press "Repeat the last order" (it says its date and how many lines it had).
2. The quantities of that order go to the new order, with today's prices and without the discounts typed in it: each
   line takes the one of the Price lists rule that applies today, if any. "Lines of 3 Dec, at today's prices" comes out.
3. Change what is needed and go on.
In: the customer's last order that is not cancelled.
Out: the lines on screen.
If it fails: a product that is no longer sold, or does not have its tax rule yet, does not go into the order.
Involved: SALES_ORDER-F02

### SALES_ORDER-F04 Review the order: discount, delivery and note
<!-- from WORKBOOK.md sha256:a8bae7b01671 -->
Status: done
Actor: employee, manager, administrator
Screen: New order
Operations: none
Steps:
1. In the order, change the quantity of a line or remove it with the bin.
2. A line with a Price lists discount rule for its boxes already has its discount, with the rule's name ("−28.57 % ·
   Buy 2, get 1"), and it follows its boxes: "Buy 2, get 1" is 33.33 % with 6 boxes and 28.57 % with 7. The tag opens
   "Discount (%)" of that line, empty and with the rule under it ("Discount rule: Buy 2, get 1").
   What is typed prevails over the rule, a 0 too: the line goes down or up and the tag is filled; emptying the field
   gives it back the rule's.
3. Choose the "Delivery" day (at first, the next one from Monday to Friday; not before today) and write the "Order note" if needed.
4. The breakdown says the base of each VAT rate, the total without VAT, the VAT of each rate and the total. A product
   with the equivalence surcharge has its surcharge in a line of its own, under its VAT ("VAT 21 %" and "Equivalence
   surcharge 5.2 %"), each rounded to the cent on the same base, as on the invoice. With products sold by weight still
   to weigh, the figures that depend on them come with "≈" and at the bottom "Estimated: N lines to weigh".
In: the lines on screen; from Price lists, the discount rule of each one for its boxes.
Out: the order reviewed, on screen.
If it fails: a discount out of 0 to 100 or with more than two decimals says under its field "Write a discount from 0 to
100, with at most two decimals", and the field stays open with what was typed until it is put right or the line is
removed. While it says so, "Save order" and "Deliver and invoice" do not go on: they take you to that field.
Involved: SALES_ORDER-F02, PRICING-F10, PRICING-F13

### SALES_ORDER-F05 Save the order to deliver it later
<!-- from WORKBOOK.md sha256:798ae3004209 -->
Status: done
Actor: employee, manager, administrator
Screen: New order
Steps:
1. Press "Save order".
2. The order is saved **pending delivery**, with its number (P-2026-0142: the year and the next of the year), whoever
   took it as the sales rep and today's price of each line for its boxes, with its discount: the one typed in it or,
   without one, its Price lists rule's, which the line keeps with the rule's name. With products sold by weight, it is
   saved with the estimated total, without asking for anything else.
3. "Order P-2026-0142 saved" comes out and the screen goes back to choosing the customer.
4. The agent also saves this way the order a customer repeats on WhatsApp, with the customer's yes: its
   sales rep is "ERPlora Agent".
In: the customer, the lines, the delivery and the note.
Out: the pending order. Sales orders tells of a new order (`sales_order.order.created`).
If it fails: "The order could not be saved" with the reason and "Retry"; the order stays on screen. Two orders saved
at once never share a number. With a discount written wrong nothing is saved: the button takes you to
that discount. With a product whose tax category was left without a rule, it is not saved and its line says which rule
is missing.
If the server's answer does not arrive (the connection is cut): "We couldn’t confirm whether the order was saved. Saving it
again won’t duplicate it.", without saying that it could not be saved, and the order stays on screen; pressing "Save
order" or "Retry" again, if it had already been saved, keeps that one, with its number. If the order is changed first and
it had already been saved, no other one is saved: "Order P-2026-0142 was already saved, as it was before your latest
changes. Find it in Orders: saving it again makes another one.".
Involved: SALES_ORDER-F08, WHATSAPP_INBOX-F45

### SALES_ORDER-F06 Deliver and invoice an order
<!-- from WORKBOOK.md sha256:3fec8fef9e8a -->
Status: done
Actor: employee, manager, administrator
Screen: New order
Steps:
1. In the order, press "Deliver and invoice"; in **Orders**, the receipt of a pending order or "Deliver and invoice" in
   its window.
2. If it has products sold by weight, they are weighed first.
3. Choose how it is paid: "On credit", with the due date at 15, 30 (by default) or 60 days, which says "Due on …", or
   "Cash" or "Transfer", paid on the spot. The total is the invoice's, with today's VAT: if it changed since the order
   was taken, the window says so.
4. Press "Issue invoice". "Invoice FACT-2026-000871 issued" comes out and the order is **invoiced**.
In: the order (the one on screen, which is saved at the same time, or a pending one from the list) and the customer's
card, which Invoicing reads for the invoice.
Out: in a single step, the invoice of Invoicing with one line per line of the order (by the boxes, or by the real kilos
on a line sold by weight, at the order's price with its discount; the line of a product sold by weight says on its A4
and in its PDF the kilos and the price per kilo: "10.35 kg" at "€8.10 / kg"; that of a product with its price set for
several units goes as Invoicing's catalog gives it, by those units: "Tornillo (100 ud)", 2.5 at €3.50), unpaid and with its due date on credit,
or paid; the order invoiced with its invoice; and the notice of the delivery (`sales_order.order.delivered`, with the
lines and their quantities delivered), with which Inventory lowers the stock (INVENTORY-F39).
If it fails: what Invoicing refuses (a customer without a tax ID or an address, the issuer not set up) comes out in the
window and nothing of the delivery is saved: the order stays as it was. An order no longer pending: "This order is no
longer pending delivery". A product whose tax category was left without a rule is not invoiced: the window says which
rule is missing. Nor is one whose tax category was deactivated in Taxes: the window says which product it is and which
category to restore. With a product no longer sold, deactivated or deleted in Inventory, it is not invoiced, from the list
neither: "“Caja de miel” is no longer sold: take it out of the order.", and it is taken out by changing the order. If
someone else changes the order while its window is open, nothing is invoiced: the window shows the
total of now and says "This order changed while it was being delivered. Nothing was invoiced: check its total and issue
the invoice again.". If the server's answer does not arrive (the connection drops) in **New order**: "We couldn’t
confirm whether the invoice was issued. Tapping Issue invoice again won’t issue it twice."; if it had already gone out, it
gives the same order with its invoice, without another order or another invoice. If something of the order is changed
first, it says which invoice it is: "This order was already delivered with invoice FACT-2026-000871, as it was before your
latest changes. Open it in Orders: invoicing again makes another order.".
Through the assistant, a pending order by its number or a new one by its customer and its lines: "deliver and invoice
order P-2026-0142 at 30 days", "put down 2 boxes of beer for Bar La Plaza and invoice them now, in cash". Its card
comes before anything is saved or invoiced; a number that is no order's draws no card: "This order no longer exists".
Involved: INVOICE-F03, INVENTORY-F39, TAX-F21

### SALES_ORDER-F07 Weigh the products sold by weight before invoicing
<!-- from WORKBOOK.md sha256:beceb1a05406 -->
Status: done
Actor: employee, manager, administrator
Screen: New order
Steps:
1. "Deliver and invoice" of an order with products sold by weight opens **Weigh** first, with only those lines.
2. Write the "Real kilos" of each one (with a comma: 10,35); the line's amount and the breakdown are worked out at once,
   and "Rest of the order" says the other lines.
3. Press "Continue". If one is missing, "N lines still to weigh" comes out and the empty field says "Write the kilos";
   the invoice waits until all of them are there.
4. In the payment, "Back to weighing" goes back to this step with what was written.
5. If the window is closed and the boxes of a line already weighed change, the line is unweighed again: its amount comes
   with "≈" and in **Weigh** its "Real kilos" are empty, because the ones written were those of the other boxes. If its
   boxes do not change, the kilos written stay.
In: the order's lines sold by weight.
Out: the real kilos of each line, which go to the invoice and the stock; the breakdown and the total are now exact.
If it fails: kilos of zero or with more than three decimals come out under their field and nothing is invoiced.
Involved: SALES_ORDER-F06, INVENTORY-F26

### SALES_ORDER-F08 See the orders and their state
<!-- from WORKBOOK.md sha256:66c064b3b743 -->
Status: done
Actor: employee, manager, administrator
Screen: Orders
Steps:
1. Open **Orders**: the orders, the most recent first, with their number, date, customer, sales rep, delivery, total
   and state.
2. Search by number or customer in "Search order or customer…" and filter by "Status".
3. Sort by a column by tapping its header; the orders new or changed on another tablet come out without reloading.
4. Download the list in Excel, PDF or CSV, as it is.
In: the business's orders.
Out: nothing changes.
If it fails: "The orders could not be loaded" with "Retry".
Involved: SALES_ORDER-F05, SALES_ORDER-F06

### SALES_ORDER-F09 See an order
<!-- from WORKBOOK.md sha256:63928ee6ca8c -->
Status: done
Actor: employee, manager, administrator
Screen: Orders
Steps:
1. In **Orders**, press the eye ("View") of an order.
2. The window says its number, its state, the customer, the dates, the sales rep, the invoice and its payment if it is
   invoiced, the note, the lines and the breakdown. The payment is its invoice's in Invoicing today: paid, overdue or
   cancelled when rectified whole, also when it was paid or rectified after the order was delivered. On a pending one,
   the breakdown and the total go with today's VAT, the one its invoice will have, and if it changed since the order was
   taken, it says so; the list keeps the total it was taken with until it is delivered.
3. On a pending one, "Deliver and invoice" invoices it from there.
4. The window has its own address: on a reload it comes back open, and with **Copy link** it goes to someone else, who
   opens it as it is.
In: the order.
Out: nothing changes.
If it fails: "This order no longer exists" if the order is not of this business.
Involved: SALES_ORDER-F06, INVOICE-F08, INVOICE-F19

### SALES_ORDER-F10 Change a pending order
<!-- from WORKBOOK.md sha256:ef4b29323ef4 -->
Status: done
Actor: employee, manager, administrator
Screen: New order
Steps:
1. In **Orders**, "⋮" → "Change" of a pending order: the taking of the order opens with "Change P-2026-0142", its
   customer, its lines with their discounts, its delivery and its note. Each line comes at today's price, the one it
   is saved with, even if the order was taken at another; a discount typed in it stays, and a Price lists rule's is
   the one of the rule that applies today. The customer does not change: for another one, it is
   cancelled and a new order is taken. The order is in the screen's address: on a reload it opens again, as it was
   saved, and also on coming back to it after leaving for another screen with its changes discarded.
2. Change what is needed and press "Save order": "Order P-2026-0142 updated" comes out. Or "Deliver and invoice" saves
   it and invoices it at once.
In: the pending order.
Out: the order with its new lines, each one with today's price; Sales orders tells of the change
(`sales_order.order.updated`).
If it fails: an order no longer pending is not changed: "This order is no longer pending delivery". If today's prices
do not load, the order says "The prices for this customer could not be loaded" with "Retry", and until they are it is
neither saved nor delivered. With a product no longer sold, deactivated or deleted in Inventory, it is not saved and
it says which, by the name its line keeps: "“Caja de miel” is no longer sold: take it out of the order.". The link of an
order that no longer exists says so, "This order no longer exists", and leaves the screen on a new order. If its
customer is no longer there (their card was deleted or their data erased), it is not changed: it says "This customer is
no longer available." and goes back to **Orders**, where it can be cancelled.
Through the assistant: "change order P-2026-0142: 12 boxes of beer and delivery on Monday"; its card says the order by its
number, every line it is left with, each with its product and its boxes, and the delivery and the note that change. An
order no longer pending draws no card: it says why.
Involved: SALES_ORDER-F05

### SALES_ORDER-F11 Cancel a pending order
<!-- from WORKBOOK.md sha256:9395334f0e19 -->
Status: done
Actor: employee, manager, administrator
Screen: Orders
Steps:
1. In **Orders**, "⋮" → "Cancel" of a pending order.
2. "Cancel P-2026-0142?" comes out with its customer and its total: "Back" or "Cancel order".
3. The order is **cancelled** and "Order P-2026-0142 cancelled" comes out.
In: the pending order.
Out: the cancelled order, which stays in the list; Sales orders tells of it (`sales_order.order.cancelled`). It moves
no stock and invoices nothing.
If it fails: an invoiced order is not cancelled: "This order is no longer pending delivery"; the invoice is corrected
in Invoicing.
Involved: SALES_ORDER-F08

### SALES_ORDER-F12 Repeat an order from the list
<!-- from WORKBOOK.md sha256:e0b619bf10c8 -->
Status: done
Actor: employee, manager, administrator
Screen: Orders
Steps:
1. In **Orders**, "⋮" → "Repeat" of any order.
2. **New order** opens with its customer and its quantities, with today's prices and without the discounts typed in it: "Lines
   of P-2026-0137, at today's prices".
3. Go on as in a new order.
In: the order repeated.
Out: the lines on screen of a new order.
If it fails: a product that is no longer sold does not go in. If its customer is no longer there, it is not repeated:
it says "This customer is no longer available." and stays on **Orders**.
Involved: SALES_ORDER-F02, SALES_ORDER-F03

### SALES_ORDER-F13 Merge two cards of the same customer
<!-- from WORKBOOK.md sha256:803a0e798f3c -->
Status: done
Actor: system
Screen: none
Steps:
1. In Customers, two cards of the same customer are merged.
2. The orders of the card merged go to the one that stays, with its name.
In: the notice of merged cards from Customers.
Out: the orders of the card that stays. Repeated, nothing changes.
If it fails: does not apply; the system does it alone, and a notice that is not attended is tried again.
Involved: CUSTOMER-F13

### SALES_ORDER-F14 Erase a customer's personal data (GDPR)
<!-- from WORKBOOK.md sha256:c0adc6a062e3 -->
Status: done
Actor: system
Screen: none
Steps:
1. In Customers, the personal data of a card is erased.
2. Its orders stop keeping its name: the list, the order and the list downloaded in Excel, PDF or CSV say "Deleted
   customer". The lines, the dates, the amounts and the state are kept; the invoice keeps its copy, which is a tax
   document.
In: the notice of erased data from Customers.
Out: the orders of that card without its name. Repeated, nothing changes.
If it fails: does not apply; the system does it alone, and a notice that is not attended is tried again.
Involved: CUSTOMER-F16

## Services: what comes in and what goes out
<!-- from WORKBOOK.md sha256:5862baf14624 -->

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:f2294997b995 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The orders, with a search by number or customer, a status filter, an order and pages (up to 100) | view | F08 | `sales_order.order.list` |
| An order with its lines and its breakdown and, if it is invoiced, how its invoice stands today, by its id or its number | view | F06, F09, F10, F12 | `sales_order.order.get` |
| The order about to be changed or cancelled, refused if it is no longer pending: what the assistant checks before its card; not an assistant tool, with no route in the API | manage | F10, F11 | `sales_order.order.check_pending` |
| The customers to choose from, with their last order and what they owe, and the three recent ones | view | F01 | `sales_order.order.customers` |
| A customer's usual (what they have ordered, with the quantity of the last time) and their last order, with today's prices | view | F02, F03 | `sales_order.order.usual` |
| The catalog for a customer: products by category or search, with their price without VAT, their VAT and their stock | view | F02 | `sales_order.order.catalog` |
| Some products at a customer's price for their boxes and with the discount of their Price lists rule, as the catalog has them, for the lines already put down on changing the customer or the boxes | view | F02 | `sales_order.order.prices` |
| The order a delivery names, by its id or its number, or none when it is new: what the assistant checks before the card to deliver and invoice; not an assistant tool, with no route in the API | view | F06 | `sales_order.order.find` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:bd4bdda0d75a -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Saves a new order, pending delivery | manage | F05 | `sales_order.order.create` |
| Changes the lines, the delivery and the note of a pending order | manage | F10 | `sales_order.order.update` |
| Cancels a pending order | manage | F11 | `sales_order.order.cancel` |
| Delivers and invoices an order (the one saved at the same time or a pending one), with the real kilos and the payment | manage | F06, F07 | `sales_order.order.deliver` |

### What it tells
<!-- from WORKBOOK.md sha256:ebffa1f214f7 -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| New order | Saving a new order (also on delivering one that was not saved) | The order (`id`, `number`), the customer (`customer_id`) and its total | `sales_order.order.created` |
| Order changed | Changing a pending order; also moving its orders to another card or erasing its customer's name | The order (`id`, `number`) | `sales_order.order.updated` |
| Order cancelled | Cancelling | The order (`id`, `number`) | `sales_order.order.cancelled` |
| Order delivered | Delivering and invoicing | The order (`id`, `number`), the invoice (`invoice_id`, `invoice_number`), the customer, the total and the lines, each one with its product (`product_id`) and the quantity delivered in the product's unit (`quantity`: boxes, or the real kilos of one sold by weight) | `sales_order.order.delivered` |

### What it reacts to
<!-- from WORKBOOK.md sha256:88b4a3a75405 -->

| Notice | From | What it does | Flows | Service |
|---|---|---|---|---|
| Cards merged (`customer.customer.merged`) | Customers | Moves the orders of the card merged to the one that stays | F13 | `sales_order.order.reassign` |
| Data erased (`customer.customer.erased`) | Customers | Erases the name copied on the card's orders | F14 | `sales_order.order.forget_customer` |

### What it needs from other apps
<!-- from WORKBOOK.md sha256:251e644bcc31 -->

| From | What for | Flows | Service |
|---|---|---|---|
| Customers | The customers to choose from and the customer's card | F01, F02 | `customer.customer.list`, `customer.customer.detail` |
| Inventory | The active products, with their category, their stock, their unit and their weight per box; the categories | F02 | `inventory.product.list`, `inventory.category.list` |
| Price lists | The price of each product for the customer and its boxes, and the discount of its rule | F02, F05 | `pricing.price.resolve` |
| Taxes | Each product's VAT rate and equivalence surcharge and, if its price carries VAT, the price without it | F02, F05 | `tax.rate.calculate` |
| Sales | Whether the business's prices carry VAT ("Prices include VAT"); without Sales, yes | F02 | `sale.settings.get` |
| Invoicing | What each customer owes and what is overdue | F01 | `invoice.invoice.owed` |
| Invoicing | Issuing the invoice and, if it is paid on the spot, marking it paid | F06 | `invoice.invoice.create`, `invoice.invoice.mark_paid` |
| Invoicing | How an order's invoice stands today: to collect, overdue, paid or cancelled | F09 | `invoice.invoice.get` |

### Who can do what
<!-- from WORKBOOK.md sha256:85e678e394ef -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| See the sales orders | yes | yes | yes | yes | `sales_order.view` |
| Take, change, cancel, deliver and invoice orders | yes | yes | yes | yes | `sales_order.manage` |

The customers, the products, the prices and the invoices are read and written with the permissions of whoever asks:
the employee already has those to see customers, products and price lists and those to see and create invoices.
