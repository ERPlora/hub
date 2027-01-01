## What it is for and who it is for
<!-- from WORKBOOK.md sha256:fe1c455128fe -->

Online orders is for the restaurant or bar that wants its customers to order from their phone, without an account or an
app. At the table, they scan its QR, see the menu and order, and the order reaches the table's check and the kitchen.
For pickup or delivery, they order ahead from the same menu at the business's address, and the restaurant accepts or
rejects each order. The customer sees on their phone how it turns out. They pay at the POS or, with Redsys, by phone
at the table.

### In detail
<!-- from WORKBOOK.md sha256:bd7469c532e8 -->

- **Every table has its own QR**, with a code nobody can guess. The QR is printed once and left on the table; it does
  not expire or change on its own.
- **Regenerating a table's QR** gives it a new code: the printed QR stops working at that moment and the new one has
  to be printed. It is for when someone has taken a photo of the QR and orders from outside, or when the paper got
  lost.
- **The customer orders without an account or an installed app**: they open their table's page with the phone's
  camera, see the menu (photos, description, allergens, modifiers and menus) and send their order.
- **If the table already has an open check**, the order goes into it and on to the kitchen. If not, the first order
  waits for an employee to accept or reject it in **Orders**, unless the business turns on «Accept orders
  automatically»: then every order goes in on its own and opens the table's check if there is none. The notification
  centre does not count it: it counts only the pickup and delivery orders.
- **The table of the order that waits shows «Occupied»** on the floor plan and in «Choose table» at the POS as soon as
  it arrives, without reloading, also if it was Reserved, and without opening any check or touching its booking. In
  «Choose table» it blinks with the QR mark and, once tapped, the order is accepted or rejected right there, without
  leaving Sell. Once the order is rejected, the table is back to what it was.
- **If the business turns it on, orders are only taken within its opening hours**, those of Schedules: outside them,
  the table's page shows the menu but does not let the order be sent.
- **Ordering ahead for pickup**, if the business turns on **Orders ahead for pickup** in the settings and shares its
  address or its QR: on the business's order-ahead address, the same one without a table's code, the customer builds their
  order from the same menu, gives their name, their phone and the time they will come today (within the
  hours of Schedules) and sends it. Every order ahead waits for an employee to accept or reject it in **Orders**.
- **Ordering ahead for delivery**, if the business turns on **Orders ahead for delivery** and creates its delivery zones:
  on the same address, the customer also gives their address, their postal code and when it is brought to them today,
  and pays their zone's delivery charge; the zone may ask for a minimum.
- The customer sees on their phone whether the restaurant accepts or rejects it, under **Your orders**, and their
  table's check, the same as the POS.
- **While nobody has accepted or rejected their table's order, the customer cancels it** from **Your orders**, and what
  it asked for goes back to their order to change it and send it again. Once accepted or rejected, no longer.
- The check is charged at the POS like any other; the order ahead, when it is collected or delivered. With **Redsys**
  on and its payment from the table, the customer can also pay their table's check by card from their phone.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:bddc8b32bc32 -->

- The **owner**, the **administrator** and the **manager** see each table's code and regenerate it.
- Everyone, the **employee** too, sees the orders waiting and accepts or rejects them.
- The **employee** does not see the tables' codes.
- The **owner** and the **administrator** change the settings.
- The **assistant** (by voice or text, with the session of whoever speaks) does the same: «which tables already have
  their ordering QR code?», «regenerate the QR code of table 4 on the terrace», «what did table 4 send from the
  phone?», «let table 4's online order through», «let what diners choose on the table's QR go straight onto the
  table». Before regenerating, accepting or rejecting it asks for confirmation
  with its card, which names the table by its number and its zone, as the floor plan names it.

## Reference adopted
<!-- from WORKBOOK.md sha256:8ed5d74c1c0f -->

**Odoo, Square, Toast, Lightspeed, Qamarero, Last.app, SumUp and GloriaFood** (table and links in «Market
decisions»): a fixed QR per table with an identifier impossible to guess and an employee accepting the first order of
a table without an open check (Qamarero's «open table», the manual acceptance of Lightspeed and Toast), with a setting
so that every order goes in on its own (the automatic acceptance of Lightspeed and Toast) and another to order only
within the business's opening hours (Last.app). Nobody rotates the printed QR over time or uses the phone's location, which asks
for permission and fails indoors; generating a table's QR again is the way out when one should no longer work.

## Before you start
<!-- from WORKBOOK.md sha256:298e730ec5c6 -->

1. Online orders comes on with no type of business: it is turned on in **Apps**. It turns on **Tables** with it (and,
   through Tables, **Sales**), **Customers**, **Inventory** and **Schedules**, and they cannot be turned off while it
   is on. With **Modifiers** and **Menus** on, the menu also shows each dish's
   modifiers and the set menus.
2. In **Tables**, add the zones and the tables of the premises: each table has its QR.
3. Each table gets its code the first time its QR is generated; from then on the same code works until it is
   regenerated.
4. In **Inventory**, the table's menu shows the products on sale that have "Show on the menu" on, like the Website's
   menu, with their photo, description, allergens and category.
5. Before turning on «Order only within opening hours», confirm the business's week in **Schedules**: the one it comes
   with (Monday to Friday, 9:00 AM to 6:00 PM) is a suggestion. Orders ahead always use it: the pickup or delivery
   time has to fall within it.

## Screens
<!-- from WORKBOOK.md sha256:4073b9338c80 -->

The **Online orders** menu has three tabs: **QR codes**, which only those who can see the tables' QR codes see (the
owner, the administrator and the manager), with the buttons to generate and regenerate only for those who can
regenerate them; **Orders**, with the orders to accept, which everyone who can accept or reject the orders sees, the employee too;
and **Settings**, which only the owner and the administrator see.
The **Table page** and the **Order-ahead page** are not in the menu: they are the ones each table's QR and the business's
order-ahead address open on the customer's phone, with no account or session.

### QR codes
<!-- from WORKBOOK.md sha256:fdc1ba35983f -->
Here you have every table of the venue, in the floor plan's order, each with the address its QR opens and when it was
generated. From here you see and print the sheet with each table's QR to cut out and leave on it, you download it as a
PDF with every table, those of a zone or the ones you tick, you see, print or download the QR of a single table and, if
a QR should no longer work, you regenerate it.

#### Details
<!-- from WORKBOOK.md sha256:b5aec5904cfd -->
Menu **Online orders → QR codes**. List: Table ("Table 4"), Zone ("No zone" if it has none), Address and Generated
("No QR yet" on a table without a code); on a phone the table and its zone show, and the rest when the row is opened. At
the top, two buttons that are only their icon, for the tables as the list stands: the ones ticked with their box or,
with none ticked, those of the zone chosen in the **Zone** filter (the funnel), and every one without a filter; the
tables without a QR are not in it. **Download the QR codes as PDF** brings their cards in one A4 PDF, "Table QR
codes.pdf": in the installed app it goes to Downloads and says where; in the browser, to its downloads. **Print sheet**
opens those same cards in the cards' window. Per row, **View QR** (the QR icon) opens the window with that table's card
alone, and **Regenerate QR** asks for confirmation ("Regenerate the QR of table 4 (Terrace)?"), or **Generate QR** on a
table that has none yet. If some tables have no QR, a notice says how many are not on the sheet, with **Generate the
missing QR codes**.

The cards' window is the one of every QR of the Hub, with no header like the receipt's, and shows what the server makes,
the same the PDF comes from: one table's, its card alone and centred, in a window as narrow as the receipt's; the one of
**Print sheet**, the A4 sheet with three cards per row. Each card has "Scan to order", the QR, "Table 4" and its zone,
and its dashed edge to cut it out; on a narrow screen the sheet shrinks to its width. It is called "QR of table 4" or
"QR codes of the tables". At the bottom, buttons that are only their icon: **Download PDF** brings the PDF of those same
tables and **Print on A4** prints the A4 sheet (one table's too, with its card in its place on the sheet; in the
installed app, through its print screen; in the browser, through its dialog); both wait for what it shows to arrive.
**Print on the receipt printer** sends each card, one per paper, to the printer with Printing's Receipt function, the
sheet's too, and a notice names the printer ("Sent to Till.") or says they wait in its queue because no device prints it
now. The ✕ closes the window. The QR is drawn inside the card: it asks nothing more of the internet.

#### Table page (the customer, with no session)
<!-- from WORKBOOK.md sha256:86c44de9bd97 -->
The one the customer sees on their phone when they scan their table's QR: the business's menu, with the table they are
at above it. From here they build their order and send it to the restaurant.

