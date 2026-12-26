## What it is for and who it is for
<!-- from WORKBOOK.md sha256:0c46a21dfe86 -->

Kitchen receives every round the waiter sends from the till, before charging, and turns it into a
**ticket**: it shows it on a kitchen display that reads from a metre away (the **Display**), shares its
dishes out among **stations** (grill, bar, desserts…), lets each station mark them **ready** and the
pass **serve** them, and keeps a **history** of what was done.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:929cace3fd11 -->

- The kitchen or floor **employee** (cook, waiter): marks dishes ready, recalls them, serves, marks a
  round rush and sends rounds from the till. Only changes states.
- The **manager**: also cancels and deletes tickets, manages the stations and the routing of products
  and categories, and saves the display settings.
- The **administrator** and the **owner**: everything.

Kitchen does not know what a table or a customer is: it receives a **label** ("Table 4"; without a label,
the card says the type: "Dine in", "Takeaway", "Delivery") that it paints and prints as it is. It does not
charge, does not lower stock and does not keep recipes.

What is done on its screens can also be asked of the assistant (by voice or by text, with the permissions of whoever
speaks). Before an action, the assistant asks to confirm with its card (BASE-F97), which names each record as the
screens name it, never by its identifier: the ticket as the board titles its card, by where it goes (or its type) and
its short number ("Ticket: Table 4 · #0012"), the dishes one by one by their name ("Dishes: Hamburguesa, Tortilla"), the station by its name ("Station: Plancha"), the product and the
category by their name, the till's check by its title ("Check: Terraza 2") and each line of the round by its dish; the
ticket type and its priority, in their words ("Takeaway", "Rush"). What whoever asks may not see, or what no longer
exists, does not show. A ticket, a station, a product or a category said in words (also the product of each dish of a
ticket made by hand) is looked up as the action will look it up, and the card shows what it finds, in full ("Ticket:
Barra a mano · #0023" when "Barra" was said; "Station: Barra y cafés" when "barra" was said; "Product: Café con leche"
when "leche" was said). If what was said fits several or none, no card comes up: the assistant hears which ones fit,
or that it does not exist, and asks which one. The "yes" counts only for what the card showed: if, before confirming,
another one fits better what was said, nothing is touched and the new card comes up.

## Adopted reference
<!-- from WORKBOOK.md sha256:8cf070913be7 -->

ERPlora does not invent flows: it adopts the ones the market has already proven.

