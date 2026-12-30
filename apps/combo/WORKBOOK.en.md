## What it is for and who it is for
<!-- from WORKBOOK.md sha256:7e5addbd857f -->

Menus and combos sells the menu of the day, the kids' menu or the sandwich with a drink to take away at a closed
price. Each menu has its courses (Starter, Main, Drink…) and each course, the choices among your products, with a
supplement if one costs more. The till charges it with the right VAT and the kitchen gets each dish at its station.

### In detail
<!-- from WORKBOOK.md sha256:87f3797f9a4f -->

Menus and combos keeps the composite items that are sold at a **closed price**: the menu of the day
("starter + main + dessert + drink for €13.50"), the kids' menu or the "sandwich + drink" to take
away. Each menu has **courses** (Starter, Main, Drink…), each one with how many picks it asks for at
least and at most, and each course offers **choices**: real products of Inventory's catalogue, with a
**supplement** if substituting costs more (or less).

Who uses it:

- The **owner**, the **administrator** and the **manager** set up the menus: price, how it is
  sold, courses, choices, supplements, order and what is sold out today.
- The **employee** does not open its screens (by its address, "No access" (BASE-F118)); they sell them at the till (the till's sheet belongs to Sales).
- The **assistant**, by voice or by text and with the session of whoever speaks: "create the menu of
  the day at 13.50 to eat in", "add a Starters course to the menu of the day", "put the lentils in
  Starters", "the hake has a 2-euro supplement", "no flan today".

This module keeps the menu and says what it costs and how it is billed; **Sales** offers it at the till
and charges it, **Inventory** lowers the stock of each dish and **Kitchen** receives each dish at its
station. It is not a discount nor a variant, nor the extras of a dish (that is Modifiers).

A menu can also be **published online**: it shows on the business's menus page, which anyone opens from their phone
without signing in and which shows the menu as it is at that moment, without needing a website.

## Reference adopted
<!-- from WORKBOOK.md sha256:fb79f581b881 -->

What the market does is adopted:

- [Square — combos](https://squareup.com/help/us/en/article/8558-create-and-sell-combos): the combo is
  an item of the catalogue, with "required choices" per group and a charge per option; a sold-out item
  is not offered.
- [Lightspeed K-Series — combos](https://k-series-support.lightspeedhq.com/hc/en-us/articles/1260804656529-About-combos):
  groups with how many items have to be picked, at a fixed price; several items are added at once.
- [Odoo — combos](https://www.odoo.com/documentation/18.0/applications/sales/point_of_sale/combos.html):
  extra price per option and the closed price shared out in one line per component, in proportion to
  its catalogue price ([forum: how it calculates the split](https://www.odoo.com/forum/help-1/how-does-odoo-calculate-the-price-split-on-combo-products-on-pos-250869)).
- Shopify Bundles, WooCommerce Product Bundles, NetSuite (kit), Holded (pack): the stock is moved by
  the components, never by the menu.
- Toast and Clover do it as a discount, and that is why they are **not** followed: a discount is not
  sent to the kitchen, is not broken down and does not move stock.
- Spanish VAT Act: **art. 91.Uno.2.2º** (the menu served on the premises is a single restaurant service
  at 10 %, the drink included, also the alcoholic one) and **art. 79.Dos** (a pack of goods at a single
  price shares out the base in proportion to the market value of each good, which HMRC specifies as the
  individual selling price: [VATVAL03800](https://www.gov.uk/hmrc-internal-manuals/vat-valuation/vatval03800)).
- Confirm before deleting (Square, Odoo, Shopify): a menu, a course or a choice is removed after a
  question.
- The menu on the customer's phone, without ordering from it: [Odoo — "QR menu" mode](https://www.odoo.com/documentation/18.0/applications/sales/point_of_sale/self_order.html)
  shows the menu to whoever scans the code, and [Square — QR code menu](https://squareup.com/us/en/point-of-sale/restaurants/features/qr-code-menu)
  shows dishes, prices and photos, and what is changed in the dashboard shows without reprinting the code. A menus
  address of its own is adopted, which the business switches on menu by menu and which reads the menus when it opens.

## Before you start
<!-- from WORKBOOK.md sha256:3e9a187ba246 -->

- Menus needs **Inventory** (its choices are products of the catalogue) and **Taxes** (the VAT
  category of a menu "eaten in"). Turning Menus on turns both on.
- Only a product that is sold and charged **by units** can be a choice (a menu carries "a portion",
  not "a kilo" nor "the price of 100"); the search boxes only offer those. A product deactivated
  or deleted in Inventory cannot be added.
- The closed price and the supplements go in **the business's currency**, its country's, the one
  **Settings → Business** shows (euros in Spain, złoty in Poland), with its decimals (the yen has none),
  written with a comma or a point. The examples in this document are of a business in Spain, in euros.

Initial setup, step by step:

1. Open **Menus** and tap **+** (COMBO-F02): name, closed price, how it is sold and, if it is "eaten
   in", the VAT category.
2. Tap the menu to open its **builder** and add its courses with the minimum and the maximum of each one
   (COMBO-F05).
3. In each course, add the choices, with their supplement if there is one (COMBO-F06).
4. Look at the notice at the top of the builder: it says whether the menu is already on the till or what
   it lacks.

## Screens
<!-- from WORKBOOK.md sha256:7c7582f8acc8 -->

### Menus
<!-- from WORKBOOK.md sha256:40acb5ec2acc -->
Here are your menus, with their photo, their closed price, whether they are eaten in or sold to take away and whether
they are on sale. With **+** you create one; on its row, "Edit details" changes it and "Withdraw" takes it off sale
with its courses. Tap a menu to open its builder: there you add its courses, in each course the choices with their
supplement, and you mark what is sold out today and what is always on the menu. At the top of the builder, a notice says whether the menu is already
on the till or what it lacks, and with "Publish online" the menu shows on the business's menus page, which the
customer opens from their phone without signing in.

#### Detail
<!-- from WORKBOOK.md sha256:c18efef8d5b3 -->
Menu **Menus**. Table of menus with the search box "Search a menu…" (it searches by name and by
kitchen name) and columns: Name, with the thumbnail of its photo before it (or, without a photo, Menus' icon;
sorts and filters), "Closed price" (in the business's currency; sorts), "How
it is sold" ("Eat in" or "Take away"; sorts and filters), "On sale" (Yes or No; sorts and filters) and
Order (sorts). On a narrow screen, what does not fit shows when the row is opened (the order and how it is
sold go first, and last whether it is on sale and the price; on a phone the name stays). Pages of 50, by order and name. With the right to manage there is a **+** button and,
per row, "Edit details" and "Withdraw"; without it, only the list is seen. Tapping a row opens the
builder.

The create and edit form (title "New menu" or "Menu · {name}") has: Name, "Kitchen name" ("Leave it
empty and the kitchen ticket uses the commercial name."), "Closed price (<currency>)" (the business's:
"Closed price (PLN)" in Poland; "What the customer pays for the whole menu, whatever they pick."), "How is it sold?" ("Eaten in (hospitality service)" or "Sold as
a product / to take away", with the explanation of both always in sight and the chosen one
highlighted), "VAT category" (only if it is "eaten in"), "Order on the menu list" and the "On sale"
checkbox (ticked to begin with), with "Save" and "Cancel".

#### Menu builder
<!-- from WORKBOOK.md sha256:7394d467b921 -->
It opens when a menu is tapped (`/combo/menus/<id>`). The back arrow of the top bar goes back to Menus. It is the
menu's own address: in the bar, **Copy link** (the icon alone; on a phone, inside the "⋮"), also for whoever only sees
the menus, copies it and says "Link copied". A withdrawn menu does not offer it.
At the top of the page, the name and the price of the menu (in the business's currency), and a notice with what that menu will do on the ticket: "This menu is billed as a
single service: one line at its VAT category, whatever the components are taxed at." or "This menu is
billed as goods: if all the dishes are taxed the same, one line at that rate; if not, one line per dish,
each at its own rate, with the price split across them.". Below, if
the menu is not on the till yet, another notice, "Not on the till yet", says why, one reason per line.

Under the notices, the "Publish online" switch (COMBO-F16), saved when it is tapped: on, it says below the address of
the menus page, which opens in another tab, with the QR code button beside it, "Share and QR" (COMBO-F18), and, if the
menu is not on the till, "Not shown on the page while the till does not offer it.". Without the right to manage it is
seen, but cannot be moved; "Share and QR" is there for everyone who sees the menus.

Then, the "Courses" section, the steps of the menu (starter, main, dessert, drink) in the order they are
asked for, with a card per course, in order: name, its rule ("Compulsory ·
pick 1 · up to 1 · no repeats") and, with the right to manage, the drag handle, "Move up", "Move
down", "Edit details" and "Withdraw". Inside, "Choices": a row per product with its supplement with its
sign ("+€2.00" in Spain, "+zł 2.00" in Poland), a "Sold out" mark if it is not available today, "Sold out in Inventory" if its product is sold out
for the whole business and, if the product can no longer be sold, "Deactivated in Inventory", "No
longer in the catalogue", "Not sold by units in Inventory" or, in a menu "to take away", "No VAT
category to take away", and "Always on the menu", with a pin in front, if it is one that does not change from one day
to the next (COMBO-F19); per row, the handle, move up, move down, "Sold out / Available", the "Always on the menu" pin,
which puts it and takes it off and shows in blue while it is on, edit and
remove. Below, the search box "Search a product…" (each product with its SKU and its price), "Supplement
(<currency>)", "Add choice" and "Add several"
(window with a search box and checkboxes, and the "Category" field with "Tick all of “{category}”
(N)": "Add N selected" ("Add 1 selected" with one); what is already in the course comes ticked "Already
in this course").
At the end, the "Add a course" form (Course name, "Minimum picks", "Maximum picks", the checkbox "The
same option may be picked more than once" and "Save"), which becomes "Course · {name}" when editing
one.

#### Menus page (the customer, without a session)
<!-- from WORKBOOK.md sha256:55ba43b4b351 -->
The one the customer sees on their phone, without signing in, at `/p/<business>/menu` of the business's address
(`https://bar-pepe.erplora.com/p/bar-pepe/menu`): "Our menus" and, below, each published menu the till offers now, with
its photo, its name, its closed price and its courses with what can be picked today (COMBO-F17). With more than one
menu, a tab per menu, with its name, shows one at a time; with only one, there are no tabs. If the business has its
website published, the page wears its look: its design, its palette, its background and its letters, and the
website's bar and footer from edge to edge, with its links (also those of its sections, which lead to the website),
"Our menus" marked and "Log in". Without a published website, the business's logo and name head the page. It has no
side menu nor app bar: only the menus.

## States of each screen
<!-- from WORKBOOK.md sha256:b7e21e05cbe5 -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" in the table's slot; "Loading courses…" in the builder. |
| Empty | "No menus yet. Create the first one with the + button."; with a search or a filter, "No results". In the builder, "No courses yet. Add the first one — a menu with no course has nothing to pick." and, in a course, "No choices yet: nobody can resolve this course.". |
| Error | The table's notice with "Retry"; "The courses of this menu could not be loaded." in the builder. The refusal of a form shows inside the form, without losing what was typed; that of a choice, inside its course. |
| Reconnecting | What is painted stays; a strip warns "Reconnecting…". |
| No longer exists | If the menu is withdrawn while its builder is open (here or on another device), the builder empties and says "This menu no longer exists" ("It has been withdrawn, perhaps from another device."); the top bar's back arrow goes back to Menus. |
| App inactive | "This app is not available in this business" (BASE-F26). |
| No permission | What they cannot do does not appear; if they arrive through another door, "You do not have permission". |
| Menus page | Loading: "Loading the menus…". With no menu published: "This page does not exist", as an address the business does not have. With menus published but none on sale now: "No menu is on sale right now.". If they cannot be read: "The menus could not be loaded.", with the reason and "Retry". |

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:1527674e7bce -->

In this app's create and edit windows, the phone's Back button asks "Discard changes?" when something typed
or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window without saving.
With the window as it opened, Back closes it without asking (BASE-F05); a price rewritten by itself in the business's currency is no change.

## Flows
<!-- from WORKBOOK.md sha256:cc184fcde954 -->

| ID | Flow | Status |
|---|---|---|
| COMBO-F01 | Look up and search the menus | done |
| COMBO-F02 | Create a menu at a closed price | done |
| COMBO-F03 | Change the details of a menu, put it on sale or take it off sale | done |
| COMBO-F04 | Withdraw a menu | done |
| COMBO-F05 | Set up the courses of a menu | done |
| COMBO-F06 | Choose the products of each course and their supplement | done |
| COMBO-F07 | Choose a menu when selling | done |
| COMBO-F08 | Charge the menu: closed price and supplements | done |
| COMBO-F09 | Split the VAT of a menu | done |
| COMBO-F10 | Lower the stock of each dish when charging | done |
| COMBO-F11 | Send the menu to the kitchen | done |
| COMBO-F12 | Mark a choice as sold out | done |
| COMBO-F13 | When a product leaves the catalogue | done |
| COMBO-F14 | The menu's photo | done |
| COMBO-F15 | Recover the menus, their courses and their choices from a separate copy | done |
| COMBO-F16 | Publish a menu online | done |
| COMBO-F17 | See the published menus from a phone, without a session | done |
| COMBO-F18 | Share the menus page: its link and its QR code | done |
| COMBO-F19 | Mark a choice as always on the menu | done |
| COMBO-F20 | Change the dishes of the menu of the day with a photo | done |

### COMBO-F01 Look up and search the menus
<!-- from WORKBOOK.md sha256:270c17a5c46a -->
Status: done
Actor: owner, administrator, manager, assistant
Screen: Menus
Steps:
1. Open **Menus**.
2. Read the table: name, closed price, how it is sold, whether it is on sale and order.
3. To find one, type in "Search a menu…" (ignoring case and accents: "menu del dia" finds "Menú del
   día"), sort by a column or filter by name, by how it is sold or by "On sale".
4. Tap a row to open its builder.
In: the menus of the business (right to view).
Out: nothing; it only reads.
If it fails: the loading error shows in the table with "Retry"; without menus, "No menus yet. Create the
first one with the + button.".
Involved: none

### COMBO-F02 Create a menu at a closed price
<!-- from WORKBOOK.md sha256:09a32e4d7934 -->
Status: done
Actor: owner, administrator, manager, assistant
Screen: Menus
Steps:
1. In Menus, tap **+**.
2. Type the Name; if the kitchen ticket must say something else, the "Kitchen name".
3. Type the "Closed price" (in Spain, "Closed price (EUR)"): what the customer pays for the whole menu, in the business's
   currency and with its decimals (the yen has none). Empty is 0. Through the assistant, a menu asked for
   without saying its price ("create the menu of the day") draws no card: it first asks how much it
   costs, and it is free only if the person says so.
4. Choose "How is it sold?": "Eaten in" bills ONE line at the menu's rate, the drink included (the
   menu of the day); "Sold as a product / to take away": if all the choices are taxed the same, ONE
   line at that rate; if not, ONE line per dish, each one at its rate, with the price shared out.
5. If it is "eaten in", choose the "VAT category" of the whole menu (in a restaurant, "Restaurant —
   food", at 10 %).
6. Leave "On sale" ticked if it can already be sold and tap "Save".
7. The form closes and the menu appears in the list. It is not on the till yet: it lacks the courses
   and the choices, which are added by tapping the menu to open its builder.
In: name, kitchen name, price, way of selling, VAT category, order and "On sale"; it reads the VAT
categories from Taxes.
Out: the menu (announces: new menu).
If it fails: if the name is missing when "Save" is pressed, its field says so ("Fill in this field.") and nothing is saved. "Save" is grey while the business has not yet said its
currency, because the price is read in it (without it, "1500" yen would be saved as 150,000); until then, leaving the price
keeps it as typed, without inventing decimals for it or judging it: "¥1500" or "12,50 zł" are not marked red as "This is not an amount", and as soon as the currency arrives they are read in it. If the currency cannot be read, the window says so ("The business's currency could not be read", with the
reason) and offers "Retry", which asks for it again; as soon as it arrives, "Save" lights up. Next to the
field: "The menu needs a name.", "A menu eaten in needs its own VAT category:
without it, it cannot be billed.", "This amount cannot be
negative." (to make a choice cheaper, it gets a negative supplement in the builder), "This is not an amount. Type a figure, for example 12.50." (also with
another currency's sign: "€13.50" in a business in Poland) and the one about the two possible readings of an amount ("1.250"), which quotes what was typed. A VAT category that
does not exist in Taxes: "That tax category does not exist in Taxes.". The reason of a field goes as soon as that field is corrected, even if another one says the same. Without the right to manage
there is no + button.
If the server's answer does not arrive (the connection is cut): "We couldn’t confirm whether the menu was created. Saving
again won’t create it twice."; tapping "Save" again, if the menu had already been created, keeps that one and creates no
other with the same name. If something is changed first and it had already been created, nothing else is created: "The
menu Menu of the day was already created, as it was before your latest changes. Find it in Menus: saving again creates
another one.".
Involved: TAX-F01

### COMBO-F03 Change the details of a menu, put it on sale or take it off sale
<!-- from WORKBOOK.md sha256:8f0871b19936 -->
Status: done
Actor: owner, administrator, manager, assistant
Screen: Menus
Steps:
1. In the menu's row, tap "Edit details".
2. Change what is needed: name, price, way of selling, VAT category, order or "On sale".
3. Tap "Save". The list shows the change at once.
4. A menu with "On sale" unticked stays in the list, but the till stops offering it.
5. Through the assistant, "take the menu of the day off sale" or "put it back on sale" comes up on a one-tap card,
   like the switch: "Change in Menus and combos" with the menu and how "On sale" is left, and "Run it" confirms it,
   with nothing to type.
   Changing the name, the price, the way of selling, the VAT category or the order, alone or together with "On sale",
   asks to type CONFIRM, because it may change how it is charged.
In: the same fields as when creating; only what is sent changes (through the assistant or the API, what
is not named stays as it was).
Out: the changed menu (announces: menu changed). What is already charged does not change: each sale line
carries its copy of the menu. An open check charges the amount it was ordered with, even if the menu
goes up in price or is taken off sale; the way of selling and the VAT category are read when charging
(COMBO-F08, F09).
If it fails: the same warnings as when creating. Switching to "eaten in" without a VAT category is
refused.
Involved: SALE-F12, BASE-F98

### COMBO-F04 Withdraw a menu
<!-- from WORKBOOK.md sha256:a431b751453d -->
Status: done
Actor: owner, administrator, manager, assistant
Screen: Menus
Steps:
1. In the menu's row, tap "Withdraw".
2. Confirm in "Withdraw this menu?" ("Menu of the day" stops being on sale, together with its courses and
   choices. Receipts already issued keep reading it.).
3. The menu disappears from the list, with its courses and its choices, and the till stops offering
   it. Whoever has it open in its builder sees "This menu no longer exists".
In: the chosen menu (by id or by name).
Out: the menu, its courses and its choices deleted in a single operation (announces: menu withdrawn,
with its name). The tickets issued carry their copy and can still be read.
If it fails: the dialog says why and stays open; a menu that no longer exists, "That menu does not
exist in this business.". An open check that already had it charges it as it was ordered. Through the
assistant, a name that fits several menus or none brings up no card, and if before the "yes" another menu fits better
what was said, nothing is withdrawn and the new card comes up.
Involved: SALE-F12, COMBO-F15

### COMBO-F05 Set up the courses of a menu
<!-- from WORKBOOK.md sha256:7ae83ee41b54 -->
Status: done
Actor: owner, administrator, manager, assistant
Screen: Menu builder
Steps:
1. Open the menu (tap its row) and go down to "Add a course". The menu has its own address: with **Copy link**, in the
   bar, it goes to someone else, who opens it as it is.
2. Type the "Course name" (Starters, Mains, Dessert, Drink), the "Minimum picks" (1 or
   more makes the course compulsory; 0, optional) and the "Maximum picks" (0 is no limit). To begin
   with they come as 1 and 1.
3. Tick "The same option may be picked more than once" only if it is needed (two coffees in the same
   menu).
4. Tap "Save": the course goes in last, which is the last one asked.
5. To change the order the courses are asked in, drag the handle or use "Move up" and "Move down": the new
   order is saved whole at once. "Edit details" opens the course in the form, which the screen brings into view with the cursor on the name, and keeps its place. "Withdraw" removes it with
   its choices, after confirming it.
6. Leaving the builder with a course half written, or with one opened in "Edit details" and changed, first asks
   "Discard changes?": "Keep editing" keeps it and "Discard changes" leaves without it, and the menu, opened again,
   shows as saved, with "Add a course" blank. Opening another menu over it does not ask: what was written stays for
   coming back to this one.
In: name, minimum, maximum and repetition.
Out: the course (announces: course new, changed, reordered or withdrawn).
If it fails: next to the field: "The course needs a name.", "The maximum (1) is below the
minimum (2): nobody could ever satisfy this course." and "That menu already has a course “Starters”.", each
until its field is corrected.
A minimum or a maximum above 50 is refused, and so are more than 20 courses in a menu ("A menu
holds 20 courses at most."). If the server refuses, the form says so and does not lose what was written. Through the
assistant, when changing or withdrawing a course said by its name, a name that fits several courses or none brings up
no card, and if before the "yes" another course or another menu fits better what was said, nothing is touched and the
new card comes up. When adding a course, a menu said by a name that fits several menus or none brings up no card
either: the assistant asks which one. When adding or reordering courses of a menu said by its name, the "yes" counts
only for the menu the card showed. The card that changes or withdraws a course always says which menu it is in, taken
from the course itself, because two menus may each have a course "Drink": "Withdraw in Menus and combos: Drink · Menu:
Afternoon snack".
Involved: COMBO-F15

### COMBO-F06 Choose the products of each course and their supplement
<!-- from WORKBOOK.md sha256:2d7c9bf8a84e -->
Status: done
Actor: owner, administrator, manager, assistant
Screen: Menu builder
Steps:
1. On the course's card, type in "Search a product…" and choose the product from Inventory's
   catalogue (it searches by name and by SKU).
2. Type the "Supplement" (in Spain, "Supplement (EUR)"), in the business's currency, if substituting costs more (or less,
   with a minus sign: "-" or the "±" button at the end of the field, because a phone's decimal keyboard has no
   minus) than the closed price; empty is no supplement.
3. Tap "Add choice": it goes in last. For several at once, "Add several": tick the boxes
   and tap "Add 3 selected" ("Add 1 selected" with one; all go in without a supplement and in the order
   they were ticked). For
   a whole category, choose it in "Category": the list shows its products and "Tick all of
   “Desserts” (6)" ticks the ones the course does not offer yet.
4. To change the product or the supplement of a choice, tap its pencil: the form, which the screen brings into
   view, says "Editing «Flan». It keeps its position in the course.". With the handle, move up or move down
   it is reordered; the bin removes it, after confirming it.
5. Leaving the builder with a product picked or a supplement typed and not added first asks "Discard changes?", as a
   course half written does, and the menu, opened again, shows without them.
In: the products of Inventory (the active ones, sold by units; also those sold out today,
which can be put in a menu although the till does not offer them until they come back).
Out: the choice (announces: choice new, changed, reordered or removed). The supplement is added to the
closed price, never to the product's price.
If it fails: "Pick a catalogue product first.", "This course already offers that product. To let it
be picked twice, switch on «the same option may be picked more than once».", "“Flan” is
deactivated in Inventory: activate it before putting it in a menu.", "Only a product sold and priced
by the unit can be a menu choice; “Cured cheese” is sold by kg.", "A course holds
40 choices at most." (the reason of the product or of the supplement goes as soon as that field changes) and the
amount warnings ("This is not an amount. Type a figure, for example 1.50, or -0.50 for a
discount." and the one about the two readings of "1.250"). "Add choice" (and "Save" when editing) is off while the
business has not yet said its currency: the supplement is read in it, and without it "1500" yen would be
saved as 150,000; until then, leaving the supplement keeps it as typed, without inventing decimals for it or judging it: "¥150" or "-0,50 zł" are not marked red as "This is not an amount", and as soon as the currency arrives they are read in it. If the currency cannot be read, the builder says so once, above the courses ("The
business's currency could not be read", with the reason), and offers "Retry", which asks for it again; as
soon as it arrives, the button lights up. "Add several" with nothing ticked: "Tick at least one
product first."; a search or a category with no products: "No products match.". If the
catalogue does not load, the search box says so with "Retry". A product that does not exist yet is
created first in Inventory: the search box finds it as soon as it is saved. Through the assistant, when changing or
removing a choice said by its product, a name that fits several choices or none brings up no card, and if before the
"yes" another choice or another menu fits better what was said, nothing is touched and the new card comes up.
When adding or reordering choices, or when changing the product of a choice, a menu, a course or a product the business
does not have, or a name that fits several, brings up no card either: the assistant looks it up under another name or
asks which one it is. When adding or reordering
choices, the "yes" counts only for the menu, the course and the product the card showed. The card that adds or
reorders the choices of a course always says which menu it is in, and the one that changes or removes a choice, its
course and its menu, taken from the course or the choice itself: "Create in Menus and combos: Drink · Menu: Afternoon
snack · Products: Grape juice, Mineral water".
After each course or choice it adds, changes or removes, the assistant is told whether the menu is on the till yet and, if
not, what it lacks: once a menu is set up, it says how the menu is left and not how it was while empty.
Involved: INVENTORY-F27

### COMBO-F07 Choose a menu when selling
<!-- from WORKBOOK.md sha256:539690a24dde -->
Status: done
Actor: employee, manager
Screen: Sales: Sell
Steps:
1. At the till, in "All", the menus on sale come first, each one with the "Menu" label and its
   closed price. Tap one: a sheet opens with its name and all its courses at once.
2. Each course says its rule: "Choose N" if it asks for exactly N, "Choose N to M" if it asks for a minimum
   and allows up to a ceiling, "Choose at least N" if it asks for a minimum with no ceiling, "Up to N" if it
   only has a ceiling, "Optional" if not; and its available choices, with the supplement with its sign if it
   is not zero ("+€2.00" in Spain). On opening nothing is chosen.
3. Choose: in a course of a single choice, tapping another one changes it; in one with a ceiling, on
   reaching it the next tap says "«Coffee» is full: take one out to choose another."; a choice that can
   be repeated carries its counter and its "−".
4. While something is missing, the button says what ("Choose 1 in «Mains»") and tapping it scrolls the
   sheet to that course and points at it; when each compulsory course is complete, it says "Add ·
   <total>" with the closed price plus the supplements. Tap it: the menu goes into the check as one
   line, with its dishes under the name.
In: the menus on sale that can be completed, with their courses and their available choices.
Out: the menu's line with what was chosen, which Menus checks and prices when it is added (COMBO-F08).
If it fails: a menu is not on the till if it is not on sale, if it has no course with choices or
if a compulsory course does not have enough available choices (sold out here or in Inventory,
deactivated or deleted in Inventory). A sold-out choice is not on the sheet, and an optional course
without available choices is not either. If Menus refuses the line, the sheet says why without closing
(COMBO-F08). If the menus cannot be read, above the grid "The menus could not be read. Try again."
with "Retry", and the products are sold just the same. With the employee profile they are
also seen and sold.
Involved: SALE-F12, SALE-F42, MODIFIER-F06

### COMBO-F08 Charge the menu: closed price and supplements
<!-- from WORKBOOK.md sha256:658b70220604 -->
Status: done
Actor: employee, manager
Screen: Sales: Sell
Steps:
1. Add the menu with its dishes at the till (COMBO-F07): the line goes in with the closed price plus the
   supplement of each choice, also that of a repeated one (two coffees, two supplements); a
   negative supplement makes it cheaper.
2. Charge as always: the ticket puts the menu's name with its amount and, under it, each chosen dish.
3. In an open check, the menu charges the amount it had when it was ordered even if afterwards it goes up
   in price, a dish runs out (the last flan served), it is taken off sale or it is withdrawn: when charging,
   Menus only checks again the portions and how it is billed (COMBO-F09). If a choice or a whole course of the menu
   has been removed or changed (by hand, with a photo or because its product was deleted in Inventory), or a course
   has other rules, the check is charged with the amount, the dishes and the VAT it kept when it was ordered. Ordering
   today what the menu no longer offers is refused, also in that same check.
In: the menu (by id or by name) and the choices (by id, or by the product's name or SKU,
with the course if needed), with how many of each one and the Modifiers options of each one, already priced by
Modifiers (SALE-F42), whose price adds to the amount; when charging an open check, the amount ordered.
Out: the menu's line with its amount, its kitchen name and its dishes, in the order of the courses and
of the choice, and how it is billed (COMBO-F09). Menus keeps nothing; the sale belongs to Sales.
If it fails: the line does not go into the check and the sheet (or the assistant, or the API) says why:
"That menu does not exist in this business.", "That menu is no longer on sale.", "Pick something from
the menu before adding it.", "The menu still needs a pick in “{course}”: pick {min}.", "The course
“{course}” takes {max} at most.", "The course “{course}” does not take the same choice twice.",
"“{product}” is not a choice of this menu.", "“{product}” is sold out.", "“{product}” can no longer
be sold: it is deactivated or deleted in Inventory.", "“{product}” is no longer sold by units in
Inventory, so it cannot be charged as a menu choice." and "The menu's amount cannot be negative.".
Without Menus active, the till offers no menus and one asked for through the API is refused.
Involved: SALE-F12

### COMBO-F09 Split the VAT of a menu
<!-- from WORKBOOK.md sha256:3d72655fbc6e -->
Status: done
Actor: employee, manager
Screen: Sales: Sell
Steps:
1. Charge a menu "eaten in": the ticket puts it in ONE line, with its amount and the VAT category of
   the menu, even if a drink inside has another rate in the catalogue (art. 91.Uno.2.2º LIVA: the drink,
   also the alcoholic one, is ancillary to the restaurant service).
2. Charge a menu "to take away": each dish goes to the tax category of its product, except what on the
   premises is a service and to take away is a sale of goods: the restaurant's beer or wine (10 % at the
   table) go to 21 % (art. 90 LIVA). If all go to the same category, it comes in ONE line with the amount
   and that category.
3. If the dishes of a menu "to take away" go to different categories, the ticket puts the menu's name
   as a header and ONE line per chosen dish, each one with its VAT and the amount shared out in proportion
   to the catalogue price of each product (art. 79.Dos LIVA), with the leftover cent to the largest
   remainder (on a tie, to the dish that comes first); the sum is exactly the amount. Example: €6.00 over
   a sandwich of €4.50 (10 %) and a beer of €2.00 (21 %): €4.15 + €1.85. There is no menu line with
   money.
4. The check shown before charging splits the same way as the charge.
In: way of selling and VAT category of the menu and the choices; catalogue price and tax category of
each product, from Inventory; the Modifiers options of each dish, which enter the split as SALE-F42 says.
Out: the split, with the tax category of each line; Sales calculates base and tax with Taxes.
At the till the menu's setting rules: a check is not marked "to take away". Through the assistant or the API a
menu "eaten in" can be asked for to take away or for delivery, and then it is split as one "to take
away"; a menu "to take away" without its own VAT category that is eaten in goes per dish to the
categories of its products (those of eating in).
If it fails: "Eaten in" without a VAT category cannot be saved (COMBO-F02). To take away, a dish whose
category has no active equivalent in Taxes: "“{product}” is billed at {category}, which has no
equivalent to take away in Taxes, so this menu cannot be sold to take away."; in a
menu "to take away" that dish is not offered and the builder marks it "No VAT category to take away".
"To take away" with a product without a tax category: "“{product}” has no tax category in
Inventory, so this menu cannot be charged." (and it is not offered). Split with all the products at
price 0 in the catalogue: "The products of this menu have no catalogue price, so its VAT cannot be
split."; if all the offered choices of a menu "to take away" are worth 0 and go to
different categories, the menu is not on the till.
Involved: SALE-F12, TAX-F19

### COMBO-F10 Lower the stock of each dish when charging
<!-- from WORKBOOK.md sha256:b4c62692abd9 -->
Status: done
Actor: system
Screen: none
Steps:
1. Charge at the till a check with menus (COMBO-F08). In Menus nothing is done by hand.
2. In a few seconds, Inventory lowers the stock of each chosen product: as many portions as menus and
   as times it was chosen (three menus with two coffees each, six coffees). The menu has no stock of its own,
   and a product of the service type or without stock control moves nothing.
3. If the sale is voided, Inventory gives back everything that went out.
4. If a part is refunded (one of three menus), Inventory puts back one portion of each dish of that menu.
In: the dishes of the menu's line as they were charged: each chosen product, how many times and whether it
is a service (COMBO-F08).
Out: a "Sale" movement per dish in Inventory (INVENTORY-F22), and putting it back when voiding
(INVENTORY-F23) or when refunding (INVENTORY-F24); nothing from this module. If the sale's notice arrives
twice, the stock goes down only once.
If it fails: the sale is already charged; if Inventory cannot lower the stock at that moment, it retries
on its own (INVENTORY-F21).
Involved: INVENTORY-F22, INVENTORY-F23, INVENTORY-F24, SALE-F12

### COMBO-F11 Send the menu to the kitchen
<!-- from WORKBOOK.md sha256:1504d0e6be26 -->
Status: done
Actor: employee, manager
Screen: none (the kitchen ticket is painted by Kitchen)
Steps:
1. At the till, add a menu to the table's check choosing its dishes (COMBO-F07) and tap "Send
   order".
2. Kitchen receives the kitchen ticket: each chosen dish at the station of its product (or at the
   one that receives any of its categories), under the menu's header with its kitchen name (or its name, if it has none), with the
   quantity times the menus ordered and the menu's note on each dish (KITCHEN-F06).
3. On the paper of each station comes the same menu header with its dishes under it.
In: the menu's line of the open check, with what Menus gave when it was ordered (COMBO-F08): its kitchen
name and each dish with its product, its category, how many times it was chosen and its Modifiers options, which
Kitchen puts under the dish (SALE-F42).
Out: nothing from this module; the kitchen ticket belongs to Kitchen (announces: kitchen ticket sent).
If it fails: a menu missing a compulsory course does not go into the check (Menus refuses it when it is
ordered), so it never reaches the kitchen half done. A dish that is a service is not cooked.
Involved: KITCHEN-F06, KITCHEN-F08, SALE-F12, SALE-F20

### COMBO-F12 Mark a choice as sold out
<!-- from WORKBOOK.md sha256:51722d5933d2 -->
Status: done
Actor: owner, administrator, manager, assistant
Screen: Menu builder
Steps:
1. In the choice's row, tap "Sold out" (or say "no flan in the menu of the day today").
2. The row is marked "Sold out" and the till stops offering it; the rest of the menu keeps being sold.
3. When there is some again, tap "Available".
4. If the product is marked sold out in Inventory, all its choices, in all the
   menus, show "Sold out in Inventory" and the till stops offering them at once, without touching the menu;
   they come back on their own when Inventory puts it on sale again.
In: the choice, or the product sold out in Inventory.
Out: the changed choice (announces: choice changed).
If it fails: if marking it sold out leaves a compulsory course without enough choices, the menu stops being
on the till and the builder's notice says so. An open check with a dish already ordered is charged the same.
Involved: COMBO-F07, INVENTORY-F29

### COMBO-F13 When a product leaves the catalogue
<!-- from WORKBOOK.md sha256:5d924bcc01ba -->
Status: done
Actor: system, owner, administrator, manager, assistant
Screen: Menu builder
Steps:
1. Someone deactivates a product in Inventory: its choices stay in the menus, marked
   "Deactivated in Inventory", and the till does not offer them until it is reactivated.
2. Someone deletes a product in Inventory: in a few seconds its choices leave on their own all the
   menus that offered it, and the open builder shows it at once. Meanwhile they come marked
   "No longer in the catalogue" and the till neither offers them nor do they go into a check (from its screens a
   deleted product does not come back; if ERPlora's staff recover it from a separate copy, its choices come back
   with it). An open check that already had it is charged as it was ordered.
3. Look at the notice at the top of the builder: if a compulsory course has been left without enough
   choices, it says why the menu is no longer on the till; add another choice to that course.
In: the product deactivated or deleted in Inventory.
Out: the choices of the deleted product, out of all the menus (announces: choice removed, with the
reason "product deleted"). If Inventory's notice arrives twice, the second one changes nothing; what
is deleted in one business does not touch the menus of another.
If it fails: if a compulsory course is left without enough choices to offer, the menu stops being
on the till and the builder's notice says why. If removing the choices fails, Menus retries
on its own; meanwhile, they stay marked and nobody sells them.
Involved: INVENTORY-F04, INVENTORY-F34, COMBO-F06, COMBO-F15

### COMBO-F14 The menu's photo
<!-- from WORKBOOK.md sha256:b6aaac9e7d5b -->
Status: done
Actor: owner, administrator, manager, assistant
Screen: Menus
Steps:
1. In the menu's "Edit details", under "Photo", tap "Choose from the library" (the image library opens
   with the menu's name already searched) or "Upload photo" (a JPG, PNG or WebP of
   up to 2 MB).
2. Tap "Save": the menu keeps its photo. "Remove photo" leaves it with its initials.
3. Through the assistant: "put a photo on the menu of the day". The assistant proposes up to five
   images of the library by their title alone, without their internal code, and asks which one; it never
   sets one on its own.
In: the menu and the image chosen or the photo uploaded.
Out: the menu with its photo (announces: menu changed); the till shows it on its tile without
reloading (INVENTORY-F32), and the list of menus, in its row. The photo of its own is kept in the
business's folder, anyone sees it, because a table's menu shows it to the customer who scans its QR
(ONLINE_ORDER-F03), and it counts against its plan's space; uploading
another one, choosing one of the library, "Remove photo" or withdrawing the menu (COMBO-F04) deletes it.
If it fails: next to "Photo", on choosing it, and nothing is
uploaded: "The photo weighs more than 2 MB. Choose a lighter one." and "That file is not a photo. Upload
a JPG, PNG or WebP image.". If the menu was saved and the photo was not, the window says so ("The menu
has been saved, but the photo has not:", followed by the reason) with "Retry", and the menu keeps the photo it had;
the reason is "That image is no longer in the library. Choose another one.", "There is no space left for that file:
your plan includes 1 GB." (with your plan's space) or "The photo could not be saved. Try again.". The window stays open
on the menu already saved and "Save" can be pressed: "Retry" or "Save" save whatever was changed afterwards on that same
menu (a new one is not created twice) and send the photo again, and the window closes once everything is saved.
Choosing another photo takes away the notice about the previous one. A menu without a photo, or whose photo does not load, shows its initials on its till tile and Menus' icon in its row of the list.
Involved: COMBO-F03, COMBO-F04, COMBO-F07, INVENTORY-F30, INVENTORY-F31, INVENTORY-F32

### COMBO-F15 Recover the menus, their courses and their choices from a separate copy
<!-- from WORKBOOK.md sha256:ed98d945f757 -->
Status: done
Actor: ERPlora's staff who run the platform, when a business asks for it (BASE-F114)
Screen: none of Menus: in the Hubs admin, Separate copies › "Recover into the business…", with **Menus, Menu courses,
Menu choices of products** ticked (it is, like everything that can be brought back)
Steps:
1. The staff recovers from a separate copy with **Menus, Menu courses, Menu choices of products** ticked. Menus always
   goes after Inventory, whatever order it is asked in: a deleted product that comes back is already live when its
   choices are given back.
2. First, each menu the copy has and the business no longer does (it withdrew it with its courses and choices,
   COMBO-F04) comes back as a new one, created as the Menus screen creates it (COMBO-F02): with its name, its kitchen
   name, its closed price, how it is sold (eaten in or to take away), its tax category, its order and on sale or not,
   as it was, and with the library image it had (COMBO-F14). Its own photo does not come back: it was deleted when the
   menu was withdrawn, and the copy is of the database, not of the files. It comes back not published online, as a new
   menu is born (COMBO-F16): showing it to customers again is the business's decision.
3. Then, each course the copy has and its menu no longer does (the menu has just come back, or the business removed
   the course, COMBO-F05) is added to its menu again as the builder adds it: with its name, its minimum and maximum
   picks and whether the same choice may be picked again, at the end of the menu and in the order it had in the copy.
4. Last, each choice that in the copy offered a product live there and that the business no longer has is added again
   to its course, the same one or the one that has just come back for it, as the menu builder adds it (COMBO-F06):
   with its supplement and, if it was sold out in the copy, sold out (COMBO-F12). It goes at the end of the course, in
   the order it had in the copy. A product the business no longer had at all comes back as a new one, with another id
   (INVENTORY-F01): its choices are added to that one, the one the recovery made with its SKU.
5. Recoveries counts it apart: "Menus: 1 created; Menu courses: 2 created; Menu choices of products: 3 created".
In: the separate copy and what the business has today.
Out: a menu for each one that was missing, with its new-menu event (`combo.combo.created`, and the changed-menu one,
`combo.combo.updated`, if it comes back with its image), a course for each one that was missing, with its new-course
event (`combo.group.created`), and a choice for each one that was missing, with its new-choice event
(`combo.option.created`), all made by the recovery, so no automation starts (FLOW-F21); nothing else. The menu and the
course that come back remember which of the copy's they were made for. The open menu builder and the till's menu
catalogue see what comes back at once, and the till offers the menu again as soon as it has something to offer
(COMBO-F07).
If it fails: what the business still has stays as it is: a menu or a course it keeps, even if it renamed it, and a
choice it still has, even if it changed its product afterwards. A menu the business made again by hand with its name
(the case and the spaces aside; two menus may share a name, so each one made by hand stands for one of the copy's) is
not repeated, nor a course with its name in its menu (the case aside), nor a choice whose product the business already
offered again in that course: the business's own stay, as it left them. What comes back is recognised afterwards even
if renamed, so asking again adds nothing twice. What hung in the copy from a menu or a course the business made again
by hand is not added to it, and Recoveries says why, by its id in the copy ("not_found: That menu does not exist in this
business.", "not_found: That course does not exist in this menu."). A choice the business removed by hand after the
copy also comes back, like everything the business no longer has (BASE-F114). What the Menus screen or the builder
does not accept today does not come back and Recoveries says why: a menu whose tax category is no longer active in
Taxes ("invalid_field: …"; its courses and choices, "not_found: …"), a menu that already has 20 courses
(`combo.too_many_groups`), a product still deleted or that the business no longer has (Products was not recovered, or
the business already made another one by hand with its SKU, which keeps the choices it gave it) ("invalid_field: …"),
switched off or no longer sold by units (`combo.product_inactive`, `combo.product_not_by_unit`) or a full course
(`combo.too_many_options`). The product a recovery made is recognised by its SKU, whether this recovery made it or an
earlier one: asked again from an earlier copy, it offers it again in its courses the choices the business removed from
it since, like everything it no longer has.
Involved: BASE-F114, INVENTORY-F01, INVENTORY-F34, COMBO-F02, COMBO-F04, COMBO-F05, COMBO-F06, COMBO-F12, COMBO-F13, COMBO-F14, COMBO-F16

### COMBO-F16 Publish a menu online
<!-- from WORKBOOK.md sha256:6dde149adb6d -->
Status: done
Actor: owner, administrator, manager, assistant
Screen: Menu builder
Steps:
1. Open the menu (tap its row in Menus).
2. Turn on "Publish online". It is saved at once, without pressing "Save".
3. Under the switch shows the address of the business's menus page; tap it to see in another tab what the customer
   sees. It is the same for every menu: each published menu shows on it.
4. To stop showing it, turn the switch off: it stops showing on the page as soon as the page is opened again. With no
   menu published, the address answers as a page that does not exist.
5. Through the assistant, "publish the menu of the day online" or "take the kids' menu off the internet" comes in a
   one-tap card, like the switch: "Publish" or "Unpublish" in Menus and combos, with the menu, and it is confirmed with
   "Run", without typing anything.
In: the menu (by id or by name); publishing it and taking it off the page are two actions.
Out: the menu changed (announces: menu changed). A new menu is born unpublished.
If it fails: the switch goes back to how it was and the reason shows below ("That menu does not exist in this
business." if someone else withdrew it). A published menu the till does not offer (it is not on sale, or the "Not on
the till yet" notice says what it lacks) does not show on the page either, and under the switch it reads "Not shown on
the page while the till does not offer it.". Without the right to manage, the switch is seen but cannot be moved, and
the assistant does not offer it. Through the assistant, a name that fits several menus or none draws no card.
Involved: COMBO-F03, COMBO-F04, COMBO-F17, COMBO-F18

### COMBO-F17 See the published menus from a phone, without a session
<!-- from WORKBOOK.md sha256:8371bbae4fcb -->
Status: done
Actor: customer (without a session)
Screen: Menus page (`/p/<business>/menu`, on the business's address)
Steps:
1. The customer opens the business's menus address from a link, without signing in.
2. At the top, "Our menus". If the business has its website published, the page wears the website's look: its
   design, its palette and its background (light or dark as the website; in "Automatic", as the phone) and its letters,
   with the website's bar and footer from edge to edge and with its design's character (in Bold, dark and in capitals;
   in Minimal, the name in spaced capitals and the footer without a band). The bar carries the business's logo and
   name, which lead to the website, its links ("Our menus", marked, "Book" if the business takes bookings online,
   "Chat" if the website carries it, which opens the chat's page, and the website's sections, which lead to each one)
   and "Log in"; on a phone or a tablet upright, the links fold behind "Menu". The footer carries the name, its line,
   "Our menus", "Chat" if the website carries it, the sections, "Log in" and the credit. Without a
   published website, the business's logo and name head the page.
3. With more than one menu published, below there is a tab per menu, with its name and in the order of the list of
   menus, and only the chosen one shows: on opening, the first. The address remembers the open menu: on reloading it,
   sharing it or from a QR made with it the same menu opens, and one that names a menu no longer
   published opens the first. With a single menu published there are no tabs. If the tabs do not fit across (on a
   phone, with several menus), the row starts at the first one and slides sideways whole, and the open menu's tab is
   on view on opening.
4. Of the menu shown: its photo, its name and its closed price in the business's currency ("€13.90"); and each course
   ("Starters", "Mains"…) with what can be picked today, each choice with its supplement with its sign if it has one
   ("+€2.00") and its allergens ("Allergens: Gluten, Milk"). The prices are the ones charged: with their VAT if the
   business sells with prices without VAT (Sales › Settings, "Prices include VAT" off). That of a menu "to take away"
   with dishes at different rates is what the till charges with the first choice of each course: a "Sandwich
   pack" of €6.00 shows at €6.81 with the sandwich and the beer; with another choice, the check says the exact amount.
5. The page reads the menus when it opens: a dish that sells out, a price that changes or a menu taken off sale shows
   when it is opened again, without publishing anything again; the same goes for the website's look, which is that of
   its last publication.
6. The page's texts come in the customer's language (Spanish or English); the names of the menus, the courses and the
   products, as the business wrote them.
In: the published menus, as the till offers them (COMBO-F07): on sale, that can be completed and with their choices
available; the business's name and logo; and, with the website published, its look (WEBSITE-F02, WEBSITE-F07).
Out: nothing; it only reads.
If it fails: with no menu published, or with Menus and combos off, the address answers as a page that does not exist
("This page does not exist"). With menus published but none on sale now: "No menu is on sale right now.". If the
menus cannot be read: "The menus could not be loaded.", with the reason and "Retry". What belongs to the team never
shows: the kitchen name, the VAT category, how it is billed, the choices sold out or no longer sold, and the menus not
published. Another business's address shows nothing of this one.
Involved: COMBO-F07, COMBO-F12, COMBO-F14, COMBO-F16, WEBSITE-F02, WEBSITE-F07, WEBSITE-F10

### COMBO-F18 Share the menus page: its link and its QR code
<!-- from WORKBOOK.md sha256:84fa2f0f0333 -->
Status: done
Actor: owner, administrator, manager
Screen: Menu builder
Steps:
1. Open a published menu: under the "Publish online" switch is the address of the menus page and, beside
   it, the QR code button, "Share and QR".
2. Tap it: the window of a QR's card opens, the one of every QR of the Hub, with the card of the menus page:
   "Scan to see our menus", its QR and "Menus".
3. At the foot, **Download PDF** downloads the card ("Menus page QR code.pdf"), **Print on A4** prints it on the
   device's printer and **Print on the receipt printer** sends it to the business's receipt printer, to put it on the
   door or the tables. **Copy link** copies the address ("Link copied"), and **PNG** (to print) or **SVG** (so it keeps
   its quality at any size) download the QR's image.
4. Close the window with the X or by tapping outside it.
In: nothing; the address is the same for every menu of the business.
Out: the card printed or as a PDF, the link copied or the QR's file, "menu-qr-<business>.png" or ".svg" ("qr-menus-…" in
Spanish), in the browser's downloads or, in the installed app, in its Downloads, which says where it saved it.
If it fails: if the browser does not allow copying, "The link could not be copied."; if the QR does not come, "The QR
could not be downloaded."; what fails when printing or downloading the PDF, the window says with its reason. A menu not published has no
"Share and QR". The QR opens the menus page,
which shows only what is published and on sale. The assistant does not give the QR's file, as it does not
give the Website's: it says the page's address when it publishes a menu and the QR is downloaded from the screen.
Involved: COMBO-F16, COMBO-F17, BASE-F141

### COMBO-F19 Mark a choice as always on the menu
<!-- from WORKBOOK.md sha256:eb8c3aa7a366 -->
Status: done
Actor: owner, administrator, manager, assistant
Screen: Menu builder
Steps:
1. On the row of the choice that does not change from one day to the next (the beef steak, the salad), tap the
   "Always on the menu" pin, between "Sold out" and the pencil (or say "the beef steak is always on the menu of the
   day").
2. The row is marked "Always on the menu" and the pin fills in blue; the mark stays after a reload and shows at once on
   the other devices.
3. To take it off, tap the pin again (or say "the steak is no longer always on the menu of the day").
In: the choice.
Out: the choice changed (notifies: choice changed).
If it fails: the refusal shows inside its course, as for any choice; if it was removed meanwhile, from another device,
the row disappears. The mark does not change what the till offers nor the menus page: a choice "Always on the menu"
sells out and is removed like any other. It travels when the business is exported and comes back when it is
loaded; when a choice is recovered from a separate copy it does not come back: it is put again with its pin. Without
the right to manage the mark is seen, but not the pin, and the assistant does not offer it. Through the assistant, a
choice said by its product that fits several or none draws no card, as when changing it.
Involved: COMBO-F06, COMBO-F12, COMBO-F15, COMBO-F20

### COMBO-F20 Change the dishes of the menu of the day with a photo
<!-- from WORKBOOK.md sha256:30b66897f7e1 -->
Status: done
Actor: owner, administrator, manager, assistant
Screen: Assistant
Steps:
1. In the assistant, attach the photo of the blackboard or of the sheet with today's menu (BASE-F94) and say "here
   is a picture of today's board, change the dishes of the menu to match it".
2. The assistant reads in the photo the products of each course (Starters, Mains, Dessert…) and shows a single card:
   for each course in the photo, what comes in, what goes out and what stays, and the new price if the photo shows
   another. The choices marked "Always on the menu" (COMBO-F19) stay, even if they are not in the photo, and so do the
   ones that are in it and the course already offered. A product of the photo is looked up in Inventory without minding
   capitals or accents; one that is not there comes in all the same, and the card says so: "Comes in: Ratatouille (new
   in Inventory)".
3. Check the card, type CONFIRM (it removes choices and may change the price, as removing a choice or changing the
   price by hand does) and tap "Run": the menu is changed at once and the builder shows it right away on every device;
   if it is published, its page shows it when reloaded (COMBO-F17).
In: the menu, the courses in the photo with the products of each and, if the photo shows it, the closed price.
Out: the menu changed (notifies: choice new and choice removed for each one; menu changed if the price changes). The
new choices go last in their course, in the photo's order and without supplement; the ones that stay keep their
place, their supplement and whether they are sold out. A dish that was not in Inventory is created there with the
photo's name, only once even if it is in two courses, as when it is created by hand (INVENTORY-F01; notifies: product
new): with no price of its own, because it is charged inside the menu, at the closed price; with the menu's tax rate;
and off the web page, where it would show at 0.00. If it is also sold on its own, its price is set in Inventory.
If it fails: nothing changes and the assistant says so: a product of the photo that is not in Inventory and is like one
that is ("These dishes are not in Inventory: Pork chop. Create them first or say what they are called there. Similar
names there: Pork loin."), because the writing on the board may have been misread: it is not created; the assistant
shows the card with the one like it, and the person sees it before confirming, or it asks; if it is another dish, it
creates it in Inventory as when the menu is built by text (COMBO-F06) and shows the card again. Whoever cannot create
products, or a takeaway menu without a tax rate of its own, creates none: the assistant says every one that is missing
and asks what they are called there or offers to create them first; a name that fits several products, and it asks
which; a course the menu does not have (Desserts), and it asks whether to create it first (COMBO-F05); and a course
that would pass 40 choices. With several menus, if the sentence does not say which, it asks which. A dish that cannot
be read well is asked about, never made up. A photo that cannot be read or without any dish it recognises: it says so
and shows no card.
The courses not in the photo do not change. A product deactivated or not sold by the unit is refused as when adding it
by hand (COMBO-F06).
Involved: COMBO-F05, COMBO-F06, COMBO-F17, COMBO-F19, INVENTORY-F01, BASE-F94, BASE-F97

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:4bec4f484ab8 -->

Everything can be asked for through the screens, the assistant (by voice or by text, with the session of
whoever speaks) and the API, with the same rules and permissions. A menu is named by its id or by its name; a
course by its id or by its name within the menu; a product by its id, its SKU or its name. If a name
fits several, it says which ones and asks to choose (`combo.combo_ambiguous`, `combo.group_ambiguous`,
`combo.option_ambiguous`, `inventory.product_ambiguous`). Before an action, the assistant asks for confirmation with
its card (BASE-F97), which names each record as the screens name it, never by its identifier: the menu by its name
("Menu: Menu of the day"), the course by its name ("Course: Starters"), the choice by its product's name ("Choice:
Lentils"), the product by its name ("New product: Soup") and, when reordering courses or choices or adding several
products, each one by its name and in the order sent ("Courses: Mains, Starters"). What the person asking cannot see,
or what no longer exists, is left out; what was said in words and cannot be read comes up as it was said. A menu said
by its name when changing it, putting it on sale or taking it off sale, withdrawing it, giving it a photo or
reordering its courses is looked up as the action will look it up (the same name before one that contains it), and the
card shows the menu that will be touched, with its full name ("Menu: Vegan menu" when "vegan" was said). If what was
said fits several menus or none, no card comes up: the assistant hears "There are several menus called "vegan": Vegan
menu, Gluten-free vegan menu. Say which one." and asks which one, or "That menu does not exist in this business.". The
"yes" counts only for the menu the card showed: if, before confirming, someone creates one that fits better what was
said ("Menu" when the card said "Vegan menu"), nothing is touched and the new card comes up. A course or a choice said
by its name when changing or withdrawing it is looked up the same way, inside its menu: if what was said fits several or
none, or its menu fits several, no card comes up and the assistant asks which one; the card shows the menu they belong
to with its full name, and the "yes" counts only for the course or the choice it found: if, before confirming, someone
adds one that fits better what was said ("Desserts" when "Homemade desserts" was found) or a menu that fits better,
nothing is touched and the new card comes up (hub#1231). The card shows the course and the choice it found ("Course:
Homemade desserts" when "desserts" was said, "Choice: House flan" when "flan" was said). When adding a course, when
adding or reordering choices, when changing the product of a choice and when changing the dishes for those of a photo,
the card also shows the menu, the course and the Inventory product it found ("New product: Homemade custard" when
"custard" was said), and the "yes" counts only for them: if, before confirming, someone creates one that fits better
what was said, nothing is touched and the new card comes up; if what was said fits several or none, no card comes up
and the assistant asks which one (hub#2213, hub#3364). Whoever may manage the menus without being able to see them
still gets the card with what it found; whoever may only see them gets no card for an action that is not theirs and
hears no name. If the menu, the course or the choice comes by its identifier beside a name
the action does not use (another menu's, another course's or another product's), the card neither reads nor shows that
name: it says the record of the identifier, as when it comes alone (hub#1250). The same with the identifier of another
menu or another course that comes beside the course's or the choice's, or beside that of the course a choice is added
to, reordered in or looked for in: the action does not use it and the card does not show it (hub#1278).

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:e9bd75d4c3c4 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The menus, with search, filters and order, in pages of up to 100 (live) | view | F01 | `combo.combo.list` |
| A menu with its courses and its choices, whether it is on the till and why not, and the address of the menus page (live) | view | F05, F06, F12, F13, F16, F19 | `combo.combo.get` |
| A choice of a menu, by its id or by its product within the menu, with the same search it is charged with: what the assistant's card reads to name a dish by its id, with its course and its menu, and what Sales reads to name the dish of a menu line and take its modifiers (SALE-F12, SALE-F20, BASE-F97) | view | F06, F08, F19 | `combo.option.get` |
| A course of a menu with its choices, by its id: what the assistant's card reads to name it with its menu (BASE-F97); it is not an assistant tool and has no API route | view | F05, F06 | `combo.group.get` |
| The menu, the course, the choice or the Inventory product an action takes by what was said, looked up as the action will look it up: what the assistant's card reads to name it and what the action checks before it; if what was said fits several or none, no card comes up (BASE-F97); it is not an assistant tool and has no API route | manage | F05, F06, F19, F20 | `combo.combo.find`, `combo.group.find`, `combo.option.course`, `combo.option.find`, `combo.option.product`, `combo.option.new_product` |
| What several new choices at once name: the course and each product, before the card that adds them (BASE-F97); it is not an assistant tool and has no API route | manage | F06 | `combo.option.bulk_check` |
| The same with the dishes of a photo: each course of the menu and each product, before the card that changes them (BASE-F97); it is not an assistant tool and has no API route | manage | F20 | `combo.combo.renew_check` |
| The till's menu catalogue: the ones that can be sold, with their courses and their available choices (live) | view | F07 | `combo.combo.for_sale` |
| The menus the till offers, at the price a customer pays: what the menu of Online orders reads; it is not an assistant tool and has no API route | view | F07, F17 | `combo.combo.for_customer` |
| The line of a menu with what was chosen: amount, components and tax split | view | F08, F09, F10, F11 | `combo.combo.resolve` |
| Up to five images of the library for a menu's photo, by its name; it sets none | view | F14 | `combo.combo.suggest_image` |
| The menus page: the business's name and logo and the published menus the till offers, with their courses and their available choices; with no menu published, 404 as a page that does not exist. It is no tool of the assistant and has no route in the API: the page asks for it, through the public door | anyone, without a session | F17 | `combo.public.menu` |
| The QR code of the menus page, in PNG or SVG (`format`), as the file that is downloaded; it is no tool of the assistant | view | F18 | `combo.qr.get` |
| The card of the menus page's QR, of which the window of a QR's card makes its page, its PDF and what it sends to the receipt printer; it is no tool of the assistant and has no route of its own | view | F18 | `combo.qr.cards` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:9ebe07686637 -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Creates a menu | manage | F02 | `combo.combo.create` |
| Changes a menu (only what is sent) | manage | F03 | `combo.combo.update` |
| Puts a menu on sale or takes it off the till, changing nothing else | manage | F03 | `combo.combo.set_active` |
| Publishes a menu on the menus page, changing nothing else | manage | F16 | `combo.combo.publish` |
| Takes a menu off the menus page, changing nothing else | manage | F16 | `combo.combo.unpublish` |
| Withdraws a menu with its courses and choices | manage | F04 | `combo.combo.delete` |
| Adds a course (at the end) | manage | F05 | `combo.group.create` |
| Changes a course (only what is sent) | manage | F05 | `combo.group.update` |
| Withdraws a course with its choices | manage | F05 | `combo.group.delete` |
| Orders the courses of a menu, all at once | manage | F05 | `combo.group.reorder` |
| Adds a choice (at the end) | manage | F06, F13, F15 | `combo.option.create` |
| Adds several choices at once | manage | F06 | `combo.option.bulk_create` |
| Changes a choice: product, supplement, available or always on the menu (only what is sent) | manage | F06, F12, F19 | `combo.option.update` |
| Removes a choice | manage | F06 | `combo.option.delete` |
| Changes the dishes of a menu for those of a photo: removes the unmarked choices not in it and adds the new ones, creating in Inventory those that are not there | manage | F20 | `combo.combo.renew` |
| Orders the choices of a course, all at once | manage | F06 | `combo.option.reorder` |
| Removes the choices of a deleted product | the platform only | F13 | `combo.option.drop_product` |
| Sets or removes a menu's photo, from the library | manage | F14 | `combo.combo.set_image` |
| Uploads a menu's own photo | manage | F14 | `combo.combo.upload_image` |

### What it announces
<!-- from WORKBOOK.md sha256:bf7f97960bf5 -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| New menu | Creating a menu (or recovering it from a separate copy) | `id`, `name` | `combo.combo.created` |
| Menu changed | Saving with some change, also publishing it or unpublishing it | `id`, `name` | `combo.combo.updated` |
| Menu withdrawn | Withdrawing | `id`, `name` | `combo.combo.deleted` |
| Course new, changed or withdrawn | Creating (or recovering it from a separate copy), saving with changes or withdrawing a course | `id`, `combo_id` | `combo.group.created`, `.updated`, `.deleted` |
| Courses reordered | Changing the order | `combo_id` | `combo.group.reordered` |
| Choice new, changed or removed | Adding (one or several, or recovering it from a separate copy), saving with changes, marking sold out, marking always on the menu, removing or changing the dishes with a photo; removing because the product was deleted carries `reason: "product_deleted"` | `id`, `group_id`, `combo_id`, `product_id` | `combo.option.created`, `.updated`, `.deleted` |
| Choices reordered | Changing the order | `group_id`, `combo_id` | `combo.option.reordered` |

### What it reacts to
<!-- from WORKBOOK.md sha256:73d32de5b0df -->

| Notice from | What Menus does | Flows | Service that listens |
|---|---|---|---|
| Inventory: product deleted | Removes its choices from all the menus, in a few seconds (the worker's handing out of notices; repeating it changes nothing) | F13 | `inventory.product.deleted` → `combo.option.drop_product` |

Besides, Inventory's product changes (`inventory.product.updated`, `.deleted`, and `.restored`
when ERPlora's staff recover it from a separate copy) re-read live the builder and the till's
catalogue: the name, the price, whether it is active and whether it is sold out belong to Inventory.
To a recovered product it does not react: its choices come back from the copy (F15).

### What it needs from other apps
<!-- from WORKBOOK.md sha256:aad2f7400714 -->

| From | What for | Flows | Service |
|---|---|---|---|
| Inventory (`requires`) | The products that can be a choice, with their name, SKU, price, tax category, whether they are active and whether they are sold out (direct read: it is a required app) | F06, F07, F08, F09, F12 | model `inventory.Product`; the screen's search box uses `inventory.product.list` (the active ones, sold out or not) |
| Taxes (`requires`) | The tax categories of the selector and that of the menu "eaten in" | F02, F03, F09 | model `tax.TaxCategory`; the selector uses `tax.category.list` |
| Platform | The image library: searching it and naming by its title the image set on a menu | F14 | `base.catalog_image.search`, `base.catalog_image.get` |
| Platform | The recovery from a separate copy (BASE-F114), to which Menus says which menus, courses and choices it gives back | F15 | what its app module declares (recoverable_from_copy) |

### Contract with Sales
<!-- from WORKBOOK.md sha256:2359afbc4d9f -->

Sales does not require Menus: it calls it by the operation's name (`call_app`), with the session of
whoever sells, and if Menus is not active the till offers no menus.

- **Till catalogue**: `useLive('combo.combo.for_sale', {limit: 50})`. Each row: `id`, `name`,
  `kitchen_name`, `price` (cents), `supply_kind`, `sort_order`, `image` and `image_url` (its photo, COMBO-F14) and
  `groups[]` (`id`, `name`,
  `min_choices`, `max_choices` —0 no limit—, `allow_repeat`, `options[]` with `id`, `product_id`,
  `product_name`, `sku`, `price_delta` and `allergens`, those of the dish in Inventory). Only menus on sale that can
  be completed and available choices.
- **Menu of Online orders**: `combo.combo.for_customer`, the same menus with their price and supplements as the customer
  pays them, the allergens of each choice and the category its modifiers are charged at. With prices without VAT, a menu
  that is split is announced with the first available choice of each course, as many as it asks: its price is split as
  when it is charged and the VAT is closed once per rate.
- **When ordering and when charging**: `combo.combo.resolve` with `{id | combo, choices: [{option_id |
  product (+ group), quantity}], amount?, channel?}`; `channel` (`dine_in`, `takeaway`, `delivery`)
  decides "eaten in" or "to take away", and without it the menu's setting applies. It returns `combo_id`, `name`, `kitchen_name`,
  `supply_kind`, `price`, `supplements`, `amount`, `split` and `tax_category_key` (that of the single line,
  or `null` if it is split) and `components[]` in order: `option_id`, `group_id`, `group_name`,
  `product_id`, `product_name`, `sku`, `category_id`, `is_service`, `quantity` (per menu),
  `price_delta`, `catalog_price`, `tax_category_key` and `amount` (its share, only if `split`). A dish said by its
  product is looked up as `combo.option.get` looks it up (the SKU or the whole name before one that contains it,
  regardless of case and accents, and its course by its name or part of it): the same search the assistant's card
  names it with and Sales gives it its modifiers with.
- **What Sales does with that** (SALE-F12, done; tested with the real Sales): it freezes the response in the line when ordering (and its `amount` as the
  amount ordered); when charging it calls again with that `amount` and materialises ONE line (`split = false`, at
  `tax_category_key`) or ONE line per component (`split = true`, each one at its `tax_category_key` and for
  its `amount`), with no parent line with money; its preview (`sale.checkout.preview`) splits the same way;
  it multiplies the quantities by that of the line; it passes on Menus' 409s as they are, so a menu with
  a compulsory course not chosen never goes into the check nor reaches the kitchen; in a refund it sends
  the components × the quantity refunded as lines of `sale.sale.refunded`. A menu that Menus no longer
  knows when charging (withdrawn, or Menus turned off), or that is no longer the one ordered (a choice or a course
  removed or changed), is charged with what was frozen. The till does not send `channel`:
  the check has no channel (the "What is left out" of Sales), so the menu's setting rules.

### Contract with Inventory
<!-- from WORKBOOK.md sha256:ea6eaaff6bc0 -->

- In the notice `sale.sale.completed`, Sales puts in the menu's line `components[]` with `product_id`,
  `quantity` (that of each dish times that of the line) and `is_service` of each component of COMBO-F08; the
  menu's line does not move stock by itself (INVENTORY-F22, `inventory.stock.apply_sale`).
- The void (`sale.sale.voided`) is put back by Inventory from its book of movements (INVENTORY-F23), and
  the refund (`sale.sale.refunded`) with the components × the menus refunded, one line per product
  (INVENTORY-F24, `inventory.stock.restore_refund`).
- Tested end to end with the worker's real handing out of notices.

### Contract with Kitchen
<!-- from WORKBOOK.md sha256:d4c81b8cc9ad -->

- Kitchen does not read Menus. It receives from Sales, in `sale.order.fired`, the menu's line with `name`,
  `kitchen_name` and its components (`product_id`, `product_name`, `category_id`, `quantity` × menus), and
  puts each dish at its station under the menu's kitchen name, on the card and on paper
  (KITCHEN-F06, KITCHEN-F08). Tested end to end with the worker's real handing out of notices.

### Who can do what
<!-- from WORKBOOK.md sha256:e436c22c3f5e -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| See the menus, the till's catalogue and calculate a menu line | yes | yes | yes | yes | `combo.view` |
| Create, change, order and withdraw menus, courses and choices, a menu's photo and publish it online | yes | yes | yes | no | `combo.manage` |
| Open the menus page: anyone who opens it holds it, without a session, and nothing else | yes | yes | yes | no | `combo.public` |