Address `/p/<business>/order/<code>`, with no session, in the phone's language (Spanish or English). At the top, the
business's name and "Table 4 · Terrace" (without a zone, just "Table 4"). Below, **Menus** first, with each set menu's
closed price and its courses ("Starters · Mains · Drink"), and then each Inventory category in its order, with its
dishes sorted by name: the photo (if it has one), the name, the description, "Allergens: Gluten, Milk" and the price;
that of a product sold by weight or by measure says what it is for ("€32.00 / kg", as the till's line says it).
Dishes without a category go last, under "More dishes". Tapping a dish opens its card with the photo in large, the same
as its row, and each modifier group with how many are chosen ("Optional · up to 2", "Choose 1") and each option with
its allergens and what it adds ("+€0.50"); tapping a set menu opens its dishes, course by course, in the same way, and
a dish picked that has modifiers asks them right under its course, as the set menu's card at the till does. On
the card one ticks what they want from each group (in a group of one, ticking another swaps the one chosen; a full
group leaves the rest waiting; what may be repeated has one less and one more with its count), how many (of a product
sold by weight, the quantity in its unit, typed as at the till: "0.5" kg) and a note for the kitchen; **Add · €8.00**
puts it in the order, and waits while a group lacks what it asks. Below, **View order (3) ·
€25.50** opens the order: each line with what goes with it, its note and its amount, one less and one more (one less on
a line of one takes it out; on one by weight, the quantity with its unit, which can be typed) and the total; **Send order** sends it to the restaurant. If the business only lets
orders in within its opening hours and it is closed now, the top says "Orders are not being taken right now" with
"Ask the staff.", and in the order **Send order** stays off with the same notice. The amounts are the menu's, with their
VAT if the business sells with prices without VAT (Sales › Settings, "Prices include VAT" off): then the server works
out the total as the till will charge it, adding the VAT once per rate, and **Send order** waits while it does. The
restaurant prices the order again when it arrives. Once sent, the order shows at the top, under **Your orders**: each
order that phone has sent, the newest first, with what it asks for ("2× Croquettes (Aioli) · 1× Menu of the day
(Lentils, Hake)"), its total, the restaurant's time and its status: **Pending** ("The restaurant will confirm it shortly."),
**Accepted** ("It is on the table's check and on its way to the kitchen."), **Rejected** ("The restaurant did not
accept it. Ask the staff for help.") or **Cancelled** ("You cancelled it."). A **Pending** one has **Cancel order**
(the cross icon), which asks first ("Cancel this order?", with **Cancel order** and **Keep it**); once cancelled, what
it asked for goes back to the order, which opens to change it and send it again. It updates on its own while one is
pending, and reloading the page keeps them.
With the table's check open, **See the check · €25.50** shows at the top, with its total, and opens **Your check**:
everything on the check, whether that phone, another phone at the table or the waiter at the POS ordered it, each line
with what it comes with and its amount, the discount if there is one and the total, the same as the POS; it updates on
its own. With **Redsys** on and its payment from the table, **Your check** is paid there by card, as Redsys's manual
describes it; otherwise it is only to read, with **Close**.

### Orders
<!-- from WORKBOOK.md sha256:a836da678a46 -->
Here wait the orders of the tables that did not have an open check yet and the pickup and delivery orders, from the
oldest to the newest. From here you accept each one, and it goes into its table's check (an order ahead, into a check
of its own) and on to the kitchen, or you reject it.

#### Details
<!-- from WORKBOOK.md sha256:146b7f379f20 -->
Menu **Online orders → Orders**, or the notice "2 orders to accept" of the notification centre, which counts the
pickup and delivery orders (not the tables' orders) and leads here while any is left. List: Where ("Table 4 ·
Terrace"; "Deleted table" if it no longer exists; "Pickup · 1:30 PM" for
a pickup order and "Delivery · 9:30 PM" for a delivery one: the hour alone, because it is for the day it was
sent, the one of "Sent"), Customer (the name and phone of who ordered
ahead, or "Deleted customer" if their card no longer exists, and for delivery also their address and postal code:
"Ana García · +34 600 111 222 · Calle Mayor 3, 2.º B · 28001", only "Deleted customer" if their data was erased
(ONLINE_ORDER-F17); nothing for a table's), Order (each line with
its quantity, what goes with it and its note, one under the other: "2× Croquettes (Aioli)" and, under it, "1× Menu of
the day (Lentils, Hake)", and that of a product by weight with its unit, "0.5 kg Prawns"; for delivery it ends in the
delivery charge, "Delivery €2.50", or "Free delivery" if its zone charges nothing), Total and Sent (the time). The order
and the customer read whole before deciding, without hovering or touching anything: what does not fit on one line goes
on in the one below, never cut with "…". On a narrow screen, what does not fit shows when the row is opened (who
ordered goes first, then the total and then "Sent", rather than cutting the time of an order ahead in "Where"). Per row, **Accept** (the tick icon) and **Reject** (the cross one), which asks
for confirmation ("Reject the order of table 4?"; that of a deleted table, "Reject the order of a deleted table?";
that of a pickup order, "Reject Ana García's pickup order?", or "Reject the pickup order of a deleted customer?", and
that of a delivery order, "Reject Ana García's delivery order?", or "Reject the delivery order of a deleted
customer?") and says what happens: for a table's order, "Nothing of it goes into the table's check or to the kitchen.";
for an order ahead, which has no table, "No check is opened and nothing goes to the kitchen. The customer will see that
it was rejected.". Accepting a pickup order opens its takeaway check in Sales, "Ana García · 13:30", and sends it to the
kitchen (ONLINE_ORDER-F10); a delivery one, its check with the "Delivery" line (ONLINE_ORDER-F15). It updates on its own: a new order shows up as it arrives and one another employee decides
goes away.

### Settings
<!-- from WORKBOOK.md sha256:9bf69af18c3d -->
Here you decide whether the tables' orders go in on their own or the first one of each table waits for someone to
accept it, whether the tables can only order within the business's opening hours and whether the business takes orders
ahead for pickup and for delivery; you add the delivery zones and you have the order-ahead address with its QR to share
it.

#### Details
<!-- from WORKBOOK.md sha256:3e2121c3a732 -->
Menu **Online orders → Settings**. Four switches, each with what it does below it: **Accept orders automatically**
("Every order goes into the table's check and on to the kitchen without anyone accepting it, the first one of a table
without an open check too."), **Order only within opening hours** ("Outside the opening hours of Schedules, the
table's page shows the menu but does not let orders be sent."), **Orders ahead for pickup** ("Customers order from
the order-ahead address and come to collect it. Off, that address says the business is not taking pickup orders right
now.") and **Orders ahead for delivery** ("Customers order from the order-ahead address and you take it to them,
within your delivery zones. Off, that page does not offer delivery."). All four come off from the factory. With the
Schedules week not confirmed, a notice says, in a single sentence, that the table will only be able to order (with the
second one on), that the customers will only be able to pick up (with the third) and that they will only be able to get
deliveries (with the fourth) in the factory week, Monday to Friday from 9:00 AM to 6:00 PM, with **Go to Schedules** for
whoever can change the hours. **Save**, off without changes. Below, **Delivery zones**: each zone with its Name, its
Postal codes, its Minimum order ("No minimum" if it is 0) and its Delivery charge ("Free" if it is 0), by name; on a
narrow screen, what does not fit shows when the row is opened (the postal codes go first; on a phone the name stays). At the top, **Add zone** (the "+"); on each row, **Edit** (the pencil icon) and **Delete** (the bin),
which asks for confirmation ("Delete the Centre zone?"). Both open the same window: **Name**, **Postal codes**
("Separated by commas: 28001, 28002, 28012"), **Minimum order** and **Delivery charge**, in the business's currency
(empty or 0, no minimum and free), and **Save**, which waits until it has the name and some postal code and says what
is missing. With **Orders ahead for delivery** on and no zone, instead of the empty list a notice says "Without
delivery zones, nobody can order for delivery." with **Add zone**. Below, **Order-ahead address**: the address, with
**Copy link** (the copy icon) beside it, and by the title **QR code of the order-ahead address** (the QR icon), which
opens the window of a QR's card, the one of every QR of the Hub: the card "Scan to order", the QR and "Pickup", with **Download
PDF**, **Print on A4** and **Print on the receipt printer**, and **Copy link** and the QR as **PNG** or **SVG** (for the
website, social media or a print shop). It is one for the business, for pickup and for delivery, different from the
tables', and it does not change. It updates on its own if another person changes the settings or the zones, or the hours
are confirmed.

#### Order-ahead page (the customer, with no session)
<!-- from WORKBOOK.md sha256:33fbc803bd77 -->
The one the customer sees on their phone when opening the business's order-ahead address: the same menu as a table's, with
what the business offers at the top, "Pickup", "Delivery" or both. From here they build their order, give their name,
their phone and the time they will come or, for delivery, where and when it is brought to them, and send it to the
restaurant.

Address `/p/<business>/order`, with no session, in the phone's language. At the top, the business's name and what it
offers: "Pickup", "Delivery" or "Pickup or delivery". Delivery is only offered with **Orders ahead for delivery** on and
some delivery zone (ONLINE_ORDER-F13). The menu, each dish's or set menu's card and the order are those of the **Table
page**. In the order, if the business offers both, the customer picks **Pickup** (to begin with) or **Delivery**. For
pickup, above **Send order**, three fields: **Name**, **Phone** and **Pickup time** (today, on the business's clock). For
delivery, five: **Name**, **Phone**, **Address** ("Street, number, floor and door"), **Postal code** and **Delivery
time**; with the postal code of a zone, the order adds the line "Delivery · €2.50" ("Delivery · Free" if it is 0) and
the total with it, and if the dishes do not reach their zone's minimum, it says "The minimum delivery order in your
area is €15.00: add something else." and **Send order** waits. Once sent, the order shows at the top, under **Your
orders**, as **Pending** ("The restaurant will confirm it shortly."), a delivery one also with "Delivery · 9:30 PM"; when
the restaurant accepts it, as **Accepted** ("It is on its way to the kitchen. You pay when you pick it up." or, for
delivery, "It is on its way to the kitchen. You pay when you receive it."), and if it rejects it, as **Rejected**.
The hours of "Order only within opening hours" are the tables': here the pickup or delivery time rules. If the business
offers neither pickup nor delivery, the page says "This business is not taking pickup orders right now" (if it only
delivered, "This business is not taking delivery orders right now") with "Try again later or call the restaurant.",
under the business's name, with no menu or order; the orders that phone already sent stay under **Your orders**.

## States of each screen
<!-- from WORKBOOK.md sha256:fa8b3200d10f -->

| Screen | Loading | Empty | Error |
|---|---|---|---|
| QR codes | The list loading; **Print sheet** and **Download the QR codes as PDF**, off until all the tables are in, and if no table the list leaves has a QR; while the PDF is being made, **Download the QR codes as PDF** waits; in the cards' window, the shape of a sheet while it arrives, and **Download PDF** and **Print on A4** wait; while the cards go to the receipt printer, its button waits | "No tables yet", with **Go to Tables** for whoever can add them; with a zone filter that leaves no table, "No table matches the filter" | The list's, with "Retry"; that of generating or regenerating, in a passing notice with its reason; "The QR codes could not be printed.", with the reason when the device gives one; that of downloading the PDF, in a passing notice with its reason ("The QR codes could not be downloaded: …"); if the sheet does not reach the window, "The document could not be loaded", with the server's reason and "Retry"; that of the receipt printer, in a passing notice with its reason (Printing off, no receipt printer) |
| Settings | "Loading…"; the zones, loading; while saving, **Save** waits; in the window of the order-ahead address's QR, the shape of the card while it comes, and **Download PDF** and **Print on A4** wait | The settings, not applicable: until saved, the factory ones. Without zones, "No delivery zones yet" with "Add one for each area you deliver to, with its postal codes."; with **Orders ahead for delivery** on, instead, "Without delivery zones, nobody can order for delivery." with **Add zone** | "The settings could not be loaded."; that of saving, in a notice above **Save** with its reason; "The delivery zones could not be loaded." with "Retry"; that of saving a zone, in its window and under its field; that of deleting it, in a passing notice; "The link could not be copied: select it and copy it by hand."; in the QR window, "The link could not be copied.", "The QR could not be downloaded." and what fails when printing or downloading the PDF, with its reason, in a passing notice |
| Orders | The list loading; while an order is accepted or rejected, its two buttons wait | "No orders to accept", with "The orders of tables without an open check and those ordered ahead will show up here." | The list's, with "Retry"; that of accepting or rejecting, in a passing notice with its reason |
| Order-ahead page | Those of the Table page | Those of the Table page | Those of the Table page, except the QR's, which there is none of here; with neither pickup nor delivery, "This business is not taking pickup orders right now" (or "… delivery orders right now", if it only delivered) with "Try again later or call the restaurant.", with only the business's name; an empty field of the order, under the field; a phone that is not valid, its reason from Customers; "That time has already passed: pick a later one."; "There is no pickup at that time: pick a time within today's opening hours." ("There is no delivery at that time…", for delivery); "We do not deliver to that postal code.", under **Postal code**; their zone's minimum order, above **Send order**; if the business turns one of the two off while ordering, its reason in the order, which stays with the other one to be sent |
| Table page | "Loading the menu…"; on a dish's card, "Loading its options…"; while it is sent, **Send order** waits; while an order is cancelled, its **Cancel order** waits; in **Your check**, "Loading your check…" | "No dishes on the menu yet", with "Ask the staff what you can order."; the order with nothing in it, "Your order is empty" with "Add dishes from the menu." | "The menu could not be loaded." with "Retry"; on the card, "Its options could not be loaded." with "Retry"; a QR that no longer works, "This QR is no longer active" with "Ask the staff for help.", with nothing of the business; a refused order, its reason in the order, which stays to be sent again; with no answer when sending it, "We couldn’t confirm whether your order was sent. Sending it again won’t send it twice."; outside the opening hours, if the business only lets orders in within them, "Orders are not being taken right now" with "Ask the staff."; if **Your orders** or the check cannot be brought up to date, "Reconnecting…" and what is painted stays; the check that cannot be read, "Your check could not be loaded." with "Retry"; that of cancelling an order, under **Your orders**: "This order has already been decided." if the restaurant decided it first, with its real status on the order, and without a connection, "No connection. Check it and try again." |

"Reconnecting…" while the live connection recovers (what is painted stays).

## Flows
<!-- from WORKBOOK.md sha256:516ebb0541b1 -->

| ID | Flow | Status |
|---|---|---|
| ONLINE_ORDER-F01 | Generate or regenerate a table's QR | done |
| ONLINE_ORDER-F02 | See, print and download the tables' QR sheet | done |
| ONLINE_ORDER-F03 | The customer opens the menu from their table's QR | done |
| ONLINE_ORDER-F04 | The customer orders from their table | done |
| ONLINE_ORDER-F05 | Accept or reject a table's first order | done |
| ONLINE_ORDER-F06 | The customer sees whether their order was accepted and their table's check | done |
| ONLINE_ORDER-F07 | Set up ordering from the table | done |
| ONLINE_ORDER-F08 | The check says the order is online | done |
| ONLINE_ORDER-F09 | The customer orders ahead for pickup | done |
| ONLINE_ORDER-F10 | Accept or reject a pickup order | done |
| ONLINE_ORDER-F11 | The customer sees whether their pickup order was accepted | done |
| ONLINE_ORDER-F12 | Turn on pickup orders and share their address | done |
| ONLINE_ORDER-F13 | Turn on delivery orders and their delivery zones | done |
| ONLINE_ORDER-F14 | The customer orders for delivery | done |
| ONLINE_ORDER-F15 | Accept or reject a delivery order | done |
| ONLINE_ORDER-F16 | The customer sees whether their delivery order was accepted | done |
| ONLINE_ORDER-F17 | Erase a customer's personal data (GDPR) | done |
| ONLINE_ORDER-F18 | The customer reads the menu in their language | not done — the menu shows the dishes as they were written (hub#2312) |
| ONLINE_ORDER-F19 | The customer cancels their pending order and goes back to their order to change it | done |

### ONLINE_ORDER-F01 Generate or regenerate a table's QR
<!-- from WORKBOOK.md sha256:bc0c84984ee3 -->
Status: done
Actor: owner, administrator or manager; the assistant, with the session of whoever speaks
Screen: QR codes
Steps:
1. Choose the table in **QR codes** or, talking to the assistant, by its number and, if the number repeats, by
   its zone ("table 4 on the terrace").
2. Press **Regenerate QR**: the confirmation names the table and warns that the printed QR stops working at that
   moment. The assistant shows the same on its card: it looks for the table said as the regeneration will look for it
   and names the one it finds, with its number and its zone ("4 (Terrace)" when "table 4 on the terr" was said). If
   what was said fits several tables or none, no card comes up and the assistant asks which one. The "yes" holds only
   for the table the card showed: if another one fits what was said better before confirming, nothing is regenerated
   and the new card comes up.
3. On confirming, the table gets a new code: the previous one stops opening the table's page at that moment, and a
   notice asks to print the new one (**View QR** on its row, and **Print on A4** in its window).
4. A table that has no code yet gets its first one with **Generate QR**, without confirmation, because nothing printed
   stops working; **Generate the missing QR codes** gives one, one after another, to every table that has none yet.
In: the table, from Tables.
Out: the table's new code, the address of its page and when it was generated; the notice that it was regenerated.
If it fails: nothing changes on that table, and the notice says why. The table does not exist or was deleted ("That
table does not exist in this business."); the number repeats across zones and no zone is said (Tables asks for the
zone); whoever asks cannot change the tables' QR codes ("You do not have permission"; on screen the buttons do not
show). **Generate the missing QR codes** stops at the first table that fails: the ones before it already have their
QR.
Involved: ONLINE_ORDER-F02, TABLE-F02, TABLE-F04

### ONLINE_ORDER-F02 See, print and download the tables' QR sheet
<!-- from WORKBOOK.md sha256:671dde35b01c -->
Status: done
Actor: owner, administrator or manager; the assistant, with the session of whoever speaks, gives the list and the PDF
Screen: QR codes
Steps:
1. Open **Online orders → QR codes**: each table with its number, its zone and, if it already has a code, the
   address of its page and when it was generated. The tables come in the floor plan's order (2 before 10).
2. Press **Print sheet**: the cards' window opens with the A4 sheet of one QR per table, with its number and its zone,
   to cut out and leave on each table, of the tables the list leaves (the ticked ones, those of the filter's zone or
   every one). The tables with no QR yet are not on it, and the screen says how many there are. In the window, **Print
   on A4** prints it, **Download PDF** brings it as a PDF and **Print on the receipt printer** sends one card per table
   to the business's receipt printer (the one with Printing's Receipt function): a notice names the printer.
3. For a single table (the one whose QR was regenerated), **View QR** on its row opens the window with its card alone,
   with the same three buttons. Talking to the assistant ("print table 4's QR code on the receipt printer"), it sends it
   to the receipt printer.
4. To have it as a file, press **Download the QR codes as PDF**: it brings one A4 PDF with the same cards, of the tables
   the list leaves: the ones you tick with their box or, with none ticked, those of the zone chosen in the **Zone**
   filter, and every one without a filter. Talking to the assistant ("give me the QR codes of the terrace tables as a
   PDF"), it hands over the same file.
In: the tables and their zones, from Tables.
Out: a job in Printing's queue for each card, when they go to the receipt printer; the rest only reads, prints on the
device and downloads.
If it fails: without tables, "No tables yet", with **Go to Tables**; if the device does not print, "The QR codes could
not be printed.", with its reason when it gives one; if the sheet does not reach the window, "The document could not be
loaded", with the reason and "Retry"; if none of the tables chosen has a QR, **Print sheet** and **Download the QR codes
as PDF** stay off (through the API, "None of these tables has a QR yet: generate it first."); if the server cannot make the PDF, "The QR codes could not be
downloaded: The PDF cannot be made right now. Try again later."; on the receipt printer, with Printing off, "Printing
is off: turn it on in Apps to print on the receipt printer.", with no printer with the Receipt function, "There is no
receipt printer: add one in Printing to print the QR.", and a table with no QR, "This table has no QR yet: generate it
first.", printing nothing; whoever may not print in Printing gets its "You do not have permission"; whoever cannot see the tables' QR codes does not see
the tab ("You do not have permission" through the API).
Involved: ONLINE_ORDER-F01, TABLE-F02, WEBSITE-F09, BASE-F141

### ONLINE_ORDER-F03 The customer opens the menu from their table's QR
<!-- from WORKBOOK.md sha256:46fc4dafbeb5 -->
Status: done
Actor: customer (no session)
Screen: Table page
Steps:
1. Scans their table's QR with the phone's camera and the table's page opens, with the business's name and their table
   with its zone ("Table 4 · Terrace").
2. Sees the whole menu: the set menus and the products on sale that are shown on the menu, by category, with their
   photo, description, allergens and price. That of a product sold by weight or by measure says what it is for
   ("€32.00 / kg"). That of a set menu "to take away" with dishes at different VAT rates, in a business that sells with
   prices without VAT, is what is paid with the first choice of each course; the order says the exact amount of what was
   picked. What is sold out does not show, nor what the business does not show on its menu.
3. Taps a dish and sees its modifiers, how many are chosen from each group and what each one adds; taps a set menu and
   sees its dishes, course by course, with their allergens, and on picking a dish that has modifiers sees them under
   its course.
4. If the table has its check open with something to charge, they see **See the check** at the top with its total
   and, with **Redsys** on and its payment from the table, can pay it by card.
In: the menu (Inventory and, if they are on, Modifiers and Menus), the table (Tables) and the table's open check
(Sales).
Out: nothing; it only reads. The page shows no costs, stock, taxes or anything about the staff.
If it fails: a QR that no longer works (regenerated, or of a deleted table) shows "This QR is no longer active" with
"Ask the staff for help.", and nothing of the business; with no dishes on sale, "No dishes on the menu yet"; if the
menu does not load, "The menu could not be loaded." with "Retry"; a dish removed while the customer was looking at the
menu says "This dish is no longer on the menu." when tapped, and leaves it.
Involved: ONLINE_ORDER-F01, INVENTORY-F26, INVENTORY-F36, COMBO-F14, REDSYS-F03, REDSYS-F04, ONLINE_ORDER-F18

### ONLINE_ORDER-F04 The customer orders from their table
<!-- from WORKBOOK.md sha256:fda4a0958f70 -->
Status: done
Actor: customer (no session)
Screen: Table page
Steps:
1. On their table's menu, taps a dish or a set menu, ticks its modifiers or the dishes of each course and the modifiers
   of each dish picked, chooses how many, writes a note for the kitchen if they want and taps **Add**, which waits until
   each group has what it asks. Of a product sold by weight or by measure they type
   the quantity in its unit, as at the till (0.5 kg), and **Add** says what that quantity costs.
2. Taps **View order**: checks each line and the total, changes how many or takes one out. The phone's Back, with a
   dish, the order or the check open, closes only that sheet: they stay on the menu and their order is not lost.
3. Taps **Send order**: the order is saved at the restaurant, the sheet closes showing the order as it was sent, the
   page says "Order sent", in sight wherever the customer is on the menu, and the order shows below it, under **Your orders**. If the table has an open
   check, or the business accepts orders automatically, it goes into it; if not, it waits to be accepted, with the
   table «Occupied» meanwhile.
In: the menu (Inventory and, when they are on, Modifiers and Menus) and the table (Tables).
Out: the table's order, each dish with its modifiers and each set menu with its dishes and the modifiers of each one at
the menu's price, with the total the till will charge (with prices without VAT, the VAT the till adds), and its notice. A set menu is priced with the same rule the till uses when adding it, so what is sent
can be accepted. A product by weight goes with its quantity in its unit and costs what its line would charge at the till (the
price for that quantity, rounded once to the cent); once accepted, it goes into the check and the kitchen ticket so.
If it fails: nothing is saved, the order stays on the phone to be sent again and the reason is in sight. A dish's shows
under its line of the order and goes when that line changes, and the menu is brought up to date. A dish or a set menu no longer on the
menu (sold out, hidden or removed while ordering: "This is no longer on the menu: take it out of your order and send it
again."); a modifier or a dish of the set menu no longer offered ("“Oat milk” is no longer offered with this dish: take it
out of your order and add it again."); a modifier group (also that of a dish of the set menu) or a course of the set menu without what it asks, or
a dish of the set menu sold out (Modifiers' or Menus' reason); too many orders in a row from the same table or in the business ("Too many orders in a
row. Try again in a few minutes or ask the staff for help."); a QR that no longer works ("This QR is no longer
active"); outside the opening hours, if the business only lets orders in within them ("Orders are not being taken
right now. Ask the staff."). With no answer from the restaurant, because the connection dropped while sending it: "We
couldn’t confirm whether your order was sent. Sending it again won’t send it twice."; tapping **Send order** again, if
the first one had arrived, the page says "Order sent" with that same order, which goes into Orders, the table's check
and the kitchen only once; if the order was changed meanwhile, "Your order was already sent, as it was before your
latest changes. Sending it again sends another order.". A quantity
that does not fit the step of its unit is not saved ("The quantity does not fit the step of the product (1 g)."). A
quantity typed that reads two ways ("1,250", which could be 1250 or 1.25) stays as typed with both readings under it,
"This figure can be read in two ways: …", and neither **Add** nor **Send order** goes on until one of the two is written. A
price the business changed while the customer was ordering (that of a dish, of a modifier, also inside a set menu, or of
a set menu), with which the order no longer costs the total it showed: "A price changed while you were ordering: your
order shows it now. Check it and send it again.". The menu is brought up to date and the order shows each line and the
total at today's prices; tapping **Send order** again sends it with that total.
Involved: ONLINE_ORDER-F03, ONLINE_ORDER-F05, ONLINE_ORDER-F06, ONLINE_ORDER-F07, INVENTORY-F26, SALE-F10, SALE-F42

### ONLINE_ORDER-F05 Accept or reject a table's first order
<!-- from WORKBOOK.md sha256:97f149147490 -->
Status: done
Actor: employee, manager, administrator or owner; the assistant, with the session of whoever speaks
Screen: Orders; Sales › Sell, "Choose table"
Steps:
1. If the table already has an open check, the order goes into it without waiting and is sent to the kitchen with
   everything the check had not sent yet, also what the waiter had entered at the POS. It goes in only once, even if the
   customer sends it again because the answer did not reach them.
2. If not, the order waits. While it waits, its table shows "Occupied" on the floor plan and in "Choose table" at the
   POS, at once and without reloading, also if it was Reserved; no check is opened and the booking is not touched. It
   waits in **Orders**, with each pending order: the table, what it asks for, its total and when it arrived. The
   notification centre does not count it (its notice "1 order to accept" is the pickup and delivery orders'). In
   Sales › Sell, that table blinks in "Choose table" with the QR mark until someone taps it, the table button carries
   the same signal, and tapping it opens the order without leaving Sell, with the same **Accept** and **Reject**. With
   "Accept orders automatically" on it does not wait: it opens the table's check on its own, as when it is accepted,
   with no waiter.
3. Tap **Accept**, in Orders or in the table's window in Sell: the table's check opens, as when seating someone in Tables, the lines go in at Sales' prices and are
   sent to the kitchen; the order leaves the list. From Sell, that check is also left at the POS, to keep serving the
   table. If the table was Reserved, whoever orders from it is the booking's party: the booking becomes Seated with that
   check (Reservations shows it within a few seconds) and, if two paint the table, the one whose time is nearest, while the
   other keeps waiting; the check carries that booking's customer. With "Accept orders automatically", the same.
4. Or tap **Reject** and confirm: the order leaves the list, the table's check does not change and the table is back
   to what it was (Available or Reserved), unless another order of it waits.
5. Once the check is charged or voided, that table's next order waits again.
6. If the customer cancels it from their phone while it waits, it leaves **Orders** and the table's
   window at once, and the table is back to what it was.
In: the pending order.
Out: the table's check with its lines and the ticket, or the rejected order, with who decided it and when, and its
notice.
If it fails: nothing changes, the order keeps waiting and the notice says why. Another employee already decided it, or
the customer cancelled it ("This order has already been decided."); Tables or Sales do not let it in (the table is out of service or was deleted,
a dish is no longer sold: their reason, with the dish; one of its modifiers is no longer offered: "“Oat milk” is no
longer offered with “Coffee”."), and then it is rejected; whoever may not accept orders or open a table's check
("You do not have permission").
Involved: ONLINE_ORDER-F04, ONLINE_ORDER-F06, ONLINE_ORDER-F07, ONLINE_ORDER-F19, TABLE-F09, TABLE-F10, TABLE-F18, TABLE-F28, SALE-F19, SALE-F20, KITCHEN-F05

### ONLINE_ORDER-F06 The customer sees whether their order was accepted and their table's check
<!-- from WORKBOOK.md sha256:d24947cbbe78 -->
Status: done
Actor: customer (no session)
Screen: Table page
Steps:
1. After sending their order, the table's page goes up to "Order sent" and shows it below, under **Your orders**, with what it asks for, its
   total, the time and its status: **Pending** while the restaurant decides it; **Accepted** if the table had an open
   check, if the business accepts orders automatically or when an employee accepts it; **Rejected** if an employee
   rejects it, with "Ask the staff for help."; **Cancelled** if the customer cancelled it themselves.
2. While one is pending, the page updates on its own: when an employee decides it, its status changes without
   touching anything.
3. On reloading the page the orders that phone sent are still there; those of another phone at the table are not.
4. With the table's check open, **See the check · €25.50** shows at the top, with the check's total. It opens **Your
   check**: everything on the table's check, whether that phone, another phone at the table or the waiter at the POS
   ordered it, each line with its quantity, what it comes with and its amount, with that line's own discount if it has
   one; what the check's discount takes off, if there is one, and the total: the same as the waiter sees at the POS. The
   lines less that discount make the total, and the amounts carry the VAT even when the business's prices do not. An order that still waits is not on the check: it stays under **Your
   orders**. With the check split in two at the POS, it shows both together.
5. The check updates on its own every few seconds, also with **Your check** open: what the waiter rings up shows
   without touching anything. If the check can be paid from the table, **Your check** has **Pay by card**; if not
   (Redsys off or without its payment from the table, the check split, the business requiring a customer on every sale),
   it is only to read, with **Close**.
In: the orders that phone sent from its table's QR and the table's open check (Sales).
Out: nothing; it only reads. The page does not say who decided an order nor who rang up each line, nor anything of
other tables, nor taxes or costs.
If it fails: a QR that no longer works (regenerated, or of a deleted table) stops showing the orders and the check and
says "This QR is no longer active" with "Ask the staff for help."; without a connection, "Reconnecting…" and what is
painted stays until it is back; if the check cannot be read when the page or **Your check** opens, "Your check could not
be loaded." with "Retry". A check Sales cannot value (a line no tax rule applies to) does not show on the page: the
staff sorts it out at the POS.
Involved: ONLINE_ORDER-F04, ONLINE_ORDER-F05, ONLINE_ORDER-F19, SALE-F19, REDSYS-F03

### ONLINE_ORDER-F07 Set up ordering from the table
<!-- from WORKBOOK.md sha256:7e7968289526 -->
Status: done
Actor: owner or administrator; the assistant, with the session of whoever speaks
Screen: Settings
Steps:
1. Open **Online orders → Settings**.
2. Turn **Accept orders automatically** on or off (off from the factory). Off, the first order of a table without an
   open check waits for an employee to accept it, with the table «Occupied» meanwhile. On, every order goes into the
   table's check on its own and on to the kitchen; if the table has no check, it opens one with the origin "Online
   order" and no waiter.
3. Turn **Order only within opening hours** on or off (off from the factory). On, outside the opening hours of
   Schedules the table's page still shows the menu, but says "Orders are not being taken right now" and does not let
   them be sent; within the opening hours, ordering works as always.
4. Tap **Save**: the changes apply from the next order. The orders already waiting keep waiting for someone to decide
   them.
5. Leaving **Online orders → Settings** with a change not saved first asks "Discard changes?": "Keep editing" keeps it
   and "Discard changes" leaves without it, and the settings, opened again, show as saved.
In: the app's settings and the business's opening hours (Schedules), which say whether it is open now and whether its
week is confirmed.
Out: the saved settings, with who and when, and its notice.
If it fails: nothing is saved and the notice says why. Whoever cannot change the settings does not see the tab ("You
do not have permission" through the API). With «Order only within opening hours» on and the Schedules week not
confirmed, the settings warn that the table will only be able to order in the factory week (Monday to Friday, 9:00 to
18:00), with **Go to Schedules**.
Involved: ONLINE_ORDER-F04, ONLINE_ORDER-F05, SCHEDULE-F03, SCHEDULE-F10

### ONLINE_ORDER-F08 The check says the order is online
<!-- from WORKBOOK.md sha256:b531ee1f8bd6 -->
Status: done
Actor: waiter or kitchen
Screen: none of its own (it shows on the POS check and on the Kitchen ticket)
Steps:
1. The check an order from the table opens, when it is accepted (ONLINE_ORDER-F05), carries the origin «Online order»:
   the POS shows it in the check's heading, next to its table (SALE-F19).
2. A check already open at the POS keeps its origin: the order goes into it all the same. The origin says how the
   check was opened, not where each round came from.
3. Its ticket comes out in the kitchen as an order to eat on the premises («Dine in»), also the one of an order that
   goes into a check already open.
4. The ticket of a check an online order opened, from a table or ordered ahead, says «Online order» on the Kitchen
   display and on paper, in the business's language (KITCHEN-F08, KITCHEN-F10). The round the order itself sends,
   with nobody of the staff touching it, names no waiter, except the one who serves the check: an internal name never
   shows.
In: the customer's order.
Out: the Sales check with its origin and the ticket with its type and its origin.
If it fails: does not apply; the order itself sets it.
Involved: ONLINE_ORDER-F05, ONLINE_ORDER-F07, SALE-F19, KITCHEN-F05, KITCHEN-F08, KITCHEN-F10

### ONLINE_ORDER-F09 The customer orders ahead for pickup
<!-- from WORKBOOK.md sha256:09f46800bfcf -->
Status: done
Actor: customer (no session)
Screen: Order-ahead page
Steps:
1. Opens the business's order-ahead address, the one the business shares: the same menu as a table's, with "Pickup" at
   the top instead of the table.
2. Builds their order as at a table: dishes and set menus with their modifiers, how many and a note for the kitchen.
3. Taps **View order**, checks the lines and the total, and writes their **Name**, their **Phone** and the **Pickup
   time**, today and on the business's clock.
4. Taps **Send order**: the order is saved and waits in the restaurant's **Orders** to be accepted or rejected; the
   sheet closes showing the order as it was sent, and the page says "Order sent", in sight, and shows it under **Your
   orders** as **Pending**.
In: the menu (as at a table), today's hours (Schedules) and Customers: the customer is looked up by their phone (the
one with the same name, if several share it) and, if not found, their card is created with the source "Website".
Out: the order, each dish and set menu at the menu's price and its total as the till will charge it, with the customer's card and the pickup time, pending in
**Orders**, and its notice.
If it fails: nothing is saved and the order stays on the phone to be sent again. The name, the phone or the time is
missing (its field says "This field is required."); the phone is not a valid number (Customers' reason); the time has already passed ("That
time has already passed: pick a later one."); the business is closed at that time according to Schedules ("There is no
pickup at that time: pick a time within today's opening hours."); too many orders in a row from the same phone or in
the business ("Too many orders in a row…"); a dish, a set menu or a modifier no longer offered (under its line, as at a table); a
quantity that reads two ways (as at a table); a price that changed while ordering (as at a table); the business turned orders
ahead for pickup off while ordering ("This business is not taking pickup orders right now"); no answer from the
restaurant (as at a table: sending it again does not send it twice, even once its time has passed).
Involved: ONLINE_ORDER-F03, ONLINE_ORDER-F04, ONLINE_ORDER-F10, ONLINE_ORDER-F11, ONLINE_ORDER-F12, ONLINE_ORDER-F14,
SCHEDULE-F10, CUSTOMER-F01

### ONLINE_ORDER-F10 Accept or reject a pickup order
<!-- from WORKBOOK.md sha256:d27ee0f2f937 -->
Status: done
Actor: employee, manager, administrator or owner; the assistant, with the session of who speaks
Screen: Orders
Steps:
1. The pickup order waits in **Orders** with "Pickup · 1:30 PM", the customer's name and phone, what it asks for and its
   total; the notification centre counts it with the other pickup and delivery orders ("1 order to accept", which
   leads to **Orders**), not with the tables' orders. It always waits: "Accept orders automatically" is the tables'.
2. Taps **Accept**: a takeaway check of Sales opens, titled with the customer's name and the pickup time ("Ana García ·
   13:30"), with the source "Online order" and the card's customer; the lines go in at Sales' prices and are sent to the
   kitchen as a takeaway order ("Takeaway"), with that title. The pickup order leaves the list and the customer sees it
   accepted.
3. Or taps **Reject** and confirms ("Reject Ana García's pickup order?", with "No check is opened and nothing goes to
   the kitchen. The customer will see that it was rejected."): it leaves the list and the customer sees it rejected.
4. It is charged on pickup, at the POS, like any check: the charge already brings the customer.
5. If the customer's card was merged into another in Customers, the pickup order moves to the card that stays, and the
   check opens with it. If it was deleted, the pickup order is accepted all the same: the check opens without a customer
   and is titled "Pickup · 1:30 PM".
In: the pending pickup order.
Out: the takeaway check with its lines and the kitchen ticket, or the rejected pickup order, with who decided it and
when, and its notice.
If it fails: nothing changes, the pickup order keeps waiting and the notice says why. Another employee already decided
it ("This order has already been decided."); Sales does not let it in (a dish is no longer sold: its reason); whoever
cannot accept orders or write in a check of Sales ("You do not have permission").
Involved: ONLINE_ORDER-F09, ONLINE_ORDER-F11, ONLINE_ORDER-F15, SALE-F19, SALE-F20, KITCHEN-F05, CUSTOMER-F13,
CUSTOMER-F19

### ONLINE_ORDER-F11 The customer sees whether their pickup order was accepted
<!-- from WORKBOOK.md sha256:a31a5e0b32df -->
Status: done
Actor: customer (no session)
Screen: Order-ahead page
Steps:
1. After sending their order, the page shows it at the top, under **Your orders**, as at a table: **Pending** while the
   restaurant decides, **Accepted** when an employee accepts it, with "It is on its way to the kitchen. You pay when you
   pick it up.", and **Rejected** if they reject it, with "Ask the staff for help.".
2. While it is pending, the page updates on its own; on reload, it is still there.
In: the pickup orders that phone sent from the order-ahead address.
Out: nothing; it is only read. The page does not say who decided it nor anything of other orders.
If it fails: without a connection, "Reconnecting…" and what is painted stays until it comes back.
Involved: ONLINE_ORDER-F06, ONLINE_ORDER-F09, ONLINE_ORDER-F10, ONLINE_ORDER-F16

### ONLINE_ORDER-F12 Turn on pickup orders and share their address
<!-- from WORKBOOK.md sha256:c280d0190e91 -->
Status: done
Actor: owner or administrator; the assistant, with the session of who speaks
Screen: Settings
Steps:
1. Opens **Online orders → Settings** and turns on **Orders ahead for pickup** (off from the factory). Off, the order-ahead
   address says "This business is not taking pickup orders right now", and nothing of the business but its name: neither
   the menu nor sending an order, through the public API either.
2. Taps **Save**: it applies from the next pickup order. Those already waiting keep waiting for someone to decide them,
   and the phone that sent them keeps seeing them under **Your orders**, also if it is turned off again.
3. Below, in **Order-ahead address**, **Copy link** copies the address ("Link copied") to put it on the business's
   website or social media. It is a single one for the business, different from the tables', and it neither expires nor
   changes. The "Link copied" notice does not cover **QR code of the order-ahead address**, by the title: it can be tapped
   right away.
4. **QR code of the order-ahead address** (the QR icon, by the title) opens the window of a QR's card with the card "Scan
   to order", the QR and "Pickup": **Download PDF** downloads it ("Order-ahead QR code.pdf"), **Print on A4** prints it on
   the device's printer and **Print on the receipt printer** sends it to the business's receipt printer, for the shop
   window or the counter. At the foot, also, **Copy link** and the QR as **PNG** or **SVG**.
In: the app's settings and the business's hours (Schedules), which says whether its week is confirmed.
Out: the saved settings, with who and when, and their notice; the order-ahead address and its QR's card, printed or as a
PDF, or its image ("pickup-qr-<business>.png" or ".svg", "qr-encargos-…" in Spanish).
If it fails: nothing is saved and the notice says why. Whoever cannot change the settings does not see the tab ("You do
not have permission" through the API). With **Orders ahead for pickup** on and the Schedules week unconfirmed, it warns
that pickup will only be possible in the factory week (Monday to Friday, 9:00 AM to 6:00 PM), with **Go to Schedules**. If the
device does not let it copy, "The link could not be copied: select it and copy it by hand." (in the window, "The link
could not be copied."); if the image does not come, "The QR could not be downloaded."; what fails when printing or
downloading the PDF, the window says with its reason.
Involved: ONLINE_ORDER-F07, ONLINE_ORDER-F09, ONLINE_ORDER-F13, SCHEDULE-F03, BASE-F141

### ONLINE_ORDER-F13 Turn on delivery orders and their delivery zones
<!-- from WORKBOOK.md sha256:895527897925 -->
Status: done
Actor: owner or administrator; the assistant, with the session of who speaks
Screen: Settings
Steps:
1. Opens **Online orders → Settings** and, in **Delivery zones**, taps **Add zone**: writes its **Name** ("Centre"), its
   **Postal codes** ("28001, 28002, 28012"), the **Minimum order** (what the dishes have to add up to, without the
   delivery charge; empty or 0, no minimum) and the **Delivery charge** (what is charged for taking it; empty or 0,
   free), and saves it. Each zone shows in the list with its codes, its minimum ("No minimum") and its delivery charge
   ("Free"), with **Edit** (the pencil icon), which opens the same window with the zone, and **Delete** (the bin), which
   asks for confirmation ("Delete the Centre zone?").
2. Turns on **Orders ahead for delivery** (off from the factory) and taps **Save**: it applies from the next order. Off,
   the page does not offer delivery, through the public API either.
3. Delivery orders use the same address and the same QR as pickup orders: the block is called
   **Order-ahead address**, and the page it opens, **Order-ahead page**, where the customer picks **Pickup** or
   **Delivery**.
4. Changing or deleting a zone applies from the next order: those already waiting keep the delivery charge they were
   sent with.
In: the app's settings, its delivery zones and the business's hours (Schedules), which says whether its week is
confirmed.
Out: the delivery zones, each change with its notice, and the saved settings, with who and when, and their notice.
If it fails: nothing is saved and the notice says why. Without a name or without any postal code, the zone's **Save**
waits and says what is missing ("Write the zone's name to continue.", "Write at least one postal code to continue.";
through the API, the field says so); an amount that is not one, under its field; a postal code that already belongs to
another zone, under **Postal codes** ("Postal code 28001 is already in the Centre zone."); whoever cannot change the
settings does not see the tab ("You do not have permission" through the API). With **Orders ahead for delivery** on and
no zone, a notice says "Without delivery zones, nobody can order for delivery." with **Add zone**, instead of the empty
list, and the page does not offer it. With the Schedules week unconfirmed, it warns, as for pickup, that the customers
will only be able to get deliveries in the factory week (Monday to Friday, 9:00 AM to 6:00 PM), with **Go to Schedules**.
Involved: ONLINE_ORDER-F12, ONLINE_ORDER-F14, SCHEDULE-F03

### ONLINE_ORDER-F14 The customer orders for delivery
<!-- from WORKBOOK.md sha256:e8fa02b8c0ea -->
Status: done
Actor: customer (no session)
Screen: Order-ahead page
Steps:
1. Opens the business's order-ahead address, the same as the pickup one, and builds their order with the same menu, as
   at a table.
2. Taps **View order** and, if the business also offers pickup, picks **Delivery**. Writes their **Name**, their
   **Phone**, their **Address** (street, number, floor and door), their **Postal code** and the **Delivery time**, today
   and on the business's clock.
3. With the postal code of a delivery zone, the order adds the **Delivery** line with what it costs in their zone
   ("Delivery · €2.50"; "Delivery · Free" if it is 0) and the total with it. If the dishes, as the customer sees them, do
   not reach their zone's minimum, it says "The minimum delivery order in your area is €15.00: add something else." right
   above **Send order**, which waits: it is read without scrolling the sheet, also on a low phone or with the keyboard
   open.
4. Taps **Send order**: the order is saved and waits in the restaurant's **Orders** to be accepted or rejected; the
   sheet closes showing the order as it was sent, without the minimum's notice, and on the page it shows under **Your
   orders** as **Pending**.
In: the menu (as at a table), the delivery zones (ONLINE_ORDER-F13), today's hours (Schedules) and Customers, as when
ordering ahead for pickup: the customer is looked up by their phone (the one with the same name, if several share it)
and, if not found, their card is created with the source "Website".
Out: the order, each dish and set menu at the menu's price and its total as the till will charge it, with the customer's card, the address, the postal code, the
delivery time and their zone's delivery charge, pending in **Orders**, and its notice.
If it fails: nothing is saved and the order stays on the phone to be sent again. The same reasons as when ordering ahead
for pickup, with "There is no delivery at that time: pick a time within today's opening hours." instead of the pickup
one; the address or the postal code is missing (the field says so); the postal code is in no zone ("We do not deliver to
that postal code."); the dishes do not reach their zone's minimum order; the business turned delivery orders off while
ordering ("This business is not taking delivery orders right now"). A field's reason goes as soon as that field is
corrected, and closing the sheet to add something and opening it again does not bring it back.
Involved: ONLINE_ORDER-F03, ONLINE_ORDER-F04, ONLINE_ORDER-F09, ONLINE_ORDER-F13, ONLINE_ORDER-F15, ONLINE_ORDER-F16,
SCHEDULE-F10, CUSTOMER-F01

### ONLINE_ORDER-F15 Accept or reject a delivery order
<!-- from WORKBOOK.md sha256:41371f25f87f -->
Status: done
Actor: employee, manager, administrator or owner; the assistant, with the session of who speaks
Screen: Orders
Steps:
1. The order waits in **Orders** with "Delivery · 9:30 PM", the customer's name and phone with their
   address ("Ana García · +34 600 111 222 · Calle Mayor 3, 2.º B · 28001"), what it asks for, which ends in the delivery
   charge ("Delivery €2.50"; "Free delivery" if its zone charges nothing), and its total with the delivery charge; the
   notification centre counts it with the other pickup and delivery orders. It always waits, like the pickup one.
2. Taps **Accept**: a check of Sales opens, titled like a pickup order's ("Ana García · 21:30"), with the source "Online
   order" and the card's customer. The lines go in at Sales' prices, and so does the **Delivery** line, with the delivery
   charge the customer saw, at the "Restaurant — delivery" tax of Taxes and with the address, the postal code and the
   phone in its note ("Calle Mayor 3, 2.º B · 28001 · +34 600 111 222"). The dishes go to the kitchen as a delivery order
   ("Delivery"); the delivery charge is a service and is not cooked: it is not on the kitchen ticket or on its paper,
   and the ticket turns "Ready" once the dishes are done. The order leaves the list and the customer sees it accepted. Whoever accepts does
   not need the permission to sell at an open price: the delivery charge is the zone's, nobody types it. That is also
   why it does not show in **Employees › Approvals** as an open-price sale of theirs, and selling at an open
   price at the till still takes what their role says.
3. Or taps **Reject** and confirms ("Reject Ana García's delivery order?", with "No check is opened and nothing goes to
   the kitchen. The customer will see that it was rejected."): it leaves the list and the customer sees it rejected.
4. Whoever delivers takes the printed check (the bill), with the address and the phone in the delivery line's note, and
   it is charged on delivery: back at the POS, like any check; the charge already brings the customer.
5. If the customer's card was merged into another in Customers, the order moves to the one that stays, as for pickup.
   If it was deleted, the order is accepted all the same: the check opens without a customer and is titled "Delivery ·
   9:30 PM", and the delivery charge's note carries the address and the postal code.
In: the pending order.
Out: the delivery check with its lines, the delivery charge and the kitchen ticket, or the rejected order, with who
decided it and when, and its notice.
If it fails: nothing changes, the order keeps waiting and the notice says why. Another employee already decided it
("This order has already been decided."); Sales does not let it in (a dish is no longer sold: its reason); the
customer's data was erased and there is nowhere to take it ("This order no longer has a delivery
address: reject it."); whoever cannot accept orders or write in a check of Sales ("You do not have permission").
Involved: ONLINE_ORDER-F10, ONLINE_ORDER-F14, ONLINE_ORDER-F16, ONLINE_ORDER-F17, SALE-F20, SALE-F21, KITCHEN-F05,
CUSTOMER-F13, TAX-F16, BASE-F85

### ONLINE_ORDER-F16 The customer sees whether their delivery order was accepted
<!-- from WORKBOOK.md sha256:cf53cad3e9a7 -->
Status: done
Actor: customer (no session)
Screen: Order-ahead page
Steps:
1. After sending their order, the page shows it under **Your orders** like a pickup one, with "Delivery · 9:30 PM" and
   its total with the delivery charge: **Pending** while the restaurant decides, **Accepted** when an employee accepts
   it, with "It is on its way to the kitchen. You pay when you receive it.", and **Rejected** if they reject it, with
   "Ask the staff for help.".
2. While it is pending, the page updates on its own; on reload, it is still there.
In: the orders that phone sent from the order-ahead address.
Out: nothing; it is only read. The page does not say who decided it nor anything of other orders, nor again in whose
name it is nor where it goes: the same once the customer's data is erased (ONLINE_ORDER-F17).
If it fails: without a connection, "Reconnecting…" and what is painted stays until it comes back.
Involved: ONLINE_ORDER-F11, ONLINE_ORDER-F14, ONLINE_ORDER-F15, ONLINE_ORDER-F17

### ONLINE_ORDER-F17 Erase a customer's personal data (GDPR)
<!-- from WORKBOOK.md sha256:258836d988a2 -->
Status: done
Actor: system
Screen: Orders
Steps:
1. A card's personal data is erased in Customers.
2. Its delivery orders are left without an address or a postal code, also those already accepted or rejected. The name
   and the phone are not copied here: they come from the card. **Orders** says "Deleted customer", without an address.
   Its orders, the pickup ones too, no longer keep the fingerprint of what the customer sent (with their name, their
   phone and their address), with which an order sent again is recognised.
3. The delivery time, the lines, the delivery charge, the total and the status are kept. The check of Sales and its
   receipt keep their copy, which is a tax document, as Customers says.
In: Customers' notice of erased data, with the card's id.
Out: that card's orders without an address or the fingerprint of what was sent. Repeated, it changes nothing.
If it fails: does not apply; the system does it on its own, and a notice not handled is tried again.
Involved: ONLINE_ORDER-F15, ONLINE_ORDER-F16, CUSTOMER-F16

### ONLINE_ORDER-F18 The customer reads the menu in their language
<!-- from WORKBOOK.md sha256:5ec008d24d73 -->
Status: not done — the menu shows the dishes as they were written (hub#2312)
Actor: customer (no session)
Screen: Table page, Ordering page
Steps:
1. A customer with their phone in English opens the menu of a Spanish restaurant from their table's QR
   (ONLINE_ORDER-F03) or from the address for ordering (ONLINE_ORDER-F09, ONLINE_ORDER-F14).
2. Each dish the business translated (INVENTORY-F38) shows with its name and its description in English, also when it
   is tapped and in **See order**, and each translated category, with its name in English. What is not translated
   shows as it was written.
3. They order as always.
In: the menu and the translations from Inventory.
Out: the menu in the language the page already shows in (the phone's, Spanish or English). The order carries the dish,
not the text the customer read: the check, Kitchen's ticket and the receipt show the name the business wrote. The
add-ons and the set menus show as they were written.
If it fails: without a translation, the text that was written, never a gap nor an error.
Involved: INVENTORY-F38, ONLINE_ORDER-F03, ONLINE_ORDER-F04, ONLINE_ORDER-F09, ONLINE_ORDER-F14, WEBSITE-F13

### ONLINE_ORDER-F19 The customer cancels their pending order and goes back to their order to change it
<!-- from WORKBOOK.md sha256:5698c62f34d5 -->
Status: done
Actor: customer (no session)
Screen: Table page
Steps:
1. Under **Your orders**, a **Pending** order has **Cancel order** (the cross icon). They tap it.
2. "Cancel this order?" ("What you ordered goes back to your order, to change it or send it again."): they confirm it
   with **Cancel order**, or leave it as it is with **Keep it**.
3. Once cancelled, it shows as **Cancelled** ("You cancelled it.") under **Your orders**, and what it asked for goes
   back to the phone's order, with its modifiers, its quantities and its notes, next to whatever was already there, and
   the order opens: they change it and send it again with **Send order**, like any order, or leave it unsent.
4. At the restaurant it stops waiting at once, without reloading: it leaves **Orders** and the table's window in Sell,
   and the table is back to what it was (Available or Reserved) unless another order of it waits. Nothing had reached
   the kitchen.
In: a pending order that phone sent from its table's QR.
Out: the cancelled order, with when, and its notice; nothing on the table's check nor in the kitchen.
If it fails: nothing changes and the reason shows under **Your orders**. If the restaurant accepted or rejected it
first, whatever came first wins: "This order has already been decided.", and the order shows its real status. A QR that
no longer works ("This QR is no longer active"); too many cancellations in a row from the same table or in the business
("Too many orders in a row. Try again in a few minutes or ask the staff for help."); without a connection ("No
connection. Check it and try again."). An accepted order (also one that went straight into the open check or because
the business accepts orders automatically) or a rejected one has no **Cancel order**: the staff sorts it out. Pickup
and delivery orders are not cancelled from their page.
Involved: ONLINE_ORDER-F04, ONLINE_ORDER-F05, ONLINE_ORDER-F06, SALE-F19

## Services: what comes in and what goes out
<!-- from WORKBOOK.md sha256:573fa44af031 -->

Everything can be asked for on the screen, through the API and the assistant (by voice or text, with the session of
whoever speaks), with the same rules and permissions. A table is named by its id or as a person says it: its number
and, if it repeats, its zone.

### What it offers: queries
<!-- from WORKBOOK.md sha256:a0ffbd5c873f -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The tables in the floor plan's order, each with its zone and, if it already has one, its code, the address of its page and when it was generated, in pages (up to 100) | see the tables' QR codes (+ see tables) | F02 | `online_order.qr_code.list` |
| One A4 PDF with the QR card of each table to print and cut out ("Scan to order", the QR, the table and its zone), in the floor plan's order, made by the platform's QR card: the tables given by id or, without them, every one; those with no QR yet are not in it, and if none is left it says so | see the tables' QR codes (+ see tables) | F02 | `online_order.qr_code.pdf` |
| The cards of those same tables, of which the window of a QR card makes its page, its PDF and what it sends to the receipt printer; the same notice if none is left; it is neither an assistant tool nor has a route of its own | see the tables' QR codes (+ see tables) | F02 | `online_order.qr_code.cards` |
| What is left to pay of the open check of a code's table, line by line and whoever rang it up, with its discount and its total (both of a split check, together), and whether it can be paid by card now or why not: Redsys off or without paying from the table, the table without an open check or with its check split, the business requiring a customer on every sale, or nothing left to charge; nothing of other tables, nor taxes or costs | anyone with the table's QR, without a session | F06, REDSYS-F02, REDSYS-F03 | `online_order.public.check` |
| How a card payment a phone started from a code's table is going, by its id: its status, its amount and when it was started; another table's, another business's or one that does not exist is left out, alike in all three cases | anyone with the table's QR, without a session, with Redsys on | REDSYS-F04 | `online_order.public.payment` |
| The menu of a code's table, or without a code the order-ahead one: the business's name, the table's number and zone, whether ordering is possible now, the dishes on sale shown on the menu by category and the set menus with their dishes, at the prices the customer pays (with their VAT if the business's prices do not carry it, and then the total is asked separately); without a code, also whether orders ahead for pickup and delivery orders are off (off, or without delivery zones) and, with delivery orders on, the postal codes, the minimum order and the delivery charge of each zone, without its name; with both off, only the business's name and that they are off | anyone with the table's QR or the order-ahead address, without a session | F03, F07, F09, F12, F13, F14 | `online_order.public.menu` |
| The modifier groups of a dish of that menu or of a dish of a set menu on sale, with their options; without a code and with orders ahead for pickup and delivery orders off, nothing (409 `online_order.pickup_off`) | anyone with the table's QR or the order-ahead address, without a session | F03, F09, F12, F14 | `online_order.public.options` |
| What the order a customer is about to send comes to, with the same lines and the same sums as the send and saving nothing: its dishes and its total, with the delivery charge of a postal code's zone, as the till will charge them; the page asks for it while the business sells with prices without VAT | anyone with the table's QR or the order-ahead address, without a session | F04, F09, F14 | `online_order.public.quote` |
| The orders a phone sent from a code's table, or without a code its pickup and delivery orders, by their ids and from the newest to the oldest, each with what it asks for, its total (with the delivery charge), when it arrived, its pickup or delivery time and its status (pending, accepted, rejected or cancelled by the customer), without anyone's name, phone or address; those of another table are left out | anyone with the table's QR or the order-ahead address, without a session | F06, F11, F16, F19 | `online_order.public.orders` |
| The orders waiting, from the oldest to the newest, each with its table (or, if ordered ahead, the customer's name and phone and the pickup or delivery time; for delivery, also the address, the postal code and the delivery charge), its lines, its total (with the delivery charge) and when it arrived, in pages (up to 100) | see the tables' orders | F05, F10, F14, F15, SALE-F19 | `online_order.order.list` |
| How many pickup and delivery orders are waiting, without the tables' orders (the notice of the notification centre) | see the tables' orders | F10, F15 | `online_order.order.count_pending` |
| The tables with an order from their QR that waits, each one once: Tables paints them «Occupied» | see the tables' orders (Tables reads it as the business) | F05 | `online_order.order.waiting_tables` |
| One order by its id, whatever its state, with its table as the floor plan names it ("Deleted table" if it no longer exists) | see the tables' orders | F05 | `online_order.order.get` |
| The table said when regenerating its QR or when sending its card to the receipt printer, as both find it: what the assistant's card reads to name it and what it checks before showing it; words that fit several tables or none bring no card | regenerate the tables' QR codes (+ see tables); for the card of whoever sends it to the receipt printer, see the tables' QR codes | F01, F02 | `online_order.qr_code.table` |
| The settings: whether orders go in on their own, whether ordering is only within opening hours, whether orders ahead for pickup are taken, the order-ahead address, whether delivery orders are taken and whether the Schedules week is confirmed | change the settings | F07, F12, F13 | `online_order.settings.get` |
| The card of the order-ahead address's QR, of which the window of a QR's card makes its page, its PDF and what it sends to the receipt printer; it is not an assistant tool and has no route of its own | change the settings | F12 | `online_order.pickup.cards` |
| The order-ahead address's QR, as PNG or SVG (`format`), as the file that is downloaded; it is not an assistant tool | change the settings | F12 | `online_order.pickup.qr` |
| The delivery zones, by name, each with its postal codes, its minimum order and its delivery charge, in pages (up to 100) | change the settings | F13 | `online_order.delivery_zone.list` |
| One delivery zone by its id, with the same as the list | change the settings | F13 | `online_order.delivery_zone.get` |

The two of the menu, the one of the orders sent, the sending of the order, its cancellation and the three of the card payment belong to the table's page: its phone calls them through the Hub's
public door, with the code in the call's body, and they are not tools of the assistant. Neither are the count of
orders, which is the notification centre's, nor the read of one order, with which the assistant's card names the order
it accepts or rejects; the orders waiting are given by the list. Nor is the one of the table whose QR is regenerated,
which only names it on that card. The same with the delivery zones: the read of one zone
only names it on the card of what changes or deletes it, and the zones are given by the list.

### What it offers: actions
<!-- from WORKBOOK.md sha256:ad16284cdebb -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Gives a table a new code; the previous one stops working at once | regenerate the tables' QR codes (+ see tables) | F01 | `online_order.qr_code.regenerate` |
| Sends a table's QR card to the receipt printer, with the platform's QR card: a Printing job with the `qr_card` paper ("Scan to order", the table, its zone and the address of its page) for the Receipt function, and says which printer prints it or that it waits in its queue. A table with no QR (409 `online_order.no_qr_code`), Printing off (409 `base.printing_off`) or no printer with the Receipt function (409 `base.no_receipt_printer`) leave nothing in the queue | see the tables' QR codes (+ see tables, print in Printing) | F02 | `online_order.qr_code.print` |
| Saves the order of the table of a code: each dish with its modifiers and each set menu with its dishes and the modifiers of each one, at the menu's price and with the total the till will charge; if the table has an open check it goes into it and on to the kitchen, if the business accepts orders automatically it also opens the check, and if not, it waits; outside the opening hours, if the business only lets orders in within them, it saves nothing. Without a code, it saves a pickup order with the name, the phone and the pickup time, or a delivery order with the name, the phone, the address, the postal code and the delivery time, which always waits; the delivery one adds to its total the delivery charge of its postal code's zone (without a zone, 409 `online_order.no_delivery_zone`) and its dishes, as the customer sees them, must reach the zone's minimum order (409 `online_order.below_minimum`); with orders ahead for pickup, or delivery orders, off, it saves nothing (409 `online_order.pickup_off` or `online_order.delivery_off`); with the total the page showed (`shown_total`) and another one now, neither (409 `online_order.shown_changed`); with the key of an attempt already saved (`attempt_key`), it hands back its order and saves no other, and with other content, 409 `online_order.attempt_key_reused` | anyone with the table's QR or the order-ahead address, without a session | F04, F05, F07, F09, F12, F14 | `online_order.public.send` |
| Cancels an order of a code's table that nobody has accepted or rejected yet, by the id its sending answered: it stops waiting and goes into no check. One already decided, accepted, rejected or cancelled (409 `online_order.order_decided`), another table's or one that does not exist (404 `online_order.order_not_found`), a code that opens no table (404 `online_order.qr_not_active`) or too many cancellations in a row from the table or in the business (429) change nothing | anyone with the table's QR, without a session | F19 | `online_order.public.cancel` |
| Starts the card payment of the check the customer had before them, if it is still the only open check of a code's table: Redsys records the payment and gives its page and the signed form, which comes back to that table's page; with the check split (409 `online_order.check_split`), if it is no longer the table's open check (409 `online_order.check_changed`), with Redsys off (409 `online_order.pay_with_staff`) or after too many attempts in a row from the table or in the business (429), it starts nothing | anyone with the table's QR, without a session, with Redsys on | REDSYS-F03 | `online_order.public.pay` |
| Accepts an order that waits: opens its table's check if it has none, puts its lines in it and sends them to the kitchen; a pickup order, into a new takeaway check with its customer and its pickup time; a delivery order, into a new check with its customer and its delivery time, with its zone's "Delivery" line at the delivery tax and the address, the postal code and the phone in its note, and its dishes to the kitchen as delivery, without the delivery charge, which is a service (without an address, because the customer's data was erased, 409 `online_order.no_delivery_address`) | accept or reject the tables' orders (+ open a table's check and write in it; for a pickup order, write in a check and put the customer on it) | F05, F10, F15, SALE-F19 | `online_order.order.accept` |
| Rejects an order or an order ahead that waits, without touching any table's check | accept or reject the tables' orders | F05, F10, F15, SALE-F19 | `online_order.order.reject` |
| Changes the settings: accept orders automatically, order only within opening hours, take orders ahead for pickup and take delivery orders; only what is sent changes | change the settings | F07, F12, F13 | `online_order.settings.update` |
| Creates a delivery zone with its name, its postal codes (without spaces and in capitals; if another zone already has one, the 409 `online_order.postal_code_taken`, which names it), its minimum order and its delivery charge | change the settings | F13 | `online_order.delivery_zone.create` |
| Changes a delivery zone: its name, its postal codes (all of them, which replace the ones it had), its minimum order or its delivery charge; only what is sent changes | change the settings | F13 | `online_order.delivery_zone.update` |
| Deletes a delivery zone: its postal codes are free for another one | change the settings | F13 | `online_order.delivery_zone.delete` |

Regenerating is **high risk** for the assistant: the printed QR stops working and it cannot be undone, so its card
asks for confirmation before doing it.

### What it announces
<!-- from WORKBOOK.md sha256:474c75e7c0d8 -->

| Notice | When | What it carries |
|---|---|---|
| `online_order.qr_code.regenerated` | A table's code is generated or regenerated | The table (`table_id`); never the code |
| `online_order.order.sent` | A table's order or an order ahead, for pickup or delivery, arrives | The order (`order_id`), the table (`table_id`; empty for an order ahead) and its total (`total`, with the delivery charge) |
| `online_order.order.accepted` | An order goes into its table's check, accepted or because the check was open, or an order ahead is accepted into its own check | The order (`order_id`), the table (`table_id`; empty for a pickup order), the check of Sales (`sale_order_id`) and its total (`total`) |
| `online_order.order.rejected` | An order is rejected | The order (`order_id`), the table (`table_id`; empty for a pickup order) and its total (`total`) |
| `online_order.order.cancelled` | The customer cancels their table's order while it waited | The order (`order_id`), the table (`table_id`) and its total (`total`) |
| `online_order.settings.updated` | The settings are saved | The settings that changed (`fields`) |
| `online_order.customer.reassigned` | The orders of a card merged into another move to the one that stays | The card that stays (`id`) and the merged one (`absorbed_id`) |
| `online_order.customer.erased` | A card's delivery orders are left without an address because its data was erased | The card (`id`) |
| `online_order.delivery_zone.created` | A delivery zone is created | The zone (`id`) |
| `online_order.delivery_zone.updated` | A delivery zone is changed | The zone (`id`) |
| `online_order.delivery_zone.deleted` | A delivery zone is deleted | The zone (`id`) |

### What it reacts to
<!-- from WORKBOOK.md sha256:59ccc0fadd9b -->

| Notice | From | What it does | Flows | Service |
|---|---|---|---|---|
| Cards merged (`customer.customer.merged`) | Customers | Moves the merged card's orders to the one that stays | F10, F15 | `online_order.customer.reassign` |
| Data erased (`customer.customer.erased`) | Customers | Empties the address and the postal code of the card's delivery orders | F17 | `online_order.customer.erase` |

Deleting a card asks nothing here: the order does not copy the name nor the phone, it reads them from the card.

### Who can do what
<!-- from WORKBOOK.md sha256:526fb0082640 -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| See the tables' QR codes | yes | yes | yes | no | `online_order.view_qr_code` |
| Regenerate the tables' QR codes | yes | yes | yes | no | `online_order.change_qr_code` |
| See the tables' orders | yes | yes | yes | yes | `online_order.view_order` |
| Accept or reject the tables' orders | yes | yes | yes | yes | `online_order.change_order` |
| Change the settings | yes | yes | no | no | `online_order.manage_settings` |
| Open a table's ordering page | yes | yes | no | no | `online_order.public` |

Tables are read by Tables with the permission of whoever asks: this app's permission **and** the one to see tables
are needed. Accepting opens the check and writes the lines with the permissions of whoever accepts: the ones to seat
someone in Tables and to write in a check of Sales are needed too, which the employee already has; for a pickup order,
the one to write in a check and the one of Customers to put the customer on it, which they also have. A delivery
order's charge goes in without the permission to sell at an open price: it is its zone's, set in the settings. The customer who opens their table's page has no account: the public door serves the page with
`online_order.public` and nothing more.
