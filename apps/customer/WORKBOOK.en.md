## What it is for and who it is for
<!-- from WORKBOOK.md sha256:e5c7eb8c3b42 -->

Customers is the file of the people and companies of your business: each one's card with their contact and tax
details, their groups and tags, your notes, their permission to receive advertising through each channel and what
they have bought from you. In the hair salon it is the client of the agenda; in the restaurant, the guest who books
or asks for an invoice.

### In detail
<!-- from WORKBOOK.md sha256:38eb9283cf98 -->

Customers is the business's **file of people and companies** and the owner of their personal data: the
card with the contact and tax details, its groups, tags and own fields, its notes and its activity, its
consent to receive advertising through each channel and what the person has bought.

- In the **hair salon** it is the client of the agenda: Appointments hangs her visits from the card and
  recognises her when she writes on WhatsApp.
- In the **restaurant** it is the guest who books or asks for an invoice: the till puts their card on the
  check and the invoice comes out with their tax details.

It is the app the others depend on most: the till asks it for the sale's customer and its tax copy,
Appointments and Reservations look them up by name or phone, WhatsApp recognises them by their number and
all of them learn when two cards are merged or a person's data is erased. Customers needs no other app.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:d2eb5e86e029 -->

- The **owner** and the **administrator**: everything, also deleting cards and erasing personal data.
- The **manager**: edits cards, merges duplicates, creates and changes groups, tags and fields (and
  deletes fields), exports and notes in the activity what other apps bring.
- The **employee** (also at the till): looks up, adds, edits the card, imports, adds notes, assigns
  groups and tags, records consent and puts the customer on the sale. With a manager's PIN, on their
  own device, merges duplicates (BASE-F84). Groups, tags and fields they do not open: by its address, "No access" (BASE-F118).
- The customers' **email and phone** reach only whoever holds the data permission "View customer contact details"
  (BASE-F119), which the four roles hold today. Whoever lacks it sees the customers by their name, without their
  email or phone, on no screen, export, API or answer of the assistant, and cannot search, filter or sort them by
  those. The address, city, postal code and country are not contact details: they are the tax details the sale
  copies for its invoice (CUSTOMER-F17), like the tax ID, and everyone who sees the card sees them.
- The **customer** does not use these screens: their data comes in at the counter, at the till or
  through their WhatsApp.

## Reference adopted
<!-- from WORKBOOK.md sha256:f772e5c764a2 -->

ERPlora does not invent flows: it adopts the ones the market has already proven.

- **Phones in the international E.164 format** (ITU-T), with Google's **libphonenumber** rules: a number
  without prefix is read in the business's country, as the reference POS systems do (CUSTOMER-F11,
  hub#527).
- **Adding a card** like Odoo, Shopify, Square, Toast, Lightspeed, Fresha and Holded: only the name is
  required; phone, email and tax ID in sight and the rest one tap away.
- **Merging duplicate cards** like Square, Shopify, Odoo, Fresha, Lightspeed and Mindbody: one card
  stays, fills its gaps from the other and each app re-points what is its own.
- **Customer at the till** like Square, Toast, Lightspeed, Shopify POS and Fresha: search by name or
  phone and "+ new customer" in two taps, without leaving the sale.
- **Consent per channel**, with the sentence stored word for word and withdrawing it as easy as giving
  it: GDPR arts. 7 and 17 and EDPB Guidelines 05/2020, like Shopify, Klaviyo, Mailchimp and HubSpot.
- **Erasing personal data** like Shopify's `customers/redact` notice and Odoo's privacy lookup: the
  person is erased and what the law requires to be kept (the sales) is kept.
- **Notes and activity in a single timeline**, like Odoo's "chatter" and Shopify's timeline.
- **Allergies and sensitivity test** in their own block of the card, in sight of whoever serves, like
  Fresha, Phorest, Timely, Vagaro, Zenoti, Mindbody, Shortcuts and Kitomba; and, being health data, only
  with the person's explicit permission (GDPR art. 9.2.a), which is withdrawn as easily as it is given,
  and withdrawing it erases them (arts. 7.3 and 17).
- **Permissions per action** like Shopify's staff permissions: view, manage, export, merge, delete and
  erase personal data are different permissions.

## Before you start
<!-- from WORKBOOK.md sha256:577c16759574 -->

1. Turn on **Customers** on the business's apps page. It needs no other app. With **Sales & POS** the
   search appears at the till and purchases are recorded by themselves; with **Appointments**, the
   visit history on the card; with the **WhatsApp inbox**, recognition by phone.
2. A phone written without prefix is one of the business's country (the one in Settings → Business;
   Spain if it has none): a phone from another country is written with its prefix (`+48…`)
   (CUSTOMER-F11).
3. If segmenting is needed, create the groups, the tags (CUSTOMER-F27, F28) and the business's own
   fields (CUSTOMER-F29). Mark as required only the essential ones: they are demanded every time the
   full card is saved (not when it is added).
4. Bring in the customers you already have with **Import**, from a CSV or an Excel (CUSTOMER-F08), or add them
   (CUSTOMER-F01).
5. Check at the till that the card shows in the search and that the sale is charged with it
   (CUSTOMER-F17).

The business is the first part of the address (`a.localhost:8000` is business `a`), and each business
has its own database: its cards are seen by that business alone.

## Screens
<!-- from WORKBOOK.md sha256:a0a53eceedca -->

Customers opens from the **Customers** menu and has four tabs: **Customers**, **Groups**, **Tags** and
**Fields**; the last three, only for whoever can configure Customers. It has no settings
tab. The till's customer search is not a tab of Customers: it lives in
**Sales & POS → Sell**, behind the "Assign customer" button.

### Customers
<!-- from WORKBOOK.md sha256:7dad522a5944 -->
Here is the file of your customers. At the top you see four figures: how many there are, how many are active, how
many are VIP and how much they have spent. Below, the list: look them up by name, phone, email, tax ID or company,
filter them and sort them. With **Add** you create a card, with **Import** you bring in the customers you already
had from a CSV or an Excel and with **Download** you take them away in Excel, PDF or CSV. Tap a row to open their card: their details,
your notes, their advertising permission, their allergies and their purchases.