- **Prep stations, pass view (all the stations), mark ready per dish and per ticket, "rush" after
  sending**:
  [Toast — KDS workflow](https://doc.toasttab.com/doc/platformguide/platformKDSWorkflowUsingCourses.html).
  Courses with hold and fire are not adopted (outside the MVP).
- **A dish voided at the till shows in the kitchen, struck through**:
  [Toast — voids](https://doc.toasttab.com/doc/platformguide/adminVoidingOrders.html).
- **Complete a single dish or the whole ticket, and the completed view**:
  [Square KDS](https://squareup.com/help/us/en/article/8171-complete-orders-with-square-kds).
- **Each tap moves the dish forward; a two-step traffic light that counts from when it was sent**:
  [Lightspeed K-Series KDS 2.0](https://k-series-support.lightspeedhq.com/hc/en-us/articles/22708154090267-Using-the-Kitchen-Display-System-2-0).
- **The ticket moves on by itself to the next stage when its last dish is ticked off**:
  [Odoo — preparation display](https://www.odoo.com/documentation/18.0/applications/sales/point_of_sale/preparation.html).
- **A station stops seeing a ticket as soon as it finishes its part; the pass ("All") keeps seeing it
  whole** (Toast prep stations, Square KDS per station, Fresh KDS): market decision.
- **Each tablet remembers its station** (Toast, Square and Fresh set each screen to one station): market
  decision.
- **Print the pass when marking ready, off by default; a single sound switch with volume and a tone from a
  closed list** (Toast, Fresh KDS, MobiPOS).
- **What goes only to a printer does not wait for anyone to mark it**, and **charging does not stop the
  kitchen** (Toast, Lightspeed K, Odoo, LS Central, Simphony): on charging, what nobody is going to mark
  goes out.
- **The ticket names whoever serves the check ("Served by" in the till) and, if it is "Me", whoever sends
  it** (market decision of 21/10/2026). That way the pass knows whom to
  call, even if that person does not sign in to the app.
  - Full-service tills name the waiter who owns the check or the table:
    [Toast](https://support.toasttab.com/en/article/Why-Aren-t-Server-Names-Showing-on-Kitchen-Tickets)
    always prints the waiter, the check belongs to whoever opens it and, when it is transferred,
    [resends the ticket](https://doc.toasttab.com/doc/platformguide/adminTransferringOrders.html);
    [TouchBistro](https://cdn.touchbistro.com/help/articles/using-the-kds) shows the table's waiter,
    who can be [transferred](https://cdn.touchbistro.com/help/articles/table-options);
    [Loyverse](https://help.loyverse.com/help/kitchen-display-system) shows the ticket's waiter;
    [Square](https://community.squareup.com/t5/Questions-How-To/Changing-Employee-Name-on-Printed-Tickets/td-p/273546)
    prints the waiter's name from their team profile.
  - Counter tills show whoever takes the order or holds the session, who on the floor is usually the same
    person:
    [Clover](https://community.clover.com/answers/4424/view.html),
    [Qamarero](https://qamarero.com/comandero-digital/),
    [Odoo (waiter module)](https://apps.odoo.com/apps/modules/17.0/pos_waiter_name) and the
    [Square guide in Spanish](https://squareup.com/es/es/townsquare/restaurant-order-taking).
    That is where the "Me" fallback comes from.
  - [Lightspeed K](https://k-series-support.lightspeedhq.com/hc/articles/4403006478107) lets you choose
    the fields of the ticket.
  - It is what the till itself promises in "Who is serving this check".
- **The ticket says the table its check is at today**: the KDS names the ticket by its check's table
  ([Toast — what the ticket shows on the KDS](https://doc.toasttab.com/doc/platformguide/adminUnderstandingOrderInfoAppearsKDSTickets.html))
  and moving the check to another table changes the table of the whole check
  ([Toast — transferring checks](https://support.toasttab.com/en/article/Transferring-Items-Checks-and-Payments)).
  So the ticket under way of a check moved to another table, merged into another or seated again says the
  new table; a Served or Cancelled one keeps the one it had, which is where it went.

## Before you start
<!-- from WORKBOOK.md sha256:c71526329f5f -->

- Switching Kitchen on also switches on **Sales** and **Inventory**. **Tables** and **Customers** are not
  needed: without Tables, the ticket carries the check's label or its type.
- For paper to come out you need **Printing** with an active printer for the "Kitchen" (or "Bar") function
  set up (PRINTING-F04). Without Printing, or without any active printer of that function, Kitchen works
  with the display only: it sends nothing to the print queue and the bell gives no warning.
- Initial setup, step by step:
  1. In **Kitchen → Stations**, create the real stations (Grill, Bar, Desserts) with their destination
     (screen, paper or both) and their printer (KITCHEN-F01).
  2. In each station's window, choose in "Categories it receives" the categories that go to it and, in
     "Single products", the products that must go to it even though their category goes to another one
     (KITCHEN-F04). Whatever has no station shows on the display under "No station" and prints on the
     kitchen printer.
  3. In **Kitchen → Settings**, adjust the amber and red warnings, the sound and, if wanted, the printed
     pass. If nobody in the kitchen is going to mark anything on the display, switch off "The kitchen works
     from the screen" (KITCHEN-F26).
  4. On the kitchen tablet open **Kitchen → Display**, choose its station, press "Full screen" and tap
     the screen once so the browser lets the chime ring (KITCHEN-F16).
  5. Send a test round from the till and check that each dish comes out at its station.

## Screens
<!-- from WORKBOOK.md sha256:7c7582f8acc8 -->

### Display
<!-- from WORKBOOK.md sha256:af285140ca82 -->
The kitchen board: one card per ticket being cooked, with its dishes, the wait in colour and who is serving it. At
the top you choose the view ("Tickets", "Ready" or "All-Day") and, if there are dishes from several stations, yours,
which the tablet remembers. Tap a dish to mark it ready, "Ready" for the whole card and "Served" when it goes out; in
"⋮" you have "Mark rush" and "Recall". It updates by itself, without reloading.

#### Detail
<!-- from WORKBOOK.md sha256:5391ae9d3154 -->
Menu **Kitchen → Display**. The kitchen board. A single bar at the top, fixed while scrolling: the three
views as tabs with their counter ("Tickets" and "Ready"; "All-Day" without a counter), the "Full screen"
button and, if the tickets on the line have dishes from more than one station, the station buttons
("All", each station by its name and with its colour, and "No station"). The chosen station is remembered
on that device. Below, a grid of cards in equal columns, as many as fit (a single one on the phone, with no
sideways scroll). Each card: on the left, the type as an icon, the label ("Table 4"; without a label, the
type) and "Waiter: <name>" (nothing if nobody of the staff sent the round, like an online order's); on the right, the clock, the wait in words with its icon ("On time", "Warning"
or "Late") and the short number "#0012"; below, the status ("To prepare", "Preparing" or "Ready") and the
marks "Rush", "VIP", "Allergy", "Round N" (from the second one) and "Online order" if an online order opened its
check (ONLINE_ORDER-F08). The dishes with the quantity in large type
("2×"; one sold by weight, with its unit: "0.35 kg"), the name, the customer's allergy in a red block, their
modifiers in bold, the note in italics, in "All" the station with its colour, "Paper only" if the station is
paper only and, on the right, an icon with their state (to
prepare, preparing, ready or voided); the dishes of a menu, next to a line under the menu header, which says how
many dishes it has ("2 dishes") and, when tapped, marks its dishes ready. A dish that is ready shows
struck through and dimmed. A dish voided at the till shows struck through, with "Voided" and the reason in
red, and does not respond to a tap. At the bottom, depending on the permission and the state, the main
action across the whole width ("Ready" while it cooks with dishes to do, "Served" once it is ready) and, to
its right, "⋮", which opens the others: "Mark rush" / "Remove rush" and "Recall"; with none of them there
is no "⋮". Everything is easy to press with a finger on a tablet. The top strip of the card is green, amber
or red depending on the time since it was sent. Empty: "No tickets on the line." (Tickets), "Nothing waiting
to be picked up." (Ready), "Nothing left to cook." (All-Day). Loading: "Loading the display…" over grey
cards. Error: "Could not load the kitchen
display" with "Retry". A failure when asking for paper leaves "The pass could not be printed. Check the
printer of the station." or "The urgent notice could not be printed. Tell the kitchen by voice and check
its printer." until a later print comes out fine. These notices, and the one for a refused action, come out
above the bar with the views, and the board scrolls up to them even when it is scrolled down. It updates by
itself with every change, without reloading.

### Tickets
<!-- from WORKBOOK.md sha256:7d110a2b0a2d -->
All the tickets, newest first, with their number, destination, type, priority, status, dishes and total. Search them
by number or destination and filter them by type, priority or status. From each row you fire it, mark it ready,
recall it, serve it, reprint it or cancel it; tapping it shows its detail. "New ticket" creates one by hand, for what
does not go through the till.

#### Detail
<!-- from WORKBOOK.md sha256:25386b879a76 -->
Menu **Kitchen → Tickets**. Table of all the tickets, newest first, 50 per page (another size is chosen
at the bottom):
Ticket (the short number and the destination: "#0013 Table 9"), Type, Priority, Status, Dishes (in words:
"2 dishes"), Total (in the business's currency, its country's) and Sent; search box "Search ticket or destination…" (by number and label), filters by Type, Priority and Status
(each one a list with its words: "Dine in", "Rush", "To prepare"…). On a narrow screen it is the same table: the
ticket and its actions stay, the other columns leave one at a time (the type first; the status and the time it was
sent last) and show when the row is opened with its arrow. Actions per
row, icon only: "Fire", "Ready", "Served", "Recall" and "Cancel" (in the "⋮" menu, with confirmation and an
optional reason); only the ones the profile can do show up, and the ones the state does not allow are
hidden. Tapping a row opens its detail: the dishes with the customer's allergy, their menu, their modifiers, their
station and their state. The detail has its own address: on a reload or when its link is opened, also in another tab,
it comes back open, and on a phone it takes the whole screen; at the top, beside close, **Copy link** (the icon alone)
copies that address and says "Link copied", and Back closes it and leaves the list as it was. The link of a ticket
that no longer exists says "That kitchen ticket does not exist in this business." and leaves the list.
"New ticket" opens the panel (full screen on the phone) with Type, Destination, Notes and
its dishes (product of the catalogue, quantity and note; "Add dish", its +), and "Create ticket". Empty: "No
tickets.". Loading: the table skeleton. Load error: the table's, with retry; a rejection of an action
shows in its dialog or in a notice that floats, without moving the table, and one of the creation, inside the panel.

### Stations
<!-- from WORKBOOK.md sha256:d4e7a0df3349 -->
Your kitchen's stations (grill, bar, desserts…), each with its colour, what it receives, where its dishes come out (on
the display, on paper or both) and through which printer. "Add station" creates one; in each row you change it or
delete it. In each station's window you choose the categories and the products that go to it: whatever has no
station shows under "No station" and prints on the kitchen printer.

#### Detail
<!-- from WORKBOOK.md sha256:b2dbb3254330 -->
Menu **Kitchen → Stations**. A single table, which fills the screen: Station (with its colour), Receives (the
categories that go to it, by their name, and how many single products: "Drinks, Coffees and 2 products"; "—" if it
receives nothing; it is the first column to hide when it does not fit), Destination ("Screen and paper", "Screen
only", "Paper only"), Printer (the function —"Kitchen", "Bar"— and, if one was chosen, the specific printer), In
progress (dishes to cook at that station) and Active ("Yes"/"No"); search box "Search station…". "Add
station" opens the panel with Name ("e.g. Grill"), Colour, Destination, Printer function, Printer ("Printer of its
function" or one of the active printers of Printing; the one the station already had and Printing does not have
shows as "<name> (not in Printing)"), "Categories it receives", "Single products" and Active. With no printers to
choose, "Add a printer in Printing to choose one." shows under Printer, and if they could not be read, "The
printers could not be loaded. Close and open the window again.". Both selections are multiple and offer the
categories and the products of Inventory's catalogue, each product with its SKU ("Burger (BUR-01)"), since two
products may share a name; the option that goes to another station today says so ("Drinks · at Bar"). While the catalogue loads, they wait; if it could not be read, "The catalogue could not be
loaded. Close and open the window again." shows under them. Per row: "Edit" (also by tapping the row) and
"Delete", which asks "Delete «<name>»?". Empty: "No stations.". Loading: the skeleton.
Error: the table's, with retry; each rejection inside its form or its dialog. The actions only show to whoever
can manage stations (manager, administrator, owner).
A station opens in a window over the list, with its own address: on a reload or when its link is opened, also in
another tab, it comes back open, and on a phone it takes the whole screen. At the top, beside close, **Copy link**
(the icon alone) copies that address and says "Link copied". The browser's or the phone's Back closes it and leaves
the list as it was.

### History
<!-- from WORKBOOK.md sha256:4f37fd6b4274 -->
What has happened in the kitchen, latest first: what was done, on which ticket and with which dish, who and when.
Search by the ticket's number or by words of its notes, filter by action ("Received", "Ready", "Cancelled"…) and sort
by action or by when.

#### Detail
<!-- from WORKBOOK.md sha256:b5f628f3cab3 -->
Menu **Kitchen → History**, title "Kitchen history". Table of what happened in the kitchen, latest first,
50 per page (another size is chosen at the bottom): Action, Ticket (the number), Dish, Who (the person's
name or, if they have none, what goes before the @ of their e-mail, never the whole e-mail, or the API key's;
"System" if no person did it: Kitchen by itself or an automation), Notes and When (date and time of the
business). Search box "Search ticket or notes…" (a piece of the number or words of the notes);
action filter with the same words as the column ("Received", "Created", "Fired", "Ready", "Dish ready",
"Dish recalled", "Dish voided", "Served", "Recalled", "Cancelled", "Rush", "Rush removed", "Reprinted",
"Deleted"). Empty: "No recent kitchen activity.". Loading: the skeleton. Error: the table's, with retry.

### Settings
<!-- from WORKBOOK.md sha256:c680f72f8776 -->
How the kitchen display works: the timer, after how many minutes a card turns amber and red, the sound when a ticket
comes in (with its volume and tone), whether the pass prints on paper when marked ready, whether the kitchen works
with the display and the ticket type to start with. Only whoever can save the settings sees it.

#### Detail
<!-- from WORKBOOK.md sha256:7c28c37e0281 -->
Tab **Kitchen → Settings** (only for whoever can save them: manager, administrator, owner). "Show timer",
"Amber warning (minutes)", "Red alert (minutes)", "Colour semaphore", "Sound on a new ticket", "Sound
volume (0-100)", "Sound tone" ("Chime", "Bell", "Buzzer"), "Print the pass when marked ready", "The
kitchen works from the screen" and "Default order type" ("Dine in", "Takeaway", "Delivery"), with "Save"
(it can only be pressed when something changed; on saving, "Settings saved.") and "Test sound". Loading:
"Loading settings…". Error: "Could not load the settings." with retry; a rejection on saving, under the
form with the field marked.

## States of each screen
<!-- from WORKBOOK.md sha256:43a02e276cbb -->

| Screen | Loading | Empty | Error |
|---|---|---|---|
| Display | "Loading the display…" | "No tickets on the line." · "Nothing waiting to be picked up." · "Nothing left to cook." | "Could not load the kitchen display" + Retry |
| Tickets | table skeleton | "No tickets." (with a search: "No results") | the table's + Retry |
| Stations | table skeleton; in a station's window, its two selections wait for the catalogue | "No stations." (with a search: "No results") | the table's + Retry; the catalogue's, under its selections |
| History | table skeleton | "No recent kitchen activity." | the table's + Retry |
| Settings | "Loading settings…" | — | "Could not load the settings." + Retry |

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:8bbcfe6718c8 -->

In this app's create and edit windows, the phone's Back button asks "Discard changes?" when something typed
or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window without saving.
With the window as it opened, Back closes it without asking (BASE-F05).

## Flows
<!-- from WORKBOOK.md sha256:4bb6acf35cbf -->

| ID | Flow | Status |
|---|---|---|
| KITCHEN-F01 | Create a station | done |
| KITCHEN-F02 | Edit, rename or switch off a station | done |
| KITCHEN-F03 | Delete a station | done |
| KITCHEN-F04 | Send products and categories to a station (and remove them) | done |
| KITCHEN-F05 | Receive the round the till sends | done |
| KITCHEN-F06 | A menu of the day on the ticket | done |
| KITCHEN-F07 | Notes on each dish | done |
| KITCHEN-F08 | The ticket comes out on paper at each station | done |
| KITCHEN-F09 | Reprint a ticket | done |
| KITCHEN-F10 | See the kitchen board | done |
| KITCHEN-F11 | Mark dishes ready | done |
| KITCHEN-F12 | Recall what was marked by mistake | done |
| KITCHEN-F13 | Serve what is ready | done |
| KITCHEN-F14 | Mark a round rush from the kitchen display | done |
| KITCHEN-F15 | See how much is left to cook | done |
| KITCHEN-F16 | Ring when a ticket arrives | done |
| KITCHEN-F17 | Print the pass when marking ready | done |
| KITCHEN-F18 | Send the round from the till, normal or rush | done |
| KITCHEN-F19 | Follow the check's tickets from the till | done |
| KITCHEN-F20 | Mark a round rush from the till | done |
| KITCHEN-F21 | Move a ticket from the Tickets list | done |
| KITCHEN-F22 | Cancel a ticket | done |
| KITCHEN-F23 | Create a ticket by hand | done |
| KITCHEN-F24 | Delete a ticket | done |
| KITCHEN-F25 | Look up the kitchen history | done |
| KITCHEN-F26 | Adjust the kitchen display | done |
| KITCHEN-F27 | Close the rounds when the whole check is charged | done |
| KITCHEN-F28 | Withdraw the rounds of a check deleted or merged into another | done |
| KITCHEN-F29 | Void a dish already sent, with a notice to the kitchen | done |
| KITCHEN-F31 | Give Cash register the tickets still under way | done |
| KITCHEN-F32 | Highlight the customer's allergy on the card and on paper | done |

### KITCHEN-F01 Create a station
<!-- from WORKBOOK.md sha256:eb8440e24cb2 -->
Status: done
Actor: manager, administrator
Screen: Stations
Steps:
1. Press "Add station": the panel opens.
2. Write the name ("e.g. Grill") and choose the colour, the destination ("Screen and paper", "Screen
   only", "Paper only"), the printer function ("Kitchen" or "Bar") and the printer: "Printer of its
   function" or one of the active receipt printers of Printing (the switched-off ones and the A4 one do not
   show).
3. Press "Create station": the panel closes and the station shows in the table, "Active: Yes", "In
   progress: 0".
In: what whoever creates it writes.
Out: the station (announces: station created). A new station receives nothing until categories or products are
chosen for it, in its own window (KITCHEN-F04): what is sent without a route shows under "No station". Asked of
the assistant, on creating it it says nothing reaches it yet and offers to route the products or categories
to it.
If it fails: the rejection shows inside the panel; the reason of a field, under it, and it goes away as soon
as that field is corrected, even if another one says the same. A name that another live station
already has is rejected
("There is already a station with that name. Choose a different name."); the name of a deleted one is free
again. A printer the business does not have (written through the API or asked of the assistant) is rejected
under its field, with the ones it has: "Printing has no active printer called “Kitchen”. Choose one of these:
Barra, Cocina 2; or leave it empty to print on the printer of its function." (with none, "Printing has no
active printer to choose. Leave it empty, or add the printer in Printing first."); to the assistant, before
showing its card. With Printing switched off there are no printers to choose and nothing to check: the
station keeps the printer it is given. Whoever cannot manage stations does not see the button.
Involved: KITCHEN-F02, KITCHEN-F03, KITCHEN-F04, KITCHEN-F08, PRINTING-F04

### KITCHEN-F02 Edit, rename or switch off a station
<!-- from WORKBOOK.md sha256:5d693d765b81 -->
Status: done
Actor: manager, administrator
Screen: Stations
Steps:
1. Tap the row (or "Edit"): "Edit station · Grill" opens. That window has its own address: with **Copy link** it
   goes to someone else, who opens it as it is, and Back closes it.
2. Change the name, the colour, the destination, the printer, "Active" or what it receives.
3. Press "Save": the table updates.
In: the station and what changes.
Out: the changed station (announces: station changed). Switching it off makes the dishes sent afterwards
look for the station of their category and, if there is none, come out under "No station". What was
already sent does not change station or destination; the name and colour the display paints are the live
ones.
If it fails: inside the form, each reason under its field until that field is corrected, even if another
one says the same. A repeated name is rejected; saving a station that another device has just
deleted says it no longer exists. A printer the business does not have is rejected as when creating it,
with the ones it has; changing something else of a station whose printer is no longer in Printing saves it without
touching its printer. The link of a station that no longer exists says "That station does not exist in this
business." and leaves the list; to whoever cannot manage the stations, its address says "No access".
Involved: KITCHEN-F01, KITCHEN-F04, KITCHEN-F10, PRINTING-F04

### KITCHEN-F03 Delete a station
<!-- from WORKBOOK.md sha256:bd23df036df3 -->
Status: done
Actor: manager, administrator
Screen: Stations
Steps:
1. In the row, "Delete": "Delete «Grill»?" shows with "The station leaves the list and stops receiving
   tickets. Tickets already sent keep it in their history.".
2. Press "Delete station".
In: the station.
Out: the station withdrawn (not erased) and its name free (announces: station deleted).
If it fails: with products or categories routed to it, or with dishes of its own to cook, it is rejected with
"This station cannot be deleted: products or categories are routed to it, or it has dishes to cook. Move
them to another station first.", inside the dialog.
Involved: KITCHEN-F01, KITCHEN-F04, KITCHEN-F10

### KITCHEN-F04 Send products and categories to a station (and remove them)
<!-- from WORKBOOK.md sha256:e6fef5be50b1 -->
Status: done
Actor: manager, administrator
Screen: Stations
Steps:
1. Open the station: tap its row (or "Edit"), or press "Add station" for a new one.
2. In "Categories it receives" tick the categories of Inventory's catalogue that go to it and, in "Single
   products", the products that must go to it even though their category goes to another one. The option that
   already goes to another station says so ("Drinks · at Bar"); on ticking it, a notice below says "Drinks stops
   going to Bar".
3. Untick what no longer goes to it: the notice says that category goes to "No station" or that product will go by
   its category or to "No station".
4. Press "Save" (or "Create station"): the window closes and the Receives column shows it.
In: the station and Inventory's products and categories.
Out: what the station receives, exactly as it was left in the window (announces: routing changed, for each product
or category that changes, to the station that gets it and to the one that loses it). A category or a product goes to a single station: ticking it in another one
takes it from the one it had. "Save" saves the station first and then what it receives. It only affects what is
sent afterwards. On sending, each
dish goes to the station of its product; if it has none, to the one that receives any of its Inventory
categories (if several have a station, the first by name wins); if not, "No station", which shows on the display and prints on the kitchen printer. A
drink routed to a bar station prints on the bar's printer; if its check has no title or channel, the
ticket is "Dine in", never "Takeaway".
If it fails: ticking something new on an inactive station (also if it is switched off in the same window) is
rejected inside the form before anything is saved ("That station is switched off: switch it on or choose another
one."); taking away what it receives is allowed. If the station is saved and what it receives is rejected, the form
says so ("The station was saved; what it receives was not: …") and only what it receives is left to save; on
creating it, the window goes on to edit it ("Edit station · Grill"). A product, a category or a station that does not exist is rejected too. If someone deletes it
at that same moment, the routing is rejected all the same or saved before the deletion: it never gives an
error. Asked of the assistant, a product, a category or a station said in words that fits several or none brings
up no card: the assistant asks which one.
Involved: KITCHEN-F01, KITCHEN-F05, KITCHEN-F08, INVENTORY-F04, INVENTORY-F06, INVENTORY-F07, INVENTORY-F27

### KITCHEN-F05 Receive the round the till sends
<!-- from WORKBOOK.md sha256:950f77929694 -->
Status: done
Actor: system
Screen: none
Steps:
1. The waiter sends the round (KITCHEN-F18) or Sales sends it by itself (through the assistant or the
   API); the one Sales sends by itself reaches Kitchen a moment later, without anyone doing anything.
2. Kitchen opens a ticket with the day's number (`YYYYMMDD-NNNN`, the business day, in its time zone), the
   check's round, the check's label ("Table 4"), the type, the priority and the waiter: their name or, if
   they have none, what goes before the @ of their e-mail, never the whole e-mail (BASE-F119); a
   ticket saved before with the e-mail reads the same way. The round an online order sends with nobody of the
   staff touching it (ONLINE_ORDER-F07) names no waiter, except the one who serves the check.
3. Each line that is not a service is a dish, in the order of the check, sent to its station
   (KITCHEN-F04); a menu, one dish for each dish chosen (KITCHEN-F06). Service lines are not cooked.
4. The ticket appears on the display as "To prepare", rings (KITCHEN-F16), comes out on paper
   (KITCHEN-F08) and the installed app shows its system notice, which opens Kitchen on a tap.
5. If its check is later moved to another table (TABLE-F15), merged into another (TABLE-F16) or seated
   again (TABLE-F24), also after splitting it (TABLE-F17), the ticket under way says the check's new title
   ("Table 9") on the display, in "Tickets" and to the assistant ("mark table 9's order urgent"), without
   reloading. If its table is taken away (TABLE-F13), the ticket under way stops saying it: with no other
   title, it says its type ("Dine in"). A Served or Cancelled ticket keeps the title it had.
In: from Sales, the check's sent lines (their round, their sending time, their product, their quantity,
their note, their modifiers, their category and, if it is a menu, its dishes), its check's title and,
when Kitchen does the sending, the priority, the channel and who sends.
Out: the ticket "To prepare" with its dishes and "Received" in the History, at the time of sending
(announces: ticket received).
If it fails: a round of services only does not open a ticket. What was sent before Kitchen existed in the
business does not appear. The same round never opens two tickets, even if it arrives twice. No failure
here blocks the waiter. If the check has no title, the ticket says the name given when sending it ("Pickup Ana"),
if one was given.
If its dishes ended up on two checks (a split check), the ticket follows the check that sent it (or the one
that stayed, if it was merged into another) while it holds any of its dishes; if all of them went to another
check, it follows that one, and if they went to two new checks with different titles, it keeps its own.
Involved: SALE-F20, KITCHEN-F04, KITCHEN-F06, KITCHEN-F07, KITCHEN-F08, KITCHEN-F16, KITCHEN-F18, BASE-F119,
TABLE-F13, TABLE-F15, TABLE-F16, TABLE-F17, TABLE-F24

### KITCHEN-F06 A menu of the day on the ticket
<!-- from WORKBOOK.md sha256:0f5b537c8911 -->
Status: done
Actor: employee
Screen: Display
Steps:
1. At the till, add a menu choosing a dish from each course and press "Send order".
2. On the card the menu header shows (its kitchen name or, if it has none, its name) with how many dishes
   it has ("2 dishes"; "1 dish" if it is one) and, below, next to a line, each dish chosen with the
   quantity multiplied by the menus ordered.
3. Each dish goes to the station of its own product or, if it has none, to the one that receives any of its categories,
   never to the menu's: each station sees only its dishes, with the same header above.
4. Tap a dish to mark it ready, or tap the menu header to mark ready at once its dishes still on screen;
   the rest of the ticket does not change.
5. On each station's paper the menu header comes out and, indented below, its dishes.
In: from Sales, the menu as it was ordered: its dishes chosen (each one with its product, its
category and its modifiers, which show under the dish as in KITCHEN-F07: SALE-F42), its kitchen name,
how many menus and the menu's note, which shows on each of its dishes.
Out: one dish for each dish of the menu, each at its station, marked ready and served separately; the
menu's amount counts only once in the ticket's total (announces: ticket received).
If it fails: a dish of the menu that is a service is not cooked and does not come out; a menu whose dishes are
all services does not open a ticket. The till does not let you add a menu without choosing anything or one
that is missing a mandatory course, so it never arrives empty or half-done. Voiding the menu at the till
strikes through all its dishes. What was already sent does not change even if the menu
changes afterwards.
Involved: SALE-F12, SALE-F20, SALE-F42, COMBO-F11, KITCHEN-F04, KITCHEN-F08, KITCHEN-F29

### KITCHEN-F07 Notes on each dish
<!-- from WORKBOOK.md sha256:a144f043f70f -->
Status: done
Actor: employee
Screen: Display
Steps:
1. At the till, choose the dish's modifiers ("+CHEESE", "no onion", how it is cooked) and, if
   needed, write a note on the line; then send the round.
2. On the card, under the dish's name come its modifiers in bold, separated by commas and in the order
   they were chosen, and below that the note in italics.
3. On paper they come out the same way: each modifier on its own line, indented under the dish, and then
   the note.
In: from Sales, the modifiers chosen with their kitchen name (if they have none, their name), the
line's note and, if the line is on the house, the reason.
Out: the modifiers and the note frozen on the dish: changing the catalogue afterwards does not change this
ticket.
If it fails: an allergy written only in the note comes out like any note; the one the waiter marks on the line
comes out on its own, before the modifiers. A modifier charged on a separate line (another VAT)
comes out the same under its dish.
Involved: SALE-F11, SALE-F13, SALE-F20, MODIFIER-F08, KITCHEN-F08

### KITCHEN-F08 The ticket comes out on paper at each station
<!-- from WORKBOOK.md sha256:ce04dda20fe0 -->
Status: done
Actor: system
Screen: none
Steps:
1. On receiving the round, Kitchen asks Printing for one sheet per printer: the dishes of each station
   that is not "Screen only", by its function ("Kitchen", "Bar") or by the station's specific printer; a
   dish without a station, by "Kitchen". If no active printer has that function (and the station does not
   name a specific printer), it asks for no sheet: those dishes are seen on the display only. It is the
   same for the round the waiter sends (KITCHEN-F18) and for the one Sales sends by itself, which prints
   when it reaches Kitchen.
2. The sheet carries the label (followed by "· Online order" if an online order opened its check), the number,
   the round, the waiter and each dish with its quantity ("2x"; one
   sold by weight, with its unit: "0.35 kg"), its modifiers (one per line) and its note, and the dishes of a
   menu indented under their header (KITCHEN-F06, F07); if the round is rush, `!! URGENT !!`.
3. The whole sheet comes out in the business's language, whoever sends the round, because the cooks read
   it: what Kitchen writes ("Dine in", `!! URGENT !!`, the allergy of KITCHEN-F32) and what the device's
   printer adds ("KITCHEN", "Waiter", "Time", "DUPLICATE"). The same goes for its copy (KITCHEN-F09), the
   pass (KITCHEN-F17) and the void slip (KITCHEN-F22, F29).
In: the dishes with the destination and the printer frozen on receiving.
Out: one job per printer in Printing's queue, only once even if it is asked for twice: the round Kitchen
sent is not printed again when the notice from Sales reaches it.
If it fails: it never blocks the waiter. Without Printing, or without any active printer of its dishes'
function, no paper comes out, nothing is sent to the queue and there is no warning (the kitchen works with
the display); the same goes for the pass and the rush notice. If Printing rejects the job, the ticket stays on the display and can be
reprinted (KITCHEN-F09); at the till, the waiter sees "Order N sent to the kitchen, but it did not print.
Check the kitchen printer in Printing." (KITCHEN-F18).
Involved: KITCHEN-F05, KITCHEN-F06, KITCHEN-F07, KITCHEN-F09, KITCHEN-F18, SALE-F20, PRINTING-F04, PRINTING-F10, PRINTING-F18

### KITCHEN-F09 Reprint a ticket
<!-- from WORKBOOK.md sha256:a5547b944f5e -->
Status: done
Actor: employee, manager
Screen: Tickets
Steps:
1. In the row, "⋮ → Reprint". A cancelled ticket does not have it: what it had left already came out on its void
   slip.
2. Another sheet comes out for each printer of its dishes, marked as a copy. A ticket that never came out
   on paper comes out as its first sheet, without "copy".
3. A notice that floats and leaves on its own says so, without moving the table: "Sent to Kitchen." (with several
   printers, their names). If no device prints one of them now, the notice says the copy waits in that printer's
   queue until the one next to it is on and set up in Printing → Devices ("In Kitchen's queue, but no device is
   printing now: …"), never "Sent to …". Asked of the assistant, it says the same: never that a copy that waits was
   printed.
In: the ticket To prepare, Preparing, Ready or Served.
Out: new jobs in Printing's queue (each reprint is a different job).
If it fails: "The ticket could not be printed:", followed by the reason Printing gives; without Printing, or
without any active printer of its dishes' function, "No printer prints this ticket: turn on Printing and add
an active kitchen or bar printer." and nothing is sent to the queue. A cancelled ticket asked of the assistant or
through the API is not reprinted: "That ticket is cancelled: there is nothing to reprint.", and nothing is sent to
the queue.
Involved: KITCHEN-F08, KITCHEN-F21, KITCHEN-F22, PRINTING-F11

### KITCHEN-F10 See the kitchen board
<!-- from WORKBOOK.md sha256:74bbeafada85 -->
Status: done
Actor: employee, manager
Screen: Display
Steps:
1. Open **Kitchen → Display**. On a tablet, "Full screen" leaves only the board on the screen, without the
   Hub's menu; another tap ("Exit full screen") brings it back.
2. At the top, the tabs "Tickets", "Ready" and "All-Day". In "Tickets" are the ones being cooked: first the
   rush ones, then the VIP ones and then the rest, the oldest first within each group. With so many in progress
   that they do not all fit, the first ones in that order show, the number of the tab counts them all and a
   notice says so: "Showing the first tickets: 120 of 225."; when one leaves, the next one comes in. "Ready"
   works the same way.
3. If there are dishes from more than one station, choose yours: "All" shows every dish (the pass); a
   station shows only its dishes and only the tickets that still have something of its own to cook; "No
   station", the dishes without a route. The choice is remembered on that device: when you come back, its button
   is marked and on view in the row, even with more stations than fit or with nothing in progress in yours.
4. The strip of each card goes from green to amber on reaching "Amber warning" and to red on reaching "Red
   alert", counting from when it was sent, and next to the clock it says so in words: "On time", "Warning"
   or "Late" (the clock and the word in amber or in red). Without "Colour semaphore" the strip stays grey
   and the wait is not said; without "Show timer" there is no clock, but the wait is still said.
In: the tickets To prepare, Preparing and Ready with their dishes; the settings; the live names and
colours of the stations.
Out: nothing; it only shows. The buttons of each card show whole and are easy to press with a finger on
a tablet.
If it fails: "Could not load the kitchen display" with "Retry", a normal-sized button. Without permission to
change tickets, the display is look-only: no buttons and the dishes do not respond.
Involved: KITCHEN-F11, KITCHEN-F12, KITCHEN-F13, KITCHEN-F14, KITCHEN-F15, KITCHEN-F16, KITCHEN-F26

### KITCHEN-F11 Mark dishes ready
<!-- from WORKBOOK.md sha256:de0e43ccaa26 -->
Status: done
Actor: employee, manager
Screen: Display (also the assistant: "mark table 4 ready")
Steps:
1. Tap a dish when it is done: it is struck through and its icon turns to ready.
2. Or tap the card's header, or "Ready": the dishes of that card that show on your screen and are still
   to cook are marked (at a station, only its own).
3. The first dish marked moves the ticket to "Preparing". When no dish is left to cook, from any station,
   the ticket moves to "Ready": it leaves "Tickets" and appears in "Ready".
In: the dishes of the card.
Out: each dish ready (announces: dish ready; History "Dish ready"), the ticket started ("Fired") or ready
("Ready"); with the pass switched on, it comes out on paper (KITCHEN-F17).
If it fails: two cooks who mark the same dish at the same time mark it once. A dish of a Served or Cancelled
ticket is rejected with "That kitchen ticket is no longer in the state this action requires. Refresh and
try again.".
Involved: KITCHEN-F10, KITCHEN-F12, KITCHEN-F17, KITCHEN-F25

### KITCHEN-F12 Recall what was marked by mistake
<!-- from WORKBOOK.md sha256:1c74238c9176 -->
Status: done
Actor: employee, manager
Screen: Display
Steps:
1. Tap a struck-through dish: it is to cook again.
2. Or "⋮" → "Recall" on the card: the struck-through dishes that show on your screen come back.
3. A ticket in "Ready" is recalled with "⋮" → "Recall": it goes back to "Preparing" and to "Tickets".
In: the struck-through dishes.
Out: each dish to cook (announces: dish recalled; History "Dish recalled") and, if the ticket was Ready,
"Recalled". Recalling what is already to cook changes nothing.
If it fails: a Served or Cancelled ticket is not recalled.
Involved: KITCHEN-F10, KITCHEN-F11, KITCHEN-F16, KITCHEN-F21, KITCHEN-F25

### KITCHEN-F13 Serve what is ready
<!-- from WORKBOOK.md sha256:0b3e5a538523 -->
Status: done
Actor: employee, manager
Screen: Display, Tickets
Steps:
1. In "Ready", the finished tickets wait for someone to pick them up, the oldest first.
2. When the dish goes out, press "Served": the card disappears.
In: the Ready ticket.
Out: the Served ticket (announces: ticket served; History "Served"). On charging the whole check, the
Ready ones move to Served by themselves (KITCHEN-F27).
If it fails: only a Ready ticket is served.
Involved: KITCHEN-F11, KITCHEN-F21, KITCHEN-F27

### KITCHEN-F14 Mark a round rush from the kitchen display
<!-- from WORKBOOK.md sha256:9e028209d36d -->
Status: done
Actor: employee, manager
Screen: Display
Steps:
1. On a card being cooked, "⋮" → "Mark rush": it carries "Rush" and jumps to the start of the board on every
   display, which ring once.
2. The stations that print and still have dishes of that round to cook receive a short notice on paper:
   the ticket's header with "!! URGENT !!" and no dishes.
3. "Remove rush" undoes it and prints nothing. A VIP round does not offer it, and through the
   assistant or the API it is rejected ("That ticket is VIP: a rush does not change its priority.").
In: the ticket being cooked.
Out: the rush round (announces: ticket changed; History "Rush"); each switch to rush gives a new notice on
paper.
If it fails: only a ticket To prepare or Preparing is marked rush ("That ticket is no longer being
cooked."). If the notice does not print, the display says so.
Involved: KITCHEN-F10, KITCHEN-F16, KITCHEN-F20, PRINTING-F10

### KITCHEN-F15 See how much is left to cook
<!-- from WORKBOOK.md sha256:d15eb9cca21a -->
Status: done
Actor: employee, manager
Screen: Display (also the assistant: "what is left on the grill")
Steps:
1. Press "All-Day": each dish and the quantity left to cook (with its unit if it is sold by weight, "0.35 kg")
   adding up every ticket being cooked, from most to least; in "All", with its station.
2. With a station chosen, only its own.
In: the dishes to cook of the tickets To prepare and Preparing.
Out: nothing.
If it fails: with nothing to cook, "Nothing left to cook.".
Involved: KITCHEN-F10, KITCHEN-F29

### KITCHEN-F16 Ring when a ticket arrives
<!-- from WORKBOOK.md sha256:583992d6956e -->
Status: done
Actor: system
Screen: Display
Steps:
1. With "Sound on a new ticket", the display rings when a ticket it did not have arrives or when one it had
   becomes rush; if several arrive at once, once.
2. It rings with the tone and volume of Settings; on opening the display it does not ring for what was
   already there. Recalling a ticket from "Ready" does not ring again: only new rounds and rushes ring.
   With more tickets than fit on the display, it also rings for a new one that does not show yet, and not for one
   that comes in because another left.
3. In the installed app, every new ticket shows a system notice with its label (or its number), its
   dishes and whoever attends; tapping it opens **Kitchen → Display**. The browser does not show this
   notice.
In: the tickets of each update and the settings.
Out: the sound and the system notice, once per ticket and device, even before the round is saved; saving
it does not repeat it.
If it fails: if the browser does not let it ring until the first tap, what arrived before rings once at that
tap, and from then on every ticket rings when it arrives. With volume 0 it does not ring. If Android does not allow notifications yet, the app asks for permission once; the ticket
still arrives.
Involved: KITCHEN-F05, KITCHEN-F10, KITCHEN-F12, KITCHEN-F14, KITCHEN-F26

### KITCHEN-F17 Print the pass when marking ready
<!-- from WORKBOOK.md sha256:8155e8a08e0a -->
Status: done
Actor: system
Screen: none
Steps:
1. In **Kitchen → Settings**, switch on "Print the pass when marked ready" (off by default) and press
   "Save".
2. Every time a ticket becomes Ready (KITCHEN-F11), the pass comes out on the printer of its dishes'
   station: one sheet per printer with its dishes (not those of screen-only stations), the label, the
   number, the round and the waiter.
In: the ticket that becomes Ready.
Out: jobs in Printing's queue; a ticket recalled and marked ready again prints another pass.
If it fails: the display shows "The pass could not be printed. Check the printer of the station.".
Involved: KITCHEN-F11, KITCHEN-F26, PRINTING-F10

### KITCHEN-F18 Send the round from the till, normal or rush
<!-- from WORKBOOK.md sha256:f6958f9a44b3 -->
Status: done
Actor: employee
Screen: Sales: Sell
Steps:
1. In **Sales → Sell**, with the check open, open the "Current order" tab: what is left to send. On adding
   the first product, which opens the check, the till stays on that tab.
2. If the round is in a hurry, tap the flame: the button turns red and is called "Send RUSH (N)". Each tap
   arms it or disarms it.
3. Press "Send order (N)" (or "Send RUSH (N)"): "Order N sent to the kitchen." shows and the flame is
   disarmed.
4. Sales marks the pending lines with a new round (SALE-F20) and Kitchen opens the ticket (KITCHEN-F05),
   rush if the flame was armed, and prints it at each station (KITCHEN-F08).
In: the open check with its unsent lines, its label, the channel, the priority and who serves the check
("Served by", SALE-F16).
Out: the ticket on the kitchen display and on paper, with the name of whoever serves the check, even if
they do not sign in to the app; with "Served by me", the name of whoever sends the round (announces: ticket
received).
If it fails: with nothing new, "There is nothing new to send to the kitchen.": it is not an error and nothing
is sent. If the round is sent but its sheet does not print, the till says "Order N sent to the kitchen, but
it did not print. Check the kitchen printer in Printing.", never the technical reason; the ticket is
already on the kitchen display and can be reprinted (KITCHEN-F09). If Kitchen does not answer, "The order
could not be sent to the kitchen. Try again.". Without Kitchen active, the till has no tab or button.
Involved: SALE-F20, KITCHEN-F05, KITCHEN-F08, KITCHEN-F09, KITCHEN-F19, PRINTING-F10

### KITCHEN-F19 Follow the check's tickets from the till
<!-- from WORKBOOK.md sha256:3c12619795f9 -->
Status: done
Actor: employee
Screen: Sales: Sell ("Orders of this check" sheet)
Steps:
1. In **Sales → Sell**, with Kitchen active and permission to see tickets, the "Check" tab shows "Orders ·
   N" next to the header of what was sent; press it.
2. The "Orders of this check" sheet opens: one card per round, the most recent first, with "Order N", the sending
   time (the business's), its state with the same words as the kitchen ("To prepare", "Preparing",
   "Ready", "Served", "Cancelled"), "Rush" if it is one and its dishes with their quantity, as in the kitchen
   ("2×"; one sold by weight, "0.35 kg"; a voided one, struck through with "Voided").
3. The sheet updates by itself while it is open: what the kitchen marks shows without reloading.
In: the tickets of that check, also those that came from a check merged into it.
Out: nothing; it only shows.
If it fails: if they cannot be loaded, "The orders of this check could not be loaded." with "Retry". Without
permission to see tickets, or without Kitchen active, the till does not show "Orders · N".
Involved: SALE-F20, SALE-F24, KITCHEN-F05, KITCHEN-F20, KITCHEN-F28, KITCHEN-F29

### KITCHEN-F20 Mark a round rush from the till
<!-- from WORKBOOK.md sha256:3ef4295b5537 -->
Status: done
Actor: employee, manager
Screen: Sales: Sell ("Orders of this check" sheet)
Steps:
1. Open "Orders of this check" (KITCHEN-F19).
2. On the card of a round being cooked (To prepare or Preparing), press "Mark rush": the card carries
   "Rush" and, in the kitchen, the round jumps to the start of the board and rings, as from the kitchen
   display (KITCHEN-F14).
3. The stations that print and still have dishes of that round to cook receive the short notice on paper.
4. "Remove rush" undoes it and prints nothing.
In: the round being cooked and whoever marks it, with permission to change tickets (the one of
KITCHEN-F14).
Out: the round rush or back to normal (announces: ticket changed; History "Rush" or "Rush removed").
If it fails: if it cannot be changed, "Could not update the order". If the notice on paper does not print,
the sheet says so: "The urgent notice could not be printed. Tell the kitchen by voice and check its
printer.". A Ready, Served, Cancelled or VIP round does not carry the button, nor does whoever cannot
change tickets see it. Without Kitchen active, the till shows none of this.
Involved: SALE-F20, KITCHEN-F14, KITCHEN-F19

### KITCHEN-F21 Move a ticket from the Tickets list
<!-- from WORKBOOK.md sha256:06e56ed8530f -->
Status: done
Actor: employee, manager
Screen: Tickets
Steps:
1. Search for the ticket or filter by Type, Priority or Status (each filter a list with its words). At the
   bottom, choose how many to see per page: with 25 you see 25.
2. Use the action of its row: "Fire" (To prepare → Preparing), "Ready" (→ Ready, with all its dishes),
   "Recall" (Ready → Preparing; its ready dishes go back to be cooked) or "Served" (Ready → Served).
In: the ticket.
Out: the new state and its entry in the History; the kitchen display and the till update by themselves.
If it fails: if the ticket changed on another screen, "That kitchen ticket is no longer in the state this
action requires. Refresh and try again.".
Involved: KITCHEN-F11, KITCHEN-F12, KITCHEN-F13, KITCHEN-F19, KITCHEN-F22, KITCHEN-F23, KITCHEN-F25

### KITCHEN-F22 Cancel a ticket
<!-- from WORKBOOK.md sha256:d64defdb69a2 -->
Status: done
Actor: manager
Screen: Tickets (also the assistant)
Steps:
1. In the row, "⋮ → Cancel": "Cancel ticket 20261014-0012?" shows with "It leaves the kitchen display. The check
   in the till does not change: its dishes stay on it." and an optional reason.
2. Press "Cancel ticket": the ticket and its dishes move to "Cancelled" (a voided dish stays "Voided").
In: the ticket To prepare, Preparing or Ready.
Out: the cancelled ticket (announces: ticket cancelled; History "Cancelled" with the reason). If the round
came out on paper, Kitchen asks Printing for a void slip with what was left to cook ("CANCELLED · Table 4",
the dishes as negatives), so that the kitchen stops preparing it; also when the round is cancelled because
its check is deleted at the till (KITCHEN-F28).
If it fails: a Served or Cancelled ticket is not cancelled. One that never came out on paper prints no slip.
Involved: KITCHEN-F21, KITCHEN-F25, KITCHEN-F28, KITCHEN-F29, PRINTING-F10

### KITCHEN-F23 Create a ticket by hand
<!-- from WORKBOOK.md sha256:96632b2c93dc -->
Status: done
Actor: employee, manager
Screen: Tickets
Steps:
1. "New ticket": choose the Type (it starts at the one in Settings), write the Destination and some Notes
   if you want, and add its dishes (product of the catalogue, quantity and note).
2. "Create ticket": the panel closes and the ticket shows at the top of the list (even if you were on
   another page, the list goes back to the first) and on the display.
In: the type, the destination, the notes and the dishes. Through the assistant, each dish goes by a product of the
catalogue, by its name or by what is cooked, and its card says on its line the destination and the dishes, each by
the product it finds (as the ticket will look it up) or by what is cooked, its note and how many ("Create in Kitchen:
Staff · Dishes: Double espresso · 2, Latte · 1" when "espresso" was said); the type and the notes come after. If the
product of a dish said in words fits several or none, no card comes up and the assistant asks which one.
Out: a ticket To prepare, round 1, without a check, with the name of whoever creates it (announces: ticket
created; History "Created"); its dishes go to their station like those of a round.
If it fails: inside the panel, and what was typed stays. A ticket without dishes is rejected ("Add at least
one dish."). What the server refuses of a field is marked under that field, with its reason: a quantity of 0
marks the quantity of that dish ("Ensure this value is greater than 0."), even with empty rows above it, and
the window brings the field into view if the person was further down. The mark goes when that field changes
or the dish is removed, and only that field's even if another one says the same (a dish's product too, when
another one is chosen). As it hangs from no check, charging does not close it.
If the server's answer does not arrive (the connection is cut): "We couldn’t confirm whether the ticket was created.
Creating it again won’t send it to the kitchen twice."; tapping "Create ticket" again, if it had already been created,
closes the panel with that ticket, which is not repeated on the display, takes no other number and is not printed again.
If something is changed first and it had already been created, nothing else is created: "Ticket 20261014-0001 was
already created, as it was before your latest changes. Find it in Tickets: creating it again sends another one to the
kitchen.".
Involved: KITCHEN-F04, KITCHEN-F10, KITCHEN-F21, KITCHEN-F24, KITCHEN-F27, INVENTORY-F27

### KITCHEN-F24 Delete a ticket
<!-- from WORKBOOK.md sha256:c28b95d70cde -->
Status: done
Actor: manager
Screen: assistant or API
Steps:
1. Ask the assistant to delete the ticket.
2. Only a ticket made by hand that is To prepare or Cancelled is deleted: it is withdrawn (not really
   erased) and disappears from the lists.
In: the ticket.
Out: the withdrawn ticket (announces: ticket deleted; History "Deleted").
If it fails: a ticket of a check from the till, or one under way, is rejected with "That ticket cannot be
deleted: it comes from a check or it is already being cooked. Cancel it instead.". Deleting again one
already deleted answers the same and changes nothing.
Involved: KITCHEN-F22, KITCHEN-F23, KITCHEN-F25

### KITCHEN-F25 Look up the kitchen history
<!-- from WORKBOOK.md sha256:8e8b4dffd1ff -->
Status: done
Actor: employee, manager, administrator
Screen: History
Steps:
1. Open **Kitchen → History**: what happened, on which ticket and with which dish, who (their name or, if
   they have none, what goes before the @ of their e-mail, never the whole e-mail; "System" if it was no
   person: Kitchen by itself or an automation), their notes and when, latest first.
2. In "Search ticket or notes…", write a piece of the ticket's number or a few words of the notes; filter
   by action ("Received", "Cancelled"…).
3. At the bottom, change page or choose how many entries to see (25, 50…).
In: the entries Kitchen writes down by itself: received, created, fired, dish ready, recalled or voided
(with the reason), ready, recalled, served, cancelled (with the reason), rush, rush removed, reprinted and
deleted.
Out: nothing; it only shows.
If it fails: if it cannot be loaded, "Could not load the history" with "Retry". Whoever has no permission to
see the history reads "You do not have permission to see this.".
Involved: KITCHEN-F05, KITCHEN-F11, KITCHEN-F12, KITCHEN-F14, KITCHEN-F21, KITCHEN-F22, KITCHEN-F24, KITCHEN-F29, BASE-F119

### KITCHEN-F26 Adjust the kitchen display
<!-- from WORKBOOK.md sha256:8d3bebff601b -->
Status: done
Actor: manager, administrator
Screen: Settings
Steps:
1. Change whatever is needed: "Show timer", "Amber warning (minutes)" (15), "Red alert (minutes)" (30),
   "Colour semaphore", "Sound on a new ticket", "Sound volume (0-100)" (70), "Sound tone" ("Chime"), "Print
   the pass when marked ready" (off), "The kitchen works from the screen" (on) and "Default order type"
   ("Dine in"). The tone and the type are chosen by their words ("Chime", "Bell", "Buzzer"; "Dine in",
   "Takeaway", "Delivery").
2. "Save" can only be pressed when something changed: "Settings saved." shows and the open displays take
   them at once.
   What is changed while it is saving is not lost: it stays on screen, still to save.
In: the values.
Out: the settings (announces: settings changed). "The kitchen works from the screen" applies from the next
charge: what was charged before is served by hand.
If it fails: minutes outside 1–120 or a volume outside 0–100 are rejected; the amber equal to or greater than
the red, too ("The amber warning has to come before the red one.", under the red, or under the amber if
only that one was changed, and it goes when either of them is corrected). The rejection shows under the form,
with the field marked, and what was written stays. As in the form windows, the notice goes as soon as
something is changed and a field's reason as soon as that field is corrected; both come back if the next try
is refused too. A refusal that names no field goes with the first change.
Involved: KITCHEN-F10, KITCHEN-F16, KITCHEN-F17, KITCHEN-F23, KITCHEN-F27

### KITCHEN-F27 Close the rounds when the whole check is charged
<!-- from WORKBOOK.md sha256:991c0fe6edf9 -->
Status: done
Actor: system
Screen: none
Steps:
1. The cashier charges the whole check; a partial charge does not count.
2. A moment after the charge, without anyone doing anything, the rounds of that check that were already
   Ready move to Served and leave the display. Those To prepare and Preparing **are not touched**:
   charging does not stop the kitchen; when they finish, they go to "Ready" and the pass serves them.
3. Except what nobody is going to mark: with "The kitchen works from the screen" off (since it was
   switched off), every round under way of the check; and, with it on, the round whose dishes all went to
   "Paper only" stations. Those move to Served with their dishes.
In: from Sales, the closed check.
Out: each closed round Served, with its entry in the History. Tickets made by hand are not touched.
If it fails: a charge of part of the check (SALE-F22) closes no round: they stay in the kitchen until the
whole check is charged. With "The kitchen works from the screen" off, what was charged is served on
charging even if nobody marked it; what was charged before switching it off is served by hand
(KITCHEN-F26). A repeated charge notice changes nothing: no round is served twice.
Involved: SALE-F01, SALE-F22, KITCHEN-F13, KITCHEN-F25, KITCHEN-F26

### KITCHEN-F28 Withdraw the rounds of a check deleted or merged into another
<!-- from WORKBOOK.md sha256:9447d9d9a625 -->
Status: done
Actor: system
Screen: none
Steps:
1. A manager deletes in Sales an open check that already sent rounds: a moment later, without reloading,
   Kitchen cancels the ones still under way, with their dishes; they leave the display and stay in the
   History as cancelled. If the round came out on paper, the slip "CANCELLED · Table 4" comes out with
   what was left to cook (KITCHEN-F22).
2. Two checks are joined: the rounds sent from the absorbed one move to the one that stays, like their
   dishes, in the same state and with the title of the one that stays (KITCHEN-F05); on charging the one
   that stays they close like its own. What was already charged on the absorbed one before joining them
   also goes with the one that stays: it is still cooked and closes when that one is charged.
3. One of the two checks of a split (TABLE-F17) is deleted while a round under way has dishes on both: the
   dishes of the deleted one leave the ticket as voided (KITCHEN-F29) and the round goes on with those of the
   other check, with its title. If both are deleted, the whole round is cancelled (step 1).
In: from Sales, the voided check or the lines that changed check.
Out: rounds cancelled (announces: ticket cancelled), dishes voided (announces: dish voided) or rounds of
another check.
If it fails: a round already Served or Cancelled is not touched. A check without rounds under way changes
nothing in the kitchen, and neither does a repeated notice: no round is cancelled twice.
Involved: SALE-F18, SALE-F24, TABLE-F17, KITCHEN-F19, KITCHEN-F22, KITCHEN-F25, KITCHEN-F27, KITCHEN-F29

### KITCHEN-F29 Void a dish already sent, with a notice to the kitchen
<!-- from WORKBOOK.md sha256:0e5ced7c4318 -->
Status: done
Actor: manager (at the till)
Screen: Sales: Sell
Steps:
1. At the till a line already sent is voided, with its reason (SALE-F20).
2. A moment later, on the kitchen display and without reloading, that dish shows struck through with
   "Voided" and the reason; it cannot be touched, "Ready" no longer includes it and it stops counting in
   "All-Day" and in "In progress".
3. The round goes on with what is left: if nothing live is left, it moves to Cancelled; if what is left is
   already ready, it moves to Ready.
In: from Sales, the voided line and its reason.
Out: the dish Voided (announces: dish voided; History "Dish voided" with the reason). If the round came out
on paper, the slip "VOIDED DISH · Table 4" comes out with that dish.
If it fails: a Served or Cancelled round is not touched.
Involved: SALE-F20, COMBO-F11, KITCHEN-F06, KITCHEN-F10, KITCHEN-F15, KITCHEN-F19, KITCHEN-F25

### KITCHEN-F31 Give Cash register the tickets still under way
<!-- from WORKBOOK.md sha256:b5af3629810c -->
Status: done
Actor: system
Screen: none
Steps:
1. On pressing "Close session" in Cash register, Cash register asks Kitchen which tickets are still under
   way.
2. Kitchen returns those To prepare, Preparing and Ready with their label, their number and their dishes;
   Cash register shows them in "Shift review" as "Kitchen tickets not served: N" (CASH_REGISTER-F08).
In: the query, with the permission to see tickets of whoever closes.
Out: the list; nothing changes in Kitchen.
If it fails: if whoever closes has no permission to see tickets, Cash register does not list them and warns
that the review may be incomplete ("What is still pending could not be checked, so this review may be
incomplete."). With Kitchen switched off there are no pending tickets. It never prevents closing the cash
register.
Involved: CASH_REGISTER-F08, CASH_REGISTER-F09, KITCHEN-F10, KITCHEN-F13

### KITCHEN-F32 Highlight the customer's allergy on the card and on paper
<!-- from WORKBOOK.md sha256:758f13fb02fb -->
Status: done
Actor: employee
Screen: Display, Tickets
Steps:
1. At the till, the waiter marks the customer's allergy on the line of their dish and sends the round.
2. On the card, the header carries the "Allergy" mark, in red, next to "Rush" and "VIP", if any of its dishes has an
   allergy marked. Each station sees it only if one of its dishes has it.
3. Under the name of that dish, before its modifiers and its note, comes a block of its own in red: "Allergy:
   Gluten". If the dish has that allergen, from its product or from a modifier chosen, the block adds "The dish
   contains Gluten". A dish without an allergy marked has no block, even if it has allergens: the display does not
   repeat each dish's.
4. On a menu, the block shows on each of its dishes, and "The dish contains" names only that dish's allergens.
5. On the station's paper, the header carries "!! ALLERGY !!" (under "!! URGENT !!" if the round is rush) and,
   right under the dish and before its modifiers, "ALLERGY: GLUTEN" and, if it has it, "CONTAINS: GLUTEN", each on its
   own line, in capitals and between asterisks, so that it stands out without colour. The reprint
   comes out the same.
6. The cook carries on as always: marking ready, recalling and serving do not change,
   and the block stays in view while the dish is on the display. In **Tickets**, the ticket's detail shows it on its
   dish too.
In: from Sales, for each line sent, the customer's allergy and the line's frozen allergens, its product's with its
modifiers' (SALE-F40, SALE-F41, MODIFIER-F12).
Out: the allergy and the matching allergens, frozen on the dish like its modifiers: changing the line or the
catalogue afterwards does not change this ticket (announces: ticket received).
If it fails: if the sheet does not print, the allergy stays on the display and the ticket is reprinted like any
other. Without an allergy marked, the dish comes out as today, with its note as it is. An allergy the
customer mentions after sending does not arrive by itself: the kitchen is told out loud. A ticket made by
hand has no allergy block: it is for what does not go through the till, and its note is still there.
Involved: SALE-F20, SALE-F40, SALE-F41, INVENTORY-F35, KITCHEN-F05, KITCHEN-F06, KITCHEN-F07, KITCHEN-F08, KITCHEN-F09
