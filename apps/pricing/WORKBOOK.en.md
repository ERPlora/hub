## What it is for and who it is for
<!-- from WORKBOOK.md sha256:452317e876e4 -->

Price Lists keeps other prices for your products and services, and the automatic discounts. A price list is a price
other than the catalog's: for a customer group, between some dates or from a quantity on. A discount rule lowers
the amount of a line, such as 10% or "buy 2, get 1 free". With them, Price Lists works out the price that applies:
the lowest, with the best discount. Sales orders applies it, and the assistant and the API look it up; the till still
charges the catalog price.

### In detail
<!-- from WORKBOOK.md sha256:22895f71e4af -->

Price Lists keeps **other prices** for your products and services and the **automatic discounts**:

- a **price list** is a price other than the catalog's for some products or
  services: "Wholesale", "VIP members", "Summer season". It can be given a **customer
  group** (it only applies to whoever is in that group), some **dates** (it only applies between them) and
  **quantity breaks** ("from 10 units on, €0.80"). One of them can be the **general
  price list**, the one that applies to everybody;
- a **discount rule** lowers the amount of a single line: a percentage, an amount per unit,
  "buy 2, get 1 free" or a discount by quantity tiers. It is limited to everything, to products, to
  services, to a category, to a product or to a service; and, if you want, to a customer group, to
  a minimum quantity and to some dates.

