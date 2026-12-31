## What it is for and who it is for
<!-- from WORKBOOK.md sha256:e6ed4a05350a -->

Tables is the floor plan of your place and its zones, such as the dining room, the terrace or the bar.
At a glance you see which table is free, occupied or reserved and how long each group has been seated.
You tap a free table to seat a group and an occupied one to open its check, order more or charge it;
pressing and holding it, you move its check to another table, merge it with another one or split it.

### In detail
<!-- from WORKBOOK.md sha256:3aac7d55b653 -->

Tables is the **floor plan of the restaurant or bar**: the zones of the room (dining room, terrace,
bar), the tables of each zone with their capacity, their shape and their spot on the plan, and the
**checks seated at each table**. It says, live, which table is free, occupied, reserved or out of
service, how many guests there are, since when and who serves them, and it knows which Sales check is at
which table.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:d127f563699a -->

- The floor **manager** draws the plan: creates zones and tables, places them by dragging them and
  changes their capacity, their shape or their status.
- The **administrator** and the **owner**, besides, delete tables, zones and checks from the history and
  change the room settings.
- The **employee** (server, cashier) seats people, moves a check to another table, joins or splits
  checks, corrects the guests, takes the table away from a check and closes a table by hand.

### What it does not do
<!-- from WORKBOOK.md sha256:bb862340af76 -->

Tables does not charge (that is Sales: the table takes you to the till with its check), does not take
bookings (that is Reservations: Tables only sets the table aside on the plan) and is not the kitchen
screen.

## Reference adopted
<!-- from WORKBOOK.md sha256:e3bfd128f877 -->

ERPlora does not invent flows: it adopts the ones the market has already proven.

