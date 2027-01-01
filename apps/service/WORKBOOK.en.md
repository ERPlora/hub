## What it is for and who it is for
<!-- from WORKBOOK.md sha256:e70996cba8ad -->

Services is the catalogue of what your hair salon or your beauty centre sells: each service with its price, its
duration and its category, and which professionals perform it. It also keeps the vouchers, packages of sessions that
a customer buys once and spends over several visits. The agenda, the till and online booking read from this
catalogue.

### In detail
<!-- from WORKBOOK.md sha256:0882ea401126 -->

Services is the **catalogue of what a hair salon or a beauty centre sells when what is sold is not an
item**: each service with its name, its pricing, its price, its duration, its category and its tax
category (the VAT it is charged with), and **which professionals perform it**, with their own duration
and price if they have them. The Appointments agenda (what is booked, how long it lasts and with whom),
the Sales till (what is charged), the Online booking page (what can be booked from outside and whether
its price and its duration are shown) and Price Lists (the special prices of a service) read from this
catalogue.

It also keeps the **vouchers**: a voucher is a package of sessions of specific services that a customer
buys once and spends over several visits. A voucher pays for a whole service line, not an amount (it is
not a gift card), and its owner is a single customer.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:01847c068bb4 -->

- The **employee** (front desk, till): sees the catalogue, the categories and the vouchers, adds
  services, sees the sold vouchers and their movements, grants a voucher to a customer and spends
  sessions.
- The **manager**: also edits services and categories, creates and edits vouchers, assigns
  professionals to a service, voids or adjusts a sold voucher and sees the vouchers left with no
  customer.
- The **owner** and the **administrator**: also archive services, delete categories and vouchers and
  change the settings.

Only the hair salon uses it: the restaurant template does not bring it and no restaurant flow depends
on it.

## Reference adopted
<!-- from WORKBOOK.md sha256:a29f8d52c583 -->

- **Salon catalogue** (Fresha, Vagaro, Mangomint, DaySmart, Square Appointments): a service = name,
  price, duration and category; archive instead of delete; a service without a set price ("From",
  "Variable") is charged by asking for the amount.
- **Who performs each service is assigned on the service** (Fresha "Team members", Square Appointments,
  Vagaro, Mangomint, Odoo Appointments), with each professional's own duration and price.
- **Vouchers** (Mindbody, Vagaro, Boulevard, Fresha): the voucher is paid when it is sold and spending it
  issues no tax document; it covers service lines, not amounts; the expiry counts from the purchase; what
  was sold keeps the terms it was sold with; giving or correcting is a separate movement with a reason;
  only a voucher that has not been used is voided.
- **The sale of a voucher said later** (Phorest, Square Appointments, DaySmart, Jane, MyTime and Pabau pay a
  voucher's commission with each session, when it is done; Phorest redoes its commission report backwards when the
  commission is assigned after the sale, and Fresha only takes a change to the open period when that period was already
  paid out in the app): it counts from that moment for the sessions, and the line stops counting for whoever sold it on
  the day of its sale, as if it had been said when granting it. This app records no commission payouts.
- Decisions that rule here: ADR-0386 (a voucher covers lines; a gift card,
  amounts), ADR-0390 (ownership is born when it is sold, the clock starts at the purchase and it is not
  transferred) and ADR-0085 (VAT is linked through the tax category of Taxes).

## Before you start
<!-- from WORKBOOK.md sha256:6a87ddf5f278 -->

1. Services turns on **Taxes**, **Staff** and **Customers** with it, and they cannot be turned off while
   Services is on: the tax category of each service belongs to Taxes, the professionals belong to Staff
   and the owner of a voucher is a Customers card.
2. In **Taxes → Categories** there must be at least one active tax category: without it the service form
   warns "There are no tax categories yet. Set them up in Taxes before adding services.".
3. Create the categories you want to group the catalogue (SERVICE-F07) and add the services
   (SERVICE-F01). For many at once, the assistant adds them in one go (SERVICE-F06). Until there is a
   service that can be charged, the Home reminds you with "Your service catalogue".
4. Open each service and assign it the professionals who perform it (SERVICE-F31). While a service has
   nobody assigned, the agenda lets the whole bookable team perform it (SERVICE-F33).
5. Create the vouchers in **Packages** (SERVICE-F12), always filling in **Uses**: empty means unlimited
   sessions.
6. In **Settings** choose the duration, the buffer and the tax category a new service takes when they are
   not given (SERVICE-F11).

Amounts (the price of a service and that of each professional, the closed price and the amount off of a
voucher, what was paid for a voucher) are in **the business's currency**, its country's, the one **Settings →
Business** shows (euros in Spain, złoty in Poland, yen in Japan), with its decimals (the yen has none), written
with a comma or a point: "1500" is a price of 1500 yen in Japan and of €1,500.00 in Spain, and Sales charges it
the same. While the business has not answered, an amount shows as "—", never in euros or with guessed decimals. The
examples in this document are from a business in Spain, in euros.

## Screens
<!-- from WORKBOOK.md sha256:a80c078dabc8 -->

Services opens from the **Services** menu and has three tabs: **Services**, **Categories** and
**Packages**, plus **Settings** for whoever may change them. What a person cannot do does not show, and
the app refuses it even if they try through the API or the assistant.

### Services
<!-- from WORKBOOK.md sha256:373d2a6899e7 -->
Here is your catalogue of services. The list shows each one with its photo, its category, its pricing, its price,
its duration and whether it can be charged yet; search, filter and sort them. With **New service** you add one; tap
a row to change it and say which professionals perform it, and **Archive** stops offering it without losing its
history.

#### Detail
<!-- from WORKBOOK.md sha256:d99ce7b08c2b -->
Table with the search box "Search service…", columns **Name** (with the photo's thumbnail before it or, without a photo,
Services' icon), **Category, Pricing** (Fixed price, Hourly,
From, Variable, Free), **Price** (in the business's currency), **Duration (min)** and **Status**: **Active**, **Not configured** (with the
reason below, "No tax category: it cannot be charged") or **Archived**. It sorts by any column and, with
the **Filters** button, it filters by Name, Category, Pricing, Price (from–to, in the business's currency),
Duration and Status (the
Status filter on **Archived** switches to the archived view): an end that cannot be read says so below its field, in
the same words as the service's price ("This is not an amount…", "This amount cannot be negative." or the two
readings of "1.000"), or "Enter a whole number." in the Duration, and does not filter; 50 per page. It is the same table on a phone: the
name and the price show, and what does not fit shows when the row opens with its arrow.

**New service** opens the form: **Name, Pricing, Price (<currency>)** (in the business's currency and with
its decimals: "Price (EUR)" and "22.50" in Spain, "Price (JPY)" and "1500" in Japan; just "Price" while the
business has not answered; on leaving the field it is rewritten in the language's notation, and not before
it answers), **Duration (min)**, **Buffer after (min)** (the time each appointment leaves free to clean or get
ready; empty, the Settings' one), **Category** ("No category" or one of the
list) and **Tax category** (with no empty option; the one from the Settings comes chosen) and the
**Create service** button. Tapping a row (or its **Edit**) opens "Editing service — <name>" with the
**Save changes** button and, below, **Professionals who perform it** (SERVICE-F31, F32). Per row:
**Edit** and **Archive**; in the archived view, **Restore**. **Archive** asks to confirm: "Archive
service" — "<name> — it will no longer be offered or bookable. Its history and the appointments already
booked are kept." and, if Appointments has upcoming appointments with it, "{count} upcoming
appointments still use this service. They keep their booking, price and length; only new bookings
stop.".
A service opens in a window over the list, with its own address: on a reload or when its link is opened, also in
another tab, it comes back open, and on a phone it takes the whole screen. At the top, beside close, **Copy link**
(the icon alone) copies that address and says "Link copied". The browser's or the phone's Back closes it and leaves
the list as it was. In the archived view, a link does not open the window, and neither does the link of a service
archived since: it says "This service is archived. Restore it to edit it." and leaves the list.

The service photo (SERVICE-F34 and F35): for whoever may edit services, the form has "Photo", with the
photo (or the initials and "No photo: its initials are shown"), "Choose from the library" and "Upload
photo" when it has none, or "Change" and "Remove photo" when it has one, and the note "JPG, PNG or WebP of
up to 2 MB". The "Image library" window is Inventory's, with "Hair" and "Beauty" first; while the photo
uploads, the button says "Uploading photo…".

### Categories
<!-- from WORKBOOK.md sha256:b1c7d60328a6 -->
Categories group your services in the list, at the till and in online booking, for example "Haircut", "Colour" or
"Beauty", and one can sit inside another. Here you create them, order them, rename them and delete them; when you
delete one, its services are left without a category.

#### Detail
<!-- from WORKBOOK.md sha256:62f72aabaa40 -->
Table with the search box "Search category…" and columns **Name, Parent category, Order** and
**Services** (how many services on offer it has). **New category** opens the form: **Name, Parent
category** ("No parent (root)" or another) and **Order**, with **Create category** / **Save changes**.
Per row: **Edit** and **Delete**; **Delete** asks to confirm: "Delete category" — "<name> — the category
disappears; the services in it are kept, without a category." and, if it has services, "{count}
services will be left without a category." (with one, "1 service will be left without a category.").
A category opens in a window over the list, with its own address: on a reload or when its link is opened, also in
another tab, it comes back open, and on a phone it takes the whole screen. At the top, beside close, **Copy link**
(the icon alone) copies that address and says "Link copied". The browser's or the phone's Back closes it and leaves
the list as it was.

### Packages
<!-- from WORKBOOK.md sha256:946a7d04016a -->
Here you create the vouchers you sell: their name, the services they include with their sessions, their price or
their discount, how many uses they give and how many days they last. For each voucher you see who has bought it and
its movements, and from there you spend a session outside the checkout, give sessions as a gift or void one sold by
mistake. At the top, **Vouchers with no customer** gathers the vouchers whose customer was deleted.