Price Lists **works out the price** of a line: given the product or the service, the customer, the quantity and the
day, it says which price applies, which list it comes from, which rule takes how much off and what is left. It is used by the
apps that sell (Sales orders; Sales, when it asks for it: see "Contract with Sales"), the assistant ("how much is
a haircut for a customer of the VIP group?") and the API.

Who uses it:

- The **owner**, the **administrator** and the **manager** create and change price lists, prices and
  rules, choose the general price list and deactivate what no longer applies.
- The **employee** does not open its screens (by its address, "No access" (BASE-F118)); Sales orders and the assistant tell them the prices.

## Reference adopted
<!-- from WORKBOOK.md sha256:6c8a73c0e040 -->

**Which price list wins, how many automatic discounts add up and when the price is set** (skill
`market-decision`, 2026-10-15).

| Product | How it solves it | Source |
|---|---|---|
| Business Central | Lists per customer, customer price group or everybody, with dates, minimum quantity and currency; the **best price** (the lowest) on the date wins; without an agreement, the catalog's price; worked out when the line is inserted | https://learn.microsoft.com/en-us/dynamics365/business-central/sales-how-record-sales-price-discount-payment-agreements |
| Shopify | B2B catalogs per company or market, fixed price or % and volume breaks; the **lowest price** wins; automatic discounts do not combine: **the best one for the customer** applies; a manual POS discount always applies | https://help.shopify.com/en/manual/b2b/catalogs · https://help.shopify.com/manual/discounts/discount-combinations · https://help.shopify.com/en/manual/sell-in-person/shopify-pos/discount-management/combining-discounts |
| Lightspeed X-Series | Price books per customer group, store, dates and min./max. units (breaks by repeating the product); the general book is the base; among promotions **the best one for the customer** wins; book and promotion stack | https://x-series-support.lightspeedhq.com/hc/en-us/articles/25534056400411-Running-sales-using-price-books · https://x-series-support.lightspeedhq.com/hc/en-us/articles/25534113032859-Setting-up-multi-save-and-conditional-promotions |
| Odoo 18 | Pricelist on the customer's record or the POS default one; rules with dates, minimum quantity and scope (product, category, all); without a rule, the base price; changing the customer or the quantity recalculates the lines without a manual price | https://www.odoo.com/documentation/18.0/applications/sales/point_of_sale/pricing/pricelists.html |
| Square | The per-customer price is an automatic discount tied to a customer group; rules by quantity, 2-for-1, dates and hours; **a single automatic discount per item, the most favourable** | https://squareup.com/help/us/en/article/6603 · https://developer.squareup.com/blog/discounting-at-square/ |
| Toast | Prices per menu, time of day or level; automatic 2-for-1, volume, fixed or % discounts; **one per item**; manual ones are never removed when recalculating | https://doc.toasttab.com/doc/platformguide/adminAutoApplyDiscounts.html · https://doc.toasttab.com/doc/platformguide/adminToastPosPricingFeatures.html |
| WooCommerce | Coupons (%, fixed per cart or per product, minimum spend, categories, expiry) and Dynamic Pricing per role, breaks per product or category; in categories the biggest discount wins | https://woocommerce.com/document/coupon-management/ · https://woocommerce.com/document/woocommerce-dynamic-pricing/ |
| Holded | Extra rates per product next to the main price, with a default rate on the contact's record | https://help.holded.com/en/articles/6865131 |
| Fresha | Manual discount (fixed or %) per item or on the total at checkout; offers with a duration in online booking | https://www.fresha.com/help-center/knowledge-base/sales/518-apply-a-discount-at-checkout |
| Square forum | An automatic 10 % adds up to a 35 % staff discount and the staff remove it by hand: they ask not to stack | https://community.squareup.com/t5/Square-for-Retail/Stacking-Discounts-MUST-GO/td-p/363325 |
| Shopify forum | Discounts marked as combinable do not combine: "only the largest discounts apply" per item | https://community.shopify.com/t/why-arent-my-automatic-discount-codes-combining-at-checkout/227952 |
| Odoo forum | The customer's pricelist is not applied by itself at the POS and has to be chosen by hand | https://www.odoo.com/forum/help-1/pos-and-customer-pricelist-131813 |

**Wins:**

1. **A price list applies to a customer group or to everybody** (the general one), between its dates, as in
   Business Central, Shopify and Lightspeed. If several price lists have a price for the line, **the lowest
   one** wins (the "best price" of Business Central, Shopify and Lightspeed). Inside a price list, the highest
   minimum-quantity break the line reaches. With no price in any of them, **the catalog's**.
2. **A single automatic discount per line: the best one for the customer** (Square, Shopify, Toast,
   Lightspeed promotions); with equal discounts, the rule with the lower priority and then the one with the lower
   code. The rule applies on the price list's price (Lightspeed: book and promotion stack).
3. **The price is resolved on the server when the line is added** and frozen in it (Business Central,
   Toast). It is asked for again only if the quantity or the customer of the check changes, and never over a
   price set by hand (Odoo).
4. **A manual discount goes on top** of the price already resolved and is not removed when recalculating (Shopify, Toast,
   Odoo). Sales decides and caps it (`max_discount_percent`), not this app.

**Why not the others:** "the most specific rule wins" (Odoo) forces the owner to understand an order they
cannot see, and the forum complains that the customer's pricelist is not applied; chaining every rule
(Square, with the forum's complaint) undercharges without anyone noticing; discounts
by ticket amount (minimum spend) need the whole ticket, which this app does not have: they stay out
("What it does NOT do").

**The quantities of a rule on an item sold by weight** (skill `market-decision`,
2026-10-15): do a "€0.50 per unit", a "buy 2, get 1 free", a tier or a minimum count grams,
kilos or lines?

| Product | How it solves it | Source |
|---|---|---|
| Odoo 18 | The minimum quantity is in the product's unit of measure; loyalty adds up the quantities in that unit and rounds the free units down | Odoo 18 source code: pricelists and loyalty |
| Business Central | Line price and discount per unit of measure and minimum quantity in that unit | https://learn.microsoft.com/en-us/dynamics365/business-central/sales-how-record-sales-price-discount-payment-agreements |
| Dynamics 365 Commerce | Quantity and mix-and-match discounts with a unit of measure on each line; it does not convert units | https://learn.microsoft.com/en-us/dynamics365/commerce/retail-discounts-overview |
| Square | Rules count whole "items"; with a unit of measure it does not say how it counts 0.25 lb | https://developer.squareup.com/reference/square/objects/CatalogProductSet |
| Lightspeed X-Series | By weight, quantity = weight; promotions count items without saying what they do with decimals | https://x-series-api.lightspeedhq.com/docs/promotions |
| Toast | By weight, decimal quantity; the 2-for-1 counts items and does not mention weight | https://intercom.help/toast-central/en/articles/9307949-configure-items-priced-by-weight |
| Loyverse | No quantity rules: weighed items only get the percentage | https://help.loyverse.com/help/how-create-and-configure-discounts |
| Toast forum | The dollar discount only covers the first pound; below 1 lb there is no discount | https://community.toasttab.com/t5/restaurant-operations/discounting-of-weighed-items-under-a-lb/m-p/14871 |
| Reckon forum | A 2 $/kg promotion rounds the weight to units (0.5 kg without discount); they ask for it to go "relative to the weight" | https://community.reckon.com/discussion/5944939/why-isnt-the-promotional-prices-applied-to-weighted-items-in-pos |

**Wins:** counting **in the unit of the price** (kg for a coffee at €20/kg sold in grams), as Odoo,
Business Central and Dynamics 365 Commerce do, with the free units rounded down (Odoo).
**Why not the others:** counting grams gives the coffee away (250 × €0.50) and meets a minimum of 3 with 3 g;
counting each line as one unit is the failure the forums complain about; leaving weighed items out is something nobody
does on purpose, and it leaves a delicatessen without promotions.

## Before you start
<!-- from WORKBOOK.md sha256:9c07fa17b08e -->

1. Price Lists needs **Inventory** (the products and their categories) and **Customers** (the groups):
   turning it on turns both on. **Services** is not needed: if it is there, services also get prices
   and rules for services.
2. If a price list is for a group ("VIP", "Wholesale"), first create the group in **Customers → Groups**
   and put its customers in it.
3. With no price list or rule, everything is charged at the catalog's price: installing Price Lists changes nothing
   until you create the first one.
4. "Today" and the dates of the price lists and the rules are the business's day, in its time zone. The business's currency is its country's, the one **Settings → Business**
   says (the euro in Spain, the zloty in Poland).

## Screens
<!-- from WORKBOOK.md sha256:a55d7fe3e2f4 -->

Price Lists opens from the **Price Lists** menu (tags icon), its only entry. What a person cannot do does not
show, and the app refuses it even if they try through the API or the assistant.

### Price Lists
<!-- from WORKBOOK.md sha256:1b1c1170ed77 -->
Two tabs above the table, **Price lists** and **Discounts**, with one table each, which fills the screen; it opens on
**Price lists**. In **Price lists**, the **Price lists**, with their code, name, currency, customer group, validity,
how many prices they have and whether they are active; in **Discounts**, the **Discount rules**, with their type,
their value, what they apply to and their priority. On opening the active ones show, and the toolbar's funnel also
shows the inactive ones. **+** creates a price list or a rule, depending on the tab, and tapping a price list opens
its detail with its prices. The tab stays in the address: a reload or a link opens the same one, and the back arrow
leaves the screen without going through the tabs. On changing tab, the table left behind forgets its search, its
filters and its page.

#### Price lists
<!-- from WORKBOOK.md sha256:6a4824095ca5 -->

**Price lists**: search box "Search code or name…", columns **Name** (with the tag
**General** if it is the general price list), **Code**, **Currency**, **Customer group** ("Everybody" if it is
the general one, "—" if it has none), **Tax** ("Business default", "Tax included", "Tax
excluded"), **Validity** ("Always", "From Jul 1, 2026", "Until…" or both dates), **Prices**
(how many it has) and **Status** (Active or Inactive). It sorts by Code, Name, Currency, Group and Tax
(by default, by name) and filters, with the funnel of the bar, by Code, Name and Currency (by the
text they contain), Customer group, Tax and Status (on opening, **Active** already chosen;
**Inactive**, or **All** for both); 50 per page. When it does not fit, what leaves waits under the opened row, each
value with its name before it ("Code QA-TERRAZA", "Currency EUR", "Prices 1"): the code and the currency first, the
customer group and the validity last.

- **+** opens **New price list**: **Code** and **Name** (required), **Currency** (the business's),
  **Tax** (Business default by default), **Customer group** (search box; empty = none), **From** and
  **Until**, and **General list** (a toggle; not possible with a group nor in a currency other than the business's,
  and below it says which of the two stops it: "A list with a customer group cannot be general." or "The general list
  goes in the business's currency (EUR).").
- Row actions: **Open** (also by tapping the row), **Edit**, **Make general** (in the "⋮" menu;
  only on an active one, without a group, in the business's currency and that is not general yet; asks for
  confirmation), **Deactivate** (in the "⋮" menu; asks for confirmation; not on the general one), **Activate** (on the
  inactive ones) and **Delete** (in the "⋮" menu; asks for confirmation; not on the general one).

#### Discount rules
<!-- from WORKBOOK.md sha256:770427828ed1 -->

**Discount rules**: search box "Search code or name…", columns **Name**, **Code**, **Type**
(Percentage, Amount per unit, Buy X, get Y, Tiered), **Value** ("10%", "€0.50 per
unit", "Buy 2, get 1", "3+: 10% · 6+: 15%"), **Applies to** ("Everything", "All
products", "All services", the category, the product or the service, with "(deleted)" if
Inventory deleted it; with the customer group after it if it has one, or "Deleted group"), **Validity**, **Priority** and **Status**. It sorts by Code, Name, Type and
Priority (Value is neither sorted nor filtered: its units differ); it filters, with the funnel, by
Code, Name, Type, Applies to and Status (as in the price lists: **Active** on opening); 50 per page. When it does not
fit, the value and what it applies to are the last to leave.

- **+** opens **New discount rule** (PRICING-F10).
- Row actions: **Edit** (also by tapping the row), **Deactivate** (asks for confirmation) or
  **Activate** (on the inactive ones), and **Delete** (in the "⋮" menu; asks for confirmation).

A rule opens in a window over the list, with its own address: on a reload or when its link is opened, also in
another tab, it comes back open, and on a phone it takes the whole screen. At the top, beside close, **Copy link**
(the icon alone) copies that address and says "Link copied". The browser's or the phone's Back closes it and leaves
the list as it was.

#### Price list (detail)
<!-- from WORKBOOK.md sha256:ca796ef052a2 -->
It opens from the row and the bar's back arrow goes back to **Price Lists**; its title is the price list's name. At the top, the price list:
**Code** with the tag **General**, **Customer group** ("Everybody" on the general one), **Currency**,
**Tax**, **Validity** and **Status**, and in the bar **Edit**, the pencil, **Make general** and **Deactivate /
Activate**, with their icon and their words, and **Delete**, the bin (whichever applies; with the same confirmations as
in the table). When they leave the name no room (on a phone or on a tablet held upright), they go into the "⋮", each
with its icon and its words, and the name reads whole. Deleting it goes back to **Price Lists**. The price list has its own address: in the bar, **Copy link** (the icon alone; on a phone,
inside the "⋮"), also for whoever only sees the price lists, copies it and says "Link copied".

Below, **Prices**: search box "Search product or service…", columns **Item** (name),
**Type** (Product or Service), **SKU**, **From** (the minimum quantity, with its unit), **Price** and
**Catalog price** (Inventory's; "—" on a service). The prices, in the price list's currency; the catalog
one, in the business's; both, with the quantity they are for when that is not one unit ("€30.00 / kg").
Sorted
by Item, From and Price; filtered by Type, with the funnel; 50 per page. When it does not fit, the price and the minimum
quantity are the last to leave.

- **+** opens **New price**: **Type** (Product or Service), the item's search box (a product by
  name or SKU; a service by name), **From quantity** (minimum quantity, 1 by default) and
  **Price**.
- Row actions: **Edit** (price and minimum quantity; also by tapping the row) and **Remove** (asks for
  confirmation).

A price opens in a window over the table, with its own address: on a reload or when its link is opened, also in
another tab, it comes back open, and on a phone it takes the whole screen. At the top, beside close, **Copy link**
(the icon alone) copies that address and says "Link copied". The browser's or the phone's Back closes it and leaves
the table as it was.

## States of each screen
<!-- from WORKBOOK.md sha256:7d5796506fe3 -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" while the first result arrives. |
| Empty | "No price lists.", "No discount rules." or "This price list has no prices yet."; with a search or a filter, "No results". |
| Error | The table's notice with "Retry". A form's refusal shows inside the form and under its field, without losing what was typed, and each refused field loses its reason as soon as that field is corrected, even if another one says the same (hub#888), the pickers too (a price's **Product** or **Service**, what a rule applies to and the **Customer group**), as soon as another one is chosen. A confirmation's, inside the confirmation. |
| Reconnecting | What is painted stays; a strip says "Reconnecting…". |
| App inactive | "This app is not available in this business" (BASE-F26). |
| No permission | What they cannot do does not show; if they get there through another door, "You do not have permission". |
| Price list that does not exist | The detail says "This price list does not exist"; the bar's back arrow goes back to **Price Lists**. |

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:abbfb5021605 -->

In this app's create and edit windows, the phone's Back button asks "Discard changes?" when something typed
or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window without saving.
With the window as it opened, Back closes it without asking (BASE-F05); the currency proposed by itself and an amount rewritten in the business's are no change.

## Flows
<!-- from WORKBOOK.md sha256:86f7a5ece74a -->

| ID | Flow | Status |
|---|---|---|
| PRICING-F01 | See the price lists | done |
| PRICING-F02 | Create a price list | done |
| PRICING-F03 | Edit a price list | done |
| PRICING-F04 | Choose the general price list | done |
| PRICING-F05 | Deactivate or reactivate a price list | done |
| PRICING-F06 | See the prices of a price list | done |
| PRICING-F07 | Put the price of a product or a service in a price list | done |
| PRICING-F08 | Change or remove a price | done |
| PRICING-F09 | See the discount rules | done |
| PRICING-F10 | Create a discount rule | done |
| PRICING-F11 | Edit a rule | done |
| PRICING-F12 | Deactivate or reactivate a rule | done |
| PRICING-F13 | Look up the price of a line | done |
| PRICING-F14 | When a product is deleted or comes back, a category or a group is deleted, or a service changes | done |
| PRICING-F15 | Recover the price list prices from a separate copy | done |
| PRICING-F16 | Delete a price list | done |
| PRICING-F17 | Delete a discount rule | done |

### PRICING-F01 See the price lists
<!-- from WORKBOOK.md sha256:b3b31343560d -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price Lists
Steps:
1. Open **Price Lists** in the menu: in the **Price lists** tab, the active price lists.
2. Search by code or name, sort or filter (Status **Inactive** shows the deactivated ones).
In: the business's price lists.
Out: nothing; the table keeps itself up to date when someone changes a price list or a price.
If it fails: the table's notice with "Retry".
Involved: Customers (the group's name)

### PRICING-F02 Create a price list
<!-- from WORKBOOK.md sha256:32e5ee1ced31 -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price Lists
Steps:
1. Tap **+** in "Price lists": **New price list** opens.
2. Type the **Code** (up to 50 characters; unique, case-insensitive: "VIP" and "vip" are the
   same) and the **Name** (up to 200).
3. If you want: the **Currency** (the business's, already filled in; another, by its three-letter ISO code
   with two decimals: EUR, USD, GBP…; if you leave it empty, the business's), the
   **Tax** (Business default, Tax included, Tax excluded), the **Customer group**,
   **From** and **Until** (both included), and **General list**.
4. Tap **Create**: the price list shows in the table, active and without prices.
In: the form. The assistant names the group by its name.
Out: the price list and the notice `pricing.price_list.created`. If it is marked as general, the one that was
stops being so in the same operation: there are never two.
If it fails: under its field and without creating anything: "A price list with that code already exists. Pick a different code."
(also if the one that has it is deactivated), a currency that does not exist or does not have two decimals,
"Until" before "From", a group that does not exist, "The general list is for everybody: take its customer
group off." or "The general list goes in the business's currency (EUR), the one the till sells in." (the
toggle turns off by itself with a group or with another currency).
Involved: Customers

### PRICING-F03 Edit a price list
<!-- from WORKBOOK.md sha256:6a94c5d3d5de -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price Lists, Price list (detail)
Steps:
1. **Edit** on the row or in the detail: **Editing price list — VIP members** with what it has.
2. Change whatever you want (code, name, currency, tax, group, dates) and tap **Save**.
In: only what changed. Removing the group leaves the price list without a group.
Out: the price list and `pricing.price_list.updated` (without changes, nothing).
If it fails: the same refusals as when creating; the general one cannot be given a group or another currency. If
Customers deleted its group, the column and the form say "Deleted group" and the price list applies to nobody
until it is removed or another one is chosen.
Involved: Customers

### PRICING-F04 Choose the general price list
<!-- from WORKBOOK.md sha256:5e4d3f3a77c9 -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price Lists, Price list (detail)
Steps:
1. **Make general** on an active price list, without a group and in the business's currency (on any other it
   is not offered).
2. Confirm "VIP members becomes the general price list: it will apply to every customer, and the current one will
   stop being general.". A notice says "VIP members: General".
In: the price list. Through the assistant or the API the mark can also be **taken off** (no general list).
Out: the new general price list and `pricing.price_list.default_changed` (with the previous one). If two people
choose at the same time, a single one remains: the last one.
If it fails: "A deactivated price list cannot be the general one.", "The general list is for everybody: take
its customer group off.", "The general list goes in the business's currency (EUR)…" and, if other choices win the race
three times in a row, "Someone else is changing the general price list right now. Try again
in a moment.", never a server error.
Involved: none

### PRICING-F05 Deactivate or reactivate a price list
<!-- from WORKBOOK.md sha256:a1fb94d2470d -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price Lists, Price list (detail)
Steps:
1. **Deactivate** and confirm "VIP members will stop applying to new sales. Its prices are
   kept.".
2. To use it again, filter by **Inactive** and tap **Activate**.
3. A notice says what it is now, also where the Status column does not fit: 
   "VIP members: Inactive" or "VIP members: Active".
In: the price list.
Out: the price list and `pricing.price_list.deactivated` or `…activated`. Sales already made do not change.
If it fails: "This is the general price list: make another one general or take its mark off before
deactivating it.", "That price list is already deactivated.", "That price list is already active.".
Involved: none

### PRICING-F06 See the prices of a price list
<!-- from WORKBOOK.md sha256:bccc778dbd1f -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price list (detail)
Steps:
1. Tap a price list in the table: its detail opens.
2. Search by name or SKU, filter by Type or sort.
3. The price list has its own address: with **Copy link**, in the bar, it goes to someone else, who opens it as it
   is.
In: the price list's prices; of a product, its name, SKU, unit, catalog price and the quantity its prices are
for, from Inventory, up to date; of a service, its name.
Out: nothing. Through the API and the assistant, also the prices of a product or a service in every price
list.
If it fails: "This price list does not exist".
Involved: Inventory, Services

### PRICING-F07 Put the price of a product or a service in a price list
<!-- from WORKBOOK.md sha256:14f1bcf4c9ec -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price list (detail)
Steps:
1. **+** in "Prices": **New price**.
2. In **Type**, choose **Product** (search it by name or SKU) or **Service** (search it by name). **Type** only
   shows while Services is active in the business and the person can see its services; otherwise the window asks
   for the product straight away.
3. **From quantity**: the minimum quantity from which it applies (1 by default; in the product's
   unit, "0.5" kg, and in its step; it can be typed with its thousands, "1,250.5"). For volume prices, repeat the product with another minimum
   quantity.
4. **Price**: in the price list's currency, as a person types it ("12.50"; also with its sign or its code,
   "12.50 zł" in a price list in zlotys, never with another currency's). It is the price for the same quantity as the
   catalog's (if the catalog says "€0.37 per 100 ud", the price list's is also per 100 ud).
5. Tap **Add**.
In: the price list (active), the item and its price. The assistant names the price list by its code or its
name and the item by its name or its SKU, and takes what is charged for something in a price list as its price
there ("On the terrace I charge 2.50 for a draught beer", with the Terrace price list), not as charging a check.
Out: the price and `pricing.price_item.added`.
If it fails: under its field and without saving anything: "That price list is not available: it does not exist in this
business or it is deactivated.", "That article already has a price in this list from that quantity.", a
product that does not exist or is deleted, a quantity that does not fit the product's unit or is not
greater than 0, one that can be read in two ways, such as "1,250" ("This figure can be read in two ways…"), a
negative price. Without Services in the business: "Services is not active in this
business.". The reason that compares the article and the quantity goes when either changes.
Involved: Inventory, Services

### PRICING-F08 Change or remove a price
<!-- from WORKBOOK.md sha256:3d66d87c937a -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price list (detail)
Steps:
1. **Edit** on the row: change **Price** or **From quantity** and **Save**. That window has its own address: with **Copy link** it goes to someone else, who opens it as it is, and Back
   closes it.
2. **Remove** on the row and confirm "The price of Ground coffee from 1 kg will be removed. It will be charged at
   another list's price or the catalog's.".
In: the price, by its row; the assistant, by the price list, the item and the minimum quantity (1 if it does not
say).
Out: `pricing.price_item.updated` or `pricing.price_item.removed`. When one is removed, the assistant says what
the article costs on that list now from that quantity, read after removing it: the list's price for a lower
quantity, on a customer group's list the general list's, or else the catalog's; never the one it has just removed.
If it fails: "That article already has a price in this list from that quantity.", "That price no longer
exists.". The prices of a **deactivated** price list are not changed (as they are not added: "That price list is not
available…"): the detail offers neither **+** nor **Edit**, only **Remove**, and the link of one of its prices does
not open the window. The link of a price that no longer exists says "That price no longer exists." and leaves the
table.
Involved: none

### PRICING-F09 See the discount rules
<!-- from WORKBOOK.md sha256:debe34d1f5fa -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price Lists (Discounts tab)
Steps:
1. In **Price Lists**, tap the **Discounts** tab: the active discount rules.
2. Search, sort or filter (Status **Inactive** shows the deactivated ones).
In: the business's rules; the name of the category, the product or the group, up to date.
Out: nothing.
If it fails: the table's notice with "Retry".
Involved: Inventory, Customers

### PRICING-F10 Create a discount rule
<!-- from WORKBOOK.md sha256:12147fca06d8 -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price Lists (Discounts tab)
Steps:
1. **+** in the **Discounts** tab: **New discount rule**.
2. **Code** and **Name** (required; the code, unique).
3. **Type** and its value (the units are those of each item's price: kg for a coffee at €20/kg
   sold in grams; one unit for what is sold by units and for services):
   - **Percentage**: the % taken off the line (up to 100, two decimals).
   - **Amount per unit**: what is taken off, in the business's currency, for each unit of the price sold.
   - **Buy X, get Y**: "Buy" and "Free" (2 and 1 = every 3 units, 1 free, rounded down).
   - **Tiered**: up to 10 tiers, each one with **From quantity** and **Percent (%)** ("Add
     tier", "Remove tier").
4. **Applies to**: Everything, All products, All services, A category, A product or A
   service (with its search box). "A service" only shows while Services is active in the business and the person
   can see its services (or when the rule being edited is already for a service).
5. If you want: **Customer group** (only for them; when none is chosen, "Every customer"), **Minimum
   quantity**, **From**, **Until** and **Priority** (100 by default; with equal discounts, the lower number
   wins).
6. **Create**.
7. Asked of the assistant, its card says each tier as this table paints the rule's value ("Tiers: 10+: 5%,
   20+: 7.5%"), never how many tiers it carries.
In: the form.
Out: the active rule and `pricing.rule.created`.
If it fails: under its field: "A discount rule with that code already exists. Pick a different code.", a value that is missing or
out of range for its type, a quantity that can be read in two ways, such as "1,250" ("This figure can be read in
two ways…"), repeated or unordered tiers, a category, a product or a service
that does not exist, "Until" before "From". The tiers' one, shown under all of them, goes away as soon as
any tier changes (typed in, one added or one removed), without saving again. **Create** (and **Save** when editing it) is grey
while the business has not yet said its currency, because the amount per unit is read in it (without it,
"1500" yen would be saved as 150,000); until then, leaving the amount keeps it as typed, without inventing
decimals for it or judging it: "¥1500" or "12,50 zł" are not marked red as "This is not an amount", and as soon as
the currency arrives they are read in it. If the currency cannot be read, the window says so ("The business's currency could not be read", with the
reason) and offers "Retry", which asks for it again; as soon as it arrives, **Create** (or **Save**) lights up.
Involved: Inventory, Services, Customers

### PRICING-F11 Edit a rule
<!-- from WORKBOOK.md sha256:d6a4fd481650 -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price Lists (Discounts tab)
Steps:
1. **Edit** on the row: **Editing rule — Happy hour**. That window has its own address: with **Copy link** it goes to someone else, who opens it as it is, and Back
   closes it.
2. Change whatever you want and **Save**.
In: only what changed; the assistant names the rule by its code or its name, or looks it up by what it takes
off ("the coffee discount") and offers to change it, without creating another one or discounting a line of a check;
if it changes the tiers, its card says each new tier as when creating it (PRICING-F10).
Out: the rule and `pricing.rule.updated` (without changes, nothing).
If it fails: the same refusals as when creating. The link of a rule that no longer exists says "This discount rule
does not exist." and leaves the list; to whoever does not manage the price lists, its address says "No access".
Involved: Inventory, Services, Customers, Sales

### PRICING-F12 Deactivate or reactivate a rule
<!-- from WORKBOOK.md sha256:47b79a9d852f -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price Lists (Discounts tab)
Steps:
1. **Deactivate** and confirm "Happy hour will stop applying to new sales.".
2. To use it again, filter by **Inactive** and tap **Activate**.
3. A notice says what it is now, also where the Status column does not fit: 
   "Happy hour: Inactive" or "Happy hour: Active".
In: the rule.
Out: `pricing.rule.deactivated` or `pricing.rule.activated`. Sales already made do not change.
If it fails: "That discount rule is already deactivated.", "That discount rule is already active." and, if
Customers deleted its group, "This rule's customer group no longer exists: choose another group or take it off
before activating it.": without a group it would apply to everybody.
Involved: Customers

### PRICING-F13 Look up the price of a line
<!-- from WORKBOOK.md sha256:b04a15957313 -->
Status: done (it has no screen of its own: Sales orders and the assistant ask for it; Sales does not ask for it yet, see "Contract with Sales")
Actor: system (Sales orders), assistant, employee through the API
Screen: none
Steps:
1. Whoever asks gives the **product** or the **service** (by id, name or SKU), and if they want the
   **customer**, the **quantity** (1 by default), the **moment** (now by default) or a specific
   **price list**.
2. The candidate price lists are the active ones, valid that day, in the business's currency and **of the
   sale's tax basis**
   (`tax_included`; tax included if it does not say, as at a till) or that follow the business, that
   apply to that customer: the general one and those of their active groups. Prices of different bases are never compared
   (a general one at €10.00 with VAT does not lose against a company one at €9.00 without VAT, €10.89 with
   it). With a specific price list, only that one (it has to be active and valid).
3. In each candidate, the price of the highest minimum-quantity break the quantity reaches. **The lowest
   price** wins; with none, the catalog's.
4. The candidate rules are the active ones, valid that day, for that item (by their scope), without a group
   or of one of the customer's groups, and with the minimum quantity reached. Their quantities (amount per unit,
   buy and free, tiers and minimum) count **in the unit of the price**: for a coffee at €20/kg sold
   in grams, "€0.50 per unit" is per kg, "buy 2, get 1 free" gives 1 kg away out of every 3 kg (the free units
   are rounded down) and a minimum of 3 asks for 3 kg. The discount of each one is worked out
   on the line's amount and **the biggest** wins (with equal discounts, the one with the lower priority and then
   the one with the lower code). Only one.
In: the above; from Inventory, the product (price, unit and step); from Services, the service
(through its query, with the permission of whoever asks); from Customers, the record and its groups.
Out: the catalog price, the line's price and the price list it comes from (or none), whether its prices
include tax, the currency, the line's amount, the discount and the rule that gives it (with its percent as it
was written, if it is a percentage or goes by tiers), and the total.
It writes nothing and sends no notice.
If it fails: a product or a customer that does not exist (404), a name that fits several (409 with the
list), a specific price list that does not exist, is deactivated or is not valid that day (409
`pricing.price_list_unavailable`), Services switched off (409 `pricing.services_unavailable`), a
quantity that is not greater than 0.
Involved: Inventory, Services, Customers, Sales orders, Sales

### PRICING-F14 When a product is deleted or comes back, a category or a group is deleted, or a service changes
<!-- from WORKBOOK.md sha256:cc0e88b71e3a -->
Status: done (it has no screen: the app does it by itself, a few seconds after the other app's change)
Actor: system
Screen: none
Steps:
1. Inventory deletes a product (`inventory.product.deleted`): Price Lists removes its prices from every
   price list and deactivates that product's rules.
2. Inventory deletes a category (`inventory.category.deleted`): Price Lists deactivates its rules.
3. Customers deletes a group (`customer.group.deleted`): its price lists are left without a group and its rules are
   deactivated (a group's discount never comes to apply to everybody).
4. Services changes a service (`service.service.updated`): Price Lists copies its new name into its
   prices and its rules.
5. ERPlora's staff recover from a separate copy a product the business deleted and still holds
   (`inventory.product.restored`, INVENTORY-F34): Price Lists switches back on that product's rules it
   deactivated when it was deleted. Its prices were removed: they come back with Price Lists' recovery (PRICING-F15).
In: the notice.
Out: `pricing.price_item.removed`, `pricing.rule.deactivated`, `pricing.price_list.updated` or
`pricing.price_item.updated` and `pricing.rule.updated`; with a product that comes back, `pricing.rule.activated`.
Repeating the notice changes nothing.
If it fails: it retries by itself, further apart each time (up to an hour between attempts), and after eight attempts it is
given up and noted down. Meanwhile, a deleted product or category no longer shows in the prices
and a deleted group applies to nobody (it is checked when reading). With a product that comes back, a rule the business
deactivated or changed by hand while it was deleted, or whose group no longer exists, stays as it is; if the product was
deleted again before the notice arrives, none is switched on.
Involved: Inventory, Customers, Services, INVENTORY-F34, PRICING-F15

### PRICING-F15 Recover the price list prices from a separate copy
<!-- from WORKBOOK.md sha256:21a4b6567131 -->
Status: done
Actor: ERPlora's staff who run the platform, when a business asks for it (BASE-F114)
Screen: none of Price Lists: in the Hubs admin, Separate copies › "Recover into the business…", with **Price list
prices** ticked (it is, like everything that can be brought back)
Steps:
1. The staff recover from a separate copy with **Price list prices** ticked. Price Lists always goes after
   Inventory, in whatever order it is asked: a deleted product that comes back is already live when its prices are
   put.
2. Each price of the copy (of a product live in it or of a service) that the business no longer has comes back to its
   price list, with its price and its "from quantity", put as the price list's detail puts it (PRICING-F07). A product
   the business no longer had at all comes back as a new one, with another identifier (INVENTORY-F01): its prices go to
   that one, the one the recovery made with its SKU. The same for a service: if it comes back as a new one
   (SERVICE-F01), its prices go to the one the recovery made for it. If both are asked, Services goes before Price
   Lists, as in the "What to bring back" list.
3. Recoveries counts it apart: "Price list prices: 2 created".
In: the separate copy and what the business has today.
Out: a price for each one that was missing, with its price-put notice (`pricing.price_item.added`) made by the
recovery, so no automation starts (FLOW-F21); nothing else.
If it fails: a price the business still has, even if it changed its amount or its "from quantity", stays as it is, and
one whose place (the same price list, the same product or service and the same "from quantity") the business has taken
again, at whatever price, is not repeated: the business's own stays, and asking again puts nothing twice. A price the business removed by hand after the copy comes back too, like everything the business no longer has
(BASE-F114). What the price list's detail does not accept today does not come back and Recoveries says why: a
deactivated price list ("pricing.price_list_unavailable: …"), a product that stays deleted or that the business no
longer has (Products was not recovered, or the business already made another one by hand with its SKU, which keeps the
prices the business gave it: "not_found: …"), a service that is gone or Services turned off. The product a recovery made
is known by its SKU whether this recovery or an earlier one made it: asked again from an earlier copy, it puts back on it
the prices the business took off later, like everything the business no longer has. The service a recovery made is known
because Services keeps which one of the copy it made it for; one the business made again by hand with its name gets none
(it keeps the prices the business gave it) and the price says why ("service.service_not_found: …"), as it does when
Price Lists is asked without Services, or before it, and the service has not come back yet: asking again puts it. A
service an earlier recovery brought back before this rule does not keep it, and its prices do not come back either.
Involved: BASE-F114, INVENTORY-F01, INVENTORY-F34, PRICING-F07, PRICING-F14, SERVICE-F01

### PRICING-F16 Delete a price list
<!-- from WORKBOOK.md sha256:1871b86dde53 -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price Lists, Price list (detail)
Steps:
1. **Delete** in the "⋮" menu of the price list's row or in the bar of its detail (the bin), on an active or a
   deactivated one.
   It is not offered on the general price list.
2. Confirm "VIP members disappears with all its prices. Sales already made do not change.".
3. From the detail, deleting it goes back to **Price Lists** as it was left, with its search and its filters, without
   the detail ever saying "This price list does not exist".
In: the price list, by its id, its code or its name.
Out: the price list deleted with all its prices, in a single operation, and `pricing.price_list.deleted` (with `id` and
`code`). Its code is free for a new price list. Sales already made do not change: Sales keeps the price on its line
and no other app points at a price list. To stop applying it and keep it, deactivate it (PRICING-F05).
If it fails: "This is the general price list: make another one general or take its mark off before deleting it." (also
through the assistant and the API); one that is no longer there, because someone else deleted it first, "This price
list does not exist.". The refusal shows inside the confirmation.
Involved: none

### PRICING-F17 Delete a discount rule
<!-- from WORKBOOK.md sha256:f768235294b5 -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Price Lists (Discounts tab)
Steps:
1. **Delete** in the "⋮" menu of the rule's row, active or deactivated.
2. Confirm "Happy hour disappears and stops applying to new sales. Sales already made do not change.".
In: the rule, by its id, its code or its name.
Out: the rule deleted and `pricing.rule.deleted` (with `id` and `code`). Its code is free for a new rule. Sales already
made do not change: the discount is kept on its line. To stop it for a while, deactivate it (PRICING-F12).
If it fails: one that is no longer there, because someone else deleted it first, "This discount rule does not
exist.". The refusal shows inside the confirmation.
Involved: none

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:929c0100cac4 -->

Everything can be asked for through the screens, the assistant (by voice or by text, with the session of whoever speaks)
and the API, with the same rules and the same permissions. A price list is named by its id, its code or its
name ("wholesale list"); a rule by its id, its code or its name; a product by its id, its SKU
or its name; a service by its id or its name; a group by its id or its name ("VIP group"); a customer
by their id, their name, their phone or their email. If a name fits several, it says which ones
(`pricing.ambiguous_price_list`, `pricing.ambiguous_rule` or the owning app's).

A price list, a price, a rule, a product, a service, a category or a customer group said in words is looked up as
the action will look it up, and the assistant's card shows what it finds, in full: "Price list: Hotels" when "the
hotels one" was said, "Product: Anti-dandruff shampoo" when "the anti-dandruff" was said. If what was said fits
several or none, no card shows: the assistant hears which ones fit, or that none exists, and asks which one. The
"yes" is only for what the card showed: if before confirming another one fits what was said better, nothing is
touched and the new card shows.

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:9ff6e18cfcec -->

| What it gives | Who can | Flows | Service | Live |
|---|---|---|---|---|
| The price lists, with search, filters and sorting, in pages of up to 100 | view | F01 | `pricing.price_list.list` | yes |
| A price list | view | F03, F06 | `pricing.price_list.get` | yes |
| The prices of a price list, or those of a product or a service in all of them | view | F06 | `pricing.price_item.list` | yes |
| A price, with what its price list shows of it, how it is named outside it (its article, its price list and, from a quantity on, that quantity) and that list's currency, the one its price is in | view | F06, F08 | `pricing.price_item.get` | no |
| The discount rules | view | F09 | `pricing.rule.list` | yes |
| A rule, active or not, by its id, its code or its name | view | F11, F12 | `pricing.rule.get` | no |
| The price of a line (price list, rule, discount and total) | view | F13 | `pricing.price.resolve` | no |
| The name of the service, the category or the customer group a price list, a price or a rule points at, by its id (a service's, with the Services permission of whoever asks) | view | F02, F03, F07, F08, F10, F11 | `pricing.catalog.get` | no |
| The price list said when putting a price: what the assistant's card reads to name it and what it checks before showing it; it is not a tool of the assistant and has no route in the API | view | F07 | `pricing.price_list.find` | no |
| The price said when removing it, by its price list, its article and its minimum quantity, the same | view | F08 | `pricing.price_item.find` | no |
| The product of a price or of a rule, the same | view | F07, F10, F11 | `pricing.catalog.product` | no |
| The service of a price or of a rule, with the Services permission of whoever asks, the same | view | F07, F10, F11 | `pricing.catalog.service` | no |
| The category of a rule, the same | view | F10, F11 | `pricing.catalog.category` | no |
| The customer group of a price list or of a rule, the same | view | F02, F03, F10, F11 | `pricing.catalog.group` | no |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:ab4d010df40f -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Creates a price list | manage | F02 | `pricing.price_list.create` |
| Changes a price list (only what is sent) | manage | F03 | `pricing.price_list.update` |
| Chooses or takes off the general price list | manage | F04 | `pricing.price_list.set_default` |
| Deactivates a price list | manage | F05 | `pricing.price_list.deactivate` |
| Reactivates a price list | manage | F05 | `pricing.price_list.activate` |
| Deletes a price list with all its prices (not the general one) | manage | F16 | `pricing.price_list.delete` |
| Puts the price of a product or a service in a price list | manage | F07, F15 | `pricing.price_item.add` |
| Changes a price | manage | F08 | `pricing.price_item.update` |
| Removes a price | manage | F08 | `pricing.price_item.remove` |
| Creates a rule | manage | F10 | `pricing.rule.create` |
| Changes a rule | manage | F11 | `pricing.rule.update` |
| Deactivates a rule | manage | F12 | `pricing.rule.deactivate` |
| Reactivates a rule | manage | F12 | `pricing.rule.activate` |
| Deletes a rule | manage | F17 | `pricing.rule.delete` |
| Forgets a deleted product | only the platform | F14 | `pricing.catalog.forget_product` |
| Switches back on the rules of a recovered product | only the platform | F14 | `pricing.catalog.recall_product` |
| Forgets a deleted category | only the platform | F14 | `pricing.catalog.forget_category` |
| Forgets a deleted customer group | only the platform | F14 | `pricing.catalog.forget_group` |
| Copies a service's new name | only the platform | F14 | `pricing.catalog.refresh_service` |

The Hub's API keys (`erpk_live`) reach the queries, creating and changing price lists and
putting, changing and removing prices (to sync prices from another system); choosing the general one,
deactivating, deleting and the rules, only from the Hub or the assistant.

### What it announces
<!-- from WORKBOOK.md sha256:c4648669a28d -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| New price list | Create | `id`, `code`, `is_default` | `pricing.price_list.created` |
| Price list changed | Edit with some change, or its group deleted | `id` | `pricing.price_list.updated` |
| General price list changed | Choose it or take it off | `id`, `is_default`, `previous_id` | `pricing.price_list.default_changed` |
| Price list deactivated / reactivated | Deactivate / activate | `id` | `pricing.price_list.deactivated`, `…activated` |
| Price list deleted | Delete, with all its prices | `id`, `code` | `pricing.price_list.deleted` |
| Price put | Add, or recover it from a separate copy | `id`, `price_list_id`, `product_id` or `service_id`, `min_quantity`, `price`, `currency` (its list's) | `pricing.price_item.added` |
| Price changed | Edit, or a service's new name | `id` (or `service_id`) | `pricing.price_item.updated` |
| Price removed | Remove, or the product deleted | `id`, `price_list_id` | `pricing.price_item.removed` |
| New rule | Create | `id`, `code` | `pricing.rule.created` |
| Rule changed | Edit, or a service's new name | `id` | `pricing.rule.updated` |
| Rule deactivated / reactivated | Deactivate / activate, or its product, category or group deleted (reactivated: its product recovered) | `id` | `pricing.rule.deactivated`, `…activated` |
| Rule deleted | Delete | `id`, `code` | `pricing.rule.deleted` |

No app listens to them except **Automations**, which can start an automation with any
of them (FLOW-F21). Its steps can also look up price lists, prices, rules and the price of a
line, and use the Price Lists actions that do not ask for confirmation (FLOW-F11): create or change a price list,
put or change a price and create, change or reactivate a rule.

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:e7612a790173 -->
- **Inventory** (`requires`): the prices and the rules point at its products and categories; Price Lists reads
  their name, SKU, unit, step and catalog price. It reacts to `inventory.product.deleted`,
  `inventory.product.restored` and `inventory.category.deleted` (F14).
- **Customers** (`requires`): a price list or a rule can belong to a group; the price of a line reads the
  customer's active groups (a deactivated group stops giving its prices and its rules). If Customers
  **deletes** a group (`customer.group.deleted`), its price lists are left without a group and its rules are
  deactivated (F14); meanwhile, a group that no longer exists applies to nobody.
- **Services** (not a requirement): a price or a rule of a service keeps its id and a copy of its
  name; the service is checked and its catalog price is read with `service.service.get`, with the session
  of whoever asks. It reacts to `service.service.updated` (F14).
- From the platform: the business's time zone (the "today" of the dates) and the recovery from a separate copy
  (BASE-F114), to which Price Lists says which prices it gives back (F15).

### Contract with Sales
<!-- from WORKBOOK.md sha256:2b0e5490a83c -->
Sales does **not** require Price Lists and Price Lists does not touch Sales. What is asked of Sales (this app does not do it):

1. In `sale.order.add_line` and `sale.order.add_service_line`, if Price Lists is active, call **by
   name** (`call_app`, as it does with Invoicing or Services) `pricing.price.resolve` with the
   product or the service, the check's customer, the quantity, the moment and **the sale's
   `tax_included`** (only the price lists of that basis or that follow the business compete); Price Lists off or absent
   = the catalog's price, as today.
2. Freeze `unit_price` in the line (the price list's price, in the same price unit as the
   catalog's) and keep `price_list_id`/`price_list_code` and the automatic discount (`discount`, in cents
   of that line, with `rule_id`/`rule_code`) apart from the manual discount, for the ticket.
3. Ask for it again only when that line's quantity or the check's customer changes, and never on
   a free-price line, with an appointment's `booked_price` or with a price set by hand (Odoo).
4. The manual line discount and the check discount go **on top** (Shopify, Toast, Odoo), with Sales'
   `max_discount_percent` cap.
5. The automatic price lists already come in the sale's basis and in the business's currency. Only a price
   list asked for by its name can come in another basis or currency: if the answer's `tax_included` is not `null` and does not
   match the sale's, or the currency is not the sale's, do not use that price (Sales' own
   409): Price Lists converts neither bases nor currencies.
6. On a service, the price list's price only applies if the service has a fixed price (the others are
   typed, as today) and is below `booked_price` and the professional's own price, which keep
   ruling.

### Who can do what
<!-- from WORKBOOK.md sha256:45f006e7990d -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| See price lists, prices and rules, and look up the price of a line | yes | yes | yes | yes | `pricing.view` |
| Create, change, choose the general one, deactivate, reactivate and delete | yes | yes | yes | no | `pricing.manage` |