#### Detail
<!-- from WORKBOOK.md sha256:5d44fc85421a -->
At the top, four figures: "Customers", "Active", "VIP" and "Revenue" (what the live cards have spent, only to whoever sees the business totals).
Below, the table: "Name", "Email", "Phone", "Stage" and "Spent"; search "Search name or phone…"
(it also searches email, tax ID and company); filters by stage, source, active and spent ("From / To", in the
business's currency); sort by any column but "Email" and "Phone"; 50 per page. Whoever does not see the
customers' contact details gets the table without "Email" or "Phone" and the search "Search name or tax ID…"
(it also searches the company), which does not look into the email or the phone. In the bar, **Add** and **Import** (a
CSV or an Excel) for whoever may manage cards, and **Download** (Excel, PDF or CSV) for whoever sees the list. Tapping a
row opens the card.

#### Customer card
<!-- from WORKBOOK.md sha256:b89bea801ecc -->
The name and, under it, three tabs: **Details**, **Purchases** and **Orders**. It opens on **Details**. The tab stays
in the address, so reloading or opening a link shows the same one; switching tabs adds no steps to **← Back**, which
leaves the card.
- **Details**: the buttons the profile allows, **Edit**, **Delete**, **Merge with…** and **Erase personal data**
  (the employee sees **Merge with…**, which they do with a manager's PIN), and the blocks: the details (Email,
  Phone, Tax ID, Company, Address, Stage, Source, Preferred channel, Purchases, Spent, Last purchase, Active,
  internal notes, birthday, anniversary and custom fields); "Health and allergies"; "Groups" and "Tags" with
  checkboxes; "Marketing consent" with one line per channel and "Everything that was decided"; "Add note";
  "Activity"; and at the end the blocks of other apps (today, the "Visit history" of Appointments).
- **Purchases**: the "Purchases" table, filling the screen, with the date, the amount and the status of each sale.
- **Orders**: the "Linked orders" table, filling the screen, with each order as Sales names it (while open, its
  table, its title or its amount and the hour it was opened; once charged, its title and the number of its sale,
  the one to look it up by in Sales; "—" if whoever looks cannot see sales, never an identifier) and when it was
  linked.

Whoever does not see the customers' contact details gets the card without "Email" or "Phone" and the consent
without the address it was given for.

The card has its own address: on a reload or when its link is opened, also in another tab, the same card shows. In the
bar, **Copy link** (the icon alone; on a phone, inside the "⋮") copies that address and says "Link copied".

### Groups
<!-- from WORKBOOK.md sha256:a50730d94f7f -->
Groups sort your customers, for example "Members" or "Companies". Here you create them, change their name or the
order they show in on the card, deactivate them and delete them; then, on each customer's card, you tick which
groups they belong to.

#### Detail
<!-- from WORKBOOK.md sha256:2b15ab403de1 -->
Table "Name", "Description", "Customers" (how many live cards it has), "Order" and "Active"; search
"Search group…" and an active filter; **Add** and **Edit** for whoever may configure and for the
employee (with a manager's PIN), **Delete** for the owner and the administrator.
A group opens in a window over the list, with its own address: on a reload or when its link is opened, also in
another tab, it comes back open, and on a phone it takes the whole screen. At the top, beside close, **Copy link**
(the icon alone) copies that address and says "Link copied". The browser's or the phone's Back closes it and leaves
the list as it was.

### Tags
<!-- from WORKBOOK.md sha256:41648cb6ffd1 -->
Tags are colored marks you put on a card to recognise the customer at a glance, for example "Regular" or "Prefers
mornings". Here you create, change and delete them; on each customer's card you tick the ones they carry.

#### Detail
<!-- from WORKBOOK.md sha256:2bcac4d1c683 -->
Table "Name", "Color", "Customers" and "Active"; search "Search tag…" and color and active filters; same actions as
Groups. A tag opens, as a group does, in its window with its own address and **Copy link**.

### Fields
<!-- from WORKBOOK.md sha256:796220c857b0 -->
Own fields are the details your business wants to keep about each customer and that the card does not bring, such
as their size or their hair type. Here you create them with their type (text, number, date, yes or no, a list of
options or a long text) and decide whether they are required; they show on the card of all your customers.

#### Detail
<!-- from WORKBOOK.md sha256:e826c25810ea -->
Table "Name", "Type", "Required" (Yes/No), "Order" and "Active"; search "Search field…"; filters by
type, required and active; **Add**, **Edit** and **Delete** for whoever may configure and for the
employee (with a manager's PIN). A field opens, as a group does, in its window with its own address and **Copy
link**.

## States of each screen
<!-- from WORKBOOK.md sha256:f9b5dd602658 -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" while the first result arrives. |
| Empty | "No customers." (or "No results" if there is a search or a filter); "No groups.", "No tags.", "No custom fields.", "No activity recorded." |
| Error | The reason with "Retry"; what was typed is kept. |
| Reconnecting | What is painted stays; a strip warns "Reconnecting…". |
| App inactive | "This app is not available in this business" (BASE-F26). |
| No permission | What they cannot do does not appear; if they come in by another door, "You do not have permission". |
| Card that is no longer there | "This customer is no longer available." (deleted, merged into another or with its data erased elsewhere). The one deleted or erased from the card itself goes back to the list without this notice. |

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:8bbcfe6718c8 -->

In this app's create and edit windows, the phone's Back button asks "Discard changes?" when something typed
or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window without saving.
With the window as it opened, Back closes it without asking (BASE-F05).

## Flows
<!-- from WORKBOOK.md sha256:65f86a48a4e8 -->

| ID | Flow | Status | Vertical |
|---|---|---|---|
| CUSTOMER-F01 | Add a card | done | common |
| CUSTOMER-F02 | Search and filter cards | done | common |
| CUSTOMER-F03 | Open a customer's card | done | common |
| CUSTOMER-F04 | Edit the card and its custom fields | done | common |
| CUSTOMER-F05 | Add a note to the card | done | common |
| CUSTOMER-F06 | Put groups and tags on a card | done | common |
| CUSTOMER-F07 | Delete a card | done | common |
| CUSTOMER-F08 | Import cards from a CSV or an Excel | done | common |
| CUSTOMER-F09 | Download the cards in CSV to import them back | done | common |
| CUSTOMER-F10 | Recognise a person by their phone number | done | common |
| CUSTOMER-F11 | Store the phone in the international format (E.164) | done | common |
| CUSTOMER-F12 | Avoid duplicate cards of the same person | done | common |
| CUSTOMER-F13 | Merge two cards of the same person | done | common |
| CUSTOMER-F14 | Record the consent of a channel | done | common |
| CUSTOMER-F15 | Withdraw the consent of a channel | done | common |
| CUSTOMER-F16 | Erase a customer's personal data (GDPR) | done | common |
| CUSTOMER-F17 | Assign a customer to the sale at the till | done | common |
| CUSTOMER-F18 | Create a customer from the till's search | done | common |
| CUSTOMER-F19 | Link the customer to the open order | done | common |
| CUSTOMER-F20 | Add the purchase to the card when charging | done | common |
| CUSTOMER-F21 | Subtract a voided sale | done | common |
| CUSTOMER-F22 | Subtract a refund | done | common |
| CUSTOMER-F23 | See a customer's purchase history | done | common |
| CUSTOMER-F24 | See on the card what other apps know about the customer | done | common |
| CUSTOMER-F25 | Create the client without leaving the agenda | done | hair salon |
| CUSTOMER-F26 | Create the card of whoever asks for an appointment on WhatsApp | done | hair salon |
| CUSTOMER-F27 | Create, change and delete customer groups | done | common |
| CUSTOMER-F28 | Create, change and delete customer tags | done | common |
| CUSTOMER-F29 | Define the card's custom fields | done | common |
| CUSTOMER-F30 | Give a customer's card to other apps | done | common |
| CUSTOMER-F31 | See the customers' figures | done | common |
| CUSTOMER-F32 | Note allergies or the sensitivity test with their permission | done | hair salon |
| CUSTOMER-F33 | Recover a deleted card | done | common |
| CUSTOMER-F34 | Find who has a birthday on a day | done | common |

"Done": server and pages with their tests (of the pages and end to end in Chrome).

### CUSTOMER-F01 Add a card
<!-- from WORKBOOK.md sha256:6da91ed85891 -->
Status: done
Actor: owner, administrator, manager, employee
Screen: Customers
Steps:
1. In **Customers** tap **Add**: the "New customer" dialog opens.
2. In sight: "Name", "Phone", "Email", "Tax ID" and "Company". Behind "More details": "Address", "City",
   "Postal code", "Country", "Birthday", "Anniversary", "Source" ("Walk-in" to
   begin with), "Stage" ("Lead" to begin with), "Preferred channel" ("None" to begin with) and "Internal
   notes".
3. Only the name is required: if it is missing when **Save** is tapped, its field is marked with "Fill in this field.".
4. Tap **Save**: the panel closes and the card appears in the list; the figures are recalculated.
In: what is typed. The country is stored with its two-letter code (`ES`, `FR`). The phone is stored in
the international format (`+34` and the digits together, CUSTOMER-F11); the email and the tax ID, without
the spaces at the ends; and every text, without the invisible characters it brings when copied from a PDF. "Birthday" and "Anniversary" are typed in three boxes, "Day", "Month" and "Year" (in the
order the language writes a date), and the year only if it is known: "12" and "3" without a year save the 12th of
March.
Out: the new card, active and with no consent of any kind (CUSTOMER-F14), and the card-created notice
(`customer.customer.created`), which WhatsApp listens to so as to join to the card the conversations
that number already had.
If it fails: the reason shows under its field and what was typed is kept; it goes as soon as that field is
corrected, and comes back if the next try is refused too. A malformed email: "Enter a
valid email.". A phone that is not a number of its country: "This is not a valid phone number of its
country: check the digits or write it with its international prefix (+44…).". A country that does not
exist: "Choose a country from the list.". A day that does not exist in "Birthday" or "Anniversary" (a 31st of
February), or one missing its day or its month: "Enter a valid date.". Nothing is saved. Custom fields are not
asked for when adding. If the server's answer does not arrive (the connection drops): "We couldn’t confirm whether the
customer was created. Saving again won’t create them twice."; pressing **Save** again, if the card had already been
created, keeps that one. If something is changed first and it had already been created, no other is made: "The card of Ana
was already created, as it was before your latest changes. Open it in Customers: saving again makes another card.".
Involved: WHATSAPP_INBOX-F04, BASE-F114 (the ERPlora staff bring back from a separate copy the cards that were lost, each by this same creation, with its groups and tags, CUSTOMER-F06, and its custom fields, CUSTOMER-F04)

### CUSTOMER-F02 Search and filter cards
<!-- from WORKBOOK.md sha256:0aca2a10042e -->
Status: done
Actor: everyone
Screen: Customers
Steps:
1. Type in the search. It searches at once in name, email, phone, tax ID and company, ignoring case and
   accents ("garcia" finds "García"). A term made only of digits and phone signs (with spaces, dashes or
   brackets, with the + or the 00 in front) is searched by its digits, without the 00 or the national zero,
   so the card is found however it is written. Whoever does not see the customers' contact details
   searches only in name, tax ID and company: a phone or an email finds nobody for them.
2. With the filters: stage, source, active and spent by range ("From / To", in the business's currency,
   the one of its country in Settings → Business, with its decimals: the yen has none; with or without its
   symbol, "12,50 zł"). The amount is typed as in any amount field of the Hub and as in the other lists:
   with or without thousands separators ("1.000,50", "1,000.50", "2 500"); in euros "1.000"
   could be a thousand euros or one euro, and it asks for the decimals.
3. Sort by name, stage, spent, last purchase or date added (never by email or phone: the order would tell the
   contact details to whoever does not see them). To begin with, by name from A to Z, 50 per page (at most 100).
4. Tap a row to open its card.
In: the text, the filters and the sort.
Out: nothing; read only. Cards that are deleted, merged into another or with their data erased do not
show; those marked as not active do.
If it fails: the table shows the error with "Retry". No results: "No customers.". A spent amount it cannot
read does not filter and says so under its box, in the words of the amount field: "This is not an amount.
Type a figure, for example 12.50.", "This amount cannot be negative." or, with "1.000", "This amount can be
read in two ways…". Through the API or the assistant, filtering by email or phone without seeing the customers'
contact details is refused without searching anything, as an action without permission, and sorting by them does
not exist.
Involved: BASE-F119

### CUSTOMER-F03 Open a customer's card
<!-- from WORKBOOK.md sha256:5e0a96afba24 -->
Status: done
Actor: everyone
Screen: Customer card
Steps:
1. From **Customers**, tap the row.
2. The card opens on its **Details** tab, which shows all its details (also internal notes, birthday,
   anniversary and custom fields; a birthday without its year, as "March 12"), its groups and tags, its consent
   per channel, the activity (newest first, 50 per page; each entry says when and who: the person by their name
   (the one in My profile or, without it, their account's) or, if they have none, by what goes before the @ of
   their email, never the whole email; the API key by its own, or "Done by the platform" when nobody did it in
   person, such as the purchase a charged sale records, an automation or a recovery from a separate copy) and the
   blocks of other apps. The email, the phone and the address each consent was given for, only to whoever sees
   the customers' contact details.
3. The **Purchases** and **Orders** tabs show its purchases and its linked orders, each with its
   table filling the screen. Reloading shows the same tab.
4. **← Back** returns to the list, whichever tab is open.
5. The card has its own address: with **Copy link**, in the bar, it goes to someone else, who opens it as it is.
In: the card and, apart, its activity, its purchases and its consent history.
Out: nothing; read only. If another person changes it while it is open, the change is seen without
reloading.
If it fails: "This customer is no longer available." if it was deleted, merged into another or its data
was erased.
Involved: CUSTOMER-F24, BASE-F119

### CUSTOMER-F04 Edit the card and its custom fields
<!-- from WORKBOOK.md sha256:8c5f938b33ad -->
Status: done
Actor: everyone who manages cards (owner, administrator, manager, employee)
Screen: Customer card
Steps:
1. On the card tap **Edit**: the details become the add form, plus the business's "Custom fields" (each
   with its shape: text, number, date, yes/no, select or long text; the required ones carry an asterisk) and the
   "Active" checkbox.
2. Change what is needed. Emptying a field is also a change. Whoever does not see the customers' contact
   details has no "Email" or "Phone" in the form: they do not change what they do not see, and saving leaves
   them as they were. A number is typed with a comma or a point ("12.5", "12,5") and also with its thousands
   ("1,250.75").
3. Tap **Save**. "Customer updated" shows.
4. Leaving the card with the edit not saved first asks "Discard changes?": "Keep editing" keeps it and "Discard
   changes" leaves without it, and the card, opened again, shows as saved. Opening another card from this one asks
   nothing, and on coming back the edit is as it was left. Leaving Customers from that other card also asks, and with
   "Discard changes" the first card, opened again, shows as saved.
In: the changed details and the value of each custom field. The phone is stored in the international
format, as when adding.
Out: the card and its fields saved in a single write, and the card-updated notice
(`customer.customer.updated`), which WhatsApp listens to so as to join the conversations of a phone just
corrected. Saving without changing anything notifies nobody. The consent stays recorded with the address
it was given for: changing the phone or the email does not carry it over (CUSTOMER-F14).
If it fails: without a name, **Save** saves nothing: it marks "Name" ("Fill in this field.") and brings it into view. An empty required field ("This field is required."), a value that does not fit its type
("Enter a number." if "three" is written in a number, "Choose one of the options."), a number that can be read in two ways, such as "1,250" ("This figure can be
read in two ways…"), a field that no longer
exists or a phone that is not of its country reject the WHOLE save: the reason shows next to its field,
until that field is corrected, and the card keeps what it had saved. A value the card already had and that was not
touched is kept even if its field changed afterwards (an option taken out of a select): it still shows in the form,
the list offers it beside today's options, and it does not stop the rest from being saved. The "Active"
checkbox unticked only changes the "Active" figure:
the card still shows in searches, at the till and on WhatsApp.
Involved: WHATSAPP_INBOX-F04

### CUSTOMER-F05 Add a note to the card
<!-- from WORKBOOK.md sha256:4cc48a10d42f -->
Status: done
Actor: everyone who manages cards
Screen: Customer card
Steps:
1. In "Add note", write the note.
2. Tap **Add**. "Note added" shows and the note appears at the top of the "Activity", with who wrote it
   and when.
In: the text (up to 5,000 characters) and, if whoever writes it puts them in by another way (an
automation), a title of its own and the author's name. An allergy, a sensitivity test or other health data
does not go in a note nor in the card's internal notes: asked to the assistant, it says it does not note
that itself and that it is done in "Health and allergies" on the card, with their permission (CUSTOMER-F32).
Out: the note, which IS its entry in the activity (a single row: there can be no note without activity),
and the note-added notice (`customer.note.added`). Notes are neither edited nor deleted. An automation can
write notes through the same service.
If it fails: an empty note shows under the field; the server's reason under the note goes as soon as it is
typed again; "This customer is no longer available." if the card no longer exists.
If the server's answer does not arrive (the connection is cut): "We couldn’t confirm whether the note was added. Adding it
again won’t duplicate it." under the note, which stays written; tapping **Add** again, if it had already been added, does
not add another. If the text is changed first and it was already there, no other one is added: "Your note was already
added, as it was before your latest changes: it is in the activity. Adding a note again adds another one.".
Involved: CUSTOMER-F32

### CUSTOMER-F06 Put groups and tags on a card
<!-- from WORKBOOK.md sha256:0117ded52791 -->
Status: done
Actor: everyone who manages cards
Screen: Customer card
Steps:
1. In "Groups", tick or untick the checkboxes. The groups show in the "Order" they have in Groups, the lowest
   first, and those with the same one in the order they were created.
2. Tap **Save groups**. "Groups assigned" shows.
3. The same with "Tags" and **Save tags** ("Tags assigned"). The tags show by name, each with the dot of its color,
   as in the Tags list.
In: the full selection of groups or of tags.
Out: the selection REPLACES the previous one (it is not added), and the groups- or tags-changed notice
(`customer.customer.groups_changed`, `customer.customer.tags_changed`) if something changed. The
"Customers" count of Groups and Tags updates by itself. If another person changes the card while you are
ticking, what you ticked or unticked and have not saved yet stays as you left it; what that person adds,
deletes or removes and you have not touched appears or disappears in your selection too. Saving never
puts back what another person removed or deleted.
If it fails: a group or a tag another person has just deleted: "That group no longer exists." / "That
tag no longer exists.", and nothing is saved; what was deleted leaves your selection (the rest you ticked
stays, even if the search hides it) and the next **Save groups** or **Save tags** works. With no groups
or tags: "No groups." / "No tags.".
Involved: CUSTOMER-F01, CUSTOMER-F27, CUSTOMER-F28, CUSTOMER-F33, BASE-F114

### CUSTOMER-F07 Delete a card
<!-- from WORKBOOK.md sha256:40ec9c39c7d8 -->
Status: done
Actor: owner, administrator
Screen: Customer card
Steps:
1. On the card tap **Delete**.
2. A dialog asks "Delete customer" — "Delete Ana García? They no longer show in the list, at the till or in
   the search by phone. Their sales are kept." with **Cancel** and **Delete**.
3. On confirming, "Customer Ana García deleted" shows and the card disappears from the list, the till and
   the search by phone. The card closes and goes back to the list as it was left, with its search and its filters,
   without it or any of its parts (health, consent, activity, other apps' blocks) ever saying that the customer is no
   longer available.
In: the card.
Out: the card marked as deleted KEEPING its details, its activity, its consents, its purchases and its
linked orders, and the card-deleted notice (`customer.customer.deleted`). A card with purchases is
deleted all the same: sales and invoices keep their own tax copy. A sale that arrives later for that
card no longer adds up (CUSTOMER-F20). It is not the erasure of personal data: that is CUSTOMER-F16.
If it fails: a card that does not exist: "This customer is no longer available.", notifying nobody. On a
card already deleted, merged into another or with its data erased it does NOT fail: it answers fine and
notifies again.
Involved: SERVICE-F29, INVOICE-F29, INVOICE-F35, CUSTOMER-F33 (the deleted card can come back as it was)

### CUSTOMER-F08 Import cards from a CSV or an Excel
<!-- from WORKBOOK.md sha256:9d718c91b9ba -->
Status: done
Actor: everyone who manages cards
Screen: Customers
Steps:
1. Tap **Import** on the table's toolbar (the upload icon; on a phone, in its "⋮" menu) and choose the file: a CSV or
   an Excel (its first sheet is read).
2. The first row of the file names the columns, with the export's names (name, email, phone, tax_id,
   company_name, address, city, postal_code, country, lifecycle_stage and notes) or with their Spanish names,
   such as "Nombre" or "Teléfono". A file downloaded from Customers, in CSV or Excel, can be imported again as it is.
3. While it works, "Importing…" shows. When it ends, a summary such as "Import: 120 rows — 118 created, 2 skipped" with
   each skipped row and its reason, which begins with the column it speaks of ("Name: This field is required."; the
   same with an email or a phone that are not valid), and, of the created ones, those with something to review
   ("Country not recognised: imported without country, check it on the card."). A skipped row shows once, with its
   reason, and never under "To review".
In: the file, which the screen sends in blocks of 50 rows. Headers it understands: `name`/"Nombre",
`email`/"Email"/"correo", `phone`/"Teléfono"/"tel", `tax_id`/"NIF"/"CIF", `company_name`/"Empresa",
`address`/"Dirección", `city`/"Ciudad", `postal_code`/"CP"/"Código postal", `country`/"País",
`lifecycle_stage`/"Etapa" and `notes`/"Notas" (the same columns the export gives, CUSTOMER-F09), and also
`source`, `preferred_channel`, `birthday` and `anniversary`. A photo column ("avatar", "foto") is not read: the
photo shows on no screen. The stage, the source and the preferred channel
are written with the name the app shows, in Spanish or English and with or without accents ("Active", "At risk",
"Phone"), or with the code the downloaded CSV carries (`active`); any other text skips the row with "Stage: Select a
valid choice.". A birthday or an anniversary goes as
`YYYY-MM-DD`, or as `--MM-DD` when the year is not known (`--03-12`, the 12th of March); anything else skips the row
with "Enter a valid date.".
Out: the cards created, with source "Import", the phone in the international format and without consent
(even if the file brings a consent column), and a card-created notice for each one, so WhatsApp joins
their conversations as with adding by hand. A row without stage comes in as "Active" (it is a customer
already had); the stage `customer` is also read as "Active". A row
without source comes in as "Import".
If it fails: a file that cannot be read (a damaged Excel) says it could not be read and imports nothing. A bad row is
skipped with its reason and the others are created. A row with the same name,
phone, email and tax ID as a card already there (because it was already imported or because the file repeats it)
is skipped with "There is already a card with this name, phone and email, and no different tax ID: it is not created again.";
so, importing the same file again after a cut halfway only creates what was missing. It is enough for one of the four to
change for it to be created: a mother and her daughter may share a phone, and two customers with the same name, without
phone or email, are two if their tax ID is different. If the row or the card has no tax ID, the other three decide.
Involved: WHATSAPP_INBOX-F04

### CUSTOMER-F09 Download the cards in CSV to import them back
<!-- from WORKBOOK.md sha256:85ee6bdbd8ca -->
Status: done
Actor: owner, administrator, manager
Screen: Customers
Steps:
1. With the search and the filters wanted, tap **Download** on the table's toolbar and choose **CSV** (Excel and PDF
   are those of every list).
2. The browser downloads the file "customers.csv" ("clientes.csv" in Spanish) with ALL the cards that match the
   search, not only the page
   that is seen.
3. Asked of the assistant ("Give me all the customers in a CSV"), "Download customers.csv" comes under its answer,
   the same file **Download** gives; the assistant does not paste the cards into the chat.
In: the table's search and filters.
Out: a file with the columns `name`, `email`, `phone`, `tax_id`, `company_name`, `address`, `city`,
`postal_code`, `country`, `lifecycle_stage`, `notes`, `source`, `preferred_channel`, `birthday`, `anniversary`,
`avatar`, `is_active`, `total_purchases`,
`total_spent` (in the business's currency, with its decimals: two in euros or in złoty, none in yen),
`last_purchase_at`, `created_at`, `groups` and `tags`. It carries every column the import reads (CUSTOMER-F08): when
it is imported back, each card gets back its birthday, its anniversary (as `YYYY-MM-DD`, or `--MM-DD` when the year
is not known) and its preferred channel; the picture, the groups and the tags are not read on import. A value that starts
with `=`, `+`, `-` or `@` (a
phone, for example) comes out with an apostrophe in front so the spreadsheet does not read it as a
formula; the import removes it. For whoever does not see the customers' contact details (BASE-F119) it comes out
without the `email` and `phone` columns.
If it fails: without permission to export, the server refuses it even if called through the API, and the CSV of
**Download** is that of every list, with the table's columns. With no cards, a file with only the headers
comes out.
Involved: BASE-F112 (inside the app and from the assistant)

### CUSTOMER-F10 Recognise a person by their phone number
<!-- from WORKBOOK.md sha256:718e630f3a4b -->
Status: done
Actor: system
Screen: none
Steps:
1. Another app (WhatsApp, Reservations when noting a reservation by hand) or the till's quick add
   (CUSTOMER-F12) asks which cards carry a number.
2. The number is read with the same rules it is stored with (CUSTOMER-F11): with the prefix it carries
   (`+` or the `00` of the business's country) or, if it carries none, in the business's country.
3. Digits without `+` are also read as an international number, which is how WhatsApp gives them: in a
   business in Spain, digits starting with `44` are also a United Kingdom number.
4. The live cards whose phone is one of those numbers match. In a business in Spain, the same mobile
   written with spaces, with dashes or with `+34`, `0034` or `34` in front is the same person.
5. The same digits behind another country's prefix are another person: that mobile with France's prefix
   (`+33`) is not the card of a Spanish salon's Spanish mobile.
In: the number as it arrives.
Out: the cards that match (name, email and phone), by name. If there are two or more, whoever asks
decides.
If it fails: an empty number, with letters or that is not possible in its country matches nobody (it
never returns the whole list). Cards that are deleted, merged or with their data erased do not show. Asking whose
a number is reads the contact details: whoever does not see the customers' contact details (BASE-F119) gets 403
`permission_denied`. An automation does ask: the owner or the administrator, who see them, save it.
Involved: RESERVATION-F06, WHATSAPP_INBOX-F04

### CUSTOMER-F11 Store the phone in the international format (E.164)
<!-- from WORKBOOK.md sha256:dc43e3b0ad4c -->
Status: done
Actor: whoever adds or edits
Screen: Customer card
Steps:
1. When adding, editing, importing or creating at the till or through WhatsApp, the phone is written as
   one has it (with spaces or dashes, with 0034 or +34 in front, or with another country's prefix and
   the national zero in brackets).
2. On saving, the number is read with the prefix it carries or, if it carries none, as a number of the
   business's country (the one in Settings → Business; Spain if it has none); out go spaces, dashes, dots, slashes,
   brackets and the national zero (also in brackets after the prefix). Italy and the other countries that
   keep the 0 after the prefix keep it. The number has to be a valid number of its country (its
   numbering, not only its length). It is stored with its prefix and the digits together (+34 and the
   nine digits, for a Spanish number).
3. Emptying the phone is allowed: only the name is required.
In: the typed phone.
Out: the phone in E.164 on the card. Whoever copies it (Appointments in the appointment) copies it
already normalised.
If it fails: a number that is not valid in its country (600111 in Spain, a range not in use), with
letters (an extension) or with two numbers in the same field is rejected with "This is not a valid phone
number of its country: check the digits or write it with its international prefix (+44…)." and nothing
is saved.
Involved: APPOINTMENT-F01, WHATSAPP_INBOX-F04

### CUSTOMER-F12 Avoid duplicate cards of the same person
<!-- from WORKBOOK.md sha256:90732d94ab43 -->
Status: done
Actor: everyone who manages cards
Screen: Customers, Till customer search
Steps:
1. Before creating, search by name, phone, email or tax ID in the search of **Customers**.
2. In the till's quick add, if the phone is that of one or more cards, they are shown and it asks: use
   one of them or create another (it may be another person with the same phone). It never assigns without
   choosing.
3. On WhatsApp, the appointment answer only creates a card if the search by number finds nobody.
4. If there are already two cards of the same person, they are joined with **Merge with…** from the card
   that stays.
In: what is typed.
Out: nothing of its own. On purpose, no rule prevents two cards with the same phone, email or tax ID: a
mother and her daughter share a phone, and a company gives the same email to several people.
If it fails: the duplicate card is created; it is joined later.
Involved: WHATSAPP_INBOX-F37

### CUSTOMER-F13 Merge two cards of the same person
<!-- from WORKBOOK.md sha256:e36d482a5da3 -->
Status: done
Actor: owner, administrator, manager; the employee, with a manager's PIN
Screen: Customer card
Steps:
1. Open the card that is going to STAY and tap **Merge with…**.
2. Look for the duplicate as in the **Customers** list and tap it.
3. Read the warning, which names both cards: "Ana G. will be merged into Ana García: its appointments,
   sales, bookings, conversations, prepaid packages, notes and consents move to Ana García, empty fields are
   filled from it, and Ana G. disappears from the list. This cannot be undone.".
4. Tap **Merge**. "Ana G. was merged into this customer." shows.
5. If an employee taps it, "An approval is needed" opens on top first with "Approving: Merge two customer
   cards", and a manager approves it with their PIN (or their badge) on that same device; then
   they are merged.
In: the two cards, live and different.
Out: the one that stays keeps its details and only fills its EMPTY fields with the other's (also the
preferred channel if it was "None"); the internal notes are put together one after the other; purchases
and spent are added up and the last purchase is the most recent. The activity (notes included), the
custom fields it did not have, the groups and the tags (joined), the purchases, the linked orders and all
the consents move to it, and the consents keep the address they were given for. Name, stage, source and
"Active" are its own. Its activity gets "Duplicate customer merged into this one". The other is retired,
with the figures at zero, and keeps its details and the field values that clashed until the data of the
one that stays is erased: CUSTOMER-F16 erases both at once (it is the same person). Cards previously
merged into the absorbed one move to point at the one that stays, so there are never chains. The
cards-merged notice (`customer.customer.merged`) makes Appointments, Sales & POS, Reservations, Tables (the tables set aside for its
bookings), WhatsApp, Services and Invoicing (its quotes and its invoices) re-point what is theirs; Online booking follows it through Appointments. Kitchen keeps no
customer: it has nothing to re-point.
If it fails: "This customer is no longer available." if one of the two is no longer there; choosing the
same card: "Pick another card: a card cannot be merged into itself."; if "Cancel" is tapped in "An
approval is needed", "This needs a manager's approval.". Nothing changes.
Involved: APPOINTMENT-F23, RESERVATION-F21, SALE-F33, SERVICE-F28, TABLE-F35, WHATSAPP_INBOX-F12, ONLINE_BOOKING-F09, INVOICE-F29, INVOICE-F35, BASE-F84

### CUSTOMER-F14 Record the consent of a channel
<!-- from WORKBOOK.md sha256:4a43433ada52 -->
Status: done
Actor: everyone who manages cards
Screen: Customer card
Steps:
1. In "Marketing consent" there is a line for Email, WhatsApp and SMS (and another for each channel with
   something recorded: Phone, Post), with its state: "Never asked", "Given" or "Withdrawn", and the date
   and the address if there are any (the address, only to whoever sees the customers' contact details).
2. Tap **Record consent**. The sentence "I want to receive offers and news from this business through
   this channel. I can unsubscribe whenever I want." shows with the hint "Read it out loud and only press
   if they say yes. This exact sentence is what gets stored as the record, together with your name and
   the time.".
3. If the customer says yes, tap **They said yes**. "Consent recorded." shows.
4. It can also be asked of the assistant ("Lucía says yes to the WhatsApp offers"). Its card says the
   customer, the channel and "Read it out loud" with the same sentence, to read it to her before tapping
   **Run it**; nobody types or dictates it. Running it leaves the same as **They said yes**.
In: the channel, the origin ("at the counter" to begin with) and, if there is one, a proof. Nobody sends
the sentence and its version: the server puts them, the same on the card, on the assistant's card and in
the API, in the language of whoever records it. The server also puts the address, with the card's at
that moment (the email, the phone for WhatsApp, SMS and calls, or the postal address), and who records it
comes from the session; among what was decided, one no person recorded says "Done by the platform".
Out: a new fact that is never edited or deleted, with the sentence and its version as the proof, a
"Consent given" entry in the activity and the consent-given notice (`customer.consent.granted`).
If it fails: a date in the future is rejected next to its field; "This customer is no longer available."
if the card is no longer there. Whoever does not manage cards sees the state without buttons. Editing,
creating or importing a card NEVER sets consent.
Involved: none

### CUSTOMER-F15 Withdraw the consent of a channel
<!-- from WORKBOOK.md sha256:9fbbffc9952d -->
Status: done
Actor: everyone who manages cards
Screen: Customer card
Steps:
1. On a "Given" channel, tap **Withdraw**: a single tap, with no dialog and no reason asked for.
2. "Consent withdrawn. It is in force from now on." shows and the line becomes "Withdrawn".
In: the channel and, if wished, a reason.
Out: a new fact (the earlier "Given" is kept: it proves the time when writing was allowed), "Consent
withdrawn" in the activity and the `customer.consent.withdrawn` notice. Giving it again later is another
fact.
If it fails: "This customer is no longer available." if the card is no longer there. Whoever does not
manage cards sees the status without buttons.
Involved: none

### CUSTOMER-F16 Erase a customer's personal data (GDPR)
<!-- from WORKBOOK.md sha256:5859f297f9c4 -->
Status: done
Actor: owner, administrator
Screen: Customer card
Steps:
1. On the card tap **Erase personal data**.
2. "Erase personal data (GDPR)" shows with the text "This erases Ana García's personal data, their notes,
   their activity, their health data and their custom fields, and cannot be undone. Sales and invoices
   keep their reference. An audit entry records who, when and why." and the field "Reason (kept in the
   audit)".
3. Tap **Erase personal data**. The card closes, goes back to the list as it was left, with its search and its
   filters, and "Personal data erased." shows.
In: the card and the reason (optional, up to 500 characters). It also works for a card already deleted or
merged into another. The duplicate cards that were merged into it (CUSTOMER-F13) are the same person:
their data is erased in the same step, each with its audit and its notice.
Out: the card keeps its identifier, the fixed name `Deleted customer` and no contact, tax ID, address,
dates, internal notes or channel, and disappears from every list. Its activity (notes included), its
health data (CUSTOMER-F32), its custom field values and its membership of groups and tags are erased;
its consents are left without address, proof or reason. Source, stage, purchases, spent, last purchase
and date added are kept, as are the purchases and the linked orders (commercial and tax proof) and a
single audit entry (who, when, the reason and what was erased and what was kept). The data-erased
notice (`customer.customer.erased`) is listened to by WhatsApp, Email inbox, Chat, Services, Appointments,
Reservations, Online booking, Online orders, Sales orders and Tables to empty their copies, and by Automations, which
cancels the runs that could still
go on with her data (waiting, asking or resumable) and makes them forget what they read: none sends her
anything any more; and every run that names her card, also one that has already ended, forgets the free
texts of its history that may carry her name (FLOW-F16). Sales & POS and Invoicing keep their tax copy (it
is a tax document); Invoicing takes the address off the emails it sent their invoices in (INVOICE-F26), and Sales &
POS, off the emails it sent their receipts in (SALE-F45).
If it fails: "This customer is no longer available." if it does not exist. Repeating it does not change
the data or duplicate the audit, but notifies again.
Involved: RESERVATION-F22, SERVICE-F29, WHATSAPP_INBOX-F11, EMAIL_INBOX-F21, CHAT-F17, APPOINTMENT-F24,
ONLINE_BOOKING-F12, TABLE-F31, ONLINE_ORDER-F17, SALES_ORDER-F14, FLOW-F16, FLOW-F23, FLOW-F24, INVOICE-F26, SALE-F45

### CUSTOMER-F17 Assign a customer to the sale at the till
<!-- from WORKBOOK.md sha256:0fb3fb537225 -->
Status: done — the search is `CustomerSearch` (see "Till customer search · API"); Sales & POS mounts it on its screen
Actor: everyone
Screen: Till customer search
Steps:
1. On the sale screen tap "Assign customer". If the business requires a customer, charging without one
   opens the search by itself.
2. Each time it opens, the search starts empty and shows the first 20 cards by name: what was searched
   for or added in the sale before does not stay typed. Typing searches like CUSTOMER-F02.
3. Tap the card: the button starts showing its name and the sale receives a COPY of its tax details
   (name, tax ID, address and country).
4. **Remove customer** leaves the sale without a customer. On charging, parking, leaving it at the table
   or deleting the check, Sales & POS lets go of the customer and removes its link to the order
   (CUSTOMER-F19). If the check is charged or closed on another device, Sales & POS lets go of the
   customer too: the new sale starts without one (SALE-F17).
5. On reloading, recovering a parked check or picking up a table again, the check comes back with its
   customer: Sales & POS asks Customers which customer that order has.
In: the search and, on choosing, the full card (CUSTOMER-F30).
Out: to Sales & POS, the customer and the tax copy. Changing the card later does not change an issued
invoice.
If it fails: the reason with "Retry"; with no results, "No results."; if the full card cannot be read,
the customer is not assigned. If on recovering the check its customer is no longer available, the check
stays without a customer; if it cannot be read, Sales & POS warns "The check's customer could not be
read. Choose them again if the sale needs one." (or with the reason Customers gives).
Involved: SALE-F04, SALE-F05, SALE-F17, INVOICE-F02

### CUSTOMER-F18 Create a customer from the till's search
<!-- from WORKBOOK.md sha256:9921c8144578 -->
Status: done — the search is `CustomerSearch` (see "Till customer search · API"); Sales & POS mounts it on its screen
Actor: everyone who manages cards
Screen: Till customer search
Steps:
1. Type something it does not find and tap **+ New customer «{what you typed}»**. If it looks like a
   phone, it goes to "Phone"; if not, to "Name".
2. Fill in "Name" and "Phone" and tap **Create and assign**.
3. If that phone is already a live card's, "There is already {name} with this phone. Use that card or
   create a new one?" shows (with several, "These customers already have this phone…" and the list) with
   **Use {name}** and **Create a new one**; nothing is assigned until choosing (like Square and
   Lightspeed). If the phone is corrected, the question goes and **Create and assign** comes back, which looks
   again at who has the new phone.
4. The chosen card or the new one is assigned to the sale as in CUSTOMER-F17.
In: name and phone.
Out: the card with source "Walk-in", the phone in E.164, the card-created notice and the sale with a
customer.
If it fails: without a name, the button creates nothing and marks "Name" ("Fill in this field."); a phone that is not of its country shows inside the
form; if it cannot be looked up who has that phone, or whoever creates it does not see the customers' contact
details (BASE-F119), the card is created without asking (the sale is not blocked; if it was the same person they
are joined with CUSTOMER-F13). If the server's answer does not arrive, the same notice as when adding a card shows, and
pressing **Create and assign** again makes no other.
Involved: SALE-F05, WHATSAPP_INBOX-F04

### CUSTOMER-F19 Link the customer to the open order
<!-- from WORKBOOK.md sha256:154b6185a65d -->
Status: done
Actor: system (Sales & POS asks for it)
Screen: none
Steps:
1. With a customer assigned, Sales & POS opens or saves the order (the table's check, the cart) and asks
   Customers to link it. Appointments does the same with the check it opens when an appointment is
   charged, with the appointment's customer.
2. Customers notes which customer that order has. Reassigning another customer to the same order
   replaces the previous one (an order, at most one customer); the same customer again rewrites nothing.
3. On letting go of the customer (removing them, leaving the check at the table, deleting the check),
   Sales & POS asks for the link without a customer and the link is removed.
In: the order and the customer (or none), with the permission of whoever is at the till.
Out: the customer ↔ order link and its notice (`customer.order.linked` or `customer.order.unlinked`).
If the check is still open, it counts as a change of the check: another POS that was charging it finds out before
charging it (SALE-F01). Sales & POS reads it to give the customer back to the check (CUSTOMER-F17) and, when
a check is charged without naming the customer (through the assistant or the API), so that the sale is theirs (SALE-F01). The
customer's card shows it in its **Orders** tab.
If it fails: the sale goes on; Sales & POS warns "The customer could not be linked to the check. Choose
them again." (or with the reason Customers gives). A customer that is no longer available is not linked.
Involved: SALE-F01, SALE-F17, APPOINTMENT-F17

### CUSTOMER-F20 Add the purchase to the card when charging
<!-- from WORKBOOK.md sha256:8e0ed5299360 -->
Status: done
Actor: system
Screen: none
Steps:
1. A sale with a customer is charged.
2. On its card "Purchases" goes up by one and "Spent" by the sale's total, "Last purchase" becomes that
   moment and the "Activity" gains "Purchase recorded".
3. The stage moves forward by itself: "Lead" or "Prospect" → "1st purchase"; "1st purchase", "At risk"
   or "Dormant" → "Active". "Churned" and "VIP" are not touched.
In: the charged sale, with its customer and its total in cents (the `sale.sale.completed` notice of
Sales & POS).
Out: one line in the purchase history per sale, the card's figures and stage, the activity entry and the
`customer.purchase.recorded` notice.
If it fails: a sale without a customer does nothing; the same sale delivered twice counts only once; a
card that is deleted, merged or with its data erased does not add up.
Involved: SALE-F01

### CUSTOMER-F21 Subtract a voided sale
<!-- from WORKBOOK.md sha256:c08a3ef13ffc -->
Status: done
Actor: system
Screen: none
Steps:
1. A sale that had a customer is voided.
2. On its card "Purchases" and "Spent" go down, "Last purchase" goes back to the previous purchase still
   standing and the "Activity" gains "Purchase voided" with the reason.
3. The stage goes back: with no purchases, "1st purchase" or "Active" → "Lead"; with one, "Active" →
   "1st purchase". "VIP" and the others are not touched.
In: the voided sale (the `sale.sale.voided` notice of Sales & POS).
Out: the history line marked as voided (it is not deleted), the figures, the stage and the
`customer.purchase.voided` notice.
If it fails: voiding the same sale twice subtracts only once; a sale that was not recorded does nothing.
Involved: SALE-F30

### CUSTOMER-F22 Subtract a refund
<!-- from WORKBOOK.md sha256:d37d6e42fae4 -->
Status: done
Actor: system
Screen: none
Steps:
1. All or part of a sale that had a customer is refunded.
2. On its card, "Spent" goes down by what was refunded; "Purchases", "Last purchase" and the stage do not
   change; the "Activity" gains "Purchase refunded" with the amount and the reason.
In: the sale's refund (the `sale.sale.refunded` notice of Sales & POS: sale, refund, amount refunded,
reason and moment).
Out: a refund line in the purchase history, with its amount negative and the status "Refund", and the
`customer.purchase.refunded` notice. The card's "Spent" is what was charged minus what was refunded,
also for the figures audit (`customer.purchase.divergences`).
If it fails: the same refund delivered twice counts only once; the refund of a sale that is not recorded
(no customer) or that was voided does nothing; on a card with its data erased it subtracts but leaves no
activity.
Involved: SALE-F31

### CUSTOMER-F23 See a customer's purchase history
<!-- from WORKBOOK.md sha256:48757b72d4f1 -->
Status: done
Actor: everyone
Screen: Customer card
Steps:
1. Open the customer's card from **Customers** and tap its **Purchases** tab.
2. In the "Purchases" table, filling the screen, each sale shows with its Date, its Amount (in the currency it was
   charged in) and its Status ("Paid" or "Voided"), and each refund on its own line ("Refund", amount negative),
   the newest first, in pages; it sorts by any of the three columns and filters by status.
In: the card's purchase history.
Out: nothing; read only.
If it fails: "No purchases." if there are none.
Involved: none

### CUSTOMER-F24 See on the card what other apps know about the customer
<!-- from WORKBOOK.md sha256:f09a5eda6300 -->
Status: done
Actor: everyone
Screen: Customer card
Steps:
1. Open the card. At the end appears the block of each switched-on app that offers one (today,
   Appointments with the "Visit history"); if the app is off, its block does not show.
2. Read the block: in "Visit history" their last ten appointments show, the newest first, with the
   services, the professional, the status and the notes of the visit. A new appointment appears without
   reloading the card.
In: which customer is open (Customers tells the block; it passes it no more data).
Out: nothing; read only.
If it fails: each block shows its own error in its place ("This block could not be shown.") and the rest
of the card goes on.
Involved: APPOINTMENT-F20

### CUSTOMER-F25 Create the client without leaving the agenda
<!-- from WORKBOOK.md sha256:5610b0671aea -->
Status: done
Actor: everyone who manages cards
Screen: Appointments: Agenda
Steps:
1. In the agenda, tap "Add appointment" and, in "New appointment", choose the services, the
   professional, the day and the time in the order you like.
2. In "Customer", tap "Assign customer" and write the client's name or phone. If she has no card, "No
   results." shows and, below, "+ New customer «…»" with what you have written.
3. Tap it. What was written goes to "Name" (or to "Phone", if it is a number); fill in the other (only
   the name is required) and tap "Create and assign".
4. If that phone is already on another card, it is shown and you choose: "Use" that card or "Create a new
   one" (a mother and her daughter may share a phone).
5. The client stays chosen in "Customer" and the rest of the appointment goes on as it was; tap "Add
   appointment".
In: the name and, if you give it, the phone.
Out: the new card, with source "Walk-in", and the appointment with it.
If it fails: the reason shows inside "Choose customer", next to what you have written (a phone that is
not of its country, under "Phone"), and nothing is lost: neither the typed name and phone nor the
services, the professional, the day and the time of the appointment. A field's reason goes as soon as that
field is corrected; correct it and tap "Create and assign" again. Whoever does not manage cards does not see "+ New customer".
Involved: APPOINTMENT-F01, CUSTOMER-F18

### CUSTOMER-F26 Create the card of whoever asks for an appointment on WhatsApp
<!-- from WORKBOOK.md sha256:88d6aa761827 -->
Status: done
Actor: assistant
Screen: none
Steps:
1. A client writes to the salon's WhatsApp with the automatic appointment answer switched on.
2. The answer looks up her card by the number (CUSTOMER-F10). If it finds it, it uses it.
3. If not, it creates a card with the name the client has given (or her phone as the name), her phone
   in E.164 and source "WhatsApp".
4. In the restaurant, the table answer does the same with whoever asks for a table (WHATSAPP_INBOX-F24).
In: the number and the message.
Out: the new card and the card-created notice.
If it fails: a number that is not valid creates no card; if it matches two or more cards, it creates
none.
Involved: WHATSAPP_INBOX-F21, WHATSAPP_INBOX-F24, WHATSAPP_INBOX-F37, APPOINTMENT-F18

### CUSTOMER-F27 Create, change and delete customer groups
<!-- from WORKBOOK.md sha256:654916990fa5 -->
Status: done
Actor: owner, administrator, manager (deleting: owner and administrator); an employee does not open
Groups: by its address, "No access" (BASE-F118)
Screen: Groups
Steps:
1. In **Groups** tap **Add** ("New group"): "Name" (required), "Description" and "Order", which is the group's
   place on each customer's card, the lowest first. **Save** → "Group created". A group has no
   color: one that already had one saved keeps it.
2. To change it, tap the row ("Edit · Members"), which adds the "Active" checkbox. **Save** → "Group
   updated". A deactivated group stops being offered on the cards (those that have it keep it) and stays
   in the list with the inactive filter, from where it is activated again. That window has its own address: with
   **Copy link** it goes to someone else, who opens it as it is, and Back closes it.
3. To remove it, **Delete**: "Delete Members? The customers who have it lose it." → "Group Members
   deleted".
4. An employee does not open Groups: by its address, "No access", and asks whoever runs the business.
In: the group's details.
Out: the group, which is assigned from each card (CUSTOMER-F06), and its notice
(`customer.group.created`, `.updated`, `.deleted`). Deleting a group really removes it from all its
cards. A group carries no discount or price.
If it fails: a name already used by another active group (ignoring case and the spaces at the ends):
"There is already a group with that name. Choose another name." under "Name"; an inactive group frees its
name, and reactivating it with a name another one already has is rejected all the same. If "Cancel" is
tapped in "An approval is needed", the form stays open with what was typed and says "This needs a
manager's approval.". A field's reason goes as soon as that field is corrected, and comes back if the next try is refused too.
The link of a group that no longer exists says "That group no longer exists." and leaves the list; to whoever cannot
change groups, its address says "No access".
Involved: CUSTOMER-F06, BASE-F84

### CUSTOMER-F28 Create, change and delete customer tags
<!-- from WORKBOOK.md sha256:d796876efb37 -->
Status: done
Actor: owner, administrator, manager (deleting: owner and administrator); an employee does not open
Tags: by its address, "No access" (BASE-F118)
Screen: Tags
Steps:
1. In **Tags** tap **Add** ("New tag"): "Name" and "Color". **Save** → "Tag created".
2. When editing ("Edit · Regular") "Active" appears, as in the groups. **Save** → "Tag updated". As a group's, that
   window has its own address and **Copy link**.
3. **Delete**: "Delete Regular? The customers who have it lose it." → "Tag Regular deleted".
4. As with the groups, an employee does not open Tags: by its address, "No access".
In: name and color.
Out: the tag, which is assigned from each card (CUSTOMER-F06), and its notice (`customer.tag.created`,
`.updated`, `.deleted`). Deleting it removes it from all its cards.
If it fails: "There is already a tag with that name. Choose another name." under "Name"; "Cancel" in
"An approval is needed": "This needs a manager's approval." and nothing is saved.
A field's reason goes as soon as that field is corrected, and comes back if the next try is refused too.
The link of a tag that no longer exists says "That tag no longer exists." and leaves the list.
Involved: BASE-F84

### CUSTOMER-F29 Define the card's custom fields
<!-- from WORKBOOK.md sha256:a7c6bd06bfc1 -->
Status: done
Actor: owner, administrator, manager; an employee does not open Fields: by its address, "No access" (BASE-F118)
Screen: Fields
Steps:
1. In **Fields** tap **Add** ("New custom field"): "Name", "Type" ("Text", "Number", "Date", "Yes/No",
   "Select" or "Long text"), the "Options" if it is a select, "Order" and, if needed, "Required".
2. **Save** → "Field created". The field appears on the card of ALL the customers, when viewing and
   editing it, with its shape.
3. When editing ("Edit · Size") "Active" appears: an inactive field does not show on the cards and is
   not demanded, and its values stay. Everything can be changed except the type, if there are already
   cards with a value. Taking an option out does not touch the cards that had it: they keep it and can still be
   edited. As a group's, that window has its own address and **Copy link**. **Delete** → "Delete Size? The values saved on the cards are deleted too." →
   "Field Size deleted".
4. As with the groups, an employee does not open Fields: by its address, "No access".
In: the field's definition.
Out: the field and its notice (`customer.field.created`, `.updated`, `.deleted`). "Required" is only
demanded when saving the full card (CUSTOMER-F04), never when adding it (Customers, till, import or
WhatsApp).
If it fails: "There is already a field with that name. Choose another name." under "Name"; a select
field without options: "Add at least one option."; changing the type of a field with values: "This field
already has values on some cards: its type cannot change."; "Cancel" in "An approval is needed": "This
needs a manager's approval." and nothing changes.
A field's reason goes as soon as that field is corrected, and comes back if the next try is refused too.
The link of a field that no longer exists says "That field no longer exists." and leaves the list.
Involved: BASE-F84

### CUSTOMER-F30 Give a customer's card to other apps
<!-- from WORKBOOK.md sha256:4cfb7664941a -->
Status: done
Actor: system
Screen: none
Steps:
1. Another app asks for a customer's card by its identifier: Appointments when booking, Services when
   painting the holder of a prepaid package, Sales & POS when assigning the customer (CUSTOMER-F17); and
   the card itself.
2. Customers answers with the card: name, email, phone, tax ID, company, address, city, postal code,
   country, notes, birthday, anniversary, preferred channel, stage, source, whether it is active, the
   purchase totals, its groups, its tags, its custom fields and its consent per channel. The email, the phone
   and the address of each consent come empty if whoever asks does not see the customers' contact details
   (BASE-F119); an automation gets them. The sale's tax copy (name, tax ID, address and country) is
   not contact details: it always arrives.
In: the card's identifier and the permission to view customers. Asking for it by its exact phone or email instead
of the identifier only works for whoever sees the customers' contact details; for anyone else those words only
match a name.
Out: nothing stored; read only.
If it fails: a card that does not exist, is deleted, merged into another or with its data erased is not
returned: "This customer is no longer available.". A deactivated card is returned.
Involved: APPOINTMENT-F01, SERVICE-F16, SALE-F05

### CUSTOMER-F31 See the customers' figures
<!-- from WORKBOOK.md sha256:8b3b6fc1342f -->
Status: done
Actor: everyone
Screen: Customers
Steps:
1. Open **Customers**: at the top, above the table, four figures show: "Customers", "Active", "VIP" and
   "Revenue". "Revenue" is a figure of the whole business: it only shows to whoever sees the business totals
   (the owner, the administrator and the manager). The employee sees the other three.
2. "Customers" counts the cards still in the list; "Active", those with the "Active" checkbox ticked;
   "VIP", those of the "VIP" stage, and "Revenue" adds up what all of them have spent, in the business's
   currency, grouped from four digits ("1.234,56 €"; in English, "€1,234.56").
3. The figures change by themselves, without reloading, when someone adds, edits, deletes, merges or
   erases the data of a card, or when a sale with a customer is charged, voided or refunded.
In: nothing: they count all the cards still in the list, not only those the table's search or filters
let through.
Out: nothing; read only.
If it fails: "The figures could not be loaded" in their place, and the table keeps working. While they
arrive, each figure shows "…". On the phone they go two by two, so the table can still be seen below; a
figure never breaks across two lines: one that does not fit ("1.234.567,89 €") drops with its card to a
row of its own.
Involved: BASE-F119

### CUSTOMER-F32 Note allergies or the sensitivity test with their permission
<!-- from WORKBOOK.md sha256:3f0f7fe403c1 -->
Status: done
Actor: everyone who manages cards (seeing it: everyone)
Screen: Customer card
Steps:
1. On the card, the "Health and allergies" block says "To note allergies or sensitivity tests you need
   their explicit permission." and shows **Ask for permission**.
2. Tap it: the sentence "I give my permission for this business to keep my allergies and my sensitivity
   tests to look after me safely. I can withdraw it whenever I want and they will then be erased." shows
   with the hint "Read it out loud and only press if they say yes. This exact sentence is what gets stored
   as the record, together with your name and the time.".
3. If she says yes, tap **They said yes**: "Permission recorded." shows and the block shows her health
   data (at first, "No allergies noted." and "No sensitivity test.").
4. Tap **Edit**: "Allergies and sensitivities", "Sensitivity test date" and "Result" ("No result",
   "Negative" or "Positive"). **Save** → "Health data saved.".
5. With allergies noted, the block shows them highlighted, as a warning, so whoever serves sees them
   before the service.
6. **Withdraw permission** asks "Withdraw the permission? Their allergies and sensitivity test are
   erased." and, on confirming, "Permission withdrawn and health data erased." shows.
7. Leaving the card with "Health and allergies" changed and not saved first asks "Discard changes?": "Keep editing"
   keeps it and "Discard changes" leaves without it, and the block, with the card opened again, shows as saved.
In: the exact sentence and its version (who records it comes from the session); the allergies (up to
2,000 characters), the date of the test and its result.
Out: the permission, as one more fact of the consent book (purpose "health data", with its entry in the
"Activity" and its notice `customer.health.consent_granted` or `customer.health.consent_withdrawn`), and
the health data, with "Health data updated" in the activity (without its content) and the
`customer.health.updated` notice. The notices carry only identifiers. Withdrawing the permission ERASES
the health data in the same step. The assistant neither reads nor notes health data: asked to keep an allergy on
the card, it sends to this block (CUSTOMER-F05). The allergy of whoever is going to eat a dish is no datum of the
card: it marks it on that dish's line, without this permission (SALE-F41).
If it fails: without the permission in force nothing is saved: "Record their permission first to keep
health data.". A test with a future date: "This date is in the future."; a result without a date: "Enter
the date of the test.", each under its field: it goes as soon as that field is corrected and comes back if
the next try is refused too; what is not of a field shows in the block and goes with the first change.
"This customer is no longer available." if the card is no longer there. Whoever
does not manage cards sees the block without buttons.
Involved: CUSTOMER-F05, CUSTOMER-F13, CUSTOMER-F16, SALE-F41, APPOINTMENT-F04

### CUSTOMER-F33 Recover a deleted card
<!-- from WORKBOOK.md sha256:21b74a557231 -->
Status: done
Actor: ERPlora's staff, when the business asks (in the business no screen undoes a deletion)
Screen: none of the business; the Hubs admin › Separate copies › "Recover into the business…" (BASE-F114)
Steps:
1. The business deleted one or more cards by mistake (CUSTOMER-F07) and asks to recover them.
2. ERPlora's staff make a separate copy of the business from an earlier moment and recover the customers from it
   (BASE-F114, steps 6 to 11).
3. Each card the business deleted and still holds comes back to the list, the till and the search by phone: THE SAME
   card, with its purchases and what was spent, its consents, its notes and its activity, its health data, its
   groups, tags and custom fields and its linked orders. Recoveries counts it as restored ("Customers: 1
   restored").
4. If after deleting it the business deleted one of its groups, tags or custom fields, the card also comes back with
   it, as a card the business no longer has comes back: the one with the same name if the business made it again and,
   if not, one made again as it was in the copy, with the operations of the Groups, Tags and Fields screens
   (CUSTOMER-F06, CUSTOMER-F04, CUSTOMER-F29).
In: the deleted card, by its identifier, and its groups, tags and custom field values in the copy, each with its
identifier there.
Out: the card live again, none of its details changed, and the card-recovered notice
(`customer.customer.restored`); and, if it lacked something that hung from it, each group, tag or field made again with
its notice (`customer.group.created`, `customer.tag.created`, `customer.field.created`, and `customer.group.updated` or
`customer.tag.updated` if it was deactivated) and those of its groups and tags set (`customer.customer.groups_changed`,
`customer.customer.tags_changed`).
If it fails: a card merged into another (CUSTOMER-F13) or with its personal data erased (CUSTOMER-F16) never comes
back: its history lives on in the other card, or its data no longer exists ("This customer is no longer
available."). Nor does it come back if the business has already created the same person again (the same name, phone
and email, and no different tax ID, CUSTOMER-F12): the one it made stays. A card the business no longer has at all is created again
(CUSTOMER-F01), with its groups, tags and custom fields from the copy: the group, tag or field the business has with
that name is that one, without making another, and one it no longer has is made again as it was (CUSTOMER-F06,
CUSTOMER-F04, CUSTOMER-F29). A value of a field the business deactivated, or one its field no longer accepts (no
longer one of its options or no longer of its type), does not come back, but it does not leave the card out: the card
comes back without it, and Recoveries counts it ("Customers: 2 created, 1 with notes") and says under "notes" which
field and why, without the value, which is the customer's ("customer.field_inactive: came back without its value of
the field "Size": deactivated in Customers", "customer.field_invalid_option: … no longer one of its options")
(hub#1438). For a deleted card that comes back, what the business still has stays as it is, even if it took the card
out of a group or removed a value before deleting it; a value it already has in a field the business made again stays,
and one of a field the business deactivated or that its field no longer accepts does not come back: the card comes
back all the same, without it and with its note (hub#1356, hub#1438). On a live card it does not fail: it answers fine and
notifies again. What was charged in its name
while it was deleted does not add up (CUSTOMER-F20).
Involved: BASE-F114, CUSTOMER-F01, CUSTOMER-F04, CUSTOMER-F06, CUSTOMER-F07, CUSTOMER-F12, CUSTOMER-F13, CUSTOMER-F16,
CUSTOMER-F29

### CUSTOMER-F34 Find who has a birthday on a day
<!-- from WORKBOOK.md sha256:c5b4a954235f -->
Status: done
Actor: everyone, through the assistant or the API; an automation, with the permission to view customers
Screen: none
Steps:
1. The assistant is asked ("whose birthday is today?", "which clients have their birthday on 14 March?") or the list
   of customers is asked for through the API with the day of the birthday.
2. The cards whose birthday falls on that day come out: the same month and the same day, whatever the year, a birthday
   kept without its year too. "Today" is the business's day, in its time zone.
3. An automation that starts every day (FLOW-F10) with an "Ask the assistant" step that may use the list of customers
   (FLOW-F37) finds this way whom to congratulate.
In: the day (`birthday_on`, a date whose year does not count) and, if needed, the search, the other filters, the sort
and the pages of the list (CUSTOMER-F02). The CSV export through the API takes the same filter (CUSTOMER-F09).
Out: nothing; read only. The cards that match, with the columns and in the order of the list; with none, the empty list.
If it fails: a date that does not exist (a 30 February) is refused as invalid data, without searching anything. Deleted
cards, merged into another or with their data erased do not come out; the ones marked as not active do. A birthday on
29 February only comes out on 29 February.
Involved: CUSTOMER-F02, FLOW-F37

## What the verticals share
<!-- from WORKBOOK.md sha256:a5be6b3c5297 -->

Touching a piece of this table affects the hair salon, the restaurant **and** the business that only invoices.

| Shared piece | Flows that use it |
|---|---|
| A single card form for adding and editing | F01, F04, F11 |
| Reading the phone (the same rules when saving and when searching by number) | F01, F04, F08, F10, F11, F18, F26 |
| The list's text search (table, merge, till and Appointments' picker) | F02, F13, F17, F18, F25 |
| The card-created or card-updated notice, which WhatsApp listens to | F01, F04, F08, F18, F26 |
| The merge and its notice | F13 |
| The data erasure and its notice, the deletion and recovering a deleted card | F07, F16, F33 |
| The till's search, the tax copy and the purchase history | F17, F18, F19, F20, F21, F23 |
| The consent per channel | F14, F15 |
| Groups, tags and custom fields | F06, F27, F28, F29 |

What is **not** shared: the visit history on the card (Appointments only, F24) and adding from the agenda
(F25).

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:9128e3041c91 -->

Everything can be asked for through the screens, the assistant (by voice or by text, with the session of
whoever uses it) and the API, with the same rules and the same permissions. Lists come in pages of up to
100 and all of them have a search. To speak naturally, a customer can be named by their id, their phone, their
email or their name, whole or a part of it, with or without accents ("add a note to Ana García", "Lucía's
appointments"), and a group, a tag or a field, by its name. The card whose email, phone or name is exactly what was
said counts first; if there is none, the ones the list's search finds with those words (F02). If several cards fit,
the answer says which, up to five by their name, to choose one or give its id, its phone or its email. Before
changing anything, the
assistant asks for confirmation with its card (BASE-F97), which names each record as the screens name it, never by
its id: the card ("Customer: Ana García"), the duplicate card of a merge, the groups and tags it is given, the group,
tag or field being changed or deleted, by its name, and the open order as Sales names it (its title or, without one,
its amount; with Sales off, it does not show). What the person asking cannot see does not show. In a merge, if the
card that stays or the duplicate comes by its id beside another card's name, the confirmation card neither reads nor
shows that name, which the merge does not use: it says only the two cards being merged (hub#1272). The same goes for
everything else (changing, deleting or erasing the data of a card, giving it groups or tags, adding a note, an
activity or a consent to it, withdrawing one, putting it on an order, and changing or deleting a group, a tag or a
field): if the id of the card, group, tag or field comes beside another one's name, the confirmation card says only
the one of the id, which is the one touched (hub#1280). Said only by its name (whole or a part), its phone or its
email, the confirmation card says the card, group, tag or field the action is going to touch, by its whole name
("Customer: Ana García" for "ana" or for "ana@ejemplo.com"). If what was said fits none or fits several, no
confirmation card is shown: the assistant hears which ones fit, or that none exists, and asks which one. The
confirmation card is shown to whoever may do the action, even if they cannot see the customer list. In what a manager
approves (merging cards and changing groups, tags or fields), the confirmation card that waits for that approval names
the record to whoever sees the customers; whoever neither sees them nor may do the action hears no name: the assistant
tells them they lack the permission. If between the confirmation card and the "yes" that name
comes to belong to another one (another card with that email, an active group with that name), nothing is touched and
the new confirmation card is shown.

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:a980118b45cd -->

| What it gives | Who may | Flows | Live | Service |
|---|---|---|---|---|
| The cards, with search, filters (the day of the birthday too), sort and pages | view | F02, F17, F34 | yes | `customer.customer.list` |
| The full card, with its birthday and anniversary, groups, tags, fields and consent per channel | view | F03, F30 | yes | `customer.customer.detail` |
| The figures: customers, active, VIP and revenue | view | F02, F31 | yes | `customer.customer.stats` |
| The cards that carry a phone number | view, and view the customers' contact details | F10, F12, F18 | no | `customer.customer.by_phone` |
| The CSV of all the cards that match the search | export | F09 | no | `customer.customer.export` |
| The groups, with how many cards each one has | view | F06, F27 | yes | `customer.group.list` |
| The tags, with how many cards each one has | view | F06, F28 | yes | `customer.tag.list` |
| The custom fields | view | F04, F29 | yes | `customer.field.list` |
| A card's activity, newest first | view | F03, F05 | yes | `customer.activity.list` |
| A card's purchases | view | F23 | yes | `customer.purchase.list` |
| The cards whose figures do not add up with their purchases (audit) | view | F20, F21 | yes | `customer.purchase.divergences` |
| A card's consent in force, by purpose and channel (also for API keys) | view | F14, F15 | yes | `customer.consent.state` |
| Everything that was decided about a card's consent | view | F14, F15 | yes | `customer.consent.history` |
| Which customer an order has | view | F17, F19 | yes | `customer.order.customer` |
| A card's orders (also for API keys), each with the name Sales gives it, read for the whole page in a single read (`sale.order.names`); empty if whoever looks cannot see sales | view | F19 | yes | `customer.order.list` |
| A card's health data and its permission (on screen only) | view | F32 | yes | `customer.health.detail` |
| A group by its id or by its name, also an inactive one: what the assistant's card reads to name it (BASE-F97) | view | F06, F27 | no | `customer.group.detail` |
| A tag by its id or by its name, also an inactive one: what the assistant's card reads (BASE-F97) | view | F06, F28 | no | `customer.tag.detail` |
| A custom field by its id or by its name: what the assistant's card reads (BASE-F97) | view | F04, F29 | no | `customer.field.detail` |
| The name of an open order, as Sales names it: what the assistant's card reads (BASE-F97) | view (and view sales, in Sales) | F19 | no | `customer.order.get` |
| The card an action takes by its id or by what is said of it (changing it, deleting it, erasing its data, giving it groups or tags); by its id, also one already deleted: what the assistant's card reads to name it and what the action checks before showing it (BASE-F97). It is no tool of the assistant, has no route in the API and does not show in Automations | manage, delete or erase data | F04, F06, F07, F16 | no | `customer.customer.find` |
| The card that stays in a merge, likewise | merge, or view (whoever asks for the approval) | F13 | no | `customer.customer.merge_target` |
| The duplicate card of a merge, likewise | merge, or view (whoever asks for the approval) | F13 | no | `customer.customer.duplicate` |
| The card a note, an activity or a consent hangs from, or the one put on an order (with none said, none), likewise | manage or note activity | F05, F14, F15, F19, F24 | no | `customer.customer.said` |
| The group being changed or deleted, by its id or its name, likewise | configure, delete, or view (whoever asks for the approval of a change) | F27 | no | `customer.group.find` |
| The tag being changed or deleted, likewise | configure, delete, or view (whoever asks for the approval of a change) | F28 | no | `customer.tag.find` |
| The custom field being changed or deleted, likewise | configure, or view (whoever asks for the approval) | F29 | no | `customer.field.find` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:0f4967e2b658 -->

| What it does | Who may | Flows | Service |
|---|---|---|---|
| Adds a card | manage | F01, F11, F18, F25, F26 | `customer.customer.create` |
| Changes the card (only what is sent) and its custom fields | manage | F04, F11 | `customer.customer.update` |
| Creates up to 50 cards from a CSV, row by row | manage | F08, F11 | `customer.customer.import` |
| Replaces a card's groups | manage | F06 | `customer.customer.set_groups` |
| Replaces a card's tags | manage | F06 | `customer.customer.set_tags` |
| Deletes a card (keeps its data) | delete | F07 | `customer.customer.delete` |
| Puts a deleted card back in the list, as it was (the system only, when recovering from a separate copy) | system | F33 | `customer.customer.restore` |
| Makes again a card the business no longer has, with its groups, tags and custom fields from the copy (the system only, when recovering from a separate copy) | system | F33 | `customer.customer.recover` |
| Merges a duplicate card into another | merge | F13 | `customer.customer.merge` |
| Erases a card's personal data | erase data | F16 | `customer.customer.erase` |
| Adds a note | manage | F05 | `customer.note.add` |
| Notes in the activity an entry from another app (a visit, a reservation) | record activity | F24 | `customer.activity.add` |
| Records a consent given | manage | F14 | `customer.consent.grant` |
| Records a consent withdrawn | manage | F15 | `customer.consent.withdraw` |
| Links (or unlinks) an order's customer | manage | F19 | `customer.order.link` |
| Records the permission to keep health data | manage | F32 | `customer.health.grant` |
| Withdraws that permission and erases the health data | manage | F32 | `customer.health.withdraw` |
| Saves the allergies and the sensitivity test (with the permission in force) | manage | F32 | `customer.health.update` |
| Creates and changes groups; deletes them | configure; delete | F27 | `customer.group.create`, `.update`; `.delete` |
| Creates and changes tags; deletes them | configure; delete | F28 | `customer.tag.create`, `.update`; `.delete` |
| Creates, changes and deletes custom fields | configure | F29 | `customer.field.create`, `.update`, `.delete` |
| Records the purchase of a charged sale (system only) | system | F20 | `customer.purchase.record` |
| Subtracts the purchase of a voided sale (system only) | system | F21 | `customer.purchase.void` |
| Records a refund and subtracts it from spent (system only) | system | F22 | `customer.purchase.refund` |

### What it announces (for the apps that want to react)
<!-- from WORKBOOK.md sha256:21c2219cc284 -->

The notices carry only identifiers, never personal data: whoever needs the card asks for it
(CUSTOMER-F30).

| Notice | When | What it carries | Service |
|---|---|---|---|
| Card created | Add, quick add, WhatsApp and import (one per row) | `id` | `customer.customer.created` |
| Card updated | Edit with some change | `id` | `customer.customer.updated` |
| Groups changed | Save groups with some change | `id` | `customer.customer.groups_changed` |
| Tags changed | Save tags with some change | `id` | `customer.customer.tags_changed` |
| Card deleted | Delete (also the repetition) | `id` | `customer.customer.deleted` |
| Card recovered | Recover a deleted card (also the repetition) | `id` | `customer.customer.restored` |
| Cards merged | Merge | `id` (the one that stays) and `absorbed_id` | `customer.customer.merged` |
| Personal data erased | Erase data (also the repetition) | `id` | `customer.customer.erased` |
| Note added | Add note | `id` (the note) and `customer_id` | `customer.note.added` |
| Activity noted by another app | Note activity | `id` (the entry) and `customer_id` | `customer.activity.recorded` |
| Consent given / withdrawn | Record / withdraw | `id`, `customer_id` and `channel` | `customer.consent.granted`, `customer.consent.withdrawn` |
| Order linked / unlinked | Link with another customer / let go of them | `order_id` and `customer_id` | `customer.order.linked`, `customer.order.unlinked` |
| Purchase recorded / voided | Sale charged / voided | `customer_id` and `sale_id` | `customer.purchase.recorded`, `customer.purchase.voided` |
| Refund recorded | Sale refunded (all or part) | `customer_id`, `sale_id` and `refund_id` | `customer.purchase.refunded` |
| Group, tag or field created, changed or deleted | Configure | `id` | `customer.group.*`, `customer.tag.*`, `customer.field.*` |
| Health data permission given / withdrawn | Record / withdraw | `id` (the fact) and `customer_id` | `customer.health.consent_granted`, `customer.health.consent_withdrawn` |
| Health data saved | Save with some change | `id` and `customer_id` | `customer.health.updated` |

### What it reacts to (notices from other apps)
<!-- from WORKBOOK.md sha256:f5a7ec85fd91 -->

| Notice | From | What it does | Service |
|---|---|---|---|
| Sale charged (`sale.sale.completed`) | Sales & POS | Records the purchase (CUSTOMER-F20) | `customer.purchase.record` |
| Sale voided (`sale.sale.voided`) | Sales & POS | Subtracts the purchase (CUSTOMER-F21) | `customer.purchase.void` |
| Sale refunded (`sale.sale.refunded`) | Sales & POS | Records the refund and subtracts it from spent (CUSTOMER-F22) | `customer.purchase.refund` |

The three reactions belong to Customers (like those of Inventory) and are tested with the real notices
of Sales & POS; the system runs them, each in its own transaction, as soon as the Sales & POS notice goes
out (a few seconds after the charge, the void or the refund). Customers does not depend on Sales & POS:
it is the only link.

### What it needs from other apps
<!-- from WORKBOOK.md sha256:03cb2f3c085c -->

Nothing to work. With **Sales & POS**, the till's search, the link to the order, which also tells Sales & POS
that the check changed (`sale.order.note_customer`), and the purchases are used; with **Appointments**, the
visits block and adding from the agenda; with the **WhatsApp inbox**,
recognition by number and automatic adding. None of those apps is a requirement of Customers: it is they
who use the services of Customers.

### Who may do what
<!-- from WORKBOOK.md sha256:501ed6c71217 -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| View cards, groups, tags, fields, activity, purchases and consents | yes | yes | yes | yes | `customer.view` |
| Add, edit, import, add notes, assign groups and tags, record consent and link orders | yes | yes | yes | yes | `customer.manage` |
| Create and change groups, tags and custom fields; delete fields | yes | yes | yes | no ("No access") | `customer.configure` |
| Merge duplicate cards | yes | yes | yes | with PIN | `customer.merge` |
| Export to CSV | yes | yes | yes | no | `customer.export` |
| Note in the activity what other apps bring | yes | yes | yes | no | `customer.record_activity` |
| Delete cards, groups and tags | yes | yes | no | no | `customer.delete` |
| Erase personal data | yes | yes | no | no | `customer.erase` |
| View the customers' email and phone (a data permission of the platform, BASE-F119) | yes | yes | yes | yes | `base.view_customer_contact` |

"With PIN": the employee does it if a manager approves it on the spot with their PIN (or their badge) on
the same device (BASE-F84): what the manager holds, another profile does with
their approval. Exporting is a read and is not approved; deleting cards, groups and tags and erasing
personal data belong only to the owner and the administrator, and are never asked for.

Recording and voiding purchases belongs to no role: the system does it when a sale is charged or voided
(`customer.record_purchase`, which no app declares and therefore only the system has). Nor does putting a deleted
card back or making again the one the business no longer has: the system does it when ERPlora's staff recover from a
separate copy (CUSTOMER-F33, `customer.restore`, which no app declares either).

The server applies these permissions even if the screen shows the button, also through the API and the
assistant.