#### Detail
<!-- from WORKBOOK.md sha256:b261ed45ea68 -->
At the top, **Vouchers with no customer** (manager, owner and administrator only). Table with the search
box "Search package…", columns **Name, Discount, Closed price, Lines** and **Status** (Active, Archived or
Deleted). In **Filters**, the Status filter on **Deleted** switches to the view of the vouchers deleted
from the catalogue that someone bought: per row only **Movements** and **Sold vouchers**.
A voucher opens in a window over the list, with its own address: on a reload or when its link is opened, also in
another tab, it comes back open, and on a phone it takes the whole screen. At the top, beside close, **Copy link**
(the icon alone) copies that address and says "Link copied". The browser's or the phone's Back closes it and leaves
the list as it was. In the deleted view, a link does not open the window, and neither does the link of a voucher
deleted since: it says "This package was deleted." and leaves the list.
**New package** opens the form: **Name, Discount type** (Percentage or Fixed amount), **Discount (%)** or
**Discount (<currency>)**, **Closed price (<currency>)** (in the business's currency: "Closed price (PLN)" in
Poland; without the code, "Discount (amount)" and "Closed price", while the business has not answered; "Leave
empty to price it as the sum of its lines minus the discount."), **Validity (days)** ("Days redeemable from the purchase; empty = never expires."), **Uses**
("Uses the voucher grants; empty = unlimited.") and **Services included**: one row per service with
**Service** and, below, **Sessions** and "Remove line"; **Add service**; **Create package** button. When
editing, instead of the lines it shows "The services included cannot be changed once created: delete
this package and create a new one.". Per row: **Edit, Movements, Sold vouchers** and **Delete** (with
"Delete package": "<name> — the package and its {count} lines (or "its line") leave the catalogue and can no longer be
sold; vouchers already sold can still be spent, and you find them filtering Status by Deleted.").

Sheets that open on top, all with **Close** and a table in pages, like the screens' ones: what does not fit waits
under the row, which opens with its arrow. "Loading…" while they arrive, their empty state and their error. Their
dates, and the expiry **Adjust** shows, are on the business's calendar (the time zone in "Settings"), even when the
device is in another zone:

- **Voucher movements**: each session and each adjustment of that voucher, of every customer, the most
  recent first, with Date, Movement (**Held**, **Delivered**, **Released**, **Expired**, **Given back**,
  **Courtesy**, **Correction**), Detail (the session's service, or what the adjustment moved), Customer, Who (or
  "the platform" if it was not a person) and why, Professional (on a session spent saying who did it) and Sale. Empty: "This voucher has not been used yet.".
- **Sold vouchers**: one row per purchase, with Customer, Status (**Active** or **Voided**, and **Expired** if it
  is), Sessions ("2 used · 3 left"; "1 used · 1 left"; or "· no limit"), Sold (the date), Amount, Expiry (the date
  or "Never expires"), Sale and Changes (what was given or corrected afterwards; on a voided one, "Voided by {who}
  on {when}", or "by the platform" if it was not a person, and the reason). It sorts by the day sold or by the amount. Row actions
  **Spend a session** (on a voucher neither voided nor expired and with a session left, or with no limit),
  **Adjust** and **Void** where they apply and for whoever may.
  Empty: "Nobody has bought this voucher yet.".
  - **Spend a session** opens its dialog: "Mark one session of <customer>'s "<voucher>" voucher as delivered,
    outside the till.", the balance "{n} sessions left · {after} after this one" ("1 session left · 0 after this
    one"; "No session limit" on one without a limit), **Service** (only those the voucher
    covers; with a single one, already chosen), **Professional** (Staff's team; "Who did it: what the session is
    worth counts in their production in Sales. Optional."), **Note** and the **Cancel** and **Spend session**
    buttons. While it checks the voucher, "Checking the voucher…".
- **Vouchers with no customer**: the live vouchers whose card was deleted or anonymised, with Voucher, Left
  ("{count} sessions left", "1 session left", "No session limit" or "Fully used", and "Expired" if it is), Amount,
  Customer deleted (the date) and Customer reference. Empty: "No voucher has lost its customer.".

### Settings
<!-- from WORKBOOK.md sha256:6c3da2a66cf2 -->
Here you decide what a new service takes when you do not say it: its duration, its buffer time and its tax
category; and whether online booking shows the prices and the duration and lets people book. Only whoever may
change the settings sees it.

#### Detail
<!-- from WORKBOOK.md sha256:f3372c451d1f -->
Only for whoever may change them. Fields: "Default duration (min)", "Default buffer time (min)",
"Default tax category", "Show prices", "Show duration" and "Allow online booking"; **Save** button.
While the business has never saved, the factory ones show (60 min, 0 min, no category, yes, yes, yes).
Saved: "Settings saved.".

## States of each screen
<!-- from WORKBOOK.md sha256:48ab235282fe -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" while the first result arrives. |
| Empty | "No services.", "No categories." or "No packages."; with a search or a filter, "No results". |
| Error | The table's notice with "Retry". A refusal of a form shows inside the form, each reason below its field, without losing what was typed; that of a row action, in its confirmation or in a notice that floats, without moving the table. |
| Reconnecting | What is painted stays; a strip warns "Reconnecting…". |
| App inactive | "This app is not available in this business" (BASE-F26). |
| No permission | What they cannot do does not show; if they arrive by another door, "You do not have permission". |

Amounts, durations and dates show in the format of the language of whoever is looking.

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:8bbcfe6718c8 -->

In this app's create and edit windows, the phone's Back button asks "Discard changes?" when something typed
or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window without saving.
With the window as it opened, Back closes it without asking (BASE-F05).

## Flows
<!-- from WORKBOOK.md sha256:dd2333448c59 -->

| ID | Flow | Status |
|---|---|---|
| SERVICE-F01 | Add a service | done |
| SERVICE-F02 | Edit a service | done |
| SERVICE-F03 | Give a service an open price | done |
| SERVICE-F04 | Archive a service | done |
| SERVICE-F05 | See and restore the archived services | done |
| SERVICE-F06 | Add many services in one go | done (assistant and API; there is no importer on screen) |
| SERVICE-F07 | Create and edit categories | done |
| SERVICE-F08 | Delete a category | done |
| SERVICE-F09 | Sell a service at the till | done (Sales does it, SALE-F38) |
| SERVICE-F10 | Give the catalogue to Appointments, Sales, Online booking and Price Lists | done |
| SERVICE-F11 | Change the Services settings | done |
| SERVICE-F12 | Create a voucher | done |
| SERVICE-F13 | Edit or delete a voucher | done |
| SERVICE-F14 | Sell a voucher to a customer | done — the grant, through the assistant and the API; not the sale at the till (see "What is left out") |
| SERVICE-F15 | Look up a customer's vouchers | done (assistant and API) |
| SERVICE-F16 | See who has bought a voucher | done |
| SERVICE-F17 | Void a voucher sold by mistake | done |
| SERVICE-F18 | Give sessions, extend the expiry or correct the balance | done |
| SERVICE-F19 | See a voucher's movements | done |
| SERVICE-F20 | A voucher expires | done |
| SERVICE-F21 | Spend a session outside the checkout | done |
| SERVICE-F22 | Pay a line with a voucher | done (with Sales, SALE-F27) |
| SERVICE-F23 | Release the session if the line or the check goes away | done |
| SERVICE-F24 | Mark the sessions as spent when charging | done (not granting the vouchers sold on the receipt: see "What is left out") |
| SERVICE-F25 | The held session nobody charges comes back on its own | done (on reading and with the scheduled task) |
| SERVICE-F26 | Give the session back when the sale is refunded | done (with Sales, SALE-F32) |
| SERVICE-F27 | Give the session back when the sale is voided | done (not voiding the vouchers sold in it: see "What is left out") |
| SERVICE-F28 | Merge two cards: the vouchers move to the one that stays | done |
| SERVICE-F29 | Delete or anonymise a card: its vouchers are left with no customer | done |
| SERVICE-F30 | Rescue the vouchers with no customer | done (the list; a voucher is not moved to another card) |
| SERVICE-F31 | Assign a professional to a service | done |
| SERVICE-F32 | Change or remove a professional from a service | done |
| SERVICE-F33 | Know who can perform a service | done |
| SERVICE-F34 | Choose a service's image from the library | done |
| SERVICE-F35 | Upload the service's own photo | done |
| SERVICE-F36 | Say later which sale charged a voucher | done (assistant and API); in **Sold vouchers**, not (see "What is left out") |
| SERVICE-F37 | Fill in the business's own fields on a service and search by them | done |

### SERVICE-F01 Add a service
<!-- from WORKBOOK.md sha256:b06f382cd015 -->
Status: done
Actor: employee, manager, assistant
Screen: Home, Services
Steps:
1. On the **Home**, while no service can be charged, "Finish setting up your business" brings "Your
   service catalogue" ("Add the services you sell, with their price and duration."), "Important", to
   whoever may add services. "Set up" leads to **Services**.
2. In **Services** tap **New service**.
3. Type the Name, choose the Pricing (**Fixed price** comes chosen), the Price, the Duration (min) and, if you
   want, the Buffer after (min): the time the agenda leaves free after each appointment of the service.
   Choose a Category or leave "No category". Through the assistant, a service asked for without saying its
   price ("add the cut and blow-dry") draws no card: it first asks how much it costs, and it is free only
   if the person says so. The card says first the name, the price and the duration it is created with;
   if the duration was not said, the one of the Settings.
4. Choose the Tax category (they are the ones of Taxes, by their name and their rate; the one of the
   Settings comes chosen if there is one). Without it, tapping **Create service** marks the Tax category
   with "Fill in this field." and creates nothing. Through the assistant, when neither the request nor the
   Settings bring a tax category, before showing the card it puts the one the business's other services
   share or, when they have none or differ, asks which one. **Create service** cannot be tapped while Taxes has no
   tax category yet (its notice shows) nor while the business has not yet said its currency, because the price is read in it (without it, "1500" yen would be
   saved as 150,000); until then, leaving the price keeps it as typed, without inventing decimals for it or judging it: "¥1500" or "12,50 zł" are not marked red as "This is not an amount", and
   as soon as the currency arrives they are read in it.
   If the currency cannot be read, the window says so ("The business's currency could not be read", with the
   reason) and offers "Retry", which asks for it again; as soon as it arrives, **Create service** lights up.
5. Tap **Create service**: the form closes and the service shows in the table as **Active**.
In: the categories of Services and the active tax categories of Taxes.
Out: the service on offer and bookable (`service.service.created`); from that moment the agenda and the
till see it and, if it is booked online, the Online booking page too. What is not given takes the
Settings: duration, buffer after, online booking and tax category; without Settings, 60 min,
no buffer and with online booking. With the first service on offer and with its tax category active, "Your
service catalogue" is "Done" on the Home without a reload; if they are all archived (SERVICE-F04) or none
has an active tax category any more, the step goes back to pending by itself, and restoring one
(SERVICE-F05) makes it "Done" again.
If it fails: inside the form, each reason below its field: an amount that cannot be understood ("This is
not an amount. Type a figure, for example 12.50.", also with another currency's symbol: "€22.50" in a
business in Poland), one that reads two ways or a negative one; a deleted
category ("That category is not available: it does not exist in this business or it has been
deleted."); a tax category that does not exist or is deactivated ("That tax category does not exist in
Taxes or is deactivated."); with no tax category at all, the notice of Taxes. What was typed is kept. If, on pressing **Create service**, the first marked field is out of view (the form scrolled down to its end, on a phone), the form scrolls up to it, also when the form marks it itself without sending anything (a negative price). The reason of a field goes as soon as that field is corrected, even if another one says the same.
The internal cost, given only through the assistant or the API, is written only by whoever sees the costs: a
creation with a cost by someone who does not see them is refused as an operation they may not run and nothing is
saved; without a cost, the service costs 0.
If the server's answer does not arrive (the connection is cut): "We couldn’t confirm whether the service was created.
Creating it again won’t create it twice."; pressing **Create service** again, if it had already been created, keeps that
one. If something is changed first and it had already been created, no other one is created: "The service Women's cut
was already created, as it was before your latest changes. Find it in Services: creating again creates another one.".
Involved: TAX-F01, BASE-F01, BASE-F119, BASE-F114 (the ERPlora staff get back from a separate copy the services that were lost,
each by this same creation)

### SERVICE-F02 Edit a service
<!-- from WORKBOOK.md sha256:640fbaab5dbe -->
Status: done
Actor: manager, assistant
Screen: Services
Steps:
1. Tap the service's row or its **Edit**: "Editing service — Women's haircut" opens with its data. That window has its own address: with **Copy link** it goes to someone else, who opens it as it is, and Back
   closes it.
2. Change Name, Pricing, Price, Duration, Buffer after, Category or Tax category (this one cannot be emptied).
3. Tap **Save changes**: what is typed in the rows of "Professionals who perform it" (their own minutes and price) is
   saved too and the person chosen in "Add professional…" is assigned, the form closes and the table updates on its own.
   Closing the window with something typed and not saved, that section included, asks "Discard changes?"; with
   "Discard changes" it closes without it, and opened again it shows as saved, that section included.
In: the whole service.
Out: the changed service (`service.service.updated`); only what was touched changes. The appointments
already booked keep the name, the price and the duration they had; the vouchers already sold do not
change.
If it fails: the same reasons as when adding it, each under its field; a row of "Professionals who perform it" that
cannot be saved, or a person who cannot be assigned, keeps the window open, with the reason in that section, what was
typed as it was and the service not saved yet; a service that no longer exists,
"That service does not exist in this business.", also from its link, which leaves the list; whoever cannot edit the
services sees the list, without the window, and the notice "You do not have permission to open this.". A service whose
category was deleted shows "No category" and saves without trouble.
Changing the internal cost belongs to whoever sees the costs: it is refused to someone who does not see them as an
operation they may not run.
Involved: SERVICE-F31, BASE-F119, APPOINTMENT-F02

### SERVICE-F03 Give a service an open price
<!-- from WORKBOOK.md sha256:04fb852a6c31 -->
Status: done
Actor: manager, assistant
Screen: Services
Steps:
1. In the form choose the Pricing **From**, **Hourly**, **Variable** or **Free** (or ask the
   assistant: "Highlights from 65 €").
2. The Pricing column shows it.
In: the service.
Out: the service with its pricing (`service.service.updated`). For Sales, a service that is not at a fixed
price asks for the amount when it is charged, with its price as a suggestion; "Free" does not force the
price to 0. The minimum and maximum prices (assistant and API) are saved; the minimum cannot be above the
maximum.
If it fails: a pricing outside the five or a minimum above the maximum are refused with their reason.
Involved: SALE-F09

### SERVICE-F04 Archive a service
<!-- from WORKBOOK.md sha256:582b20506c7f -->
Status: done
Actor: owner, administrator, assistant
Screen: Services
Steps:
1. In the service's row tap **Archive**.
2. Read "Archive service": "Women's haircut — it will no longer be offered or bookable. Its history and the
   appointments already booked are kept." and, if Appointments is active and has upcoming appointments
   with that service, how many: "3 upcoming appointments still use this service. They keep their booking,
   price and length; only new bookings stop." (with one, "1 upcoming appointment still uses this service. It
   keeps …").
3. Tap **Archive** (or **Cancel**). The row disappears from the list.
In: the service and, if Appointments is active and whoever archives sees appointments, how many pending or
confirmed appointments use it from now on.
Out: the service out of the offer, not erased (`service.service.archived`): it stops showing in the
agenda, at the till, on the Online booking page and in the line picker of a voucher. The appointments
already booked, the vouchers that include it and the assigned professionals do not change.
If it fails: in the confirmation, the reason (for example, "That service does not exist in this
business."). Archiving one already archived changes nothing. The appointments notice is advice: it never
stops the archiving, and if Appointments does not answer the confirmation shows without that line.
Involved: APPOINTMENT-F01, APPOINTMENT-F26

### SERVICE-F05 See and restore the archived services
<!-- from WORKBOOK.md sha256:8b0eda578ee9 -->
Status: done
Actor: manager, assistant
Screen: Services
Steps:
1. In **Filters**, choose **Archived** in Status and tap **Apply**: the table shows only the archived ones.
2. In the row tap **Restore** (it does not ask to confirm).
3. The service comes back to the list as before, with its name, price, duration and category.
In: the archived services.
Out: the service on offer and bookable again (`service.service.restored`).
If it fails: in a notice that floats, "Could not restore the service" or "That service does not exist in this
business.". Restoring one already on offer changes nothing. In the archived view the row does not offer
Edit or Archive and tapping it opens nothing.
Involved: SERVICE-F04

### SERVICE-F06 Add many services in one go
<!-- from WORKBOOK.md sha256:64390f26d787 -->
Status: done (assistant and API; there is no importer on screen)
Actor: manager, assistant
Screen: none
Steps:
1. Ask the assistant to create a list of services (up to 500), each with a name, a price, a duration
   and, if you want, a tax category and a category. The price of each one is always said (0 if it is
   free): if it is missing, the assistant asks for it before the card.
2. Before creating them, the confirmation card says each service by its name ("Services: Cut, Colour, Blow-dry";
   every one, also past four) and, below, the categories and the tax categories they
   take, once each ("Category: Hair", "Tax category: Service — generic · 21%").
3. The assistant answers how many were created.
In: the list of services.
Out: the services, all or none, each with its notice (`service.service.created`). What a line does not
say takes the Settings, as the single add does.
If it fails: a badly formed line, or one with a category or a tax category that do not exist, refuses the
whole batch before creating anything, with the reason of each line in its field (for example, the price
of the fourth line). Through the assistant, a category said in words that does not exist or that matches several
brings up no card: the assistant asks which one.
Involved: SERVICE-F01, SERVICE-F11

### SERVICE-F07 Create and edit categories
<!-- from WORKBOOK.md sha256:fbd2c51173dd -->
Status: done
Actor: manager, assistant
Screen: Categories
Steps:
1. In **Categories** tap **New category**.
2. Type the Name and, if you want, choose the Parent category and an Order.
3. Tap **Create category**. To change it, tap the row or its **Edit** ("Editing category —
   Colour"), change what is needed and tap **Save changes**. That window has its own address: with
   **Copy link** it goes to someone else, who opens it as it is, and Back closes it.
In: the live categories of the business.
Out: the category (`service.category.created`, `service.category.updated`), which shows in the Category
field of the service form and in the filter of the Category column. The lists and the till sort them by
Order and name.
If it fails: a name another live category already has (ignoring case and extra spaces) shows below the
field: "There is already a category with that name. Pick another name.". A category cannot be its own
parent nor hang from one of its children: "A category cannot hang from itself or from one of its
subcategories.". A deleted parent: "That parent category is not available: it does not exist in this
business or it has been deleted.". The reason of a field goes as soon as that field is corrected, even if another one says the same.
The link of a category that no longer exists says "That category does not exist in this business." and leaves the
list; whoever cannot edit categories sees the list, without the window, and the notice
"You do not have permission to open this.".
Involved: SERVICE-F01, SERVICE-F08, BASE-F114 (the ERPlora staff recover from a separate copy the categories the
business no longer has, each by this same creation)

### SERVICE-F08 Delete a category
<!-- from WORKBOOK.md sha256:a5dc1f4fc98a -->
Status: done
Actor: owner, administrator
Screen: Categories
Steps:
1. In the category's row tap **Delete**.
2. Read "Delete category" and, if it has services, how many will be left without a category.
3. Tap **Delete** (or **Cancel**). The row disappears.
In: the category and how many services on offer it has.
Out: the category deleted, not erased (`service.category.deleted`); its name becomes free. Its services
are left **without a category** and its subcategories move to hang from its parent (or become roots).
If it fails: in the confirmation, the reason (for example, "That category does not exist in this
business.").
Involved: SERVICE-F07, SERVICE-F02, BASE-F114 (from a separate copy, the deleted category comes back as a new one,
with the lost services inside it and with what the business kept where deleting it left it: its services without a
category and its subcategories where it hung, which Recoveries counts apart ("Service links to categories",
"Subcategory links to categories"). What the business moved since stays where it is, and Recoveries says so in the
category's notes; what it changed without moving it while the category came back also stays as the business left
it, and Recoveries counts it "not created" with its reason. If it is asked again, the category is the business's
already and is not filled: what the business took out of it since stays out; if the recovery that brought it back
failed halfway, asking for it again from the same copy fills it with what the business keeps untouched)

### SERVICE-F09 Sell a service at the till
<!-- from WORKBOOK.md sha256:61c94280c58e -->
Status: done (Sales does it, SALE-F38)
Actor: employee
Screen: Sales: Sell
Steps:
1. In the till's strip of categories, **All** and **Services** show each service on offer with its price
   and its duration (they also show in the search).
2. A **Not configured** service shows with the mark "VAT missing" and is not sold.
3. A service that is not at a fixed price asks for the amount, with its price as a suggestion.
In: the services on offer, their pricing and their tax category.
Out: the sale line with the service; Services records nothing for selling a single service.
If it fails: Sales says it (SALE-F38).
Involved: SALE-F01, SALE-F38

### SERVICE-F10 Give the catalogue to Appointments, Sales, Online booking and Price Lists
<!-- from WORKBOOK.md sha256:81d94cbd9378 -->
Status: done
Actor: system, assistant
Screen: none
Steps:
1. Whoever books (the Appointments agenda and the Online booking page), charges (the Sales till) or sets
   prices (Price Lists) does not open Services: they read its list of services on offer or one service.
2. The list brings only the services on offer, with name, pricing, price, minimum and maximum, duration,
   buffer, whether it is bookable, its category and its tax category (and whether it lacks one); also
   the ones that have no tax category yet, marked.
In: the catalogue.
Out: nothing; Services does not keep who reads it.
If it fails: each reader decides.
Involved: APPOINTMENT-F01, SALE-F01, ONLINE_BOOKING-F01, ONLINE_BOOKING-F07, PRICING-F07,
WHATSAPP_INBOX-F21, INVOICE-F47

### SERVICE-F11 Change the Services settings
<!-- from WORKBOOK.md sha256:24c8822034fa -->
Status: done
Actor: owner, administrator
Screen: Settings
Steps:
1. Open **Services → Settings**.
2. Change the fields and tap **Save**.
3. "Settings saved." shows.
   What is changed while it is saving is not lost: it stays on screen, still to save.
4. Leaving **Services → Settings** with a change not saved first asks "Discard changes?": "Keep editing" keeps it and
   "Discard changes" leaves without it, and the settings, opened again, show as saved.
In: the saved settings (or the factory ones).
Out: the settings (`service.settings.updated`). The duration, the buffer after each appointment, the online
booking and the default tax category are taken by every new service that does not give them (form,
assistant, API and add in one go); the form brings the default tax category chosen.
"Show prices" and "Show duration" are used by the Online booking page: without them it does not show the
price or the duration of each service.
If it fails: the reason below the field, once (a duration of 0, a tax category that does not exist): the
notice "The settings could not be saved." above "Save" does not repeat it. As in the form windows, the notice goes as soon as something is changed and
a field's reason as soon as that field is corrected; both come back if the next try is refused too. A
refusal that names no field goes with the first change.
Involved: SERVICE-F01, SERVICE-F06, ONLINE_BOOKING-F01

### SERVICE-F12 Create a voucher
<!-- from WORKBOOK.md sha256:bef9cee25ecc -->
Status: done
Actor: manager, assistant
Screen: Packages
Steps:
1. Tap **New package**.
2. Type the Name ("5 haircuts voucher"). Choose the Discount type and its value, and a Closed price if
   you want one.
3. Set the Validity (days), which counts from the purchase (empty = never expires), and the **Uses**: the
   sessions the voucher gives in total (empty = unlimited). A figure can be typed with its thousands mark:
   "1.000" days in Spanish are a thousand, and so in the Uses and the Sessions.
4. In "Services included" choose each Service (the ones on offer) and its Sessions; **Add service** adds
   another row and "Remove line" removes it.
5. Tap **Create package**: it shows in the table as **Active** with its number of lines.
In: the services on offer.
Out: the voucher in the catalogue (`service.package.created`). When it is spent, any service of its lines
uses up one of its "Uses".
If it fails: with no service at all, "Add at least one service: a package with no lines cannot be
redeemed."; a repeated service, an archived one or one that does not exist; an unreadable or negative
amount, below its field; a name another live voucher already has, "There is already a package with that
name. Pick another name.". The reason of a field goes as soon as that field is corrected, even if another one says
the same, and the one of the lines as a whole (a repeated service), below them, as soon as a line is changed, added or removed. "Create package" (and "Save changes" when editing it) is grey while
the business has not yet said its currency, because the closed price and the discount are read in it
(without it, "1500" yen would be saved as 150,000); until then, leaving the closed price or the discount keeps it as
typed, without inventing decimals for it or judging it: "¥9500" or "7,50 zł" are not marked red as "This is not an amount", and as soon as the currency arrives they are read in it. If the currency cannot be read, the window says so ("The business's currency could not be read", with the
reason) and offers "Retry", which asks for it again; as soon as it arrives, the button lights up.
Only the discount of the chosen type counts: what was typed in the other one before changing the Discount type is not
read and does not stop the saving (nor when editing the voucher).
Involved: SERVICE-F14, SERVICE-F22

### SERVICE-F13 Edit or delete a voucher
<!-- from WORKBOOK.md sha256:49d6de38dc59 -->
Status: done
Actor: manager (edit), owner and administrator (delete)
Screen: Packages
Steps:
1. Tap the row or its **Edit** ("Editing package — 5 haircuts voucher"): change Name, Discount, Closed price,
   Validity or Uses; the lines are not changed. Tap **Save changes**. That window has its own address: with **Copy link** it goes to someone else, who opens it as it is, and Back
   closes it.
2. To take it off the catalogue tap **Delete** and confirm.
3. To see what was sold of a deleted voucher, in **Filters** choose **Deleted** in Status.
In: the voucher of the catalogue.
Out: when editing, the changed voucher (`service.package.updated`); "Uses" and "Validity" apply to the
future sales, the vouchers already sold keep what was sold; the new name also shows on them.
When deleting (`service.package.deleted`), the voucher leaves the catalogue and can no longer be granted;
the ones already sold are still spent, adjusted and voided the same. A deleted voucher nobody bought shows
in no view.
If it fails: when saving, inside the form, the reason ("That package does not exist in this business." if
it was deleted in the meantime) or the same ones as when creating it, below their field; when deleting, the reason in
the confirmation. The link of a voucher that no longer exists says "That package does not exist in this business."
and leaves the list; whoever cannot edit the vouchers sees the list, without the window, and the notice
"You do not have permission to open this.".
Involved: SERVICE-F12, SERVICE-F16

### SERVICE-F14 Sell a voucher to a customer
<!-- from WORKBOOK.md sha256:1460062e2c72 -->
Status: done — the grant, through the assistant and the API; not the sale at the till (see "What is left out")
Actor: employee, manager, assistant
Screen: assistant
Steps:
1. Ask the assistant to grant the voucher to the customer (by her name or her phone), with the amount
   charged and the sale that charged it. If that sale charged several lines, also which of them.
2. The assistant's confirmation card puts first the voucher, the customer and the sale by its number
   ("20261014-0007"), and then the line by what it charges and the amounts; confirm it.
3. The voucher shows in **Sold vouchers** of that voucher (SERVICE-F16).
In: the voucher of the catalogue, live and active, and the customer (Customers).
Out: a sold voucher with the owner, the date, the amount and the "Uses" and the "Validity" of the
catalogue frozen; the expiry counts from that moment (`service.grant.granted`). No tax document comes
out: the sale of the voucher issues it. Saying the sale, that part of its line stops being production of whoever
sold it: the commission goes on the sessions done (SALE-F28). Without saying it, the voucher is granted all the
same, but its sessions count for nobody (SERVICE-F24): its money may already count for whoever sold it. It can
be said later (SERVICE-F36).
If it fails: "Pick the customer this voucher belongs to…" if it is not said; "That package does not exist
in this business." if the voucher was deleted or is deactivated; a purchase date in the future, "A voucher
cannot be bought in the future." (extending a voucher is **Adjust**, SERVICE-F18), and one without a time
zone, asking for it; a customer name that fits several, the list to choose from. From the sale: "That sale
charged several lines: say which one paid for the voucher: …", "That line is not in that sale.", "That line has
… left to pay for vouchers: it cannot pay for one of ….", and "That sale was voided: it paid for no voucher.";
whoever cannot charge cannot say it. Nothing is granted.
Involved: CUSTOMER-F01, SALE-F28, SERVICE-F24, SERVICE-F36

### SERVICE-F15 Look up a customer's vouchers
<!-- from WORKBOOK.md sha256:f53c310c46e4 -->
Status: done (assistant and API)
Actor: employee, manager, assistant
Screen: assistant
Steps:
1. Ask the assistant about the customer's vouchers, by her name or her phone.
2. It answers one row per purchase, with the voucher, the date, what was paid, the sessions used and the
   ones left, when it expires and whether it already expired or was voided; also those of a card merged
   into hers.
In: the customer (Customers) and her sold vouchers.
Out: nothing; read only.
If it fails: if the name fits several customers, the assistant says which and asks to choose; if it does
not find her, it says so.
Involved: SERVICE-F14, SERVICE-F28, CUSTOMER-F01

### SERVICE-F16 See who has bought a voucher
<!-- from WORKBOOK.md sha256:57f91ce9947a -->
Status: done
Actor: employee, manager, assistant
Screen: Packages
Steps:
1. In the voucher's row tap **Sold vouchers** (for a deleted one, with Status on **Deleted**).
2. One row per purchase shows, the most recent first.
3. A purchase charged with its sale names it in Sale by the number Sales names it by, "20261124-0001".
   Whoever cannot see that sale (Sales off, or a sale that is not theirs) sees the row without a sale.
4. The table goes in pages; **Close** goes back to the list of packages.
In: the purchases of that voucher and the name of each customer (Customers); for a deleted card, its
identifier; the number of the sale of each purchase, from Sales' read of the sale.
Out: nothing; read only. **Spend a session** (SERVICE-F21), **Adjust** and **Void** show where they apply and
for whoever may.
If it fails: empty, "Nobody has bought this voucher yet."; if it cannot be read, "Could not load the sold
vouchers" with the reason.
Involved: SERVICE-F17, SERVICE-F18, SERVICE-F21

### SERVICE-F17 Void a voucher sold by mistake
<!-- from WORKBOOK.md sha256:e2d96abf1328 -->
Status: done
Actor: manager, assistant
Screen: Packages
Steps:
1. In **Sold vouchers**, on the wrong purchase tap **Void** (it only shows if no session has been
   spent).
2. Read "Void this voucher?": "The voucher of customer Lucía Pérez (€45.00) stops being usable and stays
   in the list as voided. The money is not given back here: if it was paid, refund the sale from Sales
   with a return.".
3. Type the Reason (required) and tap **Void**.
In: the purchase and the reason.
Out: the voucher can no longer be spent and stays as a trace, with who (by their name or, if they have
none, by what goes before the @ of their email, never the whole email), when and the reason (`service.grant.voided`). It moves no money and issues no document. If a line of a sale paid for it, that part
counts for whoever sold it again, until a refund says otherwise (SALE-F28).
If it fails: without a reason, tapping **Void** marks the Reason with "Fill in this field." and voids
nothing; "That voucher was already used: it cannot be voided." or "That voucher was already voided.". If
another till spends a session at the same time, the void waits and gets the real reason. The assistant and
the API, without a reason, get "Say why this voucher is being voided: the reason stays on its record.".
Involved: SERVICE-F16, SALE-F28, SALE-F32, BASE-F119

### SERVICE-F18 Give sessions, extend the expiry or correct the balance
<!-- from WORKBOOK.md sha256:42281d0de743 -->
Status: done
Actor: manager, assistant
Screen: Packages
Steps:
1. In **Sold vouchers** tap **Adjust** on a live purchase with a session limit or an expiry.
2. Choose **Add sessions** or **Remove sessions** and how many (up to 100; removing, up to the ones it has
   left), and/or "Days to extend" (up to 366).
3. Type the Reason and check how it is left, for example "After the adjustment: 4 sessions left · expires
   12/31/2026" ("1 session left"). Removing more sessions than it has left shows no balance, and tapping
   **Adjust** says "You cannot take away more sessions than the customer has left.".
4. Tap **Adjust**.
In: the purchase, the quantities and the reason.
Out: a separate movement with who, when, how much and why (`service.grant.adjusted`), which shows in
**Movements** as **Courtesy** or **Correction**; the purchase is not rewritten. It revives an expired or
used-up voucher. The sessions already delivered keep their value; the ones left share what is left of the
price (SERVICE-F24).
If it fails: tapping **Adjust** with something not filled in adjusts nothing and marks each missing field
with "Fill in this field.": an empty Reason and, with no sessions nor days, "Sessions to add" ("Sessions to
remove" when removing; on a voucher with no session limit, "Days to extend"). Removing more than it has
left, "You cannot take away more sessions than the customer has left."; a voucher voided meanwhile, "That
voucher was already voided.". The assistant and the API also get "Say why this voucher is being adjusted…",
"Add or remove at least one session, or add at least one day.", "That voucher has no session limit…" and
"That voucher never expires…": the window offers no sessions to a voucher with no limit nor days to one
that never expires. The reason of a field goes as soon as that field is corrected, even if another one says the same.
What is said on top of the window goes with the first change.
If the server's answer does not arrive (the connection is cut): "We couldn’t confirm whether the voucher was adjusted.
Adjusting again won’t adjust it twice."; pressing **Adjust** again, if the adjustment had already been made, keeps that
one and no more sessions are given or taken. If something is changed first and it had already been made, no other one
is made: "This adjustment was already made, as it was before your latest changes: it is in the voucher's movements.
Adjusting again makes another one.".
Involved: SERVICE-F16, SERVICE-F20

### SERVICE-F19 See a voucher's movements
<!-- from WORKBOOK.md sha256:649e0d8e6c98 -->
Status: done
Actor: employee, manager, assistant
Screen: Packages
Steps:
1. In the voucher's row tap **Movements**.
2. Each delivered session and each adjustment shows, the most recent first, in pages, each movement only once
   even if several carry the same time.
3. A session spent saying who did it names her in Professional, "Ana López"; if her name changes in Staff, the
   row says it at once.
4. A session spent outside the checkout says in Who and why who spent it and, if one was written, the Note:
   "Spent by Bea Ruiz — done at the basin"; one of the till leaves it blank, because its sale already
   says why.
5. A session charged at the till says in Sale its sale by the number Sales names it by,
   "20261123-0003", also one given back, and the professional of its line (or the check's, when the line
   says nobody), as Sales counts what each one did. Whoever cannot see that sale (Sales off, or a sale
   that is not theirs) sees the row without a sale.
In: the sessions and the adjustments of that voucher; who spent each session outside the checkout and its note;
the name of each session's professional (Staff); the number and the professional of the sale of each session of
the till, from Sales' read of the sale.
Out: nothing; read only.
If it fails: empty, "This voucher has not been used yet."; if it cannot be read, "Could not load the
movements" with the reason.
Involved: SERVICE-F18, SERVICE-F21, SERVICE-F22

### SERVICE-F20 A voucher expires
<!-- from WORKBOOK.md sha256:53fc29587d66 -->
Status: done
Actor: system
Screen: none
Steps:
1. A voucher with "Validity (days)" expires that number of days after its purchase, plus the days given
   with **Adjust**.
2. From that moment spending it is refused with "This voucher has expired."; its unused sessions stay
   and **Adjust** revives it.
In: the purchase date, the validity sold and the days given.
Out: nothing is written when it expires.
If it fails: nothing fails when it expires; spending it afterwards is refused with "This voucher has
expired.".
Involved: SERVICE-F18, SERVICE-F21

### SERVICE-F21 Spend a session outside the checkout
<!-- from WORKBOOK.md sha256:f917320fc6ed -->
Status: done
Actor: employee, manager, assistant
Screen: Packages, assistant
Steps:
1. In **Packages**, in the voucher's row tap **Sold vouchers** and, on the customer's purchase, **Spend a
   session**. The button shows on a voucher neither voided nor expired and with a session left (or with no limit):
   on an expired or used-up one the row already says so, and **Adjust** gives it days or sessions back.
2. The dialog checks when it opens, and each time you change the service, whether it can be spent: if not, it says
   why ("This session cannot be spent" and the reason) and **Spend session** cannot be tapped; if so, it shows the
   balance, "3 sessions left · 2 after this one".
3. Choose the **Service** that was done (among those the voucher covers; with a single one it is already chosen),
   if you want the **Professional** who did it and a **Note**, and tap **Spend session**. The dialog closes and the
   row's balance drops at once. With something chosen or typed, **Cancel**, the "×", Escape or a tap outside ask
   "Discard changes?" first.
4. With the assistant: if you want, ask it first whether a session of that voucher could be spent and why not.
5. Ask the assistant to spend a session of a voucher the customer bought, and if you want say which
   service was done, which professional did it ("Ana did it") and link it to the appointment or the sale.
6. The assistant's confirmation card names the voucher, the service and the professional and, if you link them, the
   appointment as Appointments' cards say it ("Lucía Pérez · Tuesday, Nov. 3, 2026 · 10:00 · Ana López") and the sale
   by its number; confirm it.
In: the purchase of the voucher; the service and the professional of Staff's team who did it; the
appointment and the sale, as a reference.
Out: a **Delivered** session at once (`service.grant.redeemed`), which counts against the "Uses" and takes
its share of the price (SERVICE-F24). If it says who did it, the session keeps it and what it is worth counts in
that professional's production in Sales, on the business day it is spent, and with it in their commission
(SALE-F28, STAFF-F21), just like the one spent at the checkout. A session of an unlimited voucher has nothing to
divide by: it is worth what that professional charges for the service (their own price or the service's), like
the checkout's line; without the service said, it adds nothing. Without saying who did it, it counts in nobody's
production. Without Sales in the business, the session is spent all the same and keeps who did it, but there is
no production to count it in. It issues no tax document.
If it fails: "This voucher was voided: it can no longer be used.", "This voucher has no sessions left.",
"This voucher has expired.", "This voucher does not cover that service. A voucher of haircuts pays for
haircuts, not for the shampoo." or "That voucher sale does not exist in this business.". In the dialog, the reason
shows before spending, under "This session cannot be spent" ("This voucher was voided: it can no longer be used.",
"This voucher has expired.", "This voucher has no sessions left." or "This voucher does not cover that service.":
seen by whoever had the sheet open when another till spent the last session or the voucher expired);
if it cannot be checked, "The voucher could not be checked" with the reason, and on spending the server decides;
its refusal stays in the dialog without losing what was chosen. A professional who is
not on the team (or has already left), "That staff member does not exist in this business."; a name that fits
several, "There are several staff members called "…": …. Say which one.". Nothing is spent. Two tills that
spend the last session at the same time go in line and the second one gets the real reason.
If the server's answer does not arrive (the connection is cut): "We couldn’t confirm whether the session was spent.
Spending it again won’t spend it twice."; pressing **Spend session** again, if it had already been spent, keeps that one
(also when it was the last) and the voucher loses no other. If something is changed first and it had already been
spent, no other one is spent: "This session was already spent, as it was before your latest changes: it is in the
voucher's movements. Spending again spends another one.".
Involved: SERVICE-F16, SERVICE-F19, SERVICE-F20, SERVICE-F24, SALE-F28, STAFF-F21

### SERVICE-F22 Pay a line with a voucher
<!-- from WORKBOOK.md sha256:0f3aa2abf391 -->
Status: done (with Sales, SALE-F27)
Actor: employee, manager
Screen: Sales: Charge
Steps:
1. With the customer assigned to the check, open the checkout. In "Lines paid another way", each line of
   a service shows "Pay this line with a voucher" with the vouchers of that customer that cover that
   service, have sessions and have not expired (also those of a voucher deleted from the catalogue and
   those of a card merged into hers). A line of several units is split first ("Split into {n} lines").
2. The voucher that is spent first comes chosen, with the why: first one with counted sessions before an
   unlimited one, then the one that expires first, the one already started, the one with fewer sessions
   left and the one bought first. With two or more it says "{count} valid vouchers". Tap another card to
   spend another one.
3. Check "{before} sessions left · {after} after this one" and tap **Spend one session**.
4. "{name}: session spent. {after} left." shows and the line goes to 0.00 € with "Already paid ·
   {name}"; the amount of the checkout goes down. **Undo** gives it back while the sale is not charged.
5. Charge the rest with its method (SERVICE-F24). Closing the checkout, parking the check or reloading
   the screen changes nothing: the mark lives on the check's line, so on coming back the line is still
   paid with the voucher and the slot shows the session spent with **Undo**.
In: the customer, the check, the line and its service (Sales); the customer's vouchers (Services).
Out: a **Held** session for that line for one day (`service.session.reserved`), which counts as used and
can no longer be spent on another line; the check's line, paid with the voucher. It issues no tax
document: the voucher was declared when it was sold.
If it fails: if the vouchers cannot be read, "The customer's vouchers could not be loaded. Try again
before charging the full price." with **Retry**, never "has no vouchers". With no vouchers: "This
customer has no voucher that covers this service.". When spending: "This voucher has no sessions left.",
"This voucher has expired.", "This voucher was voided: it can no longer be used." or "This voucher does
not cover that service…". If another till spends the last session at the same time, the second one waits
and gets the real reason. **Undo** after charging: "That voucher session can no longer be released: the
sale is charged. Giving it back is a refund.". Without Services active, or without permission to spend
sessions, the slot does not show.
Involved: SALE-F27, CUSTOMER-F17

### SERVICE-F23 Release the session if the line or the check goes away
<!-- from WORKBOOK.md sha256:b8522dd468d3 -->
Status: done
Actor: employee, manager
Screen: Sales: Sell, Charge
Steps:
1. Whoever charges taps **Undo** in the slot, removes from the check the line paid with the voucher,
   voids it if it was already sent to the kitchen or deletes the whole check.
2. Sales releases the held session of that line in the same operation.
3. In **Movements** the session shows as **Released**.
In: the held session of the line (the check's line keeps it).
Out: the session back in the voucher at once (`service.session.released`). Releasing a session already
released or expired changes nothing. Splitting or joining checks does not touch it: the session goes with
its line.
If it fails: a session already charged is not released (see above). If Services is not active at that
moment, the line is removed all the same and the session comes back on its own after one day
(SERVICE-F25).
Involved: SALE-F18, SALE-F20, SALE-F27

### SERVICE-F24 Mark the sessions as spent when charging
<!-- from WORKBOOK.md sha256:3b5846f1212d -->
Status: done (not granting the vouchers sold on the receipt: see "What is left out")
Actor: employee, manager
Screen: Sales: Charge
Steps:
1. A check (whole or some lines) with lines paid with a voucher is charged.
2. In the same operation as the charge, Sales marks as **Delivered** the session of each line paid with a
   voucher that goes into that charge, linked to the sale. The lines that do not go into this charge keep
   their held session for when they are charged (SALE-F22).
3. From that moment the session is no longer released: it only comes back with a refund (SERVICE-F26) or
   by voiding the sale (SERVICE-F27).
In: the held sessions of the charged lines, the sale and its customer (Sales).
Out: the sessions spent for good and linked to the sale (`service.session.settled`). Repeating the charge
with the same key does not spend twice. Each session keeps **what it is worth**, which does not move again:
what is left of the price paid ÷ the sessions it has left to deliver, to the cent (half a unit rounds up).
100.00 € in 3 sessions is 33.33 + 33.34 + 33.33: what is delivered adds up to exactly what was paid, also
with courtesies, corrections and sessions given back. A voucher given away (0 €) gives 0, and one with no
limit has nothing to divide by and gives no value. A voucher with an amount that does not say the line that
charged it gives 0 (SERVICE-F14), like those sold before this figure existed, until it is said (SERVICE-F36). Sales keeps it on the line for the
production of whoever does it (SALE-F28).
If it fails: nothing is charged and the check stays the same if a session is no longer held ("The session
held from «{name}» is no longer held (its day passed or it was released). Take the voucher off the line
and apply it again."), or if the sale is not the voucher owner's ("The voucher «{name}» belongs to another
customer: charge the sale to its owner or take the voucher off the line."). If Services is not active in
the business, it is not charged either.
Involved: SALE-F01, SALE-F22, SALE-F27, SALE-F28

### SERVICE-F25 The held session nobody charges comes back on its own
<!-- from WORKBOOK.md sha256:3c35f90557ca -->
Status: done (on reading and with the scheduled task)
Actor: system
Screen: none
Steps:
1. A session held in a checkout has one day to be charged (for example, a check parked and forgotten).
2. After that deadline it stops counting in the voucher's balance at once; the scheduled task marks it as
   **Expired** in **Movements** in the first hour after it is due. While no session is held, the task does not
   run.
3. If someone goes back to that check, the line is still marked, but charging it is refused
   (SERVICE-F24): the voucher is undone and applied again.
In: the held sessions not charged and their deadline.
Out: the session back in the voucher (`service.session.expired`, one per session, when the task marks
them).
If it fails: if the task does not run, the session comes back all the same once the deadline passes: the
balance does not count it.
Involved: SALE-F17

### SERVICE-F26 Give the session back when the sale is refunded
<!-- from WORKBOOK.md sha256:ed0bc100d33e -->
Status: done (with Sales, SALE-F32)
Actor: manager
Screen: Sales: Refund
Steps:
1. In **Sales**, tap **Refund** on the sale (also on one paid entirely with a voucher, at 0.00 €).
2. In "What goes back", each line paid with a voucher says "Already paid · {name}". Tick it: "The
   session goes back to {name}.".
3. Tap the refund button: the session alone can be given back, with no money.
In: the sessions spent in that sale (each line of the sale keeps them).
Out: the session back in the voucher, with who, when and the refund document
(`service.session.returned`); in **Movements**, **Given back**. Its share of the price goes back to the
voucher for the sessions left. It moves no money and issues no
document; if the voucher has already expired, the session is recorded but cannot be spent until it is
extended (SERVICE-F18). The same refund repeated gives back a single session.
If it fails: "That session was already given back by another refund.". If Services is not active in the
business, the whole refund is refused.
Involved: SALE-F31, SALE-F32

### SERVICE-F27 Give the session back when the sale is voided
<!-- from WORKBOOK.md sha256:b54cc6602a6a -->
Status: done (not voiding the vouchers sold in it: see "What is left out")
Actor: manager
Screen: Sales: Void sale
Steps:
1. A manager voids a charged sale in Sales (SALE-F30).
2. In the same operation, each session spent in that sale goes back to its voucher, even if it has
   expired.
3. In **Movements** each one shows as **Given back**, with who voided it, the time and the reason.
In: the voided sale, who and the reason; the sessions spent in that sale.
Out: the sessions back in their voucher (`service.session.returned`), and their share of the price with
them. It moves no money and issues no tax document.
If it fails: repeating the void does not give back twice. If Services is not active in the business, the
sale is not voided and the window says so.
Involved: SALE-F30

### SERVICE-F28 Merge two cards: the vouchers move to the one that stays
<!-- from WORKBOOK.md sha256:5391c3f584a7 -->
Status: done
Actor: system
Screen: none
Steps:
1. In Customers someone merges two cards of the same person.
2. At once, the vouchers of the absorbed card already show among those of the one that stays
   (SERVICE-F15) and the checkout accepts them: none is left invisible or unspendable, and none shows
   twice.
3. Within a few seconds, Services moves to the card that stays every voucher of the absorbed one (live and
   voided), with their sessions and their adjustments.
In: the card that stays and the absorbed one (Customers announces it: `customer.customer.merged`).
Out: the vouchers pointing to the card that stays (`service.grant.reassigned`); if two purchases are of
the same voucher, two stay, each with its balance and its expiry.
If it fails: repeating the notice changes nothing.
Involved: CUSTOMER-F13, SERVICE-F15, SERVICE-F22

### SERVICE-F29 Delete or anonymise a card: its vouchers are left with no customer
<!-- from WORKBOOK.md sha256:1d8fc80611c9 -->
Status: done
Actor: system
Screen: none
Steps:
1. In Customers an administrator deletes a card or erases its personal data.
2. Its live vouchers go to **Vouchers with no customer** (SERVICE-F30) with the date it was deleted.
3. If its personal data was erased (GDPR), Services empties the free texts of its vouchers: the note of
   the purchase, the reason of a void, the reason of each adjustment and the note and the return reason
   of each session.
4. If ERPlora's staff recover a deleted card from the separate copy (CUSTOMER-F33), its vouchers leave
   **Vouchers with no customer** and go back to her name at once, also on an open screen; sessions and balances do
   not change. An anonymised card never comes back.
In: the deleted or anonymised card (Customers; when anonymising it announces `customer.customer.erased`; when it is
recovered, `customer.customer.restored`).
Out: the voucher keeps the reference of the card, which is what matches it with the sale that paid for
it; sessions, amounts and movements do not change. When anonymising, the free texts emptied
(`service.grant.erased`). The voided ones do not show in the list.
If it fails: repeating the notice changes nothing.
Involved: CUSTOMER-F07, CUSTOMER-F16, CUSTOMER-F33

### SERVICE-F30 Rescue the vouchers with no customer
<!-- from WORKBOOK.md sha256:333f9734ac24 -->
Status: done (the list; a voucher is not moved to another card)
Actor: manager
Screen: Packages
Steps:
1. Tap **Vouchers with no customer**.
2. Each voucher whose card was deleted or anonymised shows, the most recent first. There
   is no name, email or phone.
3. To give the money back, find the sale in **Sales** and make a refund; to void the voucher if it was not
   used, open it from **Sold vouchers** of that voucher, where it shows with its reference.
In: the live vouchers of deleted or anonymised cards.
Out: nothing; read only.
If it fails: empty, "No voucher has lost its customer."; if it cannot be read, "The vouchers with no
customer could not be loaded.".
Involved: SERVICE-F29, SERVICE-F17

### SERVICE-F31 Assign a professional to a service
<!-- from WORKBOOK.md sha256:28296e4926bd -->
Status: done
Actor: manager, assistant
Screen: Services (Editing service)
Steps:
1. Open the service: in "Professionals who perform it" the list shows, or "Nobody assigned yet: the whole
   bookable team may perform it.".
2. In "Add professional…" choose someone from Staff (the ones who do not have it yet show) and, if you
   want, their own "Minutes (optional)" and their own price, in the business's currency: "Price (EUR,
   optional)" in Spain; "Price (optional)" while the business has not answered.
3. Tap **Assign**, or the window's **Save changes**, which assigns them with the rest. Closing the window with someone
   chosen, or with minutes or a price typed, and not assigned asks "Discard changes?".
In: the service and the card of the professional (Staff).
Out: the assignment, active and not main (`service.assignment.assigned`). Appointments reads it to filter
the professionals of a service and to take their own duration and price, and Sales charges that own
price (SALE-F38). Assigning the same person again (assistant or API) changes their minutes and their
price; their main service only changes if it is said.
If it fails: inside the section, "That staff member does not exist in this business.", a name that fits
several (the list to choose from) or the amount unreadable or negative. **Save changes** with minutes or a price typed
and nobody chosen saves nothing and says so in "Add professional…": "Choose the professional, or clear their minutes and
price.". What the Hub refuses of the minutes or the price is said under that field of "Add professional…", with its reason
(minutes at 0: "Ensure this value is greater than or equal to 1."), besides the notice above, and goes once that field
is corrected. **Assign** is off while the
business has not yet said its currency: the own price is read in it, and without it "1500" yen would be
saved as 150,000 (leaving the own price keeps it as typed, without inventing decimals for it or judging it: "¥1500" or "12,50 zł" are not marked red as "This is not an amount", and as soon as the currency arrives they are read in it); if it cannot be read, "Editing service" says so at the top ("The business's currency
could not be read", with the reason) and offers "Retry"; as soon as it arrives, **Assign** lights up.
While the list arrives it shows
"Loading…"; if it cannot be read, "The professionals could not be loaded." with the reason and
"Retry", never "Nobody assigned yet".
Involved: STAFF-F01, SALE-F38, BASE-F114 (from a separate copy, a service brought back comes back assigned, by this
same operation, to whoever performed it and the business still has on its staff; whoever it does not, Recoveries names
with why)

### SERVICE-F32 Change or remove a professional from a service
<!-- from WORKBOOK.md sha256:bcece2dcb1db -->
Status: done
Actor: manager, assistant
Screen: Services (Editing service)
Steps:
1. In "Professionals who perform it", change the "Minutes (optional)" or the own price ("Price (EUR,
   optional)" in Spain) of a person and tap **Save**, or the window's **Save changes**, which saves it with the
   rest. What is changed while it saves stays as typed, unsaved.
2. Tap "Make it their main service": "Main service" shows (one per person, the previous one stops being
   it).
3. Turn off "Performs it" so that they stop doing it without removing them, or tap "Remove".
4. If a person leaves in Staff, they stop showing at once in "Professionals who perform it"
   and in who can perform the service in the agenda, and within a few seconds Services removes them on its own from
   every service they performed.
In: the assignment.
Out: the change (`service.assignment.updated`, `service.assignment.removed`). A person leaving in Staff
removes them from every service they performed.
If it fails: "That assignment does not exist in this business.". What the Hub refuses of the minutes or the price is
said under that field in that person's row, with its reason (minutes at 0: "Ensure this value is greater than or equal
to 1."), and goes once it is corrected; typing in another row does not take it away. **Save** waits, off, for the
business's currency, like **Assign**: the own price is read in it.
Involved: SERVICE-F31, SERVICE-F33, STAFF-F06

### SERVICE-F33 Know who can perform a service
<!-- from WORKBOOK.md sha256:76b371301554 -->
Status: done
Actor: system, assistant
Screen: none
Steps:
1. Whoever books asks which professionals can perform a service.
2. Services answers with the **Active** and **Bookable** people with an active assignment for that
   service, with their own duration and price, the ones whose main service it is first and then by name.
In: the service.
Out: the list, read only. Empty means "nobody declared" or "whoever has it is not active and bookable":
the rule "then the whole bookable team does it" belongs to Appointments.
If it fails: a service that does not exist, "That service does not exist in this business.".
Involved: SERVICE-F31, APPOINTMENT-F01

### SERVICE-F34 Choose a service's image from the library
<!-- from WORKBOOK.md sha256:b3e04f876800 -->
Status: done
Actor: manager, assistant
Screen: Services
Steps:
1. In the service's form (**New service** or "Editing service — Women's haircut"), under "Photo", tap "Choose
   from the library": the "Image library" window opens with the search box "Search image…" already filled in
   with the service's name; among the sector tabs, the same as in Inventory, "Hair" and "Beauty" come
   first.
2. Search in Spanish or in English ("highlights", "balayage", "manicure"): the search looks at each
   image's title and synonyms, never at its file name. Tap one: the window closes and the form shows it
   under "Photo", with "Change" and "Remove photo".
3. Tap **Create service** or **Save changes**: the photo stays on the service. Closing the form without
   saving discards it.
4. Through the assistant: "put a photo on the women's haircut". The assistant shows up to five
   candidate images by their title alone, without their internal code, and asks which one; it never
   sets one on its own. When one is chosen, it asks for the confirmation card and sets it.
In: the service and the ERPlora image library, the same one Inventory uses (INVENTORY-F30).
Out: the service with its image from the library; the business keeps no copy, only which one it is, and
it uses none of its plan's space. Services announces the change (`service.service.updated`). The service's
tile at the till shows the photo, with the initials when there is none or it does not load, like an
item's (INVENTORY-F32). "Remove photo" leaves it with its initials. The hair salon templates bring each
service with its image. The candidates come from `service.service.suggest_image`, the search is
`base.catalog_image.search` and `service.service.set_image` sets or removes the photo.
If it fails: if the library does not answer, "The image library could not be loaded." with "Retry", and
the service can still be saved without a photo. No results: "No image matches your search. Try another
word or upload a photo.". An image the library no longer has is refused on saving the photo: the form
says "The service has been saved, but the photo has not: That image is no longer in the library. Choose
another one." with "Retry", and the service keeps the photo it had (through the assistant or the API
nothing is saved). Whoever may not edit services does not see "Photo", and the app refuses it through the
assistant or the API too.
Involved: SERVICE-F01, SERVICE-F02, SERVICE-F09, SALE-F38, INVENTORY-F30, INVENTORY-F32, BASE-F114

### SERVICE-F35 Upload the service's own photo
<!-- from WORKBOOK.md sha256:051a0b90b553 -->
Status: done
Actor: manager
Screen: Services
Steps:
1. In the service's form, under "Photo", tap "Upload photo" and choose an image from the device (on a
   phone or a tablet, also with the camera): JPG, PNG or WebP up to 2 MB.
2. The form shows it under "Photo", cropped to a square, with "Change" and "Remove photo".
3. Tap **Create service** or **Save changes**: the service is saved and then its photo ("Uploading
   photo…"). Closing the form without saving discards it.
In: the chosen image and the service.
Out: the photo, converted to a 512 × 512 WebP (cropped at the centre), in the business's folder, which only
the business's people see and which counts towards its plan's space. Services announces the change
(`service.service.updated`) and the till shows it on the service's tile (INVENTORY-F32). Uploading
another one, choosing one from the library or "Remove photo" deletes the previous one from the folder;
archiving the service keeps it, in case it is restored (SERVICE-F05). When the business is exported
(BASE-F35) the photo travels inside the file and is copied to the business that imports it, like the
items' photos (INVENTORY-F33). The upload is `service.service.upload_image`, also through the API.
If it fails: next to "Photo", on choosing it, and nothing is uploaded: an image over 2 MB, "The photo
weighs more than 2 MB. Choose a lighter one."; a file that is not an image, "That file is not a photo.
Upload a JPG, PNG or WebP image.". If the service was saved and the photo was not, the form says so ("The
service has been saved, but the photo has not:" and the reason) with "Retry", and the service keeps the photo it
had; the reason is, with no space left in the plan, "There is no space left for that file: your plan includes…", with
your plan's space, and, if the store does not answer, "The photo could not be saved. Try again.". The form stays open
on the service already saved and **Save changes** can be pressed: "Retry" or **Save changes** save whatever was changed
afterwards on that same service (a new one is not created twice) and upload the photo again, and the form closes once
everything is saved. Choosing another photo takes away the notice about the previous one.
Involved: SERVICE-F01, SERVICE-F02, SERVICE-F04, SERVICE-F05, SERVICE-F09, INVENTORY-F31, INVENTORY-F33, BASE-F35

### SERVICE-F36 Say later which sale charged a voucher
<!-- from WORKBOOK.md sha256:e495eebfd2a9 -->
Status: done (assistant and API); in **Sold vouchers**, not (see "What is left out")
Actor: manager, assistant
Screen: assistant
Steps:
1. Ask the assistant to say which sale charged a voucher already sold to a customer (the voucher, by its name or its
   owner's) and, if that sale charged several lines, which of them.
2. The assistant's confirmation card names the voucher, the sale by its number ("20261014-0007") and the line by what
   it charges; confirm it.
3. From that moment, its sessions count for whoever does them (SERVICE-F24).
In: a sold voucher with an amount that does not say its sale yet, not voided, not expired and with sessions left to do
(or unlimited); the sale and, if it charged several lines, the line (Sales).
Out: the voucher says the sale and the line that charged it (`service.grant.sale_linked`). It counts **from that
moment**:
- The sessions already done keep what they were worth, 0: what a session is worth is fixed when it is done and never
  moves again, and the day it was done does not change.
- What is left of the price, which is all that was paid because those took nothing, is shared out among the sessions
  still to do, as always (SERVICE-F24): a voucher of 100.00 € for 5 sessions with 2 done gives 33.33 + 33.34 + 33.33
  to the three that are left.
- That part of the line stops being production of whoever sold it just as if it had been said when granting it
  (SERVICE-F14): on the day of that sale. So nothing counts twice and nobody's production goes below 0, and it is the
  same day that voiding the voucher (SERVICE-F17) or refunding the sale (SALE-F28) moves.
If it fails: "That voucher already says the sale that charged it."; "That voucher was given away: no sale charged it.";
"This voucher was voided: it can no longer be used."; "This voucher has expired: extend it with Adjust if sessions
are still to be done."; "This voucher has no sessions left to do: what it cost still counts for whoever sold it.";
with neither sale nor line, "Say which sale charged the voucher."; with Sales off, "Sales is not active in this
business.". From the sale, the same as when granting it (SERVICE-F14): "That sale charged several lines: say which one
paid for the voucher: …", "That line is not in that sale.", "That line has … left to pay for vouchers: it cannot pay
for one of …." (also if it already paid for another voucher) and "That sale was voided: it paid for no voucher.";
whoever cannot charge cannot say it. Nothing changes.
Involved: SERVICE-F14, SERVICE-F17, SERVICE-F24, SALE-F28, STAFF-F21

### SERVICE-F37 Fill in the business's own fields on a service and search by them
<!-- from WORKBOOK.md sha256:16868028c91b -->
Status: done
Actor: owner, administrator, manager
Screen: Services
Steps:
1. The business creates its fields in Settings · Fields, under "Fields of" "Services": the cabin, the supplies…
2. **New service** and "Editing service" show them under the photo, under "Custom fields", each with its shape. They are
   filled in and saved with the rest of the service.
3. The table's search also finds what the text ones say. The select and yes/no ones are filters; "No" includes the
   services that do not say it.
4. **Download** takes them, each in its column; in the table they are not a column.
In: the business's fields, from the platform.
Out: the service with its values (`service.service.created`, `service.service.updated`). They are internal data: they do
not show in the till, in Appointments, on a receipt or in Online booking. In a backup or a template the fields and their
values travel, each on the service with that name and category; those of an archived service stay, as the service does.
If it fails: the reason shows under its field and nothing of the service is saved: "This field is required.", "Enter a
number.", "Enter a valid date.". A required field is asked for when saving the form; adding several at once, or a create
of the assistant or the API that says none, do not ask for it.
Involved: BASE-F145, SERVICE-F01, SERVICE-F02

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:17b99712b5fa -->

Everything can be asked for through the screens, the assistant (by voice or by text, with the session of
whoever speaks) and the API, with the same rules and the same permissions. A service, a category or a
voucher are named by their id or by their name; a professional, by their name; a customer, by her name or
her phone. If a name fits several, it says which and asks to choose (409
`service.service_ambiguous`, `service.category_ambiguous`, `service.package_ambiguous`,
`staff.ambiguous_member`, `customer.customer_ambiguous`). Before changing anything, the assistant asks for
confirmation with its card (BASE-F97), which names each record as the screens name it, never by its id; also what
belongs to Sales or Appointments: the sale by its number, its line and the check's line by what they charge, the
appointment as Appointments' cards say it and the refund or the void that gives sessions back by its sale ("Refund of
sale 20261014-0007", "Void of sale 20261014-0007"). With Sales or Appointments off, or if whoever asks may not see it,
that datum does not show, never its id. A service's internal cost reaches only whoever sees the costs (the owner,
the administrator and the manager); the others get it empty. The till keeps it all the same in the line
it sells, even if whoever charges does not see it.

A service, a category, a voucher, a professional or the customer a voucher is sold to said in words is looked up as the
action will look it up, and the card shows what it finds, in full: "Service: Men's haircut" when "the haircut" was
said, "Professional: Raquel Gómez" when "Raquel" was said. The service being restored is looked up among the archived ones, and the voucher being sold,
among the ones still on sale. If what was said fits several or none, no card shows: the assistant hears which ones
fit, or that it does not exist, and asks which one. The "yes" holds only for what the card showed: if before
confirming another one fits better what was said, nothing is touched and the new card shows.

### What it offers: queries (they read and change nothing)
<!-- from WORKBOOK.md sha256:55917f972c1c -->

| What it gives | Who may | Flows | Service |
|---|---|---|---|
| The services, with search, filters and sorting, in pages (up to 100) | view services | F01–F05, F37 | `service.service.list` |
| A whole service | view services | F02, F10, F37 | `service.service.get` |
| The catalogue to sell and book: the services on offer | view services | F09, F10 | `service.service.list_for_sale` |
| How many services are on offer and how many can be charged (the "Your service catalogue" step of the Home) | view services | F01 | `service.catalog.status` |
| The categories, with the services on offer of each | view categories | F07, F08 | `service.category.list` |
| A category | view categories | F07 | `service.category.get` |
| The settings | view services | F11 | `service.settings.get` |
| The professionals of a service, or the services of a professional | view services | F31, F32 | `service.assignment.list` |
| Who can perform a service | view services | F33 | `service.assignment.eligible` |
| The vouchers of the catalogue (and the deleted ones someone bought) | view vouchers | F12, F13 | `service.package.list` |
| A voucher with its lines | view vouchers | F13 | `service.package.get` |
| An assignment by its id: the service, the professional and their own minutes and price, with the `label` the assistant's card (BASE-F97) names it by | view services | F32 | `service.assignment.get` |
| A sold voucher by its id: the voucher, the customer, the day it was sold and its balance, with its `label` | view voucher balances | F17, F18, F21, F22 | `service.grant.get` |
| A session of a sold voucher by its id: the voucher, the customer, the service and its status, with its `label` | view voucher balances | F23, F24, F26, F27 | `service.session.get` |
| The name of a sale, a line of a sale or of the check, an appointment or the refund or void that gives sessions back, by its id, read in Sales or Appointments as whoever asks: only for the assistant's card, no tool; Sales or Appointments off, 409 `service.sales_unavailable` or `service.appointments_unavailable` | view voucher balances | F14, F21, F22, F24, F26, F27 | `service.record.get` |
| The sold vouchers, of a voucher or of a customer, with their balance | view voucher balances | F15, F16 | `service.grant.list` |
| The vouchers with no customer | view vouchers with no customer | F30 | `service.grant.list_orphans` |
| Whether a sold voucher can be voided and why not | void vouchers | F17 | `service.grant.void_check` |
| What can be adjusted on a sold voucher | adjust vouchers | F18 | `service.grant.adjust_check` |
| Whether a session can be spent and why not | spend sessions | F21 | `service.grant.redeem_check` |
| The customer's vouchers that can pay for a service, the one spent first and why | spend sessions | F22 | `service.grant.tender_options` |
| A voucher's movements | view voucher balances | F19 | `service.movement.list` |
| Up to five images of the library for a service's photo, by its name and titled in the language of whoever asks; it sets none | view services | F34 | `service.service.suggest_image` |
| The service said when assigning a professional or spending a session: what the assistant's card reads to name it and what it checks before showing it; it is not a tool of the assistant nor has a route in the API | view services | F21, F31 | `service.service.find` |
| The services of the lines of a new voucher, the same | create vouchers | F12 | `service.package.services` |
| The archived service being restored, among the archived ones, the same | edit services | F05 | `service.service.archived` |
| The category of a service being added or changed, the same | view categories | F01, F02 | `service.category.find` |
| The categories of the services added in one go, the same | edit services | F06 | `service.service.categories` |
| The category another one goes inside, the same | view categories | F07 | `service.category.parent` |
| The professional said when assigning them to a service or when spending a session, the same | view services | F21, F31 | `service.member.find` |
| The voucher being sold, among the ones still on sale, the same | grant vouchers | F14 | `service.grant.package` |
| The customer a voucher is sold to, by her name, her phone or her email, the same | grant vouchers | F14 | `service.grant.customer` |

All of them, except the checks, the images proposed and the reads of an assignment, a sold voucher or a session, can
be followed live.

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:4b65cd74fcaf -->

| What it does | Who may | Flows | Service |
|---|---|---|---|
| Adds a service | add services | F01, F03, F37 | `service.service.create` |
| Adds up to 500 services in one go | edit services | F06 | `service.service.bulk_create` |
| Changes a service (only what is sent) | edit services | F02, F03, F37 | `service.service.update` |
| Archives a service | archive services | F04 | `service.service.archive` |
| Restores an archived service | edit services | F05 | `service.service.restore` |
| Sets a service's photo, from the library, or removes it | edit services | F34 | `service.service.set_image` |
| Uploads a service's own photo (JPG, PNG or WebP of up to 2 MB; kept as a 512 × 512 WebP) | edit services | F35 | `service.service.upload_image` |
| Creates a category | create categories | F07 | `service.category.create` |
| Changes a category (only what is sent) | edit categories | F07 | `service.category.update` |
| Deletes a category | delete categories | F08 | `service.category.delete` |
| Saves the settings (only what is sent) | settings | F11 | `service.settings.update` |
| Assigns a professional to a service (or changes their assignment) | edit services | F31 | `service.assignment.assign` |
| Changes an assignment | edit services | F32 | `service.assignment.update` |
| Removes an assignment | edit services | F32 | `service.assignment.remove` |
| Creates a voucher with its lines | create vouchers | F12 | `service.package.create` |
| Changes a voucher (only what is sent; not the lines) | edit vouchers | F13 | `service.package.update` |
| Deletes a voucher from the catalogue | delete vouchers | F13 | `service.package.delete` |
| Grants a voucher to a customer and tells Sales which line paid for it | grant vouchers | F14 | `service.grant.create` |
| Says which sale and which line charged a voucher already granted without them, with the same check of Sales | adjust vouchers | F36 | `service.grant.link` |
| Voids an unused sold voucher | void vouchers | F17 | `service.grant.void` |
| Gives or takes sessions, or extends the expiry | adjust vouchers | F18 | `service.grant.adjust` |
| Spends a session and, if who did it is said, tells Sales to count what it is worth in their production | spend sessions | F21 | `service.grant.redeem` |
| Holds a session of a voucher for a line of the check (Sales calls it) | spend sessions | F22 | `service.session.hold` |
| Releases a held session (Sales calls it) | spend sessions | F23 | `service.session.release` |
| Marks as spent the held sessions of a charged sale (Sales calls it) | spend sessions | F24 | `service.session.settle` |
| Marks the overdue holds as expired (scheduled task) | system | F25 | `service.session.expire` |
| Gives back to the voucher sessions spent in a voided or refunded sale (Sales calls it) | give sessions back | F26, F27 | `service.session.return` |

### What it announces
<!-- from WORKBOOK.md sha256:0e6f78b6d514 -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| New service | Add (one per service in the add in one go) | Which (`id`) and its name | `service.service.created` |
| Service changed | Edit with some change | Which (`id`) | `service.service.updated` |
| Service archived | Archive | Which (`id`) | `service.service.archived` |
| Service restored | Restore | Which (`id`) | `service.service.restored` |
| Category new / changed / deleted | Create, edit, delete | Which (`id`) | `service.category.created`, `.updated`, `.deleted` |
| Settings changed | Save with some change | Nothing | `service.settings.updated` |
| Professional assigned / changed / removed | Assign, change, remove (also when someone leaves) | The assignment, the service and the professional | `service.assignment.assigned`, `.updated`, `.removed` |
| Voucher new / changed / deleted | Create, edit, delete | Which (`id`) | `service.package.created`, `.updated`, `.deleted` |
| Voucher granted | Grant | The purchase, the voucher and the customer | `service.grant.granted` |
| Sale of the voucher said later | Say its sale | The purchase, the voucher, the customer, the sale and the line | `service.grant.sale_linked` |
| Voucher voided | Void | The purchase, the voucher and the customer, without the reason | `service.grant.voided` |
| Voucher adjusted | Adjust | The purchase and the quantities, without the reason | `service.grant.adjusted` |
| Session spent | Spend | The purchase, the session and the service | `service.grant.redeemed` |
| Session held / released / expired | Hold in the checkout, release it, the scheduled task | The session and the purchase | `service.session.reserved`, `.released`, `.expired` |
| Session delivered when charging | Charge the sale | The session, the purchase and the sale | `service.session.settled` |
| Session given back | Void or refund the sale | The session, the purchase and the document, without the reason | `service.session.returned` |
| Vouchers reassigned | Merge two cards | The card that stays and the absorbed one | `service.grant.reassigned` |
| Texts of the vouchers emptied | Anonymise a card with vouchers with text | The card | `service.grant.erased` |

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:a24ca892ebfc -->

| Notice of another app | What Services does | Flows |
|---|---|---|
| `staff.member.terminated` (Staff) | Removes that person from every service | F32 |
| `customer.customer.merged` (Customers) | Moves the vouchers of the absorbed card to the one that stays | F28 |
| `customer.customer.erased` (Customers) | Empties the free texts of the vouchers of that card (GDPR) | F29 |

From Taxes it reads the tax categories; from Staff, the cards (name, whether active and bookable); from
Customers, the owner's name and whether her card was deleted.

### Contract with Sales
<!-- from WORKBOOK.md sha256:80f0b5f38ad4 -->

Sales does not depend on Services (Services is not in its `requires`): it uses its operations by name,
with the session of whoever sells, as it does with Inventory.

- **Selling a service (F09)**: `service.service.list_for_sale` (search, `category_id`, pages of up to
  100) gives per service `id`, `name`, `pricing_type`, `price`, `min_price`, `max_price`,
  `duration_minutes`, `category_id`, `category_name`, `tax_category_id`, `tax_category_key` and
  `needs_tax_setup` (no live tax category: it is not sold). `service.service.get` gives one, also
  archived. When charging, the tax category of the line is the one of `tax_category_key`. With the
  line's professional, a fixed-price service is charged at her own price if her active assignment has
  one (`service.assignment.list` with `service_id` and `member_id`).
- **The voucher in the checkout and in the refund (F22–F27)**: Sales calls by name, with the session of
  whoever charges (each operation checks their permission and the active app), and **in the same
  transaction** as its own write, without waiting for any notice:
  - when paying a line with a voucher, `service.session.hold` (`grant_id`, `service_id`,
    `order_line_id`) and it keeps on the line the session it gets back;
  - when undoing it, removing the line, voiding it or deleting the check, `service.session.release` (`id`);
  - when charging, `service.session.settle` (`ids` of the charged lines, `sale_id`, `customer_id` of the
    sale) and keeps on each line what its session is worth (`value`; empty, on a voucher with no limit);
  - when voiding the sale, `service.session.return` with all its sessions (`reference` = the sale) and,
    when refunding it, with those of the lines that go back (`reference` = the refund).
  To paint the slot, the checkout reads `service.grant.tender_options` (`customer_id`, `service_id`).
- **The line that sold a voucher (F14, F17)**: one of the two things Services asks of Sales, also by name and with
  the session of whoever grants. `service.grant.create`, with an amount and a sale, calls `sale.sale.voucher_sold`
  (`sale_id`, `line_id`, `amount`) and keeps in `sale_line_id` the line it answers; `service.grant.void` calls
  `sale.sale.voucher_unsold` (`line_id`, `amount`). Without Sales in the business there is no figure to keep it
  out of: it is not called, the voucher keeps no line and its sessions do not count. `service.grant.link` (F36)
  makes the same call to `sale.sale.voucher_sold` later, with the voucher's amount, and keeps the sale and the line;
  without Sales it refuses (409 `service.sales_unavailable`), as there is no sale to say.
- **The session spent outside the checkout with its professional (F21)**: the other one. `service.grant.redeem` with
  `member_id` or `member` calls `sale.voucher_session.record` (`session_id`, `staff_id`, `value`) with the session of
  whoever spends it (its Sales permission, "Build the check", is held by every role but the accountancy firm) and in the same transaction.
  `value` is the session's or, on an unlimited voucher, that professional's price for the service. Sales keeps it
  apart, because there is no line, and adds it to the production (SALE-F28): a session of the checkout never comes
  this way, so none counts twice. Without Sales in the business it is not called.
  Services keeps the sale and the check's line as opaque identifiers (`sale_id`,
  `order_line_id`): Sales is not a requirement of Services nor Services of Sales.
- **What the assistant's card names of Sales and Appointments**: `service.record.get` calls by their name, with the
  session of whoever asks, `sale.sale.get` (the sale's number), `sale.record.get` (a line of the sale with
  `sale_line_id`, one of the check with `line_id` and a refund with `refund_id`, "Refund of sale …") and
  `appointment.appointment.get` (the appointment's `label`). A `reference` that is no refund is the sale voided.
- **What the sold vouchers and their movements say of Sales** (F16, F19): `service.grant.list` and
  `service.movement.list` call by its name, with the session of whoever looks, `sale.sale.get`, once for each sale of
  the page (`queries/sale_numbers.py`): its `number`; the movements, besides, who served the session's line, the one of
  its `order_line_id` (its `staff_id` or, empty, the sale's, as Sales counts production). Nothing is copied into
  Services. Without Sales, without permission to see sales or with a sale that is not theirs, `sale_number` is null and
  the list comes all the same. The voucher's writes answer `GrantOut`, without `sale_number`: only the list asks for it.

### Who can do what
<!-- from WORKBOOK.md sha256:84571fb5682e -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| View services, settings and assigned professionals | yes | yes | yes | yes | `service.view_service` |
| Add services | yes | yes | yes | yes | `service.add_service` |
| Edit and restore services, add in one go and assign professionals | yes | yes | yes | no | `service.change_service` |
| Archive services | yes | yes | no | no | `service.delete_service` |
| View categories | yes | yes | yes | yes | `service.view_category` |
| Create categories | yes | yes | yes | no | `service.add_category` |
| Edit categories | yes | yes | yes | no | `service.change_category` |
| Delete categories | yes | yes | no | no | `service.delete_category` |
| View vouchers | yes | yes | yes | yes | `service.view_package` |
| Create vouchers | yes | yes | yes | no | `service.add_package` |
| Edit vouchers | yes | yes | yes | no | `service.change_package` |
| Delete vouchers | yes | yes | no | no | `service.delete_package` |
| Grant vouchers | yes | yes | yes | yes | `service.grant_package` |
| Spend sessions | yes | yes | yes | yes | `service.redeem_package` |
| View sold vouchers, balances and movements | yes | yes | yes | yes | `service.view_package_balance` |
| View vouchers with no customer | yes | yes | yes | no | `service.view_orphan_grant` |
| Void sold vouchers | yes | yes | yes | no | `service.void_grant` |
| Adjust sold vouchers and say their sale later | yes | yes | yes | no | `service.adjust_grant` |
| Give sessions back when voiding or refunding a sale | yes | yes | yes | no | `service.return_session` |
| Settings | yes | yes | no | no | `service.manage_settings` |

The roles arrive from the SaaS with a prefix (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).