- **Zones, tables placed on a plan, guests per table and occupancy in sight**, with the time a check has
  been open in amber and in red:
  [Square — floor plans](https://squareup.com/help/us/en/article/6427-building-your-floor-plan).
- **Several checks at one table** (split); the lines are shared out by Sales:
  [Lightspeed — splitting a bill](https://resto-support.lightspeedhq.com/hc/en-us/articles/226405708-Splitting-a-bill),
  [Square — split by item](https://squareup.com/help/gb/en/article/8421-new-order-and-pay-capabilities-with-square-for-restaurants).
- **Asking for the guests when seating, transferring and joining checks, taking a table out of service**
  and the list of closed checks with their amount (Toast and Lightspeed).
- **A table with its check open is not freed by hand**: it is charged, moved to another table or the
  check is deleted (Toast, Square, Lightspeed and Odoo).
- **Seating at a reserved table is allowed; going over the capacity warns but does not prevent it.** The
  booking is seated, not the table: tapping a Reserved table picks its booking or a party without one, and
  the booking picked is Seated; seating a booking opens no other check if its table already has its own
  ([SevenRooms](https://squareup.com/help/us/en/article/8270-sevenrooms-and-square-for-restaurants),
  [Square](https://squareup.com/help/us/en/article/6427), OpenTable, TheFork Manager).
- **A reserved table is painted Reserved only close to the time of its booking** (market decision).
  Before that the table stays Available and shows the next booking
  with its time. This is how they do it:

  | Product | How it solves it | Source |
  |---|---|---|
  | Toast Tables | The service floor plan shows on each table the time of its next booking | [support.toasttab.com](https://support.toasttab.com/en/article/Using-Toast-Tables-Waitlist?lang=en_US) |
  | TouchBistro Reservations | The table's status (reserved or occupied) is that of the time slot being looked at, in 15-minute steps | [TouchBistro — list and floor plan](https://cdn.touchbistro.com/help/articles/reservations-ipad-app-using-the-reservation-list-and-floorplan) |
  | Tablein | The table with the next booking beyond the length of a booking carries a "Next" label and stays free | [help.tablein.com](https://help.tablein.com/floor-plan) |
  | TablesReady | The table changes colour when the assigned booking is near and the party has not arrived | [support.tablesready.com](https://support.tablesready.com/article/155-how-to-use-table-management) |
  | Lightspeed K-Series | The booking has statuses (Scheduled, Seated…) and is assigned to a table of the plan | [k-series-support](https://k-series-support.lightspeedhq.com/hc/en-us/articles/37718296880411-Understanding-the-settings-for-reservation-integrations) |
  | Odoo (table booking module) | The plan marks the tables with a booking in the current service window and warns before seating someone else | [ecosire.com](https://ecosire.com/apps/odoo/pos-restaurant-table-reservation) |
  | Square for Restaurants | The table's status follows that of the integrated OpenTable booking | [squareup.com](https://squareup.com/gb/en/point-of-sale/restaurants/features/table-management-system) |
  | Tabit | The table's upcoming bookings can be seen from it | [support-us.tabit.cloud](https://support-us.tabit.cloud/hc/en-us/article_attachments/4408025435794) |

  **Wins:** Reserved from **60 minutes before** the booking's time until its window ends; before that,
  the table stays Available with "Ana · 21:00". **Why not from the moment it is confirmed** (even a
  week ahead): it would block the table the whole service and a party seated at noon would "spend" the
  evening's booking.
- **A deactivated table or zone leaves service** (market decision): it is not painted on the
  service plan and cannot be seated; it stays in "Edit plan", in **Tables** and in **Zones**, like
  [Lightspeed — deactivating a table](https://k-series-support.lightspeedhq.com/hc/articles/1260804656729),
  [Toast — removing a table from the service area](https://support.toasttab.com/article/Creating-Service-Areas-and-Table-Setup-1493049150430)
  and the Active / Inactive status of the floor plans of [Poster](https://knowledge-base.joinposter.com/en/how-to-edit-a-table-layout-or-hide-the-floor-plan)
  and [MultiPOS](https://docs.devdiggers.com/multipos-point-of-sale-for-woocommerce/configuration/tables/).
- **The table whose bill has been printed is marked "Bill requested" until it is charged** (market
  decision): printing the bill for the table changes its colour on the plan, as in
  [Lightspeed K-Series](https://k-series-support.lightspeedhq.com/hc/en-us/articles/360050328494-Understanding-the-Floor-Plan-screen),
  [SumUp POS Pro](https://help.sumup.com/en-GB/pos/articles/75000023480-table-plan-what-is-the-meaning-of-the-colours-associated-to-any-table-)
  and [iMPOS](https://knowledge.impos.com.au/hc/en-us/articles/210213528-Table-and-Meal-Status), and it goes
  back to its colour once charged, as in [Lightspeed L-Series](https://resto-support.lightspeedhq.com/hc/en-us/articles/226306187-Understanding-table-status).
  None of the ones consulted says the mark goes away when lines are added or the bill is printed again.

## Before you start
<!-- from WORKBOOK.md sha256:be04001c0d6c -->

- Tables needs **Sales** (the check of each table is an open check of Sales) and **Customers** (the
  customer of a table and forgetting their name). They are switched on with it and are not switched off
  while Tables is on.
- The times (opening, closing, bookings) are the business's, in its time zone.

Initial setup, step by step:

1. In **Tables → Zones** (or with the "+" of the **Floor plan**) create the zones of the room (TABLE-F01).
2. In **Tables → Floor plan**, in "Edit plan", add the tables of each zone with the "+" (TABLE-F02).
   Until a table is in use, the Home reminds you with "Your tables".
3. Drag them until the plan looks like the room and set the capacity and the shape of each one
   (TABLE-F03, TABLE-F04).
4. In **Tables → Settings** (the administrator only) decide whether the guests are asked when seating
   and after how many minutes an open check turns amber and red (TABLE-F08).
5. In **Floor plan**, "Service", tap a free table and seat it: its check opens in Sales.

## Screens
<!-- from WORKBOOK.md sha256:0389ca436095 -->

The **Tables** menu has five tabs: **Floor plan**, **Zones**, **Tables**, **Sessions** and
**Settings**. **Zones** and **Tables** show only to whoever can change them, and **Settings**, to whoever
can change it; the buttons the profile cannot use do not show.

### Floor plan
<!-- from WORKBOOK.md sha256:8f435ea16ee7 -->
Here you see at a glance how the room is doing: each table in its place, with its colour and, when it is
occupied, how long the party has been seated. In **Service** you tap a free table to seat a party and an
occupied one to open its check, order more or charge it; pressing and holding a table, you move the check
to another table, merge it with another one or split it. In **Edit plan** you drag the tables into place
and add zones and tables.

The colour of each table says how it is:

- **Green**, Available: it is free and can be seated.
- **Filled with the main colour** (blue by default), Occupied: a party is seated with its check open, or an order
  from its QR waits to be accepted (Online orders).
- **Yellow**, Reserved: its booking starts within an hour or has already started.
- **Grey stripes**, Blocked: it is out of service and cannot be seated.

#### Details
<!-- from WORKBOOK.md sha256:7b57300462a4 -->
Menu **Tables → Floor plan**. At the top are the strip of zones (it slides sideways on the phone and
fades at an edge with more zones behind it), the **Service / Edit plan** switch (only for whoever can draw
the plan) and, in "Edit plan", a "+" ("Add zone or table") and a pencil ("Edit zone"). Each tab has a dot
in its zone's colour and the number of occupied tables over those in service ("7/12"). Below, a card
summarises the chosen zone: available, occupied, reserved tables and guests.

On tablet and desktop, "Service" frames the zone's tables, from the first to the last even when they are far
from the corner of the plan, and adjusts their place and size by itself to show them all without scrolling,
with the tablet in landscape and in portrait. If, with the label under each table, they do not fit at a size
that can be read (a zone of many rows on a landscape tablet), the tables turn compact: without the label
under them, with their number and, while it can be read at the plan's size, the line inside; colour, seats and the
time arc still say their status, and their window says the rest when tapped. A table is never painted
smaller than a finger. "Edit plan" shows the plan from its corner, so a table can be placed anywhere, and
always with the labels at a size that can be read. If it still does not fit, the plan scrolls within its frame, sideways and up and down, with a fade at every edge that has tables behind it; the background can be dragged with the mouse
and, with the plan selected, the keyboard's arrows scroll it. There are no zoom buttons. The grid only
shows in "Edit plan". On a narrow screen (a phone, or a tablet with the assistant's panel open), "Service"
shows the tables as two-column cards, each with the drawing of the table and its seats, the number, the
status and the time; "Edit plan" is still the plan.

Each table has its shape (round, square or rectangular) and seats according to its capacity; the filled
seats are the seated guests. At most twelve seats are drawn: with a bigger capacity, the filled ones are
shared out in proportion, and the exact figure is always written. Inside the table are its number in large
type and one fact: the time it has been occupied ("1:08"), the time on a reserved one or the status on the
others. Below, the status written with its icon, the guests ("3/4 pax") or the capacity, and the booking's
name, with its time if it is not already inside ("Ana · 9:00 PM"; "Deleted customer" if that customer's data
were erased). An occupied table says only the time of its next booking; whose it is and who serves the table
are seen in its window.

The colour of each table says its status:

- **Green**, Available: soft green background and green border. It is free and can be seated.
- **Filled with colour**, Occupied: the whole table in the main colour of the "Theme palette" (blue with
  the ERPlora palette). A party is seated with its check open, or an order from the table's QR waits to be accepted
  (ONLINE_ORDER-F05), also if the table was Reserved: no check is opened and the booking is not touched, and once the
  order no longer waits the table is back to its status. Tapping such a table, with no check, seats its party as a
  free one does.
- **Yellow**, Reserved: soft yellow background and dashed yellow border. Its booking starts within an hour
  or has already started.
- **Grey stripes**, Blocked: it is out of service and cannot be seated until it is unblocked.

On an occupied table, the time also has an arc that moves forward. Past the minutes of "Amber warning
(minutes)" in Settings, the time and the arc turn amber, and past those of "Red warning (minutes)", red;
the table does not change colour. Status and zone changes are animated gently, unless the device asks for less motion. While
it loads, the outline of the plan shows. The plan **is live**: it changes by itself when somebody seats,
charges, moves or edits a table. It has two modes:

- **Service** (at first): nothing is dragged. Tapping an occupied table opens its check in **Sales →
  Sell**, ready to add dishes or charge it; with two checks at the table, which one is chosen first
  ("Check 1", "Check 2"). Tapping a free, reserved or blocked table, or pressing and holding any table (on
  a computer, right click), opens its **Table N** window. Below, the hint "Tap a table to seat it or open
  its check · press and hold it (or right-click it) for transfer, merge and more.".
  - free or reserved: the guests question ("Guests at table N · 4 pax", "−" and "+", shortcuts from 1
    to 8 that seat in one tap, the warning "Above the table capacity (4)" and "Seat N"), and the
    optional customer ("Assign customer"). With the guests setting off, "Seat" seats with the capacity
    (or the booking's guests).
  - occupied: its next booking, if it has one, guests, since when, who serves, the check's customer (assign or remove) and the actions
    **Transfer**, **Merge**, **Split check**, **Guests**, **Remove table** and **Close table**. With two
    checks at the table, which one is chosen first ("Check 1", "Check 2").
  - blocked: "Table out of service: it cannot be seated until it is unblocked.".
  - Transfer and Merge put the plan in destination mode: "Transfer N to…" / "Pick a free table" (or
    "Merge N with…" / "Pick an occupied table") and "Cancel"; only the tables that are valid can be
    tapped.
- **Edit plan**: each table is dragged to its spot (also with the keyboard: each arrow moves it a little
  and, with Shift, four times as much) and it is saved when it is dropped. Tapping a table opens
  **Edit table** (Number, Capacity, Width, Height, Name (optional), Shape, Status (Available or
  Blocked), Zone, Active; footer with "Delete" and "Save");
  the "+" opens **Add** (Zone field and "Add zone"; "Table number" field, which if left empty is
  "Auto-numbered", and "Add table"); the pencil opens **Edit zone** (Name, Description (optional);
  "Delete zone" and "Save"). Below, the help "Drag to position · tap a table to edit or delete it.
  Changes are saved instantly.". In "Edit plan" the deactivated tables and zones are also seen, in grey.

The windows cover the whole screen on the phone and are centred on tablet and computer.

### Zones
<!-- from WORKBOOK.md sha256:5d9ec3af9e94 -->
Here you create and order the zones of your place, such as the dining room, the terrace or the bar,
each with its colour. The zones are the tabs at the top of the **Floor plan**, and here you see how many
tables each one has and how many are free right now. With the "+" you add a zone and, from its row, you
change its name, its colour or its order.

#### Details
<!-- from WORKBOOK.md sha256:dd4a8616b43e -->
Menu **Tables → Zones**. Table: Name (with its colour), Tables, Free ("free / total"), Order, Status
(Active, Inactive); search box "Search zone…", column filters behind the funnel; on a narrow screen, the same
table, with Free and Status before Tables and Order, and what does not fit when the row is opened with its arrow.
The "+" (only for whoever can create zones) opens the panel with Name, Description, Colour (Blue, Cyan,
Purple, Green, Amber, Red, Grey), Order and "Add zone"; per row "Edit" (the same panel with the
"Active" switch and "Save changes") and "Delete" (the administrator only), which asks for confirmation
in "Delete zone?" and leaves "Delete zone" off if the zone has tables.
A zone opens in a window over the list, with its own address: on a reload or when its link is opened, also in
another tab, it comes back open, and on a phone it takes the whole screen. At the top, beside close, **Copy link**
(the icon alone) copies that address and says "Link copied". The browser's or the phone's Back closes it and leaves
the list as it was. On the **Floor plan** the same window has no address of its own.

### Tables
<!-- from WORKBOOK.md sha256:b5ef031709da -->
Here you have all the tables of your place in a list, with their number, zone, capacity and status. It
is for finding a table, adding new tables with the "+" or changing their details with **Edit** without
going through the plan. A new table appears in the first free spot of its zone; to move it into place,
use **Edit plan** on the **Floor plan**.

#### Details
<!-- from WORKBOOK.md sha256:d1825228814f -->
Menu **Tables → Tables**. Table in natural order (2 before 10): Number ("Table 2"), Name, Zone, Capacity,
Status (Available, Occupied, Reserved, Blocked or Inactive, the table with "Active" switched off or the one in a zone
switched off, which does not show on the service plan); search box "Search table…" (number and name; "Table 3", as the list shows it, finds the same as "3"), column filters behind the funnel (zone, status, shape,
capacity); on a narrow screen, the same table, with Status and Capacity before Zone and Name, and what does not
fit when the row is opened with its arrow. The "+" opens the panel with Number, Capacity, Width, Height, Zone and
"Add table". Per row, "Edit" (Number, Name, Capacity, Width, Height, Shape, Zone, Status and Active) and
"Delete" (the administrator only, with confirmation).
A table opens in a window over the list, with its own address: on a reload or when its link is opened, also in
another tab, it comes back open, and on a phone it takes the whole screen. At the top, beside close, **Copy link**
(the icon alone) copies that address and says "Link copied". The browser's or the phone's Back closes it and leaves
the list as it was. On the **Floor plan** the same window has no address of its own.

### Sessions
<!-- from WORKBOOK.md sha256:e4c2086d4faa -->
Here you see the checks of the room, the open ones and those already closed, with their table, who
serves, the guests and how long they have been running. From each row you look at the **Details** of a
check, close one that was left open or, with **Seat again**, take a check that was left without a table
to a free one.

#### Details
<!-- from WORKBOOK.md sha256:2e25b0b78784 -->
Menu **Tables → Sessions**: the checks of the room. Tabs "Open", "Closed" and "All". Table: Table ("Table 4";
"No table (parked)" if it has none), Charged and Closed (they do not show in Open), Zone, Server, Guests,
Opened, Time, Status (Open, Closed, Transferred, Merged, Parked); the time of an open check turns amber
and red according to the Settings. On a narrow screen it is the same table: the table and its actions stay, and of
the rest what was charged, the closing and the time stay longest; on the phone, the table and its time, and what does
not fit shows when the row is opened with its arrow, each datum with the name of its column. Search box "Search table…", with
the number alone ("4") or as the list shows it ("Table 4"), filters behind the funnel by zone, server
and status. Per row "Details" (window with zone, server, status, guests, opening, closing, time, charged
and notes), on the open ones "Close session" (with confirmation), on the parked ones "Seat again" (pick
the free table) and, on the finished ones, "Delete" (the administrator only). The times are in the
business's time. What was charged goes in the currency it was charged in: the business's (its country's,
with its decimals), never in euros if the business charges in another.

### Settings
<!-- from WORKBOOK.md sha256:15dd86ab2ad3 -->
Here you decide how the room works: whether the guests are asked for when a table is seated, and after
how many minutes the time of an occupied table turns amber and then red. If they are not asked for, "Seat",
in the table's window, seats it with its capacity. Change what you need and tap **Save**: it applies to the whole
business, on every device.

#### Details
<!-- from WORKBOOK.md sha256:c3a114219ff0 -->
Menu **Tables → Settings**: "Ask for the guests when seating a table", "Amber warning (minutes)" and
"Red warning (minutes)", and "Save". Only whoever can change them sees it (by default, the owner and the
administrator).

## States of each screen
<!-- from WORKBOOK.md sha256:69d5c27def83 -->

| Screen | Loading | Empty | Error |
|---|---|---|---|
| Floor plan | Floor-plan skeleton | No zones: "Create a zone to start placing tables."; zone without tables: "No tables in this zone. Tap “Add table”." | On loading: notice with "Retry"; on saving, inside the open window (or above the plan if there is none) |
| Zones | The table loading | "No zones. Tap «+» to create the first one (Dining room, Terrace, Bar…)." | The table's, with "Retry"; the saving one, inside the panel |
| Tables | The table loading | "No tables." | The table's, with "Retry"; the saving one, inside the panel |
| Sessions | The table loading | "No sessions. Seat a party from the floor plan and it will show up here." | The table's, with "Retry"; the closing one, in its confirmation |
| Settings | "Loading…" | — | Per field (422) and above the form |

In all of them: "Reconnecting…" while the live connection is recovered (what is drawn stays), "This app
is not available in this business" (BASE-F26) and "You do not have permission".

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:8bbcfe6718c8 -->

In this app's create and edit windows, the phone's Back button asks "Discard changes?" when something typed
or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window without saving.
With the window as it opened, Back closes it without asking (BASE-F05).

## Flows
<!-- from WORKBOOK.md sha256:28719eab6e16 -->

| ID | Flow | Status |
|---|---|---|
| TABLE-F01 | Create and order the zones of the room | done |
| TABLE-F02 | Add tables | done |
| TABLE-F03 | Place the tables on the plan | done |
| TABLE-F04 | Edit or delete a table | done |
| TABLE-F05 | Take a table out of service (block it) and bring it back | done |
| TABLE-F06 | Rename or delete a zone | done |
| TABLE-F07 | Create many tables at once | done |
| TABLE-F08 | Set up the room: guests when seating and time warnings | done |
| TABLE-F09 | See how the room is | done |
| TABLE-F10 | Seat a party at a free or reserved table | done |
| TABLE-F11 | Go back to an occupied table to order more or charge it | done |
| TABLE-F12 | Take a check that is already open to a table | done |
| TABLE-F13 | Take the table away from a check (park it) | done |
| TABLE-F14 | Correct the guests of an occupied table | done |
| TABLE-F15 | Move the check to another table (transfer) | done |
| TABLE-F16 | Join the checks of two occupied tables (merge) | done |
| TABLE-F17 | Split the check of a table | done |
| TABLE-F18 | Free the table when the whole check is charged | done |
| TABLE-F19 | Void a charge of a table | done |
| TABLE-F20 | Delete the open check of a table in Sales | done |
| TABLE-F21 | Close a table by hand | done |
| TABLE-F22 | Look up the checks of the room (open and closed) | done |
| TABLE-F23 | Delete a closed check from the history | done |
| TABLE-F24 | Seat a parked check again | done |
| TABLE-F25 | Hold the table of a confirmed booking | done |
| TABLE-F26 | Move or release the hold when the booking changes | done |
| TABLE-F27 | Release the table when the booking is cancelled or a no-show | done |
| TABLE-F28 | Seat the party of a booking | done |
| TABLE-F29 | Expire the holds that are due | done |
| TABLE-F30 | Hold or release a table by hand | done |
| TABLE-F31 | Forget the name of a customer whose data are erased (GDPR) | done |
| TABLE-F32 | Put or remove the customer of a table | done |
| TABLE-F33 | See how much each table has run up | done |
| TABLE-F34 | See which tables have asked for the bill | done |
| TABLE-F35 | Follow the card that stays when two customer cards are merged | done |

### TABLE-F01 Create and order the zones of the room
<!-- from WORKBOOK.md sha256:a07699949493 -->
Status: done
Actor: manager, administrator, assistant
Screen: Zones; assistant
Steps:
1. In **Tables → Zones** tap "+".
2. Type the Name (Dining room, Terrace, Bar…), choose the Colour and the Order (the next one comes filled in).
3. Tap "Add zone".
4. The zone shows in the list with 0 tables and, in that order, as a tab of the **Floor plan**. It is
   also created from the "+" of the plan in "Edit plan" (Zone field and "Add zone"): it goes last and
   stays chosen.
5. With the assistant: "I want another zone, Bar, for people eating at the counter, and it should come
   first". The card carries only what was asked for, the name and the order ("Create in Tables: Bar · Order: 0"):
   what the zone is for is not kept as its description. The description goes in only if it is asked for
   ("with the description…").
In: the name, the description, the colour and the order.
Out: the zone (announces: `table.zone.created`).
If it fails: without a name, the button marks the field and creates nothing. A name another zone already has: "There is
already a zone with that name.". The reason of a field shows under it and goes away as soon as that field
is corrected. An employee does not see the "+"; if they ask for it through the API, it is refused for lack
of permission.
Involved: TABLE-F06, TABLE-F09

### TABLE-F02 Add tables
<!-- from WORKBOOK.md sha256:37e2d3daa56e -->
Status: done
Actor: manager, administrator, assistant
Screen: Home, Floor plan (Edit plan), Tables; assistant
Steps:
1. On the **Home**, while no table is in use, "Finish setting up your business" brings "Your tables"
   ("Add the tables of your dining room: without them there is no order per table, no split and no
   transfer."), "Recommended", to whoever may create tables. "Set up" leads to **Tables → Tables**
   (step 6).
2. In **Floor plan → Edit plan**, choose the zone and tap "+".
3. In "Table number" type the number or name (S1, Terrace A) or leave it empty: "Auto-numbered", with
   the first free number of that zone.
4. Tap "Add table" (with no zone, the window says to add one first).
5. The table appears in the zone, in the first free spot, square, for 4 and Available.
6. Another way: in **Tables → Tables**, "+" with Number, Capacity, Width and Height (empty, "Standard":
   the usual table, 72 × 72) and Zone and "Add table"; it is also born in the first free spot of its
   zone, at the size it has.
7. With the assistant: "add table 15 to the terrace". Without its number, it is auto-numbered and the card
   says that it is a table: "Create in Tables: New table · Zone: Terrace".
In: number (or none), and in the list also capacity, width, height and zone.
Out: the table (announces: `table.table.created`). With a table in use, "Choose table" of the till stops
saying "There are no tables yet. Set them up in Tables → Floor plan." (`table.floor.status`), and "Your
tables" is "Done" on the Home without a reload. An occupied or blocked table still counts; if they are
all switched off or deleted (TABLE-F04), the step goes back to pending by itself. A zone without tables
does not tick it.
If it fails: a number repeated in the zone (regardless of case and spaces), wherever it is added from:
"There is already a table with that number in this zone.". A zone deleted in the meantime: "That zone
does not exist in this business.". In the **Tables** window and on the plan's "+", the reason of a field shows under it and
goes away as soon as that field is corrected.
If the server's answer does not arrive (the connection is cut), wherever it is added from: "We couldn’t confirm whether the
table was added. Adding it again won’t create it twice."; when "Add table" is pressed again, if the table had already been
added, that one stays and no other is created with the next number.
Involved: TABLE-F03, TABLE-F04, TABLE-F07, BASE-F01

### TABLE-F03 Place the tables on the plan
<!-- from WORKBOOK.md sha256:6586c9fa1d07 -->
Status: done
Actor: manager, administrator
Screen: Floor plan (Edit plan)
Steps:
1. In **Floor plan → Edit plan**, choose the zone.
2. Drag each table to its spot (only the table catches the gesture; sliding over the empty plan scrolls
   it). With the keyboard: tab to the table and move it with the arrows, in short steps; with Shift, in
   steps four times as long.
3. When it is dropped it is saved at once. The table does not leave the edge of the plan.
4. On reloading, each table is still where it was left.
In: the new position.
Out: the table's position (announces: `table.table.updated`).
If it fails: "Could not save the position" above the plan; the table goes back to its saved spot.
Involved: TABLE-F02, TABLE-F09

### TABLE-F04 Edit or delete a table
<!-- from WORKBOOK.md sha256:13dd57996605 -->
Status: done
Actor: manager, administrator
Screen: Floor plan (Edit plan), Tables
Steps:
1. In **Edit plan**, tap the table (or in **Tables**, "Edit" in its row): "Edit table" opens. Opened from
   **Tables**, that window has its own address: with **Copy link** it goes to someone else, who opens it as it is,
   and Back closes it.
2. Change Number, Capacity, Width and Height (the size of its box on the plan, from 24 to 10000; the
   usual table is 72 × 72: a long one for eight, 160 × 72), Name (optional), Shape (Square, Round,
   Rectangular), Status (Available or Blocked), Zone or Active.
3. Tap "Save": the window closes and the plan changes by itself (if it changed zone, it appears in the
   other tab in the same spot; with another size, it is painted in its spot with its new box). With "Active"
   switched off, the table leaves the service plan, shows in grey with "Inactive" in "Edit plan" and in **Tables**
   its Status is "Inactive"; if it had an open check, it stays Occupied until it is charged.
4. To remove it, tap "Delete" (the administrator only) and confirm it: it disappears from the plan and
   from the list; its history of checks is kept.
In: the chosen table.
Out: the changed table (announces: `table.table.updated`) or the deleted one (announces:
`table.table.deleted`).
If it fails: inside the window: "The table number is required", "There is already a table with that
number in this zone.", "That table does not exist in this business.", a width or a height outside 24
to 10000 ("Ensure this value is greater than or equal to 24.", "Ensure this value is less than or equal
to 10000.") or with decimals ("Enter a whole number."), and then nothing is saved; each reason under its
field until that field is corrected; deleting a table with an open check: "That table has an open
check. Close it or move it before deleting the table.". The link of a table that no longer exists says "That table
does not exist in this business." and leaves the list; to whoever cannot change the tables, its address says
"No access".
Involved: TABLE-F02, TABLE-F05, TABLE-F21

### TABLE-F05 Take a table out of service (block it) and bring it back
<!-- from WORKBOOK.md sha256:f85c9af93206 -->
Status: done
Actor: manager, administrator
Screen: Floor plan (Edit plan), Tables
Steps:
1. Open "Edit table" and in "Status" choose "Blocked"; tap "Save".
2. The table shows Blocked (grey) on the plan and cannot be seated: "Table out of service: it cannot be
   seated until it is unblocked.".
3. To bring it back, set "Available" and save.
4. Blocking an occupied table does not touch its check: it stays Occupied until it is charged and then
   it stays Blocked. A Blocked table does not show Reserved even if it has a booking.
In: the chosen table.
Out: the table's status (announces: `table.table.updated`).
If it fails: the same notices as when editing a table. Seating at a blocked table, also from the
assistant or the API, is refused with the same out-of-service notice.
Involved: TABLE-F04, TABLE-F10, TABLE-F25

### TABLE-F06 Rename or delete a zone
<!-- from WORKBOOK.md sha256:94c99b7adb2a -->
Status: done
Actor: manager, administrator
Screen: Zones, Floor plan (Edit plan)
Steps:
1. In **Tables → Zones**, "Edit": change Name, Description, Colour, Order or "Active" and tap "Save
   changes". On the plan, the pencil ("Edit zone") changes Name and Description. Opened from **Zones**, that window
   has its own address: with **Copy link** it goes to someone else, who opens it as it is, and Back closes it.
2. To delete it (the administrator only): "Delete" opens "Delete zone?". Without tables it says "The
   zone leaves the plan and the lists."; with tables, "N tables in this zone. A zone with tables cannot
   be deleted: move or delete its tables first." (with just one, "1 table in this zone. … move or delete
   it first.") and "Delete zone" comes out off.
3. Without tables, "Delete zone" removes it from the list and from the plan.
In: the chosen zone.
Out: the changed zone (announces: `table.zone.updated`) or the deleted one (announces:
`table.zone.deleted`).
If it fails: "That zone still has tables. Move them to another zone or delete them first." or "That zone
does not exist in this business.", also from the link of a zone that no longer exists, which leaves the list;
to whoever cannot change the zones, its address says "No access". The reason of a field shows
under it until that field is corrected.
Involved: TABLE-F01, TABLE-F04

### TABLE-F07 Create many tables at once
<!-- from WORKBOOK.md sha256:8b479557afbd -->
Status: done
Actor: manager, assistant
Screen: assistant and API
Steps:
1. Ask the assistant "create 12 tables on the Terrace, from T1 to T12, for 4".
2. They are created at once (from 1 to 100), numbered with the prefix and the starting number that are
   said (1 if not), with the capacity (4) and the shape (square) that are said, in the first free spots
   of the zone.
In: zone (by id or by name), how many, prefix, starting number, capacity and shape.
Out: the tables (announces: `table.table.created`).
If it fails: if the zone does not exist, none is created. If any number already exists in the zone,
none is created and it says which ones.
Involved: TABLE-F02

### TABLE-F08 Set up the room: guests when seating and time warnings
<!-- from WORKBOOK.md sha256:4a98af968fae -->
Status: done
Actor: administrator
Screen: Settings
Steps:
1. In **Tables → Settings**, tick or untick "Ask for the guests when seating a table".
2. Set "Amber warning (minutes)" and "Red warning (minutes)" (from 1 to 600; the red one cannot be lower
   than the amber one).
3. Tap "Save".
   What is changed while it is saving is not lost: it stays on screen, still to save.
4. Unticked, a free table's window does not ask for the guests: "Seat" seats it with its capacity (with
   the booking's guests if it is Reserved). In **Sessions**, the time of an open check turns amber and red from those minutes. Until
   they are saved, the factory ones apply: the guests are asked and the warnings come at 60 and at 90
   minutes.
In: the three values.
Out: the room settings (announces: `table.settings.updated`).
If it fails: a value out of range shows in its field; a red that comes before the amber, "The red warning
cannot come before the amber one.", under "Red warning (minutes)", which goes when either warning is
corrected. A field's reason shows once, next to
the field: the notice above "Save" does not repeat it. The notice goes as soon as something is changed
and a field's reason as soon as that field is corrected; both come back if saving again is refused. A
notice that belongs to no field goes with the first change.
Involved: TABLE-F10, TABLE-F22

### TABLE-F09 See how the room is
<!-- from WORKBOOK.md sha256:c0faa534c51d -->
Status: done
Actor: manager, employee
Screen: Floor plan
Steps:
1. Open **Tables → Floor plan** and choose the zone: its content shows at once, without waiting to load.
   The tab says how many tables are occupied and the card summarises available, occupied, reserved tables
   and guests.
2. On tablet and desktop the plan frames the zone's tables, from the first to the last, and fits them to
   the space without scrolling, also with the tablet in landscape: if they do not fit with the label under
   each one, the tables turn compact, with their number and without the label. Only a zone that still does
   not fit without painting a table smaller than a finger scrolls. On a narrow screen (a phone, or a tablet
   with the assistant's panel open), "Service" shows them in two-column cards. Each table says its status
   with shape, seats and colour and, while it fits at a size that can be read, in writing with an icon:
   Available, Occupied, Reserved or Blocked. The number and the status read at the same size on every table,
   also on a wide, a tall or a large one, and always inside their own: they only shrink where they do not fit.
3. An occupied table shows the time ("0:35") and guests ("3/4 pax"); a compact one, the time arc and, if it
   fits, the time. The time moves forward by itself and past the warnings in Settings only the time and its
   arc change colour. A table with a booking today, or in the first hour after midnight, says
   its name and time; an occupied one only the time, and whose it is is seen in its window. Who serves it is seen in its window: whoever serves its check in Sales (the till's
   "Served by" chip) or, if nobody changed it, whoever seated it, by their name or, if they have
   none, by what goes before the @ of their e-mail, never the whole e-mail.
4. The plan changes by itself when somebody seats, transfers, joins, splits, charges or voids, and when an order
   from a table's QR arrives or is decided: there is no need to leave and come back, and the window you have open (split, guests, close, "Edit table") stays at
   the step you were at, with whatever you typed. And with the clock: a table turns Reserved an hour before
   its booking and goes back to Available when the booking ends, without anybody touching anything.
In: the tables, their open checks, their holds, the status of their checks in Sales and, with Online orders on, the
tables with an order from their QR that waits.
Out: nothing.
If it fails: a failure on loading shows with "Retry".
Involved: TABLE-F10, TABLE-F25, TABLE-F29, TABLE-F33, TABLE-F34, SALE-F16, SALE-F19, BASE-F119, ONLINE_ORDER-F05

### TABLE-F10 Seat a party at a free or reserved table
<!-- from WORKBOOK.md sha256:cd453476fc57 -->
Status: done
Actor: employee, manager, assistant
Screen: Floor plan (Service); assistant
Steps:
1. In **Floor plan → Service**, tap an Available or Reserved table (or one Occupied only by an order from its QR that
   waits, with no check); on one Reserved by a booking, whose party it is comes first.
   "Guests at table N" is asked, with the capacity (or the booking's guests) already set.
2. Tap a shortcut from 1 to 8 (it seats in one tap) or adjust with "−" and "+" and tap "Seat N". More
   than the capacity warns "Above the table capacity (4)" and lets you seat. With the guests setting
   off, "Seat" seats with the capacity.
3. If you want, before seating "Assign customer" puts the card on the check. If the party is a booking's
   and you pick none, the check carries the booking's customer.
4. The table turns Occupied and its open check is born in Sales with the title "Table N" (**Open
   checks** of the till sees it). If another zone has a table with that number, the title says its zone too, "Table 3
   (Terrace)", and so do Kitchen, the paper ticket, Open checks and the customer's bill. Whoever seats is the server of the check: their name (the one in My profile,
   else the one of their linked Staff record, else their account's) or, if they have none, what goes before the @ of
   their e-mail, never the whole e-mail.
5. With the assistant: "seat 3 at table 4" (with its zone if the number repeats).
In: the table and the guests; if the party is a booking's, its guests and its customer.
Out: the table check opened with its guests, the time and the server (announces:
`table.session.opened`); its check in Sales (announces: `sale.order.opened`), with its customer if there
is one (announces: `customer.order.linked`); the holds that already painted the table Reserved, spent
according to whose party it is (TABLE-F28).
If it fails: the table is not seated and the notice says why, in the same words on the floor plan, in the
assistant and in the API. If it is already occupied, "Occupied: another check is at this table.": **two
servers who seat the same table at the same time leave a single check** and the second one gets that
notice. If it is blocked, "Table out of service: it cannot be seated until it is unblocked.". If it is
turned off, or its zone is, "That table is no longer in use: it is turned off, or its zone is.". A
deleted table, "That table does not exist in this business.". Seating is done on the floor, with the party in front: an automation
cannot do it.
Involved: TABLE-F08, TABLE-F28, TABLE-F32, SALE-F19, FLOW-F12, BASE-F119

### TABLE-F11 Go back to an occupied table to order more or charge it
<!-- from WORKBOOK.md sha256:04341937c350 -->
Status: done
Actor: employee, manager
Screen: Floor plan (Service)
Steps:
1. In **Floor plan → Service**, tap an Occupied table: its check opens in **Sales → Sell**, with no window
   on the way, also with another table's check on the till, which stays on its table; there rounds are
   added and it is charged.
2. With two checks at the table (split), the check is chosen first ("Check 1", "Check 2") and that one
   opens.
3. The table's details (guests, since when, server and customer) and its actions (transfer, merge, split,
   correct the guests, remove the table and close it) are in its window, which opens by pressing and
   holding the table (on a computer, with a right click).
In: the tapped table and its open check.
Out: nothing in Tables.
If it fails: if the check was already charged or voided from somewhere else, Sales warns on arrival
"That check is not open any more: it was charged, voided or does not exist.", and the till carries on as it was.
Involved: TABLE-F13, TABLE-F14, TABLE-F15, TABLE-F16, TABLE-F17, TABLE-F18, TABLE-F21, TABLE-F32,
SALE-F19

### TABLE-F12 Take a check that is already open to a table
<!-- from WORKBOOK.md sha256:b900280395e4 -->
Status: done
Actor: employee, manager, assistant
Screen: Sales → Sell ("Choose table", SALE-F19); assistant
Steps:
1. In **Sales → Sell**, with a check on screen (a bar one, with its rounds), tap the table button in the
   check's header ("Assign table"; only with Tables active and permission to seat): "Choose table"
   opens, with a search box and the tables in service in the colour of their status, their seats and,
   if they have it, the booking the plan shows ("Marta · 21:00").
2. Tap an Available or Reserved table: the check becomes that table's, with everything it had, and
   takes the table's title, "Table 4". At a table its bookings paint Reserved, whose party it is comes first, as on
   the floor plan: one of those bookings, which turns Seated with the check, or "No reservation". The
   guests are not asked: the picked booking's and, if there is none, the table's seats. Without a check
   yet, Tables opens one with the table's title and the till puts it on screen (TABLE-F10).
3. The check's header shows its table ("Table 4"), followed live. In the same window, "Remove from
   table" parks it (TABLE-F13), and a parked check is seated again by tapping another table
   (TABLE-F24).
4. With the assistant: "put Ana's check at table 4". If that check was parked, it is seated again at
   the table as with "Seat again", with its guests, its server and its opening time.
In: the check (open) and the table.
Out: the table check opened and linked to that check (announces: `table.session.opened`), or the parked
one seated again (announces: `table.session.restored`).
If it fails: those of TABLE-F10, inside the window and with these words; a check already charged or
voided: "That check is no longer open in Sales."; a check that is already at another table: "That check
is already at table N."; a parked check someone tries to link to a table that already has its table
check: "That check is parked: seat it again at a free table.". The Occupied and Blocked tables cannot be
tapped. Taking a check to a table
is done with the party in front: an automation cannot do it.
Involved: TABLE-F10, TABLE-F13, TABLE-F24, SALE-F19, FLOW-F12

### TABLE-F13 Take the table away from a check (park it)
<!-- from WORKBOOK.md sha256:78a94e40c9f2 -->
Status: done
Actor: employee, manager
Screen: Floor plan (Service); also in Sales → Sell, "Choose table" → "Remove from table" (SALE-F19)
Steps:
1. On the plan, press and hold the occupied table and, in its window, tap "Remove table".
2. The table stays Available for others; the table check turns "Parked", without a table, keeping
   guests, server and time; the check stays open in Sales (**Open checks**) and loses the title the table
   gave it ("Table 5", with its zone if it had it), and so do its tickets under way. A title a person wrote
   ("Ana — terrace") stays.
3. To carry on with it at a table, **Sessions → Seat again**.
In: the table check.
Out: the parked check (announces: `table.session.parked`) and the table free if it has no other check
left. If Sales then charges it whole or voids it, the table check stays "Closed" (without a table).
If it fails: "That check is not open: it does not exist in this business, or it has already been
closed, transferred, merged or parked.". If the check carries the table's title, whoever cannot build checks in
Sales cannot take its table away either. It is done with the party in front: an automation cannot do it.
Involved: TABLE-F24, SALE-F19, KITCHEN-F05, FLOW-F12

### TABLE-F14 Correct the guests of an occupied table
<!-- from WORKBOOK.md sha256:169423a1ddf0 -->
Status: done
Actor: employee, manager, assistant
Screen: Floor plan (Service); assistant
Steps:
1. On the plan, press and hold the occupied table and, in its window, tap "Guests".
2. The question comes with the current guests; change them with a shortcut or with "−" / "+" and "Save".
3. The table shows the new guests. On a split table the chosen check is corrected.
4. With the assistant: "one more joined table 4, make it five"; on a split table, say which of its checks.
In: the open check of the table.
Out: the check's guests (announces: `table.session.updated`).
If it fails: a check already closed, transferred, merged or parked is not corrected: the same notice
shows as when removing the table ("That check is not open…"). There is always at least 1 guest.
Involved: TABLE-F10, TABLE-F13, TABLE-F16, TABLE-F17

### TABLE-F15 Move the check to another table (transfer)
<!-- from WORKBOOK.md sha256:117c370b2412 -->
Status: done
Actor: employee, manager, assistant
Screen: Floor plan (Service); assistant
Steps:
1. On the plan, press and hold the occupied table and, in its window, tap "Transfer".
2. The plan says "Transfer N to…" and "Pick a free table": only the Available and Reserved ones can be
   tapped. "Cancel" undoes it.
3. Tap the destination table. At one its bookings paint Reserved, "Whose party is it?" is asked first, as when
   seating: one of those bookings or "No reservation".
4. The check is the same one, now at the destination table, with its guests, its server, its notes, its
   arrival time and its new title in Sales ("Table M", with its zone if the number repeats); the
   origin one stays free if it has no other check left, and the destination one, Occupied. The booking picked
   turns Seated with the check; the others keep waiting for their table.
5. With the assistant: "move table 4 to 6"; at a Reserved one it asks whose party it is too.
In: the origin check, the destination table and, if it is Reserved, whose party it is.
Out: the origin check "Transferred" and a new table check at the destination with the same Sales check
(announces: `table.session.transferred`).
If it fails: if the destination is occupied, blocked or turned off, the same notice as when seating a
party at it; "That check is not open…" if someone else already moved it.
Involved: TABLE-F28, SALE-F25, KITCHEN-F05

### TABLE-F16 Join the checks of two occupied tables (merge)
<!-- from WORKBOOK.md sha256:095bd7d99cb1 -->
Status: done
Actor: employee, manager
Screen: Floor plan (Service)
Steps:
1. On the plan, press and hold the table that is going to be joined and, in its window, tap "Merge".
2. The plan says "Merge N with…" and "Pick an occupied table": only the Occupied ones can be tapped (the
   table itself only if it has another check: that is how a split is undone).
3. Tap the table that stays.
4. The origin table stays free if it has no other check left and its table check, "Merged". In Sales,
   the uncharged lines of the origin check go to the one of the table that stays and the empty one is
   voided, **in the same operation**: either everything is joined, or nothing is. The check that stays
   adds up what both owed, with each one's discount. What the origin check
   had already charged stays in its "Charged". The till that had the origin check on screen (on this
   device or another) moves to the check of the table that stays and says "That check was joined with
   another one: the screen shows the joined check.".
5. The guests of the origin check are added to those of the one that stays: a table of 3 joined with
   one of 2 ends up "Occupied · 5/4 pax", and the zone keeps the same guests. If that is not right,
   they are corrected with "Guests".
In: the two checks.
Out: a single open check at the table that stays, with the guests of both (announces:
`table.session.merged` and `sale.order.merged`).
If it fails: "That table has no other open check to merge with." if the destination is free or is the
same table without another check.
Involved: TABLE-F14, TABLE-F17, SALE-F24, KITCHEN-F05

### TABLE-F17 Split the check of a table
<!-- from WORKBOOK.md sha256:b660ca0e7b78 -->
Status: done
Actor: employee, manager, assistant
Screen: Floor plan (Service); assistant
Steps:
1. On the plan, press and hold the occupied table and, in its window, tap "Split check".
2. Mark the lines that go to the new check (those of its check in Sales, each with its amount in the
   business's currency) and tap "Split". With nothing marked, the new one is born empty.
3. Tables opens a second check at the same table (1 guest), with the same discount, and Sales
   moves the marked lines to it, in the same operation. Charging one closes only that one: the table stays Occupied with the other. It
   can be split even if the table is blocked or deactivated: nobody new is seated.
4. With the assistant: "split table 4's check, they're paying separately" (naming no lines, the new one
   is born empty).
In: the open check of the table and the lines that move.
Out: two open table checks at the same table, the new one hanging from the original (announces:
`table.session.split` and `sale.order.opened`).
If it fails: if another device is charging that check, Sales refuses it ("The check changed…") and
nothing is split. Splitting is done at the table, with the party in front: an automation cannot do
it.
Involved: TABLE-F16, TABLE-F18, SALE-F23, FLOW-F12, KITCHEN-F05, KITCHEN-F28

### TABLE-F18 Free the table when the whole check is charged
<!-- from WORKBOOK.md sha256:1a08c100642c -->
Status: done
Actor: system
Screen: Sales: Charge
Steps:
1. In Sales the check of a table is charged, whole or in parts.
2. What is charged shows in "Charged" of **Sessions**, also with each partial charge.
3. Charged whole, the table check stays "Closed" and the table free if it has no other open check left;
   on a split table the other check stays seated.
4. With a partial charge the check stays open and the table, Occupied.
In: from Sales, the status of the check and its sales.
Out: the table check "Closed" with the time of the charge; the table free. A sale without a table (bar,
takeaway) leaves nothing.
If it fails: nothing to see: the plan and Sessions read it from Sales on every read.
Involved: TABLE-F17, TABLE-F22, SALE-F22

### TABLE-F19 Void a charge of a table
<!-- from WORKBOOK.md sha256:ec826b0faf49 -->
Status: done
Actor: system
Screen: Sales: Sales
Steps:
1. In Sales, a manager voids a charged sale that belonged to a table.
2. Tables stops counting it in "Charged" ("—" shows if no live charge is left).
3. The table check and the table do not change: voiding a sale neither reopens nor closes the check in
   Sales.
In: from Sales, the voided sale.
Out: nothing new; "Charged" goes down.
If it fails: as TABLE-F18.
Involved: TABLE-F22, SALE-F30

### TABLE-F20 Delete the open check of a table in Sales
<!-- from WORKBOOK.md sha256:e112d2f9eb0c -->
Status: done
Actor: manager
Screen: Sales: Open checks
Steps:
1. In **Sales → Open checks** the check of a table is deleted.
2. The table check stays "Closed" and the table free if it has no other check left.
In: from Sales, the voided check.
Out: the table check closed; the table free. To Sales, if it asks on voiding it, how the table is left on the floor
plan, which is what the assistant tells (SALE-F18).
If it fails: as TABLE-F18.
Involved: TABLE-F21, SALE-F18

### TABLE-F21 Close a table by hand
<!-- from WORKBOOK.md sha256:d59010583790 -->
Status: done
Actor: employee, manager
Screen: Sessions, Floor plan (Service)
Steps:
1. In **Tables → Sessions → Open**, "Close session" (or "Close table" in the table's window, which opens
   by pressing and holding it on the plan).
2. Confirm in "Close the session?": "Table N · N guests. The table is freed and the session moves to
   the history. If its bill is still open in Sales, first charge it, move it to another table or delete
   it from the till." (with just one, "1 guest").
3. If its Sales check is empty (nobody ordered anything), Tables voids it and closes the table: a party
   that gets up without ordering does not need a manager.
4. If its check has something ordered, nothing is closed: it is charged, moved to another table or
   deleted in Sales.
5. In Sessions, a notice says which one was closed: "Table 4: Closed.".
In: the open table check and the status of its check in Sales.
Out: the table check "Closed" with its time (announces: `table.session.closed`).
If it fails: "This table's bill is still open in Sales: charge it, move it to another table or delete it
from the till."; "This table's bill has changed. Reload the list and try again." (another device
changed its check); "That check is not open…" (someone else already closed it).
Involved: TABLE-F15, TABLE-F18, TABLE-F20

### TABLE-F22 Look up the checks of the room (open and closed)
<!-- from WORKBOOK.md sha256:641959f6760c -->
Status: done
Actor: manager, employee
Screen: Sessions
Steps:
1. Open **Tables → Sessions**: it starts in "Open", the most recent first.
2. "Closed" shows the closed ones with "Charged" (in the currency it was charged in: the business's) and
   "Closed"; "All", also the transferred, merged and parked ones. The chosen tab goes in the address, like
   the search and the filters: on reloading, going back or opening the link, the list shows the same.
3. Filter by zone, server or status, or search by table number, alone or as the list shows it ("Table 4"). The server shows by their name or, if they
   have none, by what goes before the @ of their e-mail, also on earlier checks, and is never searched
   by their e-mail.
4. "Details" shows zone, server, status, guests, opening, closing, time, charged and notes.
In: the table checks and what was charged in Sales.
Out: nothing.
If it fails: if the list does not load, a notice shows with "Retry". Refunds do not subtract from
"Charged".
Involved: TABLE-F18, TABLE-F19, TABLE-F23, BASE-F119

### TABLE-F23 Delete a closed check from the history
<!-- from WORKBOOK.md sha256:d62beadec9cc -->
Status: done
Actor: administrator, assistant
Screen: Sessions; assistant
Steps:
1. In **Sessions → Closed** (or **All**), "Delete" on a finished check and confirm it.
2. It disappears from **Sessions**; it stays stored as deleted and its trail through the tables is kept.
3. With the assistant: "delete table 4's closed check from the history"; it finds the check itself and
   asks for confirmation.
In: the table check.
Out: the deleted check (announces: `table.session.deleted`).
If it fails: an open or parked check is not deleted: "That check is still open: close it before
deleting it.".
Involved: TABLE-F22

### TABLE-F24 Seat a parked check again
<!-- from WORKBOOK.md sha256:72080489092a -->
Status: done
Actor: employee, manager, assistant
Screen: Sessions; also in Sales → Sell, by tapping a table in "Choose table" with the check on screen (SALE-F19); assistant
Steps:
1. In **Sessions → All**, "Seat again" on a parked check, pick a free table and tap "Seat". At one its
   bookings paint Reserved, "Whose party is it?" is asked first.
2. The table check goes back to "Open" at that table, with its guests, its server and its opening time,
   and its Sales check takes the table's title; the table turns Occupied and the booking picked,
   Seated with the check.
3. With the assistant: "seat the parked check at table 9", or by taking its check to a free table ("the
   ones with the beers want to sit down again, put their tab on table 3"): both seat the same table check
   again.
In: the parked check, the table and, if it is Reserved, whose party it is.
Out: the seated table check (announces: `table.session.restored`).
If it fails: "That check is not parked: it does not exist in this business, or it is already seated at
a table."; the table has to be free, as when seating a party, and the same notices show. Seating it
again is done with the party in front: an automation cannot do it.
Involved: TABLE-F10, TABLE-F13, TABLE-F28, SALE-F19, FLOW-F12, KITCHEN-F05

### TABLE-F25 Hold the table of a confirmed booking
<!-- from WORKBOOK.md sha256:8dfaa87b5068 -->
Status: done
Actor: system
Screen: none (it is seen on the Floor plan)
Steps:
1. In Reservations, a booking with a table becomes Confirmed (or is born already confirmed).
2. In that same operation, Tables sets that table aside for the booking from its date and time (the business's) until its length
   ends (120 minutes if it brings none), with its guests, its name and its customer card. The night the clocks change the
   length is the real one: a 90-minute booking sets the table aside for 90 minutes, not an hour more nor an hour less. A time
   that repeats (02:30 on the October night) is the first one, still on summer time; one that does not exist (02:30 on the
   March night) becomes 03:30.
3. From 60 minutes before its time the table shows Reserved; before that, Available with "Ana · 21:00".
4. A table can have several bookings held; the plan shows the earliest of today or of the first hour after
   midnight, so a table Reserved at 23:30 for 00:00 says whose it is and at what time.
In: from Reservations, the booking with its table, date, time, length, guests, name and card.
Out: the hold (announces: `table.table.held`). If the confirmation arrives twice, there is still a
single hold.
If it fails: a deleted, deactivated or out-of-service table is not held, and Reservations does not confirm the booking
(everything is undone).
Involved: RESERVATION-F07, TABLE-F09, TABLE-F28

### TABLE-F26 Move or release the hold when the booking changes
<!-- from WORKBOOK.md sha256:501f7b5d0e4d -->
Status: done
Actor: system
Screen: none (it is seen on the Floor plan)
Steps:
1. In Reservations the table, the date, the time, the length, the guests or the name of a held booking
   is changed.
2. In that same operation, Tables moves the hold to the new table and to the new time, with the same real length (also
   the night the clocks change); if the booking's table is taken away, it releases the hold.
In: from Reservations, the changed booking.
Out: the hold moved or released (announces: `table.table.held` or `table.table.hold_released`).
If it fails: a new table that is deleted, deactivated or out of service does not receive the hold:
Reservations does not save the change and the booking stays held at the old one.
Involved: RESERVATION-F08, TABLE-F25

### TABLE-F27 Release the table when the booking is cancelled or a no-show
<!-- from WORKBOOK.md sha256:34f6e60d1788 -->
Status: done
Actor: system
Screen: none (it is seen on the Floor plan)
Steps:
1. In Reservations, a booking is cancelled, marked as a no-show or deleted.
2. In that same operation, Tables releases its hold (without the name): the table goes back to Available if it has no other booking
   nor people seated.
3. A hold that was already spent (the people sat down) is not touched.
In: from Reservations, the booking cancelled, no-show or deleted.
Out: the released hold (announces: `table.table.hold_released`).
If it fails: if it is asked twice, nothing changes.
Involved: RESERVATION-F09, RESERVATION-F10, RESERVATION-F20, TABLE-F25

### TABLE-F28 Seat the party of a booking
<!-- from WORKBOOK.md sha256:71fd49f804fa -->
Status: done
Actor: employee, manager
Screen: Floor plan (Service); Sales → Sell ("Choose table")
Steps:
1. A party arrives and the table is Reserved. Tap it: first "Whose party is it?" is asked, with a button
   for each booking that paints the table at that moment (its name, its time and its guests) and another
   one, "No reservation".
2. Pick its booking: the guests question comes with that booking's guests and the check carries its
   customer (or the one picked before with "Assign customer"). Tap "Seat N", as when seating any party;
   "Back" goes back to the question.
3. The table turns Occupied, that booking's hold is spent, only its own, and the booking turns Seated with
   the table's check, as when seating it from Reservations (Reservations shows it within seconds). The
   others keep waiting: with Ana at 19:00 and Bea at 21:00 at table 5, seating Bea at 20:50 leaves Ana's
   Confirmed, with the table held until her time is over.
4. "No reservation" seats the party without touching any booking: it takes neither its guests nor its
   customer, and when the party leaves the table shows Reserved again for whoever booked it, who is seated
   later with their own check. A table set aside by hand is spent all the same, whatever the party.
5. In **Sales → Sell**, "Choose table" asks the same when a Reserved table is tapped, in a window with the
   table and its zone, and the check is seated as soon as the choice is made, without asking for the guests:
   the picked booking's or, with "No reservation", the table's seats. The POS shows the check's customer at once.
6. From Reservations ("Seat" on the booking) only that booking counts too; if Reservations seats a party
   more than an hour before its booking, the table does not show Reserved again for whoever already sat
   down.
7. Seating another party at that table hours before the booking (the table still Available) does **not**
   touch the evening's booking.
8. Seating a check already open at a Reserved table (the one on screen, from "Choose table"), transferring another
   table's check there and seating a parked one there again (from "Choose table" too) ask the same and count alike:
   the booking picked turns Seated, the others wait and a check with no customer yet takes that booking's; one that
   already has a customer keeps it. Splitting a table's check seats nobody new and spends no hold.
9. The assistant and the API say whose party it is too. Seating, transferring or seating again without saying it
   spends every hold that already painted the table.
In: the Reserved table and whose party it is (from Reservations, the booking that is seated,
RESERVATION-F11).
Out: the check with the booking's customer; the hold of the booking picked, spent and without a name, and
the booking Seated with that check (Reservations marks it when it receives `table.session.opened`, `.transferred`
or `.restored` with its booking); with "No reservation", no booking's hold spent; a hold that did not paint the table yet, released
when seating from Reservations.
If it fails: the same notices as when seating a party at a free or reserved table.
Involved: RESERVATION-F11, TABLE-F10, TABLE-F12, TABLE-F15, TABLE-F24, TABLE-F25, TABLE-F30, TABLE-F35, SALE-F19, ONLINE_ORDER-F05

### TABLE-F29 Expire the holds that are due
<!-- from WORKBOOK.md sha256:8547eb88bcec -->
Status: done
Actor: system
Screen: none
Steps:
1. A hold whose window has already passed stops painting the table at that same moment (it is compared
   with the real time, with its zone).
2. In the first hour after its window ends, Tables marks them as expired and erases their name. While no table
   is held, the task does not run.
In: the time.
Out: the expired holds, without a name (announces: `table.table.hold_released` once per expired hold,
with its table; nothing if none expired).
If it fails: it is repeated on the next sweep; if the hub was stopped, it does a single one on coming
back.
Involved: TABLE-F09, TABLE-F25

### TABLE-F30 Hold or release a table by hand
<!-- from WORKBOOK.md sha256:d276ea6d2983 -->
Status: done
Actor: manager, employee, assistant
Screen: assistant and API
Steps:
1. Ask the assistant to set a table aside ("keep table 6 for Pedro from 21:00 to 23:00, 4 people"). Its card says
   the table, its zone, from, until, the guests and the name, never the reference the assistant makes up for the
   hold; guests at 0, which is not said, do not show.
2. From an hour before, the table shows Reserved, with the name and the time; asking for it again with
   the same reference changes the same hold.
3. To release it, ask to release it ("release the table we kept for Pedro"), also on another day or in another
   conversation: the assistant finds it by its table, its name or its day. Its card says the hold by its table
   with its zone, the name and the hours ("Release in Tables: 12 (Sala) · Pedro · Nov 27, 2026, 9:00 – 11:00 PM"),
   never its reference.
In: table, reference, from, until, guests and name.
Out: the hold (announces: `table.table.held`) or its release, which erases the name (announces:
`table.table.hold_released`).
If it fails: "That table does not exist in this business."; releasing a hold that is no longer there draws no card,
and the assistant says: "That hold is not there any more: it was released, it expired, or that booking never held a
table.".
Involved: TABLE-F09, TABLE-F28

### TABLE-F31 Forget the name of a customer whose data are erased (GDPR)
<!-- from WORKBOOK.md sha256:47ba9641e333 -->
Status: done
Actor: system
Screen: none (it is seen on the Floor plan)
Steps:
1. In **Customers** the personal data of a card are erased (also of the ones merged into it).
2. At once, all the table holds of that customer, live or finished, are left without her name, and the
   check of a table where she is seated stops showing it.
3. The table stays set aside at its time: where the name was, "Deleted customer · 21:00" is read.
In: the notice `customer.customer.erased` with the card's id.
Out: holds without the customer's name (announces: `table.table.held`, and the plan repaints itself). It
does not release any table.
If it fails: repeating it changes nothing; a notice without an id does not touch the holds without a card.
Involved: CUSTOMER-F16, CUSTOMER-F13, RESERVATION-F22

### TABLE-F32 Put or remove the customer of a table
<!-- from WORKBOOK.md sha256:c855de847526 -->
Status: done
Actor: employee, manager
Screen: Floor plan (Service)
Steps:
1. When seating, or in the window of an occupied table (press and hold it on the plan), tap "Assign
   customer" and search the card by name or phone (the search box of Customers, the same one as the
   till's).
2. The check of the table stays with that card: if it is open in Sell, on this device or another one, her
   name shows there at once, without reloading, and charging with "Invoice" comes already filled in.
   "Remove customer" lets it go, also from Sell.
3. The assistant can also seat with a customer: "seat Ana García at table 4, there are 3 of us".
4. If the card is deleted in Customers, the check stops saying her name; if ERPlora's staff recover it from the
   separate copy, it says it again at once, also on the floor plan and the room that are open.
In: the card, from Customers.
Out: the check ↔ customer link, which Customers keeps (announces: `customer.order.linked`).
If it fails: the reason of Customers; the table is seated anyway. Through the assistant, a customer that does not
exist or that matches several brings up no card: the assistant asks which one.
Involved: CUSTOMER-F17, CUSTOMER-F19, CUSTOMER-F33, TABLE-F10

### TABLE-F33 See how much each table has run up
<!-- from WORKBOOK.md sha256:2351cd07e822 -->
Status: done
Actor: employee, manager
Screen: Floor plan (Service)
Steps:
1. Open **Tables → Floor plan**. Each Occupied table shows in the label under it, below its guests, the
   amount of its check in the business's currency (under "Occupied · 3/4 pax", "€42.50"), and "€0.00" while
   nothing has been ordered. It is the same amount that check shows in **Open checks** in Sales. The screen
   reader says it with the table: "Bill €42.50". With compact tables, which have no label, their window says
   it when touched, at the very top: "Bill €42.50".
2. With several checks at the table (split), it shows the sum of them all, in its window too.
3. On the phone, each occupied table's card shows it too, next to the time.
4. When the waiter adds or removes a line in Sales, charges part of the check (it then shows what is
   still to be charged), or joins, splits or moves it to another table, the amount changes by itself on
   every device that has the plan open, without leaving and coming back.
5. Available, Reserved and Blocked tables show no amount.
In: the amount of each open check of the room, from Sales, read at once for the whole plan.
Out: nothing.
If it fails: as the rest of the plan, a failure on loading shows with "Retry".
Involved: TABLE-F09, TABLE-F15, TABLE-F16, TABLE-F17, TABLE-F34, SALE-F17, SALE-F19, SALE-F22

### TABLE-F34 See which tables have asked for the bill
<!-- from WORKBOOK.md sha256:254bb826e22e -->
Status: done
Actor: employee, manager, assistant
Screen: Floor plan (Service); assistant
Steps:
1. In Sales, with a table's check on screen, the waiter prints the bill to take it to the table ("Print
   bill"), on the receipt printer or through the device's print dialog, or asks the assistant for it ("print
   the bill for table 4"), which only prints it on the receipt printer: if none takes it, it is neither printed
   nor marked, and its receipt says so.
2. In **Tables → Floor plan**, that table turns **Bill requested**: its written status, with its icon, says
   "Bill requested" instead of "Occupied", and the table is painted in a colour of its own that cannot be
   mistaken for those of the other statuses nor for the amber and red of the time warning. It still shows the
   time, the guests and the amount, and in the zone's card it counts as occupied. On the phone, its card says
   the same.
3. With several checks at the table (split), it is enough that the bill of one of them has been printed.
4. The mark belongs to the check: if the check moves to another table, it goes with it. Printing it again,
   adding lines or charging only part of it does not remove it; it goes away when that check is closed: it is
   charged in full or deleted.
5. The change shows by itself on every device that has the plan open, without leaving and coming back.
6. Through the assistant or the API, each table of the plan says whether its bill has been requested ("which
   tables have asked for the bill?").
In: from Sales, which open checks of the room have their bill printed, read at once for the whole plan.
Out: nothing in Tables; Sales notes on the check that its bill was printed.
If it fails: if the print does not reach Sales (no connection), the paper still comes out on the device and the
table is not marked until it is printed again; a failure on loading the plan shows with "Retry".
Involved: TABLE-F09, TABLE-F15, TABLE-F17, TABLE-F18, TABLE-F20, TABLE-F33, SALE-F21

### TABLE-F35 Follow the card that stays when two customer cards are merged
<!-- from WORKBOOK.md sha256:e2992798b406 -->
Status: done
Actor: system
Screen: none (it is seen when seating the party of the booking)
Steps:
1. In **Customers** the duplicate card of a customer who has a booking with a table is merged into the card
   that stays (CUSTOMER-F13).
2. Shortly after, the tables set aside for the bookings of the duplicate card, live or finished, pass to the
   card that stays. The name read on the plan, the one given when booking, does not change.
3. When that party is seated, from the plan or from "Choose table" in Sales, the check carries the card that
   stays (TABLE-F28).
In: the notice `customer.customer.merged` (`id` the one that stays, `absorbed_id` the duplicate).
Out: the holds of the duplicate, with the card that stays. It announces nothing: the plan does not change.
If it fails: it is retried by itself; repeating it changes nothing.
Involved: CUSTOMER-F13, RESERVATION-F21, TABLE-F28

## Tables: what goes in and what comes out
<!-- from WORKBOOK.md sha256:f7df419e107d -->

Everything can be asked for through the screens, the assistant (by voice or by text, with the person's
own session) and the API, with the same rules and the same permissions. Designed for voice: a table is
named by its id or by its number ("table 4"), with the zone if the number is repeated ("table 4 on the
terrace"); a zone by its id or by its name; a customer by their id, their name or their phone. If a name
matches several, it is refused saying which ones (409 `*_ambiguous`).

Before changing anything, the assistant asks for confirmation and says by its name, never by a code, what
each change touches: the table with its zone, like 5 (Terrace), because the number is repeated across
zones; the zone; the check by where it is (its table with its zone, or "Parked"); the Sales check by its
title; the customer by their card; the booking by the name it paints on the table, and each line that moves
when splitting by its name. What the person cannot see (the Sales check, without permission in Sales) does
not show.

A table, a check, a zone or a customer said in words is looked up as the action will look it up, and the card
shows what it finds, in full: "Table: 4 (Terrace)" when "table 4 on the terrace" was said, "Customer: Ana
García" when "Ana" was said. If what was said fits several or none, no card shows: the assistant hears which
ones fit, or that none exists, and asks which one. The "yes" is only for what the card showed: if before
confirming another one fits what was said better, nothing is touched and the new card shows.

### What it offers: queries (they read and change nothing)
<!-- from WORKBOOK.md sha256:40dde3f2d101 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The zones with their tables and the free ones, search, filters, order and pages (up to 100) | view zones | F01, F06 | `table.zone.list` |
| A zone | view zones | F06 | `table.zone.get` |
| The tables with their live status (guests, since when, server, customer, booking), in natural order, with search, filters and pages | view tables | F02, F09, F18, F20, F33, F34 | `table.table.list` |
| A table with its open checks and its name with the zone, like 5 (Terrace) | view tables | F09–F17 | `table.table.get` |
| The checks of the room (open, closed, all), with charged, filters and pages | view checks | F18–F20, F22 | `table.session.list` |
| A table check and where it is: its table with the zone, or "Parked" | view checks | F21, F22 | `table.session.get` |
| The table checks of a Sales check (for the till: the table of the check on screen) | view checks | F12, F13, F24 | `table.session.by_order` |
| The open or parked table checks of several Sales checks at once, up to 100 (for Sales: naming a page of checks by their table, the one of the linked orders of a Customers card) | view checks | F24 | `table.session.by_orders` |
| A line of the Sales check of a table, with its name and its quantity, as "Split check" lists them | view checks | F17 | `table.session.line` |
| The tables set aside by hand that are still on, by their table, their name or their day, with the reference releasing them asks for (never a booking's) | view tables | F30 | `table.hold.list` |
| The hold a booking keeps on its table, while it holds it, with the name it paints | view tables | F10, F28 | `table.hold.by_reservation` |
| The servers who have opened checks (for the filter) | view checks | F22 | `table.waiter.list` |
| Whether the plan is set up (tables in use and zones), for "Choose table" of the till and the "Your tables" step of the Home | view tables | F02 | `table.floor.status` |
| The room settings | view settings | F08 | `table.settings.get` |
| The table said when seating, seating a parked check again or holding: what the assistant's card reads to name it and what it checks before showing it; it is not a tool of the assistant and has no route in the API | view tables | F10, F24, F30 | `table.table.find` |
| The table a check moves to, the same | view tables | F15 | `table.session.destination` |
| The table whose check another one joins, or that check by its id, the same | view tables | F16 | `table.session.merge_target` |
| The zone of the new tables, the same | view zones | F02, F07 | `table.zone.find` |
| The zone a table moves to, the same | view zones | F04 | `table.table.new_zone` |
| The customer put on when seating, the same | view checks | F32 | `table.session.customer` |

The zones, the tables, the checks, the servers, the status of the plan and the settings can be followed
live.

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:bdb592478b75 -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Creates, changes and deletes zones | create / change / delete zones | F01, F06 | `table.zone.create`, `.update`, `.delete` |
| Creates a table, many at once, changes it, moves it or deletes it | create / change / delete tables | F02–F07 | `table.table.create`, `.bulk_create`, `.update`, `.move`, `.delete` |
| Seats a party at a table (with a new check or one already open, and its customer); the new check carries the origin it is told: the POS or an online order from the table | open checks | F10, F12, F32 | `table.session.open` |
| Closes a table check by hand | change checks | F21 | `table.session.close` |
| Moves a check to another table, saying whose party it is if it is Reserved | transfer checks | F15 | `table.session.transfer` |
| Joins the check of a table with that of another one | transfer checks | F16 | `table.session.merge` |
| Splits the check of a table | change checks | F17 | `table.session.split` |
| Corrects the guests | change checks | F14 | `table.session.set_guests` |
| Takes the table away from a check (park) and seats it again | change checks | F13, F24 | `table.session.park`, `.restore` |
| Links a Sales check to the check of a table | open checks | F12 | `table.session.link_order` |
| Deletes a finished check from the history | delete checks | F23 | `table.session.delete` |
| Holds or releases a table by hand | change checks | F30 | `table.hold.place`, `.release` |
| Saves the room settings | settings | F08 | `table.settings.update` |

For the platform only (without a route in the API, as the system): `table.session.close_by_order`
(reaction to Sales), `table.hold.expire` (scheduled task), `table.hold.sync_reservation` and
`table.hold.move_reservation` (Reservations calls them inside its operation) and
`table.hold.forget_customer` (reaction to Customers).

### What it announces
<!-- from WORKBOOK.md sha256:4da8ee9c9186 -->

| Notice | When | What it carries |
|---|---|---|
| `table.zone.created`, `.updated`, `.deleted` | Creating, changing or deleting a zone | `id` |
| `table.table.created`, `.updated`, `.deleted` | Creating (also many at once), changing, moving or deleting a table | `id` (`ids` at once) |
| `table.table.held`, `table.table.hold_released` | Holding or releasing a table (also on expiring) or forgetting the name of an erased customer | `table_id`, `source`, `source_ref` |
| `table.session.opened` | Seating | `id`, `table_id`, `order_id`, `guests_count`, `reservation_id` (the party's booking; empty when not said) |
| `table.session.closed` | Closing by hand or by Sales | `id`, `table_id`, `order_id` |
| `table.session.transferred` | Transferring | `id` (the new one), `from_id`, `from_table_id`, `table_id`, `order_id`, `reservation_id` (as when seating) |
| `table.session.merged` | Merging | `id`, `into_id`, `table_id`, `order_id` |
| `table.session.split` | Splitting | `id` (the new one), `from_id`, `table_id`, `order_id` |
| `table.session.updated` | Guests or linked check | `id` |
| `table.session.parked` | Parking | `id`, `table_id` |
| `table.session.restored` | Seating again | `id`, `table_id`, `reservation_id` (as when seating) |
| `table.session.deleted` | Deleting from the history | `id` |
| `table.settings.updated` | Saving the settings | the changed fields |

No notice carries names or free notes: only ids and numbers.

### What it reacts to
<!-- from WORKBOOK.md sha256:29c804747038 -->

| Notice | From | What it does | Flows | Service |
|---|---|---|---|---|
| `sale.order.completed` | Sales | Closes the table checks of that check | F18 | `table.session.close_by_order` |
| `sale.order.voided` | Sales | Closes the table checks of that check (F20) | — | `table.session.close_by_order` |
| `customer.customer.erased` | Customers | Erases the name from their holds | F31 | `table.hold.forget_customer` |
| `customer.customer.merged` | Customers | Passes the holds of the duplicate card to the one that stays | F35 | `table.hold.reassign_customer` |

The reactions arrive in the background, shortly after, and repeating them changes nothing. What Sales
says is also read on every read and on every write: a table check whose Sales check is charged or voided
is painted and treated as closed. Reservations is not listened to: it calls Tables inside its own
operation (F25 to F28), and its notices, received afterwards, would replay a booking as it was (an old
"confirmed" would hold again the table of a party already seated).

Load the reactions expect (of each notice only this is read; the rest is ignored):

- `sale.order.completed`, `sale.order.voided`: `order_id`.
- `customer.customer.erased`: `id` (the card).
- `customer.customer.merged`: `id` (the one that stays) and `absorbed_id` (the duplicate).

What Reservations sends when it calls (the same names as its notices `status_changed` and `updated`):

- `table.hold.sync_reservation`: `id` (the booking), `status` (`confirmed` holds; `cancelled`,
  `no_show` or `deleted` release), `table_id`, `date` and `time` (wall-clock, the business's),
  `duration_minutes` (120 if it does not come), `party_size`, `guest_name` and `customer_id`.
- `table.hold.move_reservation`: `id` and the fields that changed; `table_id` sent empty (`null`) = the
  booking was left without a table.

### What it needs from other apps
<!-- from WORKBOOK.md sha256:d0d40f82bbdf -->

- **Sales** (requirement): opens the check of each table (`sale.order.open`), sets its title
  (`sale.order.set_label`), splits it (`sale.order.split`), joins it (`sale.order.merge`) and voids the
  empty check of a table that is closed (`sale.order.void`), always calling its operations with the
  session of whoever is in the room and in the same transaction. It reads from its models the status of
  each check, its lines, who serves it and what was charged.
- **Customers** (requirement): the customer of the check (`customer.order.link`, its model `OrderLink`
  to paint it) and the search by name or phone (`find_customer`).

### Who uses it
<!-- from WORKBOOK.md sha256:40ece32b617f -->

| App | What for | Service |
|---|---|---|
| Sales & POS | "Choose table" of the till (SALE-F19): the tables and their status, seating or seating again the check on screen, taking its table away and following the table of a check; the assistant's card says a table's check by its table, and the linked orders of a Customers card, by their table; on voiding a table's check, how the table is left | `table.table.list`, `table.table.get`, `table.floor.status`, `table.session.open`, `table.session.restore`, `table.session.park`, `table.session.by_order`, `table.session.by_orders` |
| Reservations | Holding, moving and releasing the table of a booking and seating it, inside its operation | `table.hold.sync_reservation`, `table.hold.move_reservation`, `table.hold.release`, `table.session.open` |
| Platform (Home) | The "Your tables" step of "Finish setting up your business" (TABLE-F02) | `table.floor.status` |
| Online orders | Reads the tables and their open check, and seats the table of an accepted order with a check of origin "Online order" (ONLINE_ORDER-F05, ONLINE_ORDER-F08) | `table.table.list`, `table.table.get`, `table.session.open` |

Kitchen does not call Tables: the ticket carries the title of its check, the one Tables sets in Sales
("Table 4", or "Table 4 (Terrace)" if the number repeats in another zone). Reservations, besides, repaints its screens with the notices of the tables and the zones
(`table.table.created`, `.updated`, `.deleted`, `table.zone.updated`, `.deleted`) and marks Seated the booking that
`table.session.opened`, `.transferred` and `.restored` bring, and Automations
hears every notice of Tables, like those of any app.

### Who can do what
<!-- from WORKBOOK.md sha256:5efcafcac44d -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| View zones | yes | yes | yes | yes | `table.view_zone` |
| Create zones | yes | yes | yes | no | `table.add_zone` |
| Change zones | yes | yes | yes | no | `table.change_zone` |
| Delete zones | yes | yes | no | no | `table.delete_zone` |
| View tables | yes | yes | yes | yes | `table.view_table` |
| Create tables | yes | yes | yes | no | `table.add_table` |
| Change and move tables | yes | yes | yes | no | `table.change_table` |
| Delete tables | yes | yes | no | no | `table.delete_table` |
| View table checks | yes | yes | yes | yes | `table.view_session` |
| Seat (open checks) | yes | yes | yes | yes | `table.add_session` |
| Change checks (close, split, guests, park, hold) | yes | yes | yes | yes | `table.change_session` |
| Transfer and merge checks | yes | yes | yes | yes | `table.transfer_session` |
| Delete checks from the history | yes | yes | no | no | `table.delete_session` |
| View settings | yes | yes | yes | yes | `table.view_settings` |
| Change settings | yes | yes | no | no | `table.manage_settings` |

The roles arrive from the SaaS with a prefix (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).
Seating, splitting and joining also ask for "Build the
check" of Sales (`sale.add_sale`), which every role but the accountancy firm has. Transferring, seating again and
taking the table away ask for it too when they change the title of the check.
