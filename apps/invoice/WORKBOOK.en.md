## What it is for and who it is for
<!-- from WORKBOOK.md sha256:f7a59d4efe8f -->

Invoicing makes your quotes and your invoices, numbered with no gaps and kept forever. An invoice is made by hand, from
an accepted quote or, if you charge with Sales, from every charge: the receipt, the full invoice when the customer gives
their tax ID and the rectifying invoice when money is refunded or a document was wrong. Here you search and view your invoices, issue one by hand, prepare quotes, keep your numbering series and
write your business's fiscal details.

### In detail
<!-- from WORKBOOK.md sha256:beb262896175 -->

Invoicing issues the business's **numbered fiscal documents** and keeps them forever: the **invoice**
made by hand or from an accepted quote and, when charging with Sales, the **receipt** (simplified
invoice, F2) of every charge, the **full invoice** (F1) when the customer gives their tax ID, the
**full invoice that replaces a receipt** (F3) the customer already took away, and the **rectifying
invoice** (R1–R5) when money is refunded, a sale is voided or a document was wrong. It is the link
before VeriFactu in the Spanish fiscal chain (invoice → VeriFactu record → AEAT): this is where the
series number that later travels to the tax agency is born. It serves the restaurant, the hair salon
and the business that only invoices, with no till (the "Invoicing" business type), alike: nothing in it
belongs to one vertical.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:47d24db80948 -->

- The **employee** looks at their invoices (the ones they issued and the ones of their sales), prints them, downloads
  them in PDF, sends them by email, issues an invoice by hand, turns one of their receipts into a full invoice and marks one of their invoices as
  paid; they also make quotes on their sheet, change them, mark them as sent and note down whether the customer accepts
  or rejects them.
- The **manager**, besides, sees everyone's invoices, downloads them in Excel, rectifies and keeps the numbering
  series and that of the quotes.
- The **owner** and the **administrator**, besides, set up the **issuer** (the business's tax identity
  that appears on every invoice) and the **payment details** (how an invoice made by hand is paid).
- The **accountancy firm** sees everyone's invoices and downloads them, in Excel or one by one in PDF, without issuing or
  changing anything.
- The **system**, with nobody in front, invoices every charge and rectifies every refund and every void.

It does not charge or refund money (that is Sales), nor does it send anything to the AEAT or compute the
fingerprint (that is VeriFactu). It does not keep the payment method of a sale, which lives in Sales; an invoice made by
hand says how to pay it with the business's payment details.

## Reference adopted
<!-- from WORKBOOK.md sha256:27ba2a3ddf4a -->

Here the official specification prevails over the market:

- [RD 1619/2012 (Invoicing Regulation)](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696):
  full invoice (art. 6: number and series, issue date and operation date if different, name, tax ID
  and address of issuer and recipient, description, base, rate and quota per rate), simplified invoice
  (art. 7), replacement of the receipt by a full invoice, and rectifying invoice with its own series, the
  reference to the invoice it corrects and the correction made (art. 15). Correlative series, a separate
  one for rectifying invoices, as the
  [AEAT](https://sede.agenciatributaria.gob.es/Sede/ayuda/consultas-informaticas/presentacion-declaraciones-ayuda-tecnica/aplicacion-gratuita-verifactu-aeat/emision-facturas.html)
  reminds.
- [SIF / VERI*FACTU](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu.html)
  (RD 1007/2023, Order HAC/1177/2024): types F1, F2, F3 and R1–R5, rectification by differences
  (`TipoRectificativa` "I") with negative amounts, immutability of the issued document.
- Numbering, checked against Odoo, Business Central, NetSuite, Sage 50, Holded, Lightspeed, Toast,
  Shopify, WooCommerce and Square: the number is assigned in the same operation that saves the document,
  one series per code and year that goes back to 1 every 1 January, a format template that freezes with
  the first number, a preview of the next number without using it up, and the proof that there are no
  gaps.
- The type of rectifying invoice as in Odoo's `l10n_es_edi_verifactu`: R5 for a receipt, R1 ("error
  fundado en derecho y art. 80 Uno, Dos y Seis LIVA", the refund) by default for a full invoice, and
  R2–R4 to choose when rectifying by hand.
- The fiscal number is used up when **charging**, never when opening the bill: the open bill and the
  pre-bill carry no series number.

## Before you start
<!-- from WORKBOOK.md sha256:f5f4868bb2c9 -->

- Turning Invoicing on also turns on **Taxes** and **Customers** (it requires them). **Sales & POS** does not: a
  business that only makes quotes and invoices by hand does not carry the POS or the cash drawer. The other way
  round, turning **Sales** on (or Tables, Cash register, Kitchen, Tips or Online orders, which require it) also turns
  on Invoicing, so that every charge comes out with its receipt or its invoice.
  **VeriFactu** does not turn on by itself, but in Spain it is needed for every invoice to reach the AEAT.
- **The issuer** (legal name, tax ID and address of the business) is mandatory: **without it no document
  is issued** (Invoicing → Issuer, INVOICE-F21); until then, Home asks for it in "Finish setting up your
  business" with the step "Your business details" and the pill "Needed to invoice", and the bell carries the
  notice "You cannot issue invoices yet" on any screen, with "Set up your business details". The issuer is typed
  here, by hand: it does not come from the
  ERPlora account.
- **"Today" is the business's day**, in its time zone (the one in "Settings"), not Madrid's: it decides the
  date of each document and, with it, the year of its series; only an invoice made by hand can carry an earlier
  day's (INVOICE-F03). A charge at 00:30 on 1 January numbers in the
  new year's series, and one at 23:30 on 31 December in the Canary Islands in the series of the year that ends,
  even if it is already 1 January in Madrid. A refund or a void carries as its operation date the business's
  day they were made on.
- The series are created by themselves the first time they are used in the year: "TICKET" (receipts, F2),
  "FACT" (full and replacing invoices, F1 and F3) and "RECT" (rectifying invoices, R1–R5), with the code
  as prefix (`TICKET-2026-000001`). The one of a new year inherits the name, the prefix and the format of
  the previous year's one with the same code, and the one of a year before the series was created (a manual invoice
  of December in a series created in January), those of its first year. The default series is still the default one in the
  new year until the business marks another. The sale **always** numbers in those three; a series with
  another code is for invoices made by hand (INVOICE-F12). While the business has no series, Home
  recommends reviewing them with the step "Your invoice numbering" (INVOICE-F14).

Initial setup, step by step:

1. In **Invoicing → Issuer**, type the legal name, the tax ID and the address of the business and save.
2. If you want another prefix, another format or to continue the numbering of another system, create
   **before the first sale of the year** the series `TICKET` (Receipt F2), `FACT` (Invoice F1) and `RECT`
   (Rectifying R1) of the current year with their "Next number" (INVOICE-F12). Check the "Next number"
   when editing them (INVOICE-F13).
3. Make a test sale and check in **Invoicing → Invoices** that its receipt appears with the expected
   number (INVOICE-F01, INVOICE-F16).

## Screens
<!-- from WORKBOOK.md sha256:7c7582f8acc8 -->

### Invoices
<!-- from WORKBOOK.md sha256:8fb16efbe94e -->
All the business's invoices: the receipts of every charge, the full invoices and the rectifying ones, the latest
issued on top. Search them by number, customer or tax ID, filter them by status (also the overdue ones not paid),
type, series, date or total, and open them to view, print or download them in PDF. From each one you mark it paid, rectify it or turn a receipt into a
full invoice; **+** issues an invoice by hand. An employee sees only theirs: the ones they issued, the ones of their
sales (the ones they charged and the ones attributed to them) and what rectifies or replaces one of them; the manager,
the owner and the administrator see everyone's.

#### Detail
<!-- from WORKBOOK.md sha256:662b80f51208 -->
Menu **Invoicing → Invoices**. Table paginated 50 at a time with "Number", "Customer", "Total", "Status", "Date" and
"Type"; every column sorts. On a narrow screen, what does not fit shows when the row is opened (the type, the date and
the customer go first, and last the status and the total; on a phone the number stays, whole on one line: if the row's
buttons leave it no room, they go into "⋮"). An issued one that has not been paid and whose due date has passed says "Overdue" instead of "Issued".
**Download**, on the table's toolbar, saves the list as it is filtered in Excel, PDF or CSV; for whoever sees everyone's
invoices, the Excel is the accountant's (INVOICE-F24).
Search box "Search invoices…" (number, name or tax ID of the customer) and filters for "Status" ("Issued", which are
the ones not paid, overdue or not; "Overdue", "Paid" and "Cancelled"),
"Type", "Series", "Source", "Date" (between two days) and "Total" (between two amounts, in the business's
currency). Unsorted, the latest issued comes on top. While the issuer is not set up, the bell's notice "You cannot
issue invoices yet" says it once ("No receipt or invoice can be issued until this is set up: Your business details."
and "Set up your business details", which opens **Issuer**; to whoever cannot change the issuer, with no button,
"An administrator has to set this up."), with no other identical warning on the screen. Per row: "View" (also when tapping the row), "Mark as paid" (only on those "Issued" or "Overdue" that are not
rectifying invoices) and "Rectify" (only on those that are not rectifying invoices and are neither
cancelled nor replaced). The **+** button opens the sheet of a new invoice (INVOICE-F03); without permission to
issue it does not appear, nor does "Mark as paid". The list updates by itself when an invoice is issued,
rectified or paid on any device.
Empty: "No invoices yet.". Loading: "Loading…". Error: the message with "Retry". A refusal of a row
action shows in a notice that floats and leaves on its own, without moving the table.

#### Invoice detail
<!-- from WORKBOOK.md sha256:222ca2d72f42 -->
Opens from a row of **Invoices** (`/invoice/invoices/<id>`) and is the invoice itself: its A4, the one the server
makes, the same as its PDF: it says what the invoice says, with the logo and the colour of its template today (what
the customer received in each email is downloaded from its line in "Email"). It is centred, on white paper with the light theme and with
the dark one, with the VeriFactu QR on top ("QR tributario:" and "VERI*FACTU") if the invoice has its record; on a
screen narrower than the sheet, the whole A4 shrinks to the width, never cut. On the bar, Back, "Invoice {number}" and
the icon-only buttons, which say their name when hovered: "Copy link", which copies the address of the page and says
"Link copied", "Print / PDF", "Download PDF" and, for whoever issues invoices, "Send by email" and "Mark as paid" (this one, only on those that are "Issued" or "Overdue" and are not
rectifying); for whoever rectifies, "Rectify" (only on those that are not rectifying, cancelled nor replaced); and
"Full invoice", with its text, on a receipt that has not been replaced. On a narrow screen those actions go to the bar's "⋮".

Above the A4, its status tag and what the A4 does not say: if it is a full invoice, or a rectifying invoice of a full
invoice, without the customer's tax ID, the notice "This invoice has no customer tax ID: the receipt printer cannot
print it as a full invoice."; if the last email did not leave, "The invoice was not sent by email" and why; the
refusal of "Mark as paid"; with **VeriFactu** on and permission to see its records, the "VeriFactu receipt" in one
line: the status of the record at the AEAT ("Pending", "Sent, no answer", "Accepted", "Accepted with errors" or
"Rejected"; "Testing (AEAT test)" if it is from the test environment), the "CSV" once the AEAT has answered and "Check
at the tax agency ↗"; and the documents it is linked with, each opening its own: "Quote" (the one it comes from),
"Rectifies", "Replaces" / "Replaced by" and "Rectifying invoices", with "Paid on" and "Email": to whom and when it was
sent each time ("Sent to … on …", "Sending to …" or "Not sent to …"). Each email that went out with its copy carries
the icon-only button "Download the sent PDF", which downloads the PDF the customer received (INVOICE-F43); one that went
out without it says under it "A copy of the PDF was not kept.".
Loading: the shape of the sheet with grey lines. With VeriFactu, the A4 waits for its record to come out with its QR
and, if the record arrives later, loads again by itself. If the record cannot be read, instead of the A4, "Its
VeriFactu record could not be read, and an invoice is never shown or printed without its QR.", and nothing is printed.
Error when opening: "Invoice not found" or "The invoice could not be loaded"; if the A4 does not arrive, "The document
could not be loaded", the server's reason if it gives one, and "Retry".

#### Send by email
<!-- from WORKBOOK.md sha256:15d84e9df900 -->
Window opened by "Send by email" on the detail. It has the drop-down "Send to", with the business's people who have an
email ("Name · email"), whoever sends first and already chosen, and the note "Invoice … goes attached as a PDF to the
person of the business you choose, who forwards it to the customer."; "Send" (with nobody to send it to, it marks the field and sends nothing)
and "Cancel". With some account of the Email inbox, "Send from" on top; once an account is chosen, "Send to" becomes the
field "Customer's email", with the email on the customer's card already there (empty if it has none), which can be
changed, and the note says which address the replies reach. On sending it closes and a notice says "Sending the invoice
to …".

#### Rectify
<!-- from WORKBOOK.md sha256:d49de4985cac -->
Window opened by "Rectify", from the row or from the detail. Title "Rectify {number}", the note "A
rectifying invoice (RECT series) will be issued with the amounts negated and the original invoice will be
cancelled. This cannot be undone.", the "Type of rectifying invoice" (R1 to R4; on a receipt, always R5,
no choice), the field "Reason" (mandatory), "Issue rectifying invoice" (with a spinning wheel while it
goes) and "Cancel". Three endings inside the same window: the translated refusal, the document that
cannot be rectified ("A rectifying invoice cannot be rectified.", "The invoice is already cancelled.")
and the result "Rectifying invoice {number} issued. {original} is cancelled.", each with "Close".

#### Full invoice (replace a receipt)
<!-- from WORKBOOK.md sha256:1936f5dd4bc1 -->
Window opened by "Full invoice" on the detail of a receipt. Title "Full invoice of receipt {number}", the
customer search of Customers (it fills in the details) and "Name or company name", "Country", "Document
type" (only outside Spain), "Tax ID" and "Address", all mandatory except the type. "Issue full invoice"
and "Cancel". On issuing, the window closes and the detail opens the new F3.

#### Ask for the receipt's invoice (public page)
<!-- from WORKBOOK.md sha256:8f60b7484dd9 -->
The customer opens it, without an account, with their receipt's code (`/p/<business>/invoice/<code>`, INVOICE-F04).
Title "Request your invoice". At the top, "Receipt {number}" with "Business", "Date" and "Total". Below,
"Enter your tax details to get the full invoice for this receipt.", the same fields as in "Full invoice" without the
customer search, and "Request full invoice"; if the name, the tax ID or the address is missing when it is pressed, each says so in its field. On asking,
"Your invoice is ready." and "Invoice {number}" with "Issuer", "Issue date", "Customer" and "Customer tax ID", the
lines and the totals as in the detail, and the icon-only button "Print / PDF", which prints the invoice in A4 with its VeriFactu QR; if
they had already asked for it, opening it shows that same invoice with "You already requested this invoice. This is
the same invoice, with your original details.". A refusal of a field shows under it, and the server's above the
button.
Loading: "Loading your receipt…". Error: the server's reason (a code that opens nothing, expired, a receipt not yet
registered or too many attempts), with "Retry" except when the code opens nothing or has expired; with no answer
from the server, "The receipt could not be loaded. Try again.".

#### Invoice sheet
<!-- from WORKBOOK.md sha256:08a495e2f091 -->
**+** in **Invoices** opens it (`/invoice/invoices/new`): a whole page that is the invoice itself, the same sheet as the
quote's, and what is seen is what comes out on paper, with the logo and the colour of its template. The template is chosen
and saved as on the quote sheet. At the top, the business and "Invoice" ("Simplified invoice" in a
receipt series), "No." with "—" until it is issued, the "Series" (each series that issues F1 or F2, once, while the row
of its latest year is active; at first, the default one or FACT), the "Date" (today at first, and
with the sheet still open when the day changes it moves on to the new one by itself while no other is chosen; the calendar
does not offer a later day; it is also the operation date), the "Due date" (empty at first; not before the date), the
"Payment method" and the "IBAN" (at first, the business's payment details; they can be changed or emptied). Below, the
issuer and the customer: the customer search of Customers, "Name or company name", "Country", "Document type" (only
abroad), "Tax ID" and "Address", and "Attention of". The table, as on the quote: "Item", "Section", "Note" and "Add from the catalog" add rows,
and each item carries its description, "Qty" (1 at first; it takes decimals and the thousands separator, "1,250.5"), "Price" (without tax, in the business's
currency and with its decimals; it is read as in any amount field of the Hub, also with the thousands separator,
"1.234,50", and its symbol or its code around the figure do not count, as in 12,50 zł) and the rate,
whose column carries the name of the tax of the business's tax territory: "VAT %" (21 at first), "IGIC %" in the Canary
Islands or "IPSI %" in Ceuta and Melilla, which start at the general rate of its rule in Taxes and are empty if the
territory has no rule for its tax yet. The totals are worked out as it is typed; under them, the "IRPF withholding" ("No
withholding" at first; 15%, 7%, 1% or 19%), which does not show for a receipt series nor in a business outside Spain and,
once chosen, adds what is withheld and the "Amount due" to the totals. The **+** between the blocks adds a titled text,
the footnote or an annex; not the payment terms, because the payment is the invoice's own. "Issue invoice" sits on the
bar and, when its buttons go to the "⋮" (on a narrow screen, or if the title does not fit beside them), at the bottom,
next to the total; it is grey until the business has told its currency. With
something half written, "Some parts of the invoice are not complete yet." shows above the sheet and each gap under its
place; a refusal of the server shows above the sheet, and under its field when it is about a field, and what was written
stays. Once issued, its page opens.

### Quotes
<!-- from WORKBOOK.md sha256:38d6cf67f997 -->
The quotes you prepare for a customer before doing the work: their number, the customer, the total and whether it is a
draft, pending, accepted, rejected, partially invoiced or invoiced. Search them by number or customer, filter them by
status or date and open them on their sheet, which is the document itself, to change them, download them as a PDF, send
them by email or note down what the customer answered; an accepted one becomes an invoice, whole or in parts. With **+**
you write a new one on its sheet. They are not invoices: they spend no number of any invoice series and never reach VeriFactu.

#### Detail
<!-- from WORKBOOK.md sha256:7660f82b227d -->
Menu **Invoicing → Quotes** (with permission to view quotes). A table paged 50 at a time with "Number", "Customer",
"Total", "Status", "Date" and "Valid until"; each column sorts. On a narrow screen, what does not fit shows when the row
is opened (on a phone, the total stays beside the number). Unsorted, the newest is on top. Search box "Search quotes…" (number or customer) and filters of "Status"
("Draft", the ones not given to the customer yet; "Pending", which are all the ones waiting for an answer, expired or
not; "Expired", "Accepted", "Rejected", "Partially invoiced" and "Invoiced") and "Date" (between two days). A pending one whose validity has
passed says "Expired" instead of "Pending"; a draft always says "Draft". Per row, "View" (also by tapping the row), which
opens its sheet (`/invoice/quotes/<id>`). The **+** button, for whoever makes quotes, opens the sheet of a new one
(`/invoice/quotes/new`, INVOICE-F36); the icon-only "Quote numbering" button of the bar, for whoever keeps the series,
opens the window of the same name (INVOICE-F32). The list updates by itself when a quote is made, changed, sent or
answered on any device.
Empty: "No quotes yet." with "Make the first one with +.". Loading: "Loading…". Error: "The quotes could not be loaded"
with "Retry".

#### Quote sheet
<!-- from WORKBOOK.md sha256:1b85b879f2c5 -->
A full page that is the document itself: what you see is what comes out in the PDF. **+** in **Quotes** opens it for a
new one (`/invoice/quotes/new`) and a row for a saved one (`/invoice/quotes/<id>`). In the bar, Back, the title ("New
quote" or "Quote {number}") and the icon-only buttons, which say their name on hover: once the quote is saved, "Copy
link", which copies the address of its sheet and says "Link copied"; "Download PDF" and, for whoever makes quotes, "Send by email" (both, once the quote is saved), "Mark as sent" (only on a draft), "Mark as accepted" and
"Mark as rejected" (on a draft or a pending one) and "Save", with its text, while it can be changed. Accepted or
partially invoiced, for whoever also issues invoices, "Convert into invoice", with its text, which opens the sheet of
its invoice. On a narrow screen (a phone, or a tablet with the assistant's panel open), and on a tablet held upright when
the title does not fit beside the buttons, those actions go to the bar's "⋮", each with its icon and its name, with
"Template", which opens the list from the bottom, and "Save as template"; the total and "Save" (or "Convert into
invoice") stay at the bottom, always in sight. While it can be changed, also the template
(INVOICE-F39): on a desktop, a button with its name, which opens the list of the saved templates with the sheet's
marked, and the "⋮" ("More options of the sheet"), with "Save as template" for whoever keeps the series; on a tablet,
all of it in that "⋮". Without saved templates there is no template button and no list. The actions that act on the quote (the PDF, the email,
sent, accepted and rejected) save what was written first; if it cannot be saved, they go no further and the sheet says
why.

Above the sheet, the label of its status and its notices: what is missing ("Some parts of the quote are not complete
yet.", and each gap under its row, its block or the customer); the failure to save ("The quote could not be saved", the
reason and "Your changes are still on the sheet.", with "Retry"); an answered one ("Accepted on {date}", "Rejected on
{date}", "Partially invoiced in {numbers}" or "Invoiced in {numbers}", these two with a button bearing the number of each
invoice you may see, which opens it, and "An answered quote can no longer be changed."); if the last email did not leave,
"The quote was not sent by email" and why; and, once
it has been sent, "Email": to whom and when it was sent each time ("Sent to … on …", "Sending to …" or "Not sent to …"),
with the button "Download the sent PDF" on each email that kept its copy and "A copy of the PDF was not kept." under the
one that went out without it, as on the invoice page.

The sheet is a white paper in the middle; on the phone, full width. On top, its template's logo or, without templates, the
business's, if there is one; the business, "Quote", "No." ("—" while it is
new), "Date" (today unless another is chosen, also with the sheet still open when the day changes) and "Valid until" (empty, it says "30 days after its date"; never before
the date). Below, "Issuer", with the business's legal name, tax ID and address, and "Customer", with their name typed by
hand or chosen with the Customers search, whose card fills in the name, the tax ID and the address, and "Attention of".
The table has "Item", "Qty", "Price", the rate named by the tax of the business's tax territory ("VAT %", "IGIC %" or
"IPSI %") and "Amount", and under it the buttons "Item", "Section" and "Note", with icon and text, and, if the business has
Inventory or Services and whoever writes may see its products or its services, the icon-only "Add from the catalog", which
opens the "Product or service" search under them and closes it when pressed again (INVOICE-F47); each section ends with
its "Subtotal". Under the table, "Tax base", each rate with its base in brackets and its tax, and "Total", added up again
while typing. Each row has its handle ("Move {name}") and its "⋮" ("More options for {name}": "Move up", "Move down",
"Duplicate" and "Remove"; removing says "Row removed" with "Undo"). On the phone, each item reads in three lines, so
that a long price and amount read whole: its description; below, the quantity times the price and the rate; and last,
on the right, the amount.

The **+** between two blocks ("Add a block") offers "Titled text", "Payment terms" (with the title "Payment terms" and,
as text, the business's payment method and "Bank transfer to {IBAN}", from its payment details), "Footnote" (only while
there is none; it always goes under the totals, above the first annex) and "Annex", which shows "Page break". Each block
has its handle and its "⋮" ("Move up", "Move down", "Duplicate" and "Remove", which says "Block removed" with "Undo"); the
footnote, only "Remove" ("Footnote removed", with "Undo"). Dragging by the handle reorders what goes above the table or
what goes under the totals; to cross to the other side of the table, "⋮ › Move up" or "⋮ › Move down", or the keyboard:
Space on the handle lifts it, the arrows move it, Space drops it and Escape leaves it where it was. On a narrow screen,
menus come up from the bottom, with "Cancel".

"Save as template" opens its window: "Save to" (only if the sheet uses a template: "A new template", which is how it
opens, or that template, with the icon-only button "Remove the template" beside it), "Name", "Logo" (the template's own,
which is chosen, replaced or removed; while it has none, below it shows "The business's" with the logo in Settings, if
there is one), "Colour" and "Use for new documents". "Save" stores the sheet's blocks and footnote in the template, says
"Template {name} saved" and closes it; nothing is stored before. "Remove the template" asks "Remove the template {name}?"
("The documents that use it take the one for new documents.") and says "Template {name} removed". Leaving the window with
changes asks first.

Saving a new one says "Quote {number} created" and moves to its page; a saved one, "Quote {number} saved". "Mark as sent"
says "Quote {number} marked as sent". "Mark as accepted" and "Mark as rejected" ask first ("Mark {number} as accepted?",
"An answered quote can no longer be changed.", with "Mark as accepted" or "Mark as rejected") and, on confirming, say
"Quote {number} marked as accepted" (or "as rejected"). "Download PDF" saves the quote's A4 named after its number
(INVOICE-F33); "Send by email" opens the invoice's window (**Invoices** › "Send by email") with the note "Quote … goes
attached as a PDF to the person of the business you choose, who forwards it to the customer." and, on sending, the notice
"Sending the quote to …"
(INVOICE-F34). Accepted, rejected or invoiced (partially or whole), and for whoever does not make quotes, instead of the
sheet comes its A4, the
one the server makes, the same as its PDF, centred and on white paper (on a narrow screen, shrunk to the width), and it
cannot be changed. While there are no unsaved changes, the sheet updates by itself; what comes from the server never
overwrites what was typed. What is written while it is being saved stays on the sheet as an unsaved change, also in a new
one when it moves to its page: the next "Save" sends it, and Back asks first.
Loading: the shape of the sheet with grey lines. Error on opening: "Quote not found" or "The quote could not be loaded"; on
a new one, "The templates could not be read", with "Retry".

#### Convert into invoice
<!-- from WORKBOOK.md sha256:613a96b5d26a -->
"Convert into invoice", on the sheet of an accepted or partially invoiced quote, opens the sheet of its invoice
(`/invoice/quotes/<id>/invoice`): the same as the manual invoice's (**Invoices** › "Invoice sheet"), titled "Convert
{number} into an invoice", with what the quote says. Nothing has been issued yet: it is a draft that only lives on the
sheet. The customer is the quote's, with the tax ID and the address of their Customers card for whoever sees the cards,
and can be changed or taken away (without a card, the invoice goes to the customer written and is linked to no card). It
brings "Attention of", the free blocks, the footnote and the quote's rows: the first time, all of them; afterwards, what
is left to invoice: each item with the quantity it still lacks (those already invoiced in full do not come), and each
section with its notes only if one of its items brings something; a section with only text always comes. Each item of
the catalog brings the VAT rate its tax category has today, the one the invoice takes, and the total is the invoice's;
if the rate changed since the quote, a notice above the sheet says "The VAT changed since the quote: the total is
today's, the one the invoice will have, not the one the customer accepted.". Everything
changes as on the manual invoice, except
the template, which is the quote's (INVOICE-F39): the text, the quantity, the price and the rate of an item, the title
of a section, a note, "Attention of", the footnote and the blocks; rows and blocks are added, moved or removed; and the
series, the dates, the payment method, the IBAN and the withholding. To invoice only a part, remove the items that do
not go or lower their quantity; more than what is left can also be invoiced, raising the quantity of an item or adding
rows that are not in the quote. "Issue invoice", the only step that cannot be undone, issues it, a notice says "Invoice
{number} issued" and its page opens. Each item that comes from the quote counts its quantity as invoiced on it, even if
its text or its price changed, also when duplicated or beyond what it lacked; a new row counts on none. The quote is
left "Partially invoiced" if some item still lacks something, and "Invoiced" when nothing is left. What is missing and
the refusals are said as on the manual invoice, and what was written stays. Back returns to the quote and, with changes,
asks first. Loading: the shape of the sheet with grey lines. Error on opening: "Quote not found" or "The quote could not
be loaded". If the customer's card cannot be read, a notice says "The customer's card could not be read: type their
details.".

#### Quote numbering
<!-- from WORKBOOK.md sha256:28507fe987a0 -->
A window with the "Prefix" and the "Number format" of this year's quotes, chosen from the same list as a series' or
written in "Other format", with the format help under it, and "Next number: PRE-2026-000001". "Save" is grey until something changes; on saving the window closes and a notice says
"Quote numbering saved: the next quote will be {number}". A refusal shows under its field.

### Series
<!-- from WORKBOOK.md sha256:a6b504427144 -->
The series your documents are numbered with, each with its code, type, year, prefix and the number it has reached.
They are created by themselves with your first sale: create or change one only if you want another prefix or
another format, or to continue the numbering you brought from another system. Only whoever keeps the series sees it.

#### Detail
<!-- from WORKBOOK.md sha256:00d777628883 -->
Menu **Invoicing → Series** (only with permission to keep the series). A table with "Code" (with its year: "FACT · 2026"), "Name", "Type", "Prefix", "Format" (the first number
it gives, as in the list when it is chosen: "FACT-2026-000001"), "Current no.", "Active" and "Default"; search box "Search code, name…". On a tablet, the prefix
and the format show when the row is opened; on a phone, also what comes after the name. **+** opens
"New numbering series"; "Edit" (or tapping the row) opens "Edit series {code}" (INVOICE-F12,
INVOICE-F13). Without an issuer, the same bell's notice "You cannot issue invoices yet" as in **Invoices** says
it, once, and none on the screen.
"Edit series {code}" opens in a window over the list, with its own address: on a reload or when its link is opened,
also in another tab, it comes back open, and on a phone it takes the whole screen. At the top, beside close, **Copy
link** (the icon alone) copies that address and says "Link copied". The browser's or the phone's Back closes it and
leaves the list as it was. "New numbering series" has no address of its own.
Empty: "No series yet. They are created on their own with your first sale; create one only to change the prefix or
continue another system’s numbering.". Loading: "Loading series…".
Error: "Could not load the series" with "Retry".

### Issuer
<!-- from WORKBOOK.md sha256:6d46270ac9a0 -->
Your business's fiscal details that appear on every invoice: legal name, tax ID and full address, and whether it is
registered in the ROI. Without them no receipt or invoice is issued. Below, the payment details: how a customer pays you
an invoice made by hand. Only the owner and the administrator see this tab and change them.

#### Detail
<!-- from WORKBOOK.md sha256:2f78045e18c9 -->
Menu **Invoicing → Issuer**. "Legal name", "Tax ID", "Address", "Postal code", "City", "Province" and
"Country"; the switch "Registered in the ROI (intra-EU operations)", off at first, with "Your invoices and receipts
will print your tax ID with your country’s prefix (ES…). VeriFactu keeps receiving it without the prefix." under
it; and "Save". On top, if it is not complete yet, "Without the issuer no invoice can be issued.";
if the ERPlora account sent it, "Received from your ERPlora account on {date}.". Only the owner and the
administrator change it; to the rest, its address says "No access".

Below, "Payment details", with the "Payment method" (a short text, such as "Bank transfer"), the "IBAN" and its
own "Save", off while nothing has changed; on saving, "Payment details saved." (INVOICE-F27).

### Income
<!-- from WORKBOOK.md sha256:467999f31dae -->
What came in during the period, without VAT: the invoices and receipts issued, rectifying ones taken off. A sale charged
at the POS already leaves its receipt or its invoice, so everything is here without adding the sales apart. Whoever sees
everyone's invoices sees it.

#### Detail
<!-- from WORKBOOK.md sha256:2906d361fd7d -->
Menu **Invoicing → Income** (also from the Home's panel «Income in {month}»). On top, the period: «This month», «Last
month», «Quarter» and «Year», which stays in the address (a reload or its link shows the same one), and under it the
days it counts («December 1 – 18, 2026»). In the row in colour,
«Income» (without VAT, with «12% vs November» and its arrow), «VAT charged» («Total with VAT …»), «Still to collect»
(«3 invoices, with VAT») and «Documents issued» («Average ticket …»). Below, «Income by month» for the last 12 months with
the period's own highlighted, «By VAT rate» (taxable base) and «Best customers» (the five with the most income without
VAT). In the bar, the download button («Download in Excel») saves the period's documents as the one of **Invoices** does;
on a phone it goes to the «⋮». With IGIC or IPSI, each «VAT» says the business's tax.
Loading: the figures and the charts in grey. Error: each figure and each chart with «Retry». Without documents with a
customer, «Best customers» says «No documents with a customer in this period».

## States of each screen
<!-- from WORKBOOK.md sha256:bca1dbb42316 -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" (or "Loading series…") while the first result arrives; the quote sheet and the sheet of a quote's invoice, their shape with grey lines. |
| Empty | "No invoices yet." / "No quotes yet." / "No series yet…" (or "No results" with a search or filter), with **+** if they can create. |
| Error | The table's notice with "Retry"; a refusal in a window shows inside it, next to its field if it is about a field, and that of the sheet of a quote or an invoice, above it and under its row, its block or its field. |
| Reconnecting | What is painted stays; a banner warns "Reconnecting…". |
| App inactive (`app_inactive`) | "This app is not available in this business" (BASE-F26). |
| No permission | What they cannot do does not appear; if they arrive through another door, "You do not have permission". |

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:ab65bb3e6f27 -->

In "Rectify", "New numbering series", "Edit series", "Full invoice of receipt" and "Quote numbering", the phone's Back
button asks "Discard changes?" when something typed or chosen has not been saved: "Keep editing" keeps it and
"Discard changes" closes the window without saving. With the window as it opened, Back closes it without asking;
the series the window picks by itself on opening and the rate that comes from the territory are no change, nor is a
rectifying invoice already issued: Back closes its result (BASE-F05).

The quote sheet asks the same when leaving with unsaved changes, through Back, the menu or the phone's Back button:
"Discard changes?", "What you changed on this screen has not been saved.", with "Keep editing", which stays on the
sheet, and "Discard changes", which leaves without saving. With no changes, or with the quote already answered, it leaves
without asking; the rate that comes from the territory is no change. The sheet of a new invoice asks the same; as it
opened, with the series it picks by itself and the rate that comes from the territory, it leaves without asking, and
once issued, too. The sheet of a quote's invoice, the same: as it
opened, with the quote's content and the details of the customer's card, it leaves without asking and returns to the
quote.

## Flows
<!-- from WORKBOOK.md sha256:8af75a119af9 -->

| ID | Flow | Status |
|---|---|---|
| INVOICE-F01 | The receipt (simplified invoice) born when charging | done — Sales asks for it within the same charge |
| INVOICE-F02 | The full invoice when charging a customer with a tax ID | done — Sales asks for it within the same charge |
| INVOICE-F03 | Issue an invoice by hand | done |
| INVOICE-F04 | The customer asks for the full invoice of their receipt | done |
| INVOICE-F05 | Turn a receipt into a full invoice at the counter | done |
| INVOICE-F06 | A charged sale that could not be invoiced | done |
| INVOICE-F07 | Void a charged sale that already has its receipt | done — Sales asks for it within the same void |
| INVOICE-F08 | Rectify an invoice by hand | done |
| INVOICE-F09 | The rectifying invoice when refunding a whole sale | done — Sales asks for it within the same refund |
| INVOICE-F10 | The rectifying invoice by differences when refunding part of a sale | done — Sales asks for it within the same refund |
| INVOICE-F11 | Number each document in its series and its year | done |
| INVOICE-F12 | Create a numbering series | done |
| INVOICE-F13 | Change a series | done |
| INVOICE-F14 | Know whether the year's numbering is ready | done |
| INVOICE-F15 | Check that the numbering has no gaps | done |
| INVOICE-F16 | Find an invoice | done |
| INVOICE-F17 | View an invoice | done |
| INVOICE-F18 | Print or save an invoice as PDF | done |
| INVOICE-F19 | Mark an invoice as paid | done |
| INVOICE-F20 | Give other apps the invoice of a sale | done |
| INVOICE-F21 | Set up the issuer | done |
| INVOICE-F23 | Issue ERPlora's invoices (platform hub) | done |
| INVOICE-F24 | Download the issued invoices in Excel | done |
| INVOICE-F25 | Download an invoice in PDF | done |
| INVOICE-F26 | Send an invoice by email | done |
| INVOICE-F27 | Set the business's payment details | done |
| INVOICE-F28 | Make a quote | done |
| INVOICE-F29 | Change a quote | done |
| INVOICE-F30 | Mark a quote as accepted or rejected | done |
| INVOICE-F31 | Find and view the quotes | done |
| INVOICE-F32 | Change the numbering of the quotes | done |
| INVOICE-F33 | Download a quote in PDF | done |
| INVOICE-F34 | Send a quote by email | done |
| INVOICE-F35 | Convert an accepted quote into an invoice | done |
| INVOICE-F36 | Write a quote on its sheet | done |
| INVOICE-F37 | Move a quote from draft to pending | done |
| INVOICE-F38 | Issue a manual invoice on its sheet | done |
| INVOICE-F39 | Save and choose the template of quotes and invoices | done |
| INVOICE-F40 | Ask the assistant for items and blocks for the open sheet | done |
| INVOICE-F41 | Bring a quote in PDF, Word or Excel onto the sheet with the assistant | done |
| INVOICE-F42 | Change by talking what is already on the sheet | not done — the assistant only changes what is still proposed (hub#3106) |
| INVOICE-F43 | Download the PDF the customer received in each email | done |
| INVOICE-F44 | See the month's income on the Home | done |
| INVOICE-F45 | See the income report | done |
| INVOICE-F46 | Ask the assistant how much the business has invoiced | done |
| INVOICE-F47 | Add a product or a service of the catalog to a quote or an invoice | done |

### INVOICE-F01 The receipt (simplified invoice) born when charging
<!-- from WORKBOOK.md sha256:680c03479980 -->
Status: done — Sales asks for it within the same charge
Actor: system
Screen: none
Steps:
1. The cashier charges a sale in Sales as a receipt, which is the usual thing at the bar and in the salon.
2. On charging, Sales asks Invoicing for its simplified invoice (F2), within the same charge: it comes in
   the year's "TICKET" series, dated the business day, with the charge's operation date, the sale's lines
   and the customer if the sale had one. Each line keeps the unit what is sold by weight or by measure was sold in
   ("0.25 kg" of prawns); one of units, none. The invoice is born **"Paid"** (the money is already in the
   till), with the time of the charge, and the Sales receipt already carries its number.
3. The invoice appears in **Invoicing → Invoices** as "Receipt", "Paid", with "Source" "POS sale".
4. It is checked by opening it: the lines and the "Total" are those of the Sales receipt, to the cent.
In: the charged sale from Sales (`sale.sale.completed`), read from the sale itself: its lines with base
and quota already computed, whether the prices included VAT, the frozen tax rule of each line and the
document type; the configured issuer.
Out: the F2 with its number, the description of the operation ("Venta {sale number}", in Spanish, the
AEAT's language), its lines (each with its unit price without VAT and before discounts, and the discount
apart, without VAT) and the breakdown per tax key (tax, regime, qualification, rate and surcharge),
closed **once per key**: what was charged does not change by a cent, but with VAT included the base and
the quota of each rate are recomputed on the total charged at that rate (base by division, quota by
difference) and spread over the lines, which still add up to what was charged. Announces
`invoice.invoice.issued`: VeriFactu creates its record and Sales can put the number on its receipt.
If it fails: asking again for the document of the same sale creates no other and uses no number (one
invoice per sale, also with two requests at once): it answers with the one the charge issued. If
VeriFactu refuses its record (it could not be declared), the receipt is not issued: the charge stays with
its document "pending", the reason in sight and "Issue now" in Sales. Without a configured issuer, or if
the amounts do not add up (a quota that does not match its rate, a quota on a line that is not subject),
Invoicing writes nothing and uses no number; Sales charges anyway with the document "pending", in sight,
until "Issue now" (INVOICE-F06). A sale that no longer exists is not invoiced. The ceiling of the
simplified invoice (€3,000) is watched by Sales when charging.
Involved: SALE-F01, SALE-F04, TAX-F18, TAX-F19

### INVOICE-F02 The full invoice when charging a customer with a tax ID
<!-- from WORKBOOK.md sha256:f799aa3b8b35 -->
Status: done — Sales asks for it within the same charge
Actor: system
Screen: none
Steps:
1. The cashier charges in Sales choosing "Invoice", with the customer's name, tax ID and address (Sales
   does not let you charge as an invoice without the three).
2. On charging, Sales asks for the full invoice (F1), within the same charge: it comes in the year's
   "FACT" series, with the customer's name, tax ID, address, country and document type copied from the
   charge (or, if the charge does not bring them, from the customer's card), and each line with its price
   without VAT and its discount apart (RD 1619/2012, art. 6.1.f) and, that of a product sold by weight, with its
   unit, as in INVOICE-F01.
3. It appears in **Invoices** as "Invoice", "Paid", "POS sale", and its A4, on the detail, carries the customer's tax
   ID and address.
In: the sale charged as an invoice (`sale.sale.completed` with invoice document type) and the customer's
tax details that travel in the notice.
Out: the F1 (announces `invoice.invoice.issued`). It is a copy: editing the customer's card afterwards
does not change it. A customer from outside Spain is declared by their country and their document type.
If it fails: as in INVOICE-F01. Without the customer's name, tax ID and address, "A full invoice needs
the customer's name, tax ID and address." and nothing is issued. The recipient is read as in any other
document: a Spanish tax ID that does not validate, or a foreign tax ID without its document type, is
refused under its field (422) and nothing is issued. On a **receipt** (F2) the recipient is optional: if
the tax ID of the card or of the charge does not validate, the receipt goes out anyway with the name and
without the tax ID (it stays in the application's log), so that it never stays "pending" because of that.
Involved: SALE-F04, CUSTOMER-F17

### INVOICE-F03 Issue an invoice by hand
<!-- from WORKBOOK.md sha256:bcd4c92db346 -->
Status: done
Actor: employee, manager, administrator
Screen: Invoices, Invoice sheet
Steps:
1. In **Invoices**, tap **+**: the sheet of a new invoice opens, the invoice itself as it will come out on paper.
2. At the top, under the number, choose the "Series": each series that issues invoices, F1, or receipts, F2, appears once,
   with the name of its latest year and while that row is active, even if the new year has not opened it yet (it opens
   by itself with its first invoice, with the name, type and format of last year's, or of its first year's if the date
   is before it was created); "FACT" and "TICKET" appear even if
   the business does not have them yet. It starts at the default one, also in January, when the new year has not opened it
   yet, or at "FACT" if there is none. The sheet is headed "Invoice"
   in an invoice series and "Simplified invoice" in a receipt series.
3. Leave the "Date" on today or choose an earlier day (it is also the operation date), and set the "Due date" if the
   invoice is paid later on. The "Payment method" and the "IBAN" come with the business's payment details: change or
   empty them if this invoice is paid another way.
4. If you want, look the customer up in Customers: it fills in name, tax ID, address and country. Type or correct the
   name, the tax ID and the address and, if the invoice is addressed to a person, "Attention of". The invoice comes out with what the sheet says:
   what you delete does not come back from the card, and the "Country" you choose, Spain too, wins over the card's.
5. Fill in each item of the table: the description, "Qty" (1 at first; up to three decimals), "Price" without tax and in
   the business's currency, and the rate, whose column carries the name of the tax of the business's tax territory:
   "VAT %" (21 at first), "IGIC %" in the Canary Islands or "IPSI %" in Ceuta and Melilla. It starts at the general rate
   of its rule in Taxes (in the Canary Islands, that of the Canary Islands rule); if the territory has no rule for its
   tax yet, it is empty: type it yourself. "Item" adds another, with the same starting rate, and "⋮ › Remove" removes
   it. The base, the tax and the total are worked out as you type.
6. If the customer withholds IRPF (Spanish income tax), choose the "IRPF withholding" under the totals: 15%, 7%, 1% or
   19%. It is worked out over the taxable base of the whole invoice and only takes from what you collect: the VAT and the
   total do not change, and the sheet adds what is withheld and the "Amount due".
7. Tap "Issue invoice"; it is grey until the business has told its currency (each price is read in it). The page of the
   issued invoice opens, its A4 with its number and the tag "Issued", and the list shows it.
8. The due date, the payment method and the IBAN show on its A4, the one of the detail, the one that is printed and the
   one of its PDF, and go in its email. From the day after the due date, if it has not been paid, the list and the
   detail say "Overdue" and, once marked as paid, "Paid".
9. The withholding shows on its A4, after the total: on an invoice of €100 plus 21% VAT with 15% withheld, "TOTAL"
   €121.00, "IRPF withholding 15%" -€15.00 and "Amount due" €106.00. The list shows the invoice's total.
10. With the assistant ("make an invoice for Carpintería Lema for two hours of work at 50 €"), before anything is issued
   "Run this action?" comes with the invoice's details and, in "What will happen", the invoice about to come out: the
   "Next number" of its series (the one said or, if none is, the one the sheet starts at; it is not reserved), the "Issue
   date" (today unless another one was said), the "Tax base", the "Tax" and the "Total", worked out as issuing works
   them out, and, if it carries a withholding, the "IRPF withholding" and the "Amount due". Type "CONFIRM" and tap
   "Run it": that very invoice is issued. The number is a forecast: if another invoice takes it first, with the assistant
   of the server nothing is issued and the card comes again with the next one, and with the one of the browser the
   invoice comes out with the next one of its series.
In: what the person types; the configured issuer. Through the API or the assistant, the name, the tax ID, the address and
the country that are not said are those of the customer's card; one that arrives empty stays empty, and an empty country is
Spain. The date, the due date and the withholding can also be told to the
assistant ("make an invoice for Carpintería Lema dated yesterday, due in 30 days", "make an invoice for Carpintería Lema
with 15% withholding") and through the API; without a date, the invoice is of today, and without a withholding, its total
is collected. Without a series, it goes in the one the sheet starts at: the default one, also in January, when the new
year has not opened it yet, or "FACT" if there is none or it is inactive. Without a payment method or an IBAN,
it carries the business's payment details; an empty one leaves it without it. Without blocks or a footer note, through the API or the assistant it carries those of its template
(INVOICE-F39). Through the API or the assistant a line can also carry
the tax category of Taxes: then its rate and its qualification are those of the rule in force on the day of the
invoice, not the typed rate. The typed rate belongs to the tax of the business's tax territory (Taxes → Settings,
TAX-F11): in the Canary Islands it is declared as IGIC and in Ceuta and Melilla as IPSI. The invisible characters that a
text copied from a PDF brings are taken out by themselves: the invoice is issued as if they were not there.
Out: the invoice (F1 in an invoice series, F2 in a receipt series), numbered in the series of the year of its date, with
that same date as its operation date and with the tax computed on top of the
price, closed once per rate and spread over the lines by largest remainder (the items add up to the
printed total), and as the description of the operation its items ("Curso de corte, Kit de tinte", up to
500 characters); announces `invoice.invoice.issued`. The payment method and the IBAN are kept with the invoice: changing
the payment details later does not change the invoices already issued. The due date, the payment method, the IBAN and
the withholding are not declared in VeriFactu: the invoice's record, its fingerprint and its QR are the same with them
and without them. Nothing is kept until it is issued: there are no draft invoices.
If it fails: before anything is sent, above the sheet, "Some parts of the invoice are not complete yet.", and each gap
under its place: in an invoice series, without the customer's name "Enter the customer’s name or choose their card.",
without their tax ID "An invoice needs the customer’s tax ID." and without their address "An invoice needs the customer’s
address."; a half-written item, "Write its description, quantity, price and rate."; a quantity like "2,500", "This quantity can be read in
two ways: “2,500” could be 2500 or 2.5…"; and without any item, "Add at least
one item." under the table. A blank item, with neither a description nor a price, does not count: issuing takes it
off the sheet. With more than 100 rows it is not issued, and it says so above the sheet and under the table: "At most 100 rows fit, counting items, sections and notes, and there are 101.".
What the server refuses shows above the sheet and, when it is about a field, under that
field: "That tax ID is not valid.", "Line 2, price: This is not an amount…", a line with a price that comes to 0.00, a
series that is inactive, does not issue invoices or, asked for by its id in the API, belongs to another year than the
date ("That series numbers another year…"), a series that would give another one's numbers that year ("The EVENTOS
series already numbers like this…"), a date after today ("An invoice cannot be dated after today.") or before that of the last invoice of its series
("An invoice cannot be dated before the last one of its series, which is of 11/24/2026."), a due date before the date
("The due date cannot be before the invoice's date."), an IBAN that is not valid ("That IBAN is not valid."), a
withholding on a receipt, asked for through the API or the assistant ("A receipt carries no IRPF withholding: issue an
invoice (F1) with the customer's details.") or in a business outside Spain ("IRPF withholding is a Spanish tax: a
business outside Spain does not withhold it."), a receipt above the Sales limit ("Above €3,000.00 a receipt cannot be
issued…", RD 1619/2012 art. 4), or the missing issuer. A line with a tax category (through the API or the assistant)
that has no rule in force in the business's territory is refused on that line's field, naming the category as Taxes
names it in the reader's language (e.g. "Product — generic") and with "Create its rule in Taxes › Rules.". One whose tax
category was deactivated in Taxes is refused on its line too: "“Sala grande” cannot be sold: its tax category
“Alquiler” is deactivated. Restore it in Taxes › Categories.". Nothing is
issued, no number is used, and what was typed stays on the sheet. A field's message goes as soon as that field is
corrected (also when a customer's card fills it, and the tax ID's when the country or the document type changes), the
notice that only points at fields as soon as anything is changed, and both come back if the next try is refused too. If
the server's answer does not arrive (the connection drops), above the sheet "We couldn’t confirm whether the invoice was
issued" shows, "Retry won’t issue it twice.", that what was typed is still on the sheet, and "Retry": if the invoice had
already gone out, that one opens, without issuing another or spending a number; if not, it is issued. If something is
changed before issuing again and the invoice had already gone out, nothing is issued and the sheet says which one it is:
"Invoice FACT-2026-000004 was already issued, as it was before your latest changes. Open it in Invoices: issuing again
makes another invoice.". If the tax territory cannot be read, the rate column is called "Tax %", the item comes without a
rate and above the sheet it warns "Could not read the business’s tax territory: type the rate of each line."; the invoice is
issued anyway, with the territory's tax. If the currency cannot be read, the sheet says so ("The business's currency
could not be read", with the reason) and offers "Retry", which asks for it again; as soon as it arrives, "Issue invoice"
lights up. Leaving the sheet with something written asks "Discard changes?" first. Asked of the assistant, what
issuing would refuse (a withholding on a receipt, a date after today or before the last invoice of its series, a
rectifying series…) brings no card: nothing is issued and the assistant says why.
Involved: TAX-F18, TAX-F21, CUSTOMER-F17, TAX-F11, INVOICE-F16, INVOICE-F17, INVOICE-F18, INVOICE-F23, INVOICE-F27, INVOICE-F38, INVOICE-F39

### INVOICE-F04 The customer asks for the full invoice of their receipt
<!-- from WORKBOOK.md sha256:8dcdc288951f -->
Status: done
Actor: customer, without an account
Screen: Ask for the receipt's invoice (the business's public page, `/p/<business>/invoice/<code>`)
Steps:
1. The receipt, on screen and on the receipt printer, carries after the fiscal QR a second QR, with "Scan to ask for
   your full invoice" above it and its code below, which is also the end of the address.
2. The customer scans it with their phone and, without signing in, opens "Request your invoice": they see the
   business, their receipt's number, date and total. If they already asked for it, they see their full invoice
   without typing their details again.
3. They type their name or company name, their country, the kind of document (only outside Spain), their tax ID
   and their address, and tap "Request full invoice".
4. Invoicing issues the full invoice that replaces the receipt, as when it is asked for at the counter, and the
   customer sees it on screen with "Your invoice is ready."; with "Print / PDF" they print it or save it as a PDF
   in A4, with the logo and the colour the business's invoices come out with.
In: the receipt's code and the tax details the customer types.
Out: the F3, issued as the system and one per receipt, as in INVOICE-F05 (notifies `invoice.invoice.issued`). The
code is not spent: from then on it opens that same F3, until it expires four years after the charge.
If it fails: a code that does not exist, is mistyped or belongs to another business, "This code opens no receipt.
Check it or ask for the invoice at the business.", with nobody's data; an expired one, "This code has expired:
ask for the invoice at the business."; a receipt that does not have its fiscal document yet, "Your receipt is still
being registered. Try again in a few minutes."; ten codes that open nothing within an hour from the same
connection, "Too many requests. Try again in a moment." until the hour is over (a right code does not count). With Sales
turned off in the business no code opens a receipt: the page says the same as for a code that does not exist, and it
counts the same. The customer's details are checked as at the counter, with each refusal under its field (a Spanish tax ID that is not
valid, "That tax ID is not valid."), and a voided or refunded receipt is refused the same way.
If the receipt already has its full invoice, the page shows that same one, without issuing another or spending a
number, even if other details are typed.
Involved: SALE-F29, INVOICE-F05, INVOICE-F18, INVOICE-F39

### INVOICE-F05 Turn a receipt into a full invoice at the counter
<!-- from WORKBOOK.md sha256:000cf3b6de5c -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Invoice detail, Full invoice
Steps:
1. The customer comes back with their receipt and asks for the invoice in their name.
2. In **Invoices**, look for the receipt (by its number) and open it.
3. Tap "Full invoice", look the customer up or type their details (name, country, tax ID and address)
   and tap "Issue full invoice".
4. The new F3 opens: "Invoice", "Source" "Replaces a simplified invoice" and "Replaces" with the receipt's
   number; the receipt says "Replaced by" with the F3's.
5. The assistant is asked for the invoice of a sale already charged ("the customer of the white coffee asks me for
   an invoice"): it goes this way at once, on that sale's receipt, and before showing the card it asks for the name,
   tax ID or address that neither the request nor the customer's card brings.
In: the receipt (F2) being replaced and the customer's tax details, as the window leaves them: the card only fills in
what is not said, as in INVOICE-F03.
Out: the F3 in the year's "FACT" series, with the receipt's lines and amounts copied to the cent (same
operation) and the same operation date and, if it had them, the same due date and the same payment details, the receipt's
payment method and IBAN, even if the business has changed them since (INVOICE-F27); the receipt is not touched. If the
receipt was paid, the F3 is born paid. Announces `invoice.invoice.issued`. From then on, rectifying or refunding that sale rectifies the
F3, not the receipt.
If it fails: without name, tax ID or address, refusal; a Spanish tax ID that is not valid, "That tax ID
is not valid." under the field and "Check the highlighted details." on top, which goes as soon as
anything is changed (and the field's message, as soon as that field is corrected, also when a customer's
card fills it; the tax ID's, also when the country or the document type changes) and comes back if the
next try is refused too; a document that is not a receipt, "Only a receipt (simplified invoice) can be
replaced by a full invoice.". If the receipt already has its F3, it answers with it without issuing
another or using a number. An employee only finds their own receipts (the ones of their sales): someone else's
does not show up in **Invoices** and the API or the assistant say "Invoice not found."; the manager turns it,
or the customer themselves with the code of their receipt.
Involved: INVOICE-F04, INVOICE-F23, INVOICE-F27, VERIFACTU-F13

### INVOICE-F06 A charged sale that could not be invoiced
<!-- from WORKBOOK.md sha256:22172139dd57 -->
Status: done
Actor: system, employee, manager, administrator, assistant
Screen: none
Steps:
1. A sale is charged and Invoicing cannot issue its document when charging: the issuer is missing,
   whoever charges cannot issue invoices or the amounts do not add up. Sales charges anyway and leaves its
   document "pending": in **Sales** the sale carries "Document pending" and its document warns "Fiscal
   document pending" above the paper.
2. The hub tries again by itself, each time further apart (a few minutes in total, up to 8 times); an
   attempt that fails writes nothing and uses no number. If meanwhile the cause is fixed (for example,
   the issuer is set up, INVOICE-F21), the next attempt issues the document and the sale is no longer
   pending.
3. Once the attempts are over, or without waiting for them, whoever fixes the cause taps "Issue now" on
   that sale: its document comes out and the sale is no longer pending. Through the API or the assistant
   it is asked the same way, by the sale's number, of Sales or of Invoicing: in both cases the sale carries
   its document as soon as it is issued.
4. If that sale's notice to Invoicing was already in System › Failed events, it leaves it and the bell as
   soon as its document comes out, without resending or discarding it by hand: the hub takes it as
   delivered and issues no other document. The same with its void's or each refund's once its rectifying
   invoice comes out.
5. If it still cannot be done, "Issue now" says why and changes nothing.
In: the sale waiting for its document.
Out: that of INVOICE-F01 or INVOICE-F02, dated the day it is finally issued (the operation date is still
that of the charge); the sale carries its number from that very moment (announces
`invoice.invoice.issued`).
If it fails: voiding or refunding a sale whose document is waiting asks for it first, in the same
operation; if it still cannot, the void or the refund goes ahead and both documents stay "pending": the
hub retries them and "Issue now" issues them in order (INVOICE-F07, INVOICE-F09). Asking Invoicing for
the rectifying invoice of that void or that refund also leaves it in Sales at once. Asking again for a
document that already came out issues no other and uses no number.
Involved: SALE-F01, SALE-F29, BASE-F43

### INVOICE-F07 Void a charged sale that already has its receipt
<!-- from WORKBOOK.md sha256:f006da9259db -->
Status: done — Sales asks for it within the same void
Actor: system
Screen: none
Steps:
1. Someone voids in Sales a sale charged as a receipt, with its reason (Sales does not let you void a sale
   charged as an invoice nor one with refunds).
2. On voiding, Sales asks for the rectifying invoice of the whole receipt, within the void: R5 (rectifying
   a simplified invoice) in the year's "RECT" series, negative, with the reason of the void. If the receipt
   had already been replaced by an F3, it rectifies the F3 (R1).
3. The receipt becomes "Cancelled"; the rectifying invoice comes out with "Source" "Sale void".
In: the sale's void (`sale.sale.voided`), resolved from the sale itself.
Out: the rectifying invoice and the cancelled original (announces `invoice.invoice.issued` and
`invoice.invoice.rectified`); VeriFactu records it. The repeated notice issues no other.
If it fails: if the sale's receipt is still waiting, Sales asks for it first, in the same void; if it still
cannot, the void goes ahead and both stay "pending", in sight, until "Issue now" (INVOICE-F06).
Involved: SALE-F30

### INVOICE-F08 Rectify an invoice by hand
<!-- from WORKBOOK.md sha256:5690733b4112 -->
Status: done
Actor: manager, administrator, assistant
Screen: Rectify
Steps:
1. In **Invoices** (row) or on the detail, tap "Rectify" on an invoice that is not a rectifying invoice
   and is neither cancelled nor replaced; or ask the assistant ("rectify invoice FACT-2026-000003 because
   the price was wrong") and go on at step 4.
2. Choose the "Type of rectifying invoice" (R1 at first: error founded in law and art. 80 One, Two and Six
   LIVA; R2 insolvency proceedings; R3 bad debts; R4 others; a receipt always R5), type the "Reason" and
   tap "Issue rectifying invoice" (a second click issues no other).
3. The window says, for example, "Rectifying invoice RECT-2026-000001 issued. FACT-2026-000003 is cancelled.". On
   closing it, the original shows "Cancelled" and the list has a new "Rectifying" dated today, with the original's
   amounts and lines negated and the note "Rectifies invoice FACT-2026-000003. Reason: the price was wrong".
4. With the assistant, before issuing anything it shows you the rectifying invoice about to be born: the
   invoice it rectifies (number, date and customer), the type (R1 at first, R5 if it is a receipt), the
   reason, the next number of the year's "RECT" series (it is not reserved: it takes it when issued),
   today's date, its lines and the base, the taxes and the total, negative; if the invoice carried a withholding, also
   what is no longer withheld and what is given back, and if it already had rectifying invoices by differences, what is
   left to rectify of it.
5. In that same answer, without you having to ask again, "Run this action?" comes with the invoice's
   "Number" and the "Reason" and, in "What will happen", the rectifying invoice about to be born: the "Type of rectifying invoice" by its name, never by its code alone
   ("Rectifying invoice: other causes (R4)"; also when the assistant asks for it when rectifying), the series' "Next number"
   (not reserved either) and the "Tax base", the "Tax" and the "Total", negative, in the business's
   currency. Type "CONFIRM" and tap "Run it". That same rectifying invoice is issued, in your name, just as
   from the window: in **Invoices** the original shows "Cancelled" and there is a new "Rectifying" dated
   today.
6. If you tap "Cancel", nothing is issued: the invoice stays "Issued" and the assistant says it was not
   done.
In: the chosen invoice, the type and the reason, in the window or told to the assistant. The server sets
the date: the business day.
Out: the rectifying invoice numbered in the year's "RECT" series, with the original's issuer and
customer, its breakdown negated and its lines negated (the quantity carries the sign; the price does
not); if the original carried a withholding, the same one the other way round (a negative "Amount due" is what was
collected); the original becomes "Cancelled" (announces `invoice.invoice.issued` and
`invoice.invoice.rectified`). It moves no money nor till. If the original already had rectifying invoices
by differences (partial refunds), this one rectifies exactly what is left, with one line per tax key at
its own rate. If the original came from a quote (or is the F3 that replaced a receipt that came from one), what it
invoiced of each item is left to invoice again in it (INVOICE-F35).
If it fails: inside the window, translated. Without a reason, "Write the reason of the rectification." under the
reason, which goes as soon as one is typed and comes back if it is pressed again without one. A date that is not today's (API or assistant): "A rectifying
invoice is dated the day it is issued…" and nothing is issued. On a rectifying invoice or a cancelled
one, the window only says why. On a replaced receipt, "This receipt was already replaced by a full invoice:
rectify the full invoice.". Two rectifications of the same invoice at once: the second waits for the
first and is refused without using a number. Without permission the action does not appear. To the
assistant, on a rectifying invoice, a cancelled one or a replaced receipt, it tells you why with those
same notices and the confirmation does not come; if another rectifying invoice is issued between the
preview and your confirmation, yours is not issued: the confirmation comes again with the next number,
and it is issued with it once you confirm; if another device rectifies that invoice before
you confirm, no other is issued: "The invoice is already cancelled." comes.
Involved: SALE-F31, INVOICE-F38, INVOICE-F35

### INVOICE-F09 The rectifying invoice when refunding a whole sale
<!-- from WORKBOOK.md sha256:8865f5c99f3e -->
Status: done — Sales asks for it within the same refund
Actor: system
Screen: none
Steps:
1. Someone refunds in Sales a whole charged sale, at once.
2. On refunding, Sales asks for the rectifying invoice, within the refund: the invoice of that whole sale
   negated, in the year's "RECT" series, dated the business day, with the original's lines negated and
   the reason of the refund. R5 if the original is a receipt; R1 if it is a full invoice.
3. The original becomes "Cancelled"; the rectifying invoice appears in **Invoices** with "Source" "Sale
   refund" and "Rectifies" the original.
In: the refund from Sales (`sale.sale.refunded`), read from the refund document itself: the sale, the
amount and whether it closes the sale. The original invoice is looked up by the sale (its F3 if the
receipt was replaced), never by what the notice says.
Out: the rectifying invoice and the cancelled original (announces `invoice.invoice.issued` and
`invoice.invoice.rectified`).
If it fails: the same refund twice is a single document, a single number. If the sale's document is still
waiting, Sales asks for it first, in the same refund; if it still cannot, the refund goes ahead and both
stay "pending", in sight, until "Issue now" (INVOICE-F06).
Involved: SALE-F31

### INVOICE-F10 The rectifying invoice by differences when refunding part of a sale
<!-- from WORKBOOK.md sha256:b4ff6256bf19 -->
Status: done — Sales asks for it within the same refund
Actor: system
Screen: none
Steps:
1. Someone refunds in Sales a part of a charged sale.
2. On refunding, Sales asks for a rectifying invoice by differences for the refunded amount: negative, in
   the year's "RECT" series. If articles came back, the amount is spread **only among their tax keys**
   (returning the shampoo at 21% does not touch the menu at 10%); if only money came back, among all the
   keys in proportion. It carries **one line per key**, at its own rate, with what came back of that key
   ("2 × Champú, 1 × Cera"; what is sold by weight, with its unit: "0.25 kg × Gambas") or, without articles, the
   reason. The A4 and the PDF write each quantity in the language they are read in ("0,25 kg" in Spanish), also
   on those already issued. The original stays "Paid" or "Issued".
3. Each following refund issues its own on what is left; the one that closes the sale takes exactly what
   is left, and then the original becomes "Cancelled".
4. With the sale refunded whole, the original and its rectifying invoices add up to zero to the cent,
   rate by rate.
In: the refund from Sales (`sale.sale.refunded`), as in INVOICE-F09.
Out: one rectifying invoice per refund document; the original is cancelled only when it is left at zero. Sales
takes what each rectifying invoice took off from its tax and base figures (SALE-F28).
If it fails: the same refund twice is a single document, and never more than what is left of the
original is rectified.
Involved: SALE-F31, SALE-F28

### INVOICE-F11 Number each document in its series and its year
<!-- from WORKBOOK.md sha256:af857f4493d3 -->
Status: done
Actor: system
Screen: none
Steps:
1. Every time a document is issued (receipt, invoice, replacing or rectifying invoice), Invoicing takes the
   series of its code and of the year of its date (the business day or, in a manual invoice, the one chosen); if it
   does not exist, it creates it at that moment with the counter at 0, inheriting name, prefix and format from the
   previous year's one with that code, or from the series' first year's if the date is before it (or, the first time,
   with the code as prefix). If the previous year's one was the default one, so is the new year's, unless the business
   has already marked another.
2. It raises that series' counter by one and writes the number with the series' format (without format,
   `TICKET-2026-000001`) in the same operation that saves the document. A series without a prefix of its own numbers
   with its code: a number never starts with the hyphen ("-2026-000001").
3. On 1 January, at the business's time, the next document opens the new year's series and goes back to
   1 (or to the "Next number" set for it).
In: the series code that applies (TICKET for receipts, FACT for full and replacing invoices, RECT for
rectifying invoices; in the manual entry, the chosen series) and the document's date.
Out: the document's number. The number goes into VeriFactu's chained fingerprint.
If it fails: if the issue is refused or fails, nothing is saved and the counter does not go up: no gap is
left. Two charges at once in the same series wait for each other and get consecutive numbers; two
documents of the same series cannot carry the same number ("The number {number} already exists in series
{code}…": it happens if a series of another year uses a format without the year). If the series to open would
give another one's numbers that year (OBRAS numbers with "O" and EVENTOS already uses "O" in the new year), it is
not opened and nothing is issued, and it says which one gives them, as when creating it (INVOICE-F12): "The EVENTOS
series already numbers like this (O-2027-000001): choose another prefix or another format.". Create that year's
series with another prefix and issue again. What shows the next number before issuing says the same.
Involved: INVOICE-F12, INVOICE-F35

### INVOICE-F12 Create a numbering series
<!-- from WORKBOOK.md sha256:f440bf6da416 -->
Status: done
Actor: manager, administrator
Screen: Series
Steps:
1. In **Invoicing → Series**, tap **+**: "New numbering series" opens.
2. Type "Code" (capitals, digits, hyphen or underscore), "Name", "Invoice type" (from F1 to R5), "Year"
   (at first, the business's), "Prefix" (empty = the code), if you want "Number format" and "Next
   number" (1 at first; another to continue the numbering of another system). Choose "Active" and
   "Default series". The format is chosen from a list that says the number it would give with the prefix
   and the year: "FACT-2026-000001", the one at first, "FACT-2026-0001", "FACT/2026/0001" or
   "FACT20260001". All of them carry the year and the prefix, so that numbers are not repeated between
   years or between series. "Other format" opens a field where it is written with the placeholders shown
   under it.
3. Tap "Create series". The window closes and the series appears with "Current no." one less than the
   next number and, in "Format", the first number it gives: the one the list said or, with "Other format", its own,
   never its placeholders. Asked of the assistant, its card says the "Number format" the same way: "ZEV-2026-0001".
In: what the person types.
Out: the series; if it was marked default, the one that was default that year stops being so. For sales
and refunds to use it, the code has to be TICKET, FACT or RECT; with another code, it is for the manual
entry (if its type is F1 or F2).
If it fails: an empty code or one with another shape, a format without the year or without a sequence
placeholder, with a line break, or a prefix or format with accents, with symbols such as º or ª or with the signs
" ' < > = (the prefix "L'ALZ"), show under their field (the number travels to VeriFactu, which only takes letters
without accents, digits and plain signs, and none of those five);
a code of another shape, such as one with a question mark, says what it takes, "Use only letters without accents,
digits, hyphens (-) and
underscores (_), starting with a letter or a digit.", to the assistant too, which shows no card; numbers that with
the widest sequence would go over 60 characters, "The numbers of this series would not fit in 60 characters…"
under the prefix or the format; numbers another series already gives that year (the same prefix with the same
format, even if the sequence has other digits), "The TIENDA series already numbers like this (F-2026-000001): choose
another prefix or another format." under the prefix or the format, also when that series has not been born that year
yet (TICKET, FACT and RECT are born with their code as prefix; another, with its previous year's or, in a year before
it was created, with its first year's); a code that already
exists that year, "There is already a series with
that code that year.". Each refused field, the invoice type too, is marked red with its message under it
and "Check the highlighted details." shows on top; a field's message and mark go as soon as that field is
corrected (that of a repeated code or numbers, also when the code, the year, the prefix or the format changes), the notice on top as soon as anything is changed, and they come back if the next try is
refused too.
Involved: INVOICE-F11, INVOICE-F23, INVOICE-F32

### INVOICE-F13 Change a series
<!-- from WORKBOOK.md sha256:01ceccb5c67f -->
Status: done
Actor: manager, administrator
Screen: Series
Steps:
1. In **Series**, tap "Edit" on the row (or the whole row): "Edit series FACT" opens. That window has its own
   address: with **Copy link** it is sent to another person who keeps the series, who opens it as it is, and Back
   closes it.
2. Change "Name", "Active", "Default series" and, while the series has issued nothing, "Prefix" (left
   empty, it is the code again), "Number format" and "Next number". "Code", "Invoice type" and "Year" are locked, and "The code, the type and the year do not change once the series is
   created." says so under the type. A format of the list comes
   chosen; any other comes in "Other format", written in its field. "Name" says the same as the list: a
   series created by itself reads in the language of whoever looks at it ("Facturas" in Spanish, "Invoices" in
   English) and, left untouched, saving does not change it. Asked of the assistant, its card says the new format by the
   first number it gives.
3. Look at "Next number": it is exactly the number the next document will carry with what is written in the window,
   computed by the server without using it up. It changes as soon as the prefix, the format or the next number
   change, before saving; with something the series would refuse, it says "—".
4. Tap "Save"; the window closes and the table updates.
In: the chosen series and the changes.
Out: the changed series; the numbers already issued do not change. The default one is still it in the following years,
until another one is marked or it is unmarked. An inactive series is no longer
offered (and is refused) in the manual entry; sales keep numbering in TICKET, FACT and RECT.
If it fails: with the series already used, prefix, format and next number are locked and "This series has
already issued invoices, so its prefix, its format and its next number can no longer change: the number
is part of the VeriFactu chain. Create a new series if you need others." says so. A prefix or a format with which
the series would give another one's numbers is refused under its field, as when it is created. Two
series that already shared numbers from before keep issuing and can change everything else. The link of a series that
no longer exists says "This numbering series does not exist." and leaves the list; to whoever does not keep the
series, its address says "No access".
Involved: INVOICE-F23

### INVOICE-F14 Know whether the year's numbering is ready
<!-- from WORKBOOK.md sha256:f27537415745 -->
Status: done
Actor: owner, manager, administrator, assistant
Screen: Home, Series
Steps:
1. On Home, while the business has no series, "Finish setting up your business" shows the step "Your
   invoice numbering" with the pill "Recommended": "Before you issue your first receipt or invoice, check the
   prefix your invoice numbers will carry. If you are coming from another system, continue its numbering
   instead of starting again at 1.". Only whoever keeps the series sees it.
2. "Set up" opens **Invoicing → Series**. If you want another prefix, another format or to continue the
   numbering of another system, create the year's series there; if not, there is nothing to
   do: the series are created by themselves with the first document.
3. As soon as the business has its first series, created by hand or born with the first document, the step
   becomes "Done" without reloading, and stays done in the following years (a new year's series inherits
   the previous one's).
4. The assistant or the API also ask whether the year's numbering is ready: the answer says the
   business's year and how many ordinary series (F1, F2, F3), rectifying series (R1–R5) and default series
   it has that year, how many it has in total, and whether that year already has at least one ordinary and
   one rectifying. With no series nothing is missing: the assistant answers what **Series** says, that they
   are created on their own with the first sale and that one only has to be created to change the prefix or
   the format, or to continue another system's numbering.
In: the business's series.
Out: nothing; it only reads (neither Home nor the question creates any series).
If it fails: nothing to fail; a newly created business has the step pending (recommended) and, when asked,
the assistant says there are no series yet and that they will be created on their own with the first sale.
Involved: INVOICE-F23

### INVOICE-F15 Check that the numbering has no gaps
<!-- from WORKBOOK.md sha256:6b9d08af9773 -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: none (assistant or API)
Steps:
1. Ask the assistant whether the numbering has gaps, or for the number book of a series.
2. Without gaps, the answer is that none is missing; with gaps, it says the series, the year, the last
   number that is there and how many are missing in a row.
3. The book says which number was given to which document and when.
In: the issued documents.
Out: nothing; it only reads.
If it fails: the book is the invoice itself (the number is assigned in the same transaction that saves
it, so a number without a document cannot exist). The gap you see is that of a "Next number" that skipped
numbers, or one that was never used; before the first number of a series it does not count as a gap.
Involved: none

### INVOICE-F16 Find an invoice
<!-- from WORKBOOK.md sha256:6380d05d4d61 -->
Status: done
Actor: employee (their invoices), manager and administrator (everyone's)
Screen: Invoices
Steps:
1. Open **Invoicing → Invoices**.
2. Type in "Search invoices…" a number, a customer's name or a tax ID; or filter (status, type, series,
   source, date, total); or tap a column to sort. The status "Still to collect" keeps the issued ones that are left to
   collect: not the rectifying invoices, nor a receipt replaced by its full invoice (what is owed is the invoice), nor
   what erplora.com already collected. The status "Overdue" keeps the ones still to collect whose due date has passed,
   on the business's day. Sorting by "Status" keeps the overdue ones together.
3. The table shows the matching ones, 50 at a time; the latest issued, on top. An employee only sees theirs:
   the ones they issued and the ones of their sales (the ones they charged and the ones attributed to their
   Staff record), and what follows one of them: the full invoice that replaced a receipt of theirs and the
   rectifying invoice of any of them, even when the manager issues it. The manager, the owner and the
   administrator see everyone's.
4. Above the table, three figures say what the list adds up to with its search and its filters, but its status:
   "Invoiced", the total with VAT of its documents (rectifying invoices take off, and the full invoice that replaces
   a receipt of the same list is not added again); "Still to collect", what is left to collect of them, without what
   the customer withholds; and "Overdue", the part of it whose due date has passed. Each figure says how many
   invoices they are, the same ones its status leaves in the list. Tapping "Still to collect" leaves the ones still to
   collect in the list, and "Overdue", the overdue ones; "Invoiced", or tapping the marked figure again, shows them all.
   The figure of what the list shows is marked. On a phone each figure goes on a row of its own, with the whole amount.
   Whoever does not see the business's totals (an employee) adds up only theirs.
5. Tap "View", or the row, to open it. **Download** saves the list in Excel, PDF or CSV: in all three, the
   "Total" column adds up to what "Invoiced" says, unless you filter by status, which that figure leaves aside. In the
   PDF and the CSV, the "Status" column says what the table says: an overdue invoice is "Overdue" there too.
In: the hub's invoices the person sees.
Out: nothing; it only reads. The figures move by themselves when an invoice is issued, paid or rectified.
If it fails: without results, "No results"; with an error, the message and "Retry"; if the figures cannot be read,
each says so with "Retry", and the list stays. The total is read as in
any amount field of the Hub and as in the other lists ("1.000,50", "1,000.50", "2 500" and
"12,50 €" filter); one it cannot read says so under its field in the words of the amount field ("This is not
an amount. Type a figure, for example 12.50.", "This amount cannot be negative." or, with "1.000" in euros,
"This amount can be read in two ways…"), and an end date before the start date, "The end date cannot be
before the start date."; neither of the two filters.
Involved: INVOICE-F03, INVOICE-F19, INVOICE-F24, INVOICE-F45

### INVOICE-F17 View an invoice
<!-- from WORKBOOK.md sha256:d83d573f9e8a -->
Status: done
Actor: employee (their invoices), manager and administrator (everyone's)
Screen: Invoice detail
Steps:
1. In **Invoices**, open the invoice. The one you just issued by hand on its sheet opens by itself once issued.
2. Read its A4, the same one its PDF carries, with the logo and the colour of its template today: the issuer, the date
   and, the ones it has, the due date, the payment method and the IBAN, whom it is billed to (from outside Spain, with
   the name of their country, not its code) and for whose attention, the rows in the order of its sheet (with their
   price without VAT and before discounts and, if any has one, the discount without VAT; that of a product sold by
   weight, with the quantity in its unit and the price of that unit: "0.25 kg" at "€29.08 / kg"), the breakdown and
   the totals (and, if it carries a withholding, what is withheld and what is collected), and with VeriFactu, on top,
   the QR of its record.
3. With **VeriFactu**, read above it the "VeriFactu receipt": the status of the record at the AEAT, its "CSV" once the
   AEAT has answered and "Check at the tax agency ↗", which opens the AEAT's page of that record (in the installed app,
   in the device's browser).
4. "Quote", "Rectifies", "Replaces", "Replaced by" and the rectifying invoices open the linked document. If you may not
   open it (the quote, for the accountancy firm), you read its number without a link.
5. **Copy link**, in the bar, copies the address of the page to send it to another person, who opens it as it is if
   they may see that invoice.
6. Back goes back to the list.
In: the invoice and its A4 and, with VeriFactu, its record.
Out: nothing; it only reads. The detail updates by itself if meanwhile it is paid, rectified or the AEAT
answers, and the A4 loads again by itself if its record arrives after it was opened.
If it fails: "Invoice not found" or the reason of the failure; if the A4 does not arrive, "The document could not be
loaded", with "Retry". Without VeriFactu, without a record yet or without permission to see it, the detail shows
without the receipt. If the record of an invoice that has one cannot be read, its A4 is not shown: "Its VeriFactu
record could not be read, and an invoice is never shown or printed without its QR.". In the installed app, if it cannot
open the AEAT's page, "Could not open that page. Try again.". An invoice the person does not see (someone else's, for an
employee) does not open, not even by its number: "Invoice not found", as one that does not exist. What rectifies
or replaces one of theirs is theirs, so its links open.
Involved: INVOICE-F03, INVOICE-F18, INVOICE-F25, VERIFACTU-F19, INVOICE-F38

### INVOICE-F18 Print or save an invoice as PDF
<!-- from WORKBOOK.md sha256:f3b70a61d804 -->
Status: done
Actor: employee (their invoices), manager and administrator (everyone's)
Screen: Invoice detail
Steps:
1. On the detail, tap "Print / PDF".
2. With **Printing** and an active system printer with the Receipt function, the A4 invoice goes to that
   printer, with the VeriFactu QR if it has its record, and, for example, "Sent to Office." reads. If no device prints
   that printer now, the notice says the invoice waits in its queue until the one next to it is on and set up in
   Printing → Devices: "In Office's queue, but no device is printing now: …", never "Sent to …".
3. If not (without Printing turned on, without a system printer, or if its VeriFactu record could not be
   read for that printer), the device prints the A4 of the detail, the one the server makes, the same as its PDF: the
   device's print dialog opens (the browser's or, in the installed app, its print screen: the system's dialog, with the
   printer or "Save as PDF", and the job named, for example, "Invoice FACT-2026-000003") with that A4 alone, with its
   margins, without anything of the screen around it: with VeriFactu, on top the record's QR with "QR tributario:" and
   "VERI*FACTU", fixed in Spanish by the AEAT; the logo and the colour of its template or, without templates, the
   business's logo and the usual colour; the issuer, with its EU VAT number if it is registered in the ROI, the date
   and, the ones it has, the due date, the payment method and the IBAN, whom it is billed to and for whose attention,
   the rows in the order of its sheet (the items, the sections with their subtotal and the notes), the free blocks
   before the table or after the totals, the breakdown per rate, the totals, if it carries a withholding what is
   withheld and what is collected, and the note of what it rectifies. A row is never split across two pages and a
   section's subtotal never starts a page alone. "Print / PDF" waits until the A4 has arrived: with VeriFactu, the A4
   waits for its record and never goes out without its QR.
4. In the language of whoever prints; on the device, as its A4 and its PDF, the one ERPlora's account issued comes out
   in its payer's. A document of a sale comes out as "Copy" (the original was the paper of the charge); one issued from
   Invoicing, as the original.
5. On the system printer, in the device's dialog and in the PDF, the VeriFactu QR measures 30 to 40 mm a side
   without counting its white margin, as the AEAT asks (Orden HAC/1177/2024, art. 21.1).
In: the invoice and its lines.
Out: the paper; the invoice does not change. Each tap, one paper.
If it fails: "Could not print the invoice". If the VeriFactu record of an invoice that has one cannot be read, the
detail has no A4 to print and says so (it is not printed without its QR). If the installed app does not open its print screen, the notice
says why after a colon ("…: this version of the ERPlora app cannot print; update it", "…: the device's print
service did not open"…). Someone else's, for an employee, is neither printed nor downloaded: the API and the
assistant say "Invoice not found.". Asked of the assistant, it is only done if a system printer takes it; if not,
its receipt says "Not done, it failed: Print in Invoicing." with the reason, "No system printer takes this invoice:
open it to print it or save it as PDF." or, if its record cannot be read, "Its VeriFactu record could not be read,
and an invoice never prints without its QR.". If the printer takes it but no device that is on prints its queue, the
assistant says it waits in that printer's queue and will come out when a device set up to print it does, never that it
has printed it.
Involved: PRINTING-F08, VERIFACTU-F19, BASE-F97, BASE-F109 (the fiscal archive of a deleted business keeps this A4 as a PDF), INVOICE-F03, INVOICE-F21, INVOICE-F25, INVOICE-F27, INVOICE-F38, INVOICE-F39, PRINTING-F24, BASE-F134

### INVOICE-F19 Mark an invoice as paid
<!-- from WORKBOOK.md sha256:961fac076f44 -->
Status: done
Actor: employee (their invoices), manager and administrator (everyone's), assistant
Screen: Invoices, Invoice detail
Steps:
1. In **Invoices** (row) or on the detail, tap "Mark as paid" on an "Issued" or "Overdue" invoice; or ask the assistant
   ("mark invoice FACT-2026-000001 as paid", "Carpintería Lema has paid their invoice") and go on at step 4.
2. Confirm in "Mark FACT-2026-000001 as paid?" ("The payment is recorded with the current date and time.") with
   "Mark as paid", or go back with "Cancel".
3. The invoice becomes "Paid" and the detail shows "Paid on" with the business's date and time, in its time zone.
4. With the assistant, "Run this action?" comes with the invoice by its number; tap "Run it" and it becomes
   "Paid" as from the screen, or "Cancel" and nothing changes.
In: the chosen invoice.
Out: the status "Paid" and the payment date (announces `invoice.invoice.paid`). No amount changes and the
till is not touched. With a withholding, the invoice counts as paid with what "Amount due" says: the customer pays what
they withheld to the tax agency.
If it fails: if meanwhile someone paid it or rectified it, "This invoice cannot be marked as paid: only an
issued invoice that is not paid yet can be. Nothing was changed.". Someone else's, for an employee, "Invoice not
found.", without changing anything. The invoices born from a sale are
already born paid and a rectifying invoice is not paid: they do not offer the action.
Involved: INVOICE-F23

### INVOICE-F20 Give other apps the invoice of a sale
<!-- from WORKBOOK.md sha256:b0a7e73cec22 -->
Status: done
Actor: system
Screen: none
Steps:
1. Another app asks which invoice was born from a sale.
2. Invoicing answers with the sale's current document (its F3 if the receipt was replaced): number, type,
   series, date, issuer, customer, total and status.
In: the sale (its id or its number).
Out: the invoice's data; it only reads.
If it fails: if the invoice does not exist yet, it answers that there is none. With a person's session, it only
answers about a sale they see: someone else's, for an employee, "That sale does not exist.".
Involved: SALE-F29

### INVOICE-F21 Set up the issuer
<!-- from WORKBOOK.md sha256:e6c908cb703b -->
Status: done
Actor: owner, administrator
Screen: Home, Invoices, Series, Issuer
Steps:
1. While there is no issuer, Home shows in "Finish setting up your business" the step "Your business
   details" with the pill "Needed to invoice": "Legal name, tax ID and address: without them you cannot
   issue an invoice.". Everyone sees it; "Set up" only whoever can change the issuer, and to the others it
   says "An administrator has to set this up.".
2. Tap "Set up" on that step, open **Invoicing → Issuer**, or tap "Set up your business details" on the bell's
   notice "You cannot issue invoices yet", which shows on any screen while there is no issuer (to whoever cannot
   change the issuer, the notice says "An administrator has to set this up.", with no button).
3. Type "Legal name", "Tax ID", "Address", "Postal code", "City", "Province" and choose the "Country"
   (Spain at first). If the business is registered in the Register of Intra-Community Operators, turn on
   "Registered in the ROI (intra-EU operations)"; the tax ID is still typed without the prefix.
4. Tap "Save", which turns on when something changes: "Issuer saved." comes above it, the notice disappears from
   the bell and the Home step becomes "Done", without reloading and on the other devices too. What is changed while
   it saves stays as typed, unsaved until the next "Save".
5. It can also be asked of the assistant ("put our company details on the invoices: Bar Lema SL, B12345674,
   Calle Mayor 10, 28013 Madrid"). Before saving, its card shows each detail by the name of its field and the
   country by its name in the language of whoever asks, as the Issuer picker does ("Country: Spain", "País:
   España"), never its code. Typing "CONFIRM" saves it just as "Save" does.
In: what the person types.
Out: the issuer, which is copied into every document issued from now on (those already issued do not
change); announces `invoice.issuer.updated`. With "Registered in the ROI" on, the invoice on screen, its A4 (PDF),
the receipt and the bill print the tax ID with the issuer's country prefix ("Tax ID: ESB12345674"), domestic sales
too, and the sheets of a quote and of a new invoice show it the same way in the issuer; off, the tax ID as it is. A
document already issued is reprinted as it came out. VeriFactu's record and the QR always keep the tax ID without the
prefix.
If it fails: without legal name, tax ID or address, "This field is required." under its field; a Spanish tax ID
that is not valid, "That tax ID is not valid.". The page goes to the first marked field, however far it is from
"Save". A field's reason goes as soon as that field is corrected and comes
back if the next try is refused too; a refusal that names no field shows above "Save" and goes with the first
change.
Involved: INVOICE-F18, SALE-F21, SALE-F29, BASE-F97

### INVOICE-F23 Issue ERPlora's invoices (platform hub)
<!-- from WORKBOOK.md sha256:9b7a0edd91eb -->
Status: done
Actor: system (the ERPlora account)
Screen: none (the account issues it; it shows in Invoices)
Steps:
1. Before charging real money, the account asks the platform hub whether it is ready: it is with its issuer
   and VeriFactu and, in production, only while real filing with the AEAT is open on the server
   (VERIFACTU-F08). Otherwise it answers "not ready" with the reason and the account does not charge. In pre
   nothing changes: it files in testing and charges with test keys.
2. A customer pays their subscription; the ERPlora account numbers its invoice (`ERP-2026-00123`, credit
   notes in `ERPR`) and sends it, signed, to ERPlora's platform hub.
3. Invoicing issues it as it arrives, with the account's number and date (no series of the hub counts for
   it), with ERPlora as issuer and that day's payer as recipient, and VeriFactu seals its record in the
   same operation. It answers "issued" with its QR. A discounted line (a promotion code) carries the plan's
   price and the discount apart; a free month is an invoice of 0 €, which is issued, filed and printed like
   any other.
4. The account then asks how it is going: "issued" while the record goes to the AEAT, and "accepted",
   "accepted with errors" or "rejected" when it answers (with its code and its message).
5. The PDF is the same A4 as in INVOICE-F18 in the payer's language, with the VeriFactu QR ("QR
   tributario:", "VERI*FACTU") from the moment it is issued, the same one it answers with "issued": the AEAT counts
   the invoice as issued once its record exists and the QR is on it, without waiting for its answer. The mail with
   the PDF that the account sends the payer as soon as it hears "issued" already carries it. Without a record yet
   ("issuing") there is no QR. The price and the date Stripe writes inside a line's text come out as the document's
   language writes them ("1 × ERPlora Hub - Starter (a 29,99 €/mes)", "Tiempo restante en ERPlora Hub - Starter
   después del 4 de diciembre de 2026" in Spanish), although the line keeps, and its VeriFactu record declares, the
   text as it arrived ("(a €29.99/mes)", "después del 04 Dec 2026").
6. In ERPlora's own business `ERP` and `ERPR` belong to the account alone: nobody numbers in them by hand, nor creates
   or changes them (INVOICE-F12, INVOICE-F13), and they are not offered when making an invoice (INVOICE-F03), in
   **Series** or when asking about the numbering (INVOICE-F14). Sales and invoices made by hand go in the business's
   own series ("TICKET", "FACT", "RECT" or the ones it creates), in the same VeriFactu chain. An invoice of the account
   is corrected in the account, with its credit note: "Rectify" (INVOICE-F08) and "Full invoice" (INVOICE-F05) are not
   offered here.
7. In **Invoices** (INVOICE-F16) an invoice of the account shows as what it is: "Source" "erplora.com" and "Paid",
   because the account only sends it once the customer has paid; credited in full, "Cancelled". Its credit note also
   says "erplora.com" and, like every rectifying invoice, "Issued". Its detail (INVOICE-F17) says the same status. None
   of them offers "Mark as paid" (INVOICE-F19). The list filters and sorts by that same status, and the "Source" filter does not take
   them for handmade ones: they are found by their series.
8. Who enters that business and how is HUBS-F39 (erplora.com); that it has no plan and buys nothing, BASE-F11 and
   BASE-F40.
In: the account's invoice: its number, its date, its amounts, how it is taxed, the payer, its lines
(each with its discount) and, in a credit note, the invoice it corrects.
Out: the invoice, with the account's reference (announces `invoice.invoice.issued`; a credit note, also
`invoice.invoice.rectified`), and its VeriFactu record.
If it fails: the same invoice again (or two deliveries at once) answers what there already is, without
writing anything; a credit note of an invoice that did not arrive is refused; above €400 without the
payer's tax ID it is refused; an invoice that does not follow the contract is refused with its reason; a
VeriFactu refusal undoes the whole invoice; in production with real filing with the AEAT closed, "not ready":
"Real filing with the AEAT is closed on this server: ERPlora's invoices would not reach it.", and the account
does not charge. Through the window, the API, the assistant or an automation, choosing, creating or changing one of
those two series, or giving another one a prefix or a format that would print its numbers (`ERP-2026-00123`),
"erplora.com numbers the ERP and ERPR series: use another series."; rectifying or replacing an invoice of the account,
"erplora.com issued this invoice and corrects it, in its ERPR series: it cannot be corrected by hand here."; marking an
invoice of the account or its credit note as paid, the refusal of INVOICE-F19. Nothing is written and no number is used.
Involved: VERIFACTU-F13, INVOICE-F03, INVOICE-F05, INVOICE-F08, INVOICE-F12, INVOICE-F13, INVOICE-F14, INVOICE-F16,
INVOICE-F17, INVOICE-F19, HUBS-F39 (erplora.com), BASE-F11, BASE-F40

### INVOICE-F24 Download the issued invoices in Excel
<!-- from WORKBOOK.md sha256:590f5fd6b75c -->
Status: done
Actor: owner, administrator, manager, accountancy firm, assistant
Screen: Invoices
Steps:
1. In **Invoicing → Invoices**, filter the list by what you want: usually the date, between the first and the last day
   of the month or the quarter; also by status, type, series, source, total or a search.
2. Tap **Download** on the table's toolbar and choose **Excel** (the PDF and the CSV carry the table's columns, as those
   of every list).
3. An Excel file is downloaded, for example "invoices-2026-10.xlsx", with the invoices the list keeps (all of them, not
   only those of the page), from the oldest to the newest. One row per invoice and tax rate: "Number", "Date",
   "Customer", "Tax ID", "Taxable base", "Rate %", "Tax" and "Total". An invoice with three rates has three rows, each
   with its part; in the "Total" column, the rows of an invoice add up to its total, and the whole column adds up to the
   list's "Invoiced" figure (with a status chosen, to that of what was downloaded). If any has an equivalence surcharge, "Surcharge rate %" and "Surcharge" come too; if any
   carries an IRPF withholding, "Withholding %", "Withholding" (negative, shared out by the base among the rows of the
   invoice) and "Amount due", which on the others is their total. The currency is the business's and the figures are
   numbers.
4. A rectifying invoice comes with its amount in negative and the invoice it corrects with its own, as the list counts
   them. The full invoice that replaces a receipt of the same file comes in a single row without amounts, with the
   receipt's number in the "Replaces" column: the sale is added once, on the receipt. If the list leaves the receipt out,
   the invoice carries its amounts, as in "Invoiced". The column only comes when there is one. The CSV, the PDF and the
   Excel of whoever only sees their own invoices do the same: the invoice comes without an amount and with its receipt's
   number in "Replaces", after the table's columns, and their "Total" column adds up to "Invoiced" too.
5. The same can be asked of the assistant ("download the invoices of October in Excel for my accountant"): the file
   stays under its answer, with "Download" and its name.
In: the invoices the person sees and the list filters.
Out: the file; nothing changes. With no invoice, the file comes out with only the headers.
If it fails: for whoever does not see everyone's invoices, the Excel of **Download** is that of every list, with the
table's columns, and the API of this file answers that they have no permission; if the business is busy or
another failure prevents it, a notice says so and it can be
tapped again.
Involved: INVOICE-F16, INVOICE-F45, BASE-F112, BASE-F138

### INVOICE-F25 Download an invoice in PDF
<!-- from WORKBOOK.md sha256:c14854a0a911 -->
Status: done
Actor: employee (their invoices), manager, administrator, owner and accountancy firm (everyone's), assistant
Screen: Invoice detail
Steps:
1. In **Invoices**, open the invoice and tap "Download PDF".
2. A file called as the invoice is downloaded, for example "FACT-2026-000003.pdf"; if the number has a slash or another
   sign a file does not take, a dash goes in its place. In the installed app it stays in Downloads and a notice says
   where.
3. It is the A4 the detail shows and "Print / PDF" prints, with its logo and its colour, and it says the same: issuer,
   date and, the ones it has, "Due date", "Payment method" and "IBAN", "Bill to" with "Attention of" and, for a
   customer from outside Spain, the name of their country in the language of the document, the rows in the order of
   its sheet (the items with their discounts, the sections with their subtotal and the notes), the free blocks before
   the table or after the totals, the breakdown per rate with its surcharge, the totals, the withholding and "Amount
   due" if it carries one, what it rectifies and the notes. With VeriFactu, on top goes the record's QR, with "QR
   tributario:" and "VERI*FACTU", which can be scanned. The text can be selected and searched. A long invoice goes on
   in more pages, with the header of the lines on each one and the totals at the end; a row is never split across two
   pages and a section's subtotal goes with its last item, never alone at the top of a page.
4. It comes out in the language of whoever downloads it, as its A4 on the detail; the one the ERPlora account issued, in
   its payer's. A document of a sale comes out as "Copy", as on the detail and when it is printed.
5. The same can be asked of the assistant ("download FACT-2026-000003 as a PDF"): the file stays under its answer, with
   "Download" and its name.
In: the invoice, its lines and, with VeriFactu, the QR of its record.
Out: the file; the invoice does not change and the file is not kept in the Hub. While it is made, the button spins
and is called "Preparing…".
If it fails: a notice says "The PDF could not be downloaded" and why, and it can be tapped again. If the VeriFactu record
of an invoice that has one cannot be read, "Its VeriFactu record could not be read, and an invoice never prints without
its QR."; if the server cannot make it, "The PDF cannot be made right now. Try again later.". Someone else's, for an
employee, is not downloaded, through the API or with the assistant either: "Invoice not found.".
Involved: INVOICE-F17, INVOICE-F18, INVOICE-F23, INVOICE-F27, VERIFACTU-F19, BASE-F112, INVOICE-F38, INVOICE-F39,
INVOICE-F43

### INVOICE-F26 Send an invoice by email
<!-- from WORKBOOK.md sha256:f50aca08d8dd -->
Status: done
Actor: employee (their invoices), manager, administrator and owner (everyone's), assistant
Screen: Invoice detail
Steps:
1. In **Invoices**, open the invoice and tap "Send by email".
2. In **Send to**, choose a person of the business: the window offers those with an email, whoever sends first, and
   proposes whoever sends (whoever does not see the team's contact details only sees themselves). That person gets it and
   forwards it to the customer: from ERPlora's address the invoice never goes to an address typed by hand, so that nobody
   can send email on ERPlora's behalf to strangers. If whoever sends has access to some account of the Email inbox, the
   window first offers **Send from**: "ERPlora, on the business's behalf", as until now, or one of their accounts; with an
   account, the window proposes the email on the customer's card (what you write is for this email and does not change
   the card), the invoice goes out from it as a new email of the inbox and the customer's reply lands in its conversation.
3. Tap "Send". The window closes and the detail says "Sending to …" until it leaves; then it says "Sent to …" with the day
   and the time, with nothing else to do.
4. Whoever gets it (the person chosen or, from an account of the business, the customer) receives an email in the
   business's language (the invoice's, if it keeps one) with the number, the date, the due date, the payment method and
   the IBAN if it carries them, and the total, or the "Amount due" if it carries a withholding, and with the invoice
   attached as a PDF: the same file as "Download PDF", with the QR of its VeriFactu record.
5. ERPlora sends it (noreply@erplora.com) on the business's behalf, unless an account is chosen. If it is answered, the
   reply reaches the email of the owner's account.
6. It can be sent again as many times as needed, to the same person or to another: the detail keeps each one, the last on
   top, and the PDF it carried, which its button "Download the sent PDF" downloads as it went out.
7. The same can be asked of the assistant ("email me FACT-2026-000003"), which sends it to whoever asks or to the person of
   the business they name and, before sending it, shows which address it goes to and asks for a confirmation.
In: the invoice and whom it goes to: from ERPlora's address, a person of the business (without one, whoever sends); from
an account of the business, an address (without one, the one on the customer's card).
Out: an email and its line on the detail. The invoice, its VeriFactu record and its status do not change. If the same
request is sent again after a network failure, the customer does not get it twice.
If it fails: a badly written address is said under its field and nothing is sent. From ERPlora's address, an address that
is nobody's of the business is not either: "From ERPlora's address the email only goes to someone of the business, who
forwards it.", under its field; if nobody of the business has an email, the window says so ("Nobody of the business has
an email to send it to.") and does not let it be sent. If the email cannot leave, the detail does not say it was sent: it
says "Not sent to …" and, on top, "The invoice was not sent by email" with the reason: "The email could not be sent right
now. Try again in a few minutes.", "That address does not accept the email. Check it and send it again.", "That address
is no longer anyone's of the business. Choose another person and send it again." (they left the business before it went
out), that its PDF cannot be made or its VeriFactu record read, or that it could not be confirmed. It is sent
again with the same button; it is never repeated on its own. If the customer's mailbox returns it later, nothing is known
here. If the owner's account has no email, it is not sent and it says so; a demo sends no emails. A business sends at
most 50 emails an hour, because every business shares ERPlora's sending mailbox; the next one is not sent and says "This
business has sent all the emails it can send in an hour. Try again later.". Someone else's, for an employee, is not
sent: "Invoice not found.". The accountancy firm sees the emails and sends none. An account of the inbox that has stopped
accepting its password does not send: "The address it was to be sent from no longer accepts its password. Correct it in
the email inbox's Settings and send it again."; nor does a Microsoft account, which has no password in the
Hub, that has lost its permission: "The address it was to be sent from lost its permission at Microsoft. Sign in with
Microsoft again in the email inbox's Settings and send it again."; an address it can no longer be sent from shows under
its field: "You cannot send from that address.". What goes out from one of the business's accounts does not count in the 50
an hour nor needs the owner's email.
Involved: INVOICE-F17, INVOICE-F25, INVOICE-F27, CUSTOMER-F16, VERIFACTU-F19, INVOICE-F38, INVOICE-F39,
EMAIL_INBOX-F20, INVOICE-F43

### INVOICE-F27 Set the business's payment details
<!-- from WORKBOOK.md sha256:e1a2cb287ebb -->
Status: done
Actor: owner, administrator, assistant
Screen: Issuer, Invoice sheet
Steps:
1. Open **Invoicing → Issuer** and scroll down to "Payment details".
2. Type the "Payment method", a short text the customer reads ("Bank transfer", "Bizum to 600 000 000"), and the "IBAN"
   of the account you are paid into. Both are optional: you can set one, both or neither.
3. Tap its "Save": "Payment details saved." shows. The IBAN is kept without spaces and in capitals, and shown in groups
   of four, also on the invoice ("ES91 2100 0418 4502 0005 1332").
4. From now on, the sheet of every new invoice comes with them in its "Payment method" and its "IBAN", and in each one they
   can be changed or emptied. The invoices already issued do not change.
5. It can also be asked of the assistant ("our invoices are paid by bank transfer to ES91 2100 0418 4502 0005 1332"): its
   card shows what it is going to save and, on confirming, it is saved as with "Save". An empty one removes the detail;
   what is not said stays as it was.
In: what the person types.
Out: the business's payment details, which every invoice made by hand copies from now on; announces
`invoice.issuer.updated`, and the screen updates by itself, also on the other devices. The full invoice that replaces a
receipt carries the receipt's (INVOICE-F05). The invoices of a POS sale, which are already paid, the receipts of the charge
and the invoices erplora.com issues do not carry them. They are not declared in VeriFactu.
If it fails: an IBAN that is not valid (a country that does not exist, a length that is not its country's or check
digits that do not add up) shows under its field, "That IBAN is not valid.", and nothing is saved; the reason goes as
soon as that field is changed. Whoever cannot set up the issuer does not see the tab, and through the API or the
assistant is told they lack the permission.
Involved: INVOICE-F03, INVOICE-F05, INVOICE-F18, INVOICE-F21, INVOICE-F25, INVOICE-F26

### INVOICE-F28 Make a quote
<!-- from WORKBOOK.md sha256:dc1daa483251 -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quotes, Quote sheet, assistant, API
Steps:
1. In **Quotes**, press **+**, which opens the sheet of a new quote, or ask the assistant ("make a quote for Reformas
   Lema for 20 hours of work at 40 €") or use the API.
2. The customer: their name is enough, or a card of Customers (on the sheet, with the search; to the assistant, by its
   name, its phone or its email), which gives its own. Their tax ID and their address are not asked for: they are asked
   for when invoicing.
3. Each item is free text: description, quantity (up to three decimals), price without tax and the rate (%) of the tax
   of the business's tax territory, as on the manual invoice.
4. Without a date, the quote is of today; without a validity, it is valid 30 days from its date. The footnote is
   optional.
5. On the sheet, "Save"; the assistant shows the card with the customer and the lines and waits for you to confirm. The
   quote is "Draft" with its number, PRE-2026-000001 to begin with, and shows in the list.
In: what the person says; through the API or to the assistant, the blocks and the footnote they do not say are those of
its template (INVOICE-F39). The invisible characters of a pasted text are taken out, as in INVOICE-F03.
Out: the quote, "Draft", numbered in the quote numbering of the year of its date (INVOICE-F32), with the tax computed on
top of the price and closed once per rate, as the manual invoice: its base, its tax and its total; announces
`invoice.quote.created`. It becomes "Pending" when it is emailed or marked as sent (INVOICE-F37). It is not an invoice:
it spends no number of any invoice series, carries no QR and does not go to VeriFactu.
If it fails: on the sheet, "Save" sends nothing while something is missing: on top it says "Some parts of the quote are
not complete yet." and each gap shows in its place: without a name or a card, "Enter the customer's name or choose their
card." under "Customer"; a half-written item (without a description, with quantity 0, without a price or without a
rate), "Write its description, quantity, price and rate." under it; a quantity with only the page's thousands separator
and three digits after it ("2,500"), "This quantity can be read in two ways: “2,500” could be 2500 or 2.5…" under its item;
without any item, "Add at least one item.". A blank item, with neither a
description nor a price, like the one a new sheet starts with, does not count: "Save" takes it off the sheet and saves
the rest. A price that cannot be read says which one and why, in the words of the amount field ("Line 2, price: This is
not an amount…" or, with "1.250" in euros, "Line 2, price: This amount can be read in two ways…"). A validity before the date, "The validity
cannot be before the quote's date."; a card that is not found, or a name that fits several, is said by Customers with
its own message. Nothing is saved and no number is spent.
Involved: INVOICE-F29, INVOICE-F30, INVOICE-F31, INVOICE-F32, INVOICE-F33, INVOICE-F34, INVOICE-F35, CUSTOMER-F17, INVOICE-F36, INVOICE-F37, INVOICE-F39, INVOICE-F40, INVOICE-F41

### INVOICE-F29 Change a quote
<!-- from WORKBOOK.md sha256:19163da9bb20 -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quote sheet, assistant, API
Steps:
1. In **Quotes**, open the draft or pending quote and write on its sheet, or ask the assistant ("change the validity of
   quote PRE-2026-000001 to 31 December") or use the API, with the quote by its number.
2. The sheet opens with what the quote says, also the Customers card it is linked to, and "Save" sends it whole: if the
   card is taken away, the quote keeps the name and is no longer linked to it, and if "Valid until" is cleared, it is
   valid 30 days after its date, also the one just given to it. To the assistant or through the API only
   what is said changes: the customer, "Attention of", the date, the validity, the footnote, the free blocks or the rows
   of the table (the rows go all at once, as the blocks do: the ones sent replace the ones it had); the card stays unless
   another one is said, and through the API an empty card unlinks it and an empty validity makes it 30 days after its
   date.
3. If the card was merged into another in Customers, the quote goes on with the one that stays; if it was deleted, it goes
   on with the name written and no card, and is changed all the same.
4. If the rate of the tax category of an item of the catalog changed in Taxes after the quote was saved (the rule on the
   quote's date counts), the sheet opens with the new rate and the total it will have when saved, and says so above: "The VAT
   changed since the quote was saved: the total you see is the one it will have when you save it.". Marking it as sent,
   accepted or rejected, downloading its PDF and emailing it save it that way first. A rate written by hand does not change.
   One accepted, rejected or invoiced always shows what was saved: its PDF is downloaded and its email sent without saving
   anything.
5. When the date changes, the items of the catalog take the rate of that day and the total changes at once, before saving.
In: the quote and what changes; through the API or to the assistant, its template too (INVOICE-F39). The sheet
asks for the rate and the surcharge of each tax category on the quote's date (`invoice.quote.category_rates`).
Out: the quote with its changes and its amounts added up again, in the same status; its number does not change, even if
the date moves to another year. Announces `invoice.quote.updated` with the fields changed; if nothing changes, it
announces nothing.
If it fails: only a draft or pending one is changed (also once it has expired: that is how its validity is extended). An
accepted, rejected or invoiced one shows as its A4, without it being possible to change it, and to the assistant or
through the API, "This quote can no longer be changed: a quote is changed only while it is a draft or pending.". What is
missing or not valid, as when making it. One that does not exist, "Quote not found.". Nothing changes.
Involved: INVOICE-F28, INVOICE-F30, INVOICE-F36, INVOICE-F39, INVOICE-F40, INVOICE-F43, INVOICE-F47, CUSTOMER-F07, CUSTOMER-F13

### INVOICE-F30 Mark a quote as accepted or rejected
<!-- from WORKBOOK.md sha256:85c3348815d2 -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quote sheet, assistant, API
Steps:
1. When the customer answers, on the quote's sheet, "Mark as accepted" or "Mark as rejected", or ask the assistant
   ("Reformas Lema accepted quote PRE-2026-000001", "mark quote PRE-2026-000002 as rejected") or use the API.
2. The sheet asks first, because an answered quote no longer changes, and on confirming it saves first what was written;
   the assistant shows the card with the quote by its number. It becomes "Accepted" or "Rejected" and the sheet says
   when it was marked, and can no longer be changed.
In: the quote.
Out: the status, and when and by whom it was marked; announces `invoice.quote.accepted` or `invoice.quote.rejected`. An
accepted or rejected quote is no longer changed. The "Partially invoiced" and "Invoiced" statuses are set by converting
it into an invoice, and rectifying one of its invoices in full takes it back to "Partially invoiced" or "Accepted"
(INVOICE-F35).
If it fails: only a draft or pending one is marked, also once it has expired (the customer may answer late, and to one
handed over in person, without marking it as sent). One that no longer is: "This quote can no longer be answered: only
a draft or pending quote is accepted or rejected. Nothing was changed.". If what was written cannot be saved, it is not
marked and the sheet says why.
Involved: INVOICE-F28, INVOICE-F29, INVOICE-F31, INVOICE-F35, INVOICE-F37

### INVOICE-F31 Find and view the quotes
<!-- from WORKBOOK.md sha256:8fd49d004ecd -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quotes, Quote sheet, assistant, API
Steps:
1. Open **Quotes** and tap one to see its sheet, or ask the assistant for the quotes ("which quotes has the customer not
   answered yet?", "show me quote PRE-2026-000001") or ask for them through the API. The sheet has its own address:
   **Copy link**, in the bar, copies it to send it to another person, who opens it as it is.
2. The list goes from the newest date to the oldest, searches by number or customer, filters by status, customer card
   and dates, sorts by any column (by "Status", the expired ones stay together) and goes in pages (up to 100).
3. The quote says its number, its customer and "Attention of", its date and its validity, its rows with their amounts,
   its blocks and its footnote, its base, its tax and its total, its status and, once invoiced, the numbers of its
   invoices, with a button that opens each one you may see (an employee, theirs); to the assistant or through the API, also who made it and how much of each item has been invoiced.
In: the search and the filters, or the quote by its id or its number.
Out: the quotes with their status: "Draft", "Pending", "Accepted", "Rejected", "Partially invoiced" or "Invoiced"; a
pending one whose validity
has passed (from the next day) also reads as expired (`expired`), without anything being saved; a draft never expires.
The "draft" filter brings the ones not given to the customer yet, "pending" the ones waiting for an answer, expired or
not, and "expired", only the expired ones.
If it fails: one that does not exist, "Quote not found.".
Involved: INVOICE-F28, INVOICE-F30, INVOICE-F33, INVOICE-F35, INVOICE-F36, INVOICE-F37

### INVOICE-F32 Change the numbering of the quotes
<!-- from WORKBOOK.md sha256:2108fae38d21 -->
Status: done
Actor: manager, administrator, assistant
Screen: Quotes (Quote numbering), assistant, API
Steps:
1. In **Quotes**, the "Quote numbering" button, which says the next number; or ask the assistant which number the next
   quote will get, or ask it to change the prefix ("make our quotes start with OF"), or do it through the API.
2. The prefix is PRE to begin with and the format, that of the invoice series, with PRE-2026-000001 as the first
   number. The format is chosen as a series' is, from the list that says the number it would give with the prefix,
   or written in "Other format", with the year and the sequence: the help under the field says how. The assistant's card
   says the format by the first number it gives, with the new prefix or the one they already have: "OF-2026-0001".
3. In the window, "Next number" says the number the next quote will carry with the prefix and the format written,
   computed by the server without using it up, before saving; with an empty prefix or a format that would be refused,
   it says "—".
In: the prefix, the format or both.
Out: the numbering of the year, which the quotes made from now on use; the ones already made keep their numbers. Each
year starts at 1 with the prefix and the format of the last one. It is apart from the invoice series: none of them
changes. Announces `invoice.quote_numbering.updated`.
If it fails: a format without the year or without the sequence, or a prefix or a format with accents, with symbols such
as º or ª or with the signs " ' < > = ("D'O"), is refused with the series' message; numbers that would not fit in 60
characters, "The numbers would not fit in 60 characters: shorten the prefix or the format.". If a number is already another quote's, the quote is not made: "The number PRE-2026-000001
already exists: change the format of the quote numbering.".
Involved: INVOICE-F28, INVOICE-F12

### INVOICE-F33 Download a quote in PDF
<!-- from WORKBOOK.md sha256:b66788b14fa2 -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quote sheet, assistant, API
Steps:
1. In **Quotes**, open the quote and, on its sheet, press "Download PDF", or ask the assistant ("give me quote
   PRE-2026-000001 as a PDF") or use the API, with the quote by its number. On the sheet, what was written and not saved
   is saved first, so the PDF says the same as the sheet.
2. A file named after the quote is downloaded, for example "PRE-2026-000001.pdf"; if the number carries a sign a file does
   not take, a dash goes in its place. In the installed app it stays in Downloads and a notice says where; the assistant
   leaves it under its answer, with "Download" and its name.
3. It is an A4 with the layout of an invoice's PDF, with the logo and the colour of its template or, without templates,
   the business's logo and the usual colour: on top, the logo and the business with the name, the address and the tax ID of its
   fiscal details (without them, the business's name); on the right, "Quote", its number, its date and "Valid until";
   below, "Customer" with their name, "Attention of" and, if the quote is linked to a card that has them, their address
   and their tax ID; the blocks and the rows in the order of the sheet: the items
   with their quantity, their price without tax, their rate and their amount, the sections with their subtotal and the
   notes; the breakdown by rate, the taxable base and the total; its footnote; and each annex on a new page. It carries
   no QR and says "Invoice" nowhere.
4. It comes out in the language of whoever downloads it, and it is downloaded in any status.
In: the quote, its rows, its blocks, its customer's card and the issuer.
Out: the file; the quote does not change and the file is not kept in the Hub. While it is being made, the button is called
"Preparing…".
If it fails: a notice says "The PDF could not be downloaded" and why, and it can be pressed again. If the server cannot
make it, "The PDF cannot be made right now. Try again later.". If what was written on the sheet cannot be saved, nothing
is downloaded and the sheet says why. One that does not exist, "Quote not found.".
Involved: INVOICE-F25, INVOICE-F21, INVOICE-F31, INVOICE-F34, INVOICE-F36, INVOICE-F39, BASE-F134, INVOICE-F43

### INVOICE-F34 Send a quote by email
<!-- from WORKBOOK.md sha256:603e1780b17b -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quote sheet, assistant, API
Steps:
1. In **Quotes**, open the quote and, on its sheet, press "Send by email", or ask the assistant ("email quote
   PRE-2026-000001 to Reformas Lema") or use the API. On the sheet, what was written and not saved is saved before the
   window opens.
2. In **Send to**, choose the person of the business who gets it and forwards it to the customer, as with an invoice: from
   ERPlora's address it never goes to an address typed by hand. The assistant shows first which address it goes to and
   asks for confirmation. With some account of the Email inbox that whoever sends has access to, the window offers **Send
   from**, as with an invoice, and with an account it proposes the email on the card of the quote's customer.
3. Press "Send". The window closes and the sheet says "Sending to …" until it leaves; then it says "Sent to …" with the
   business's day and time, without anything else to do. A draft quote becomes "Pending", as sent.
4. Whoever gets it receives an email in the business's language with "Quote", its number, its date, "Valid until" and the
   total, and with the quote attached as a PDF: the same file as "Download PDF".
5. ERPlora (noreply@erplora.com) sends it on behalf of the business, unless an account is chosen, and if it is answered,
   the reply reaches the email of the owner's account, as with an invoice.
6. It is sent as many times as needed, to the same person or to another, and in any status: the sheet shows each sending,
   the last one on top, and the PDF it carried, which its button "Download the sent PDF" downloads as it went out, even if
   the quote changed afterwards. The assistant answers about it too ("did quote PRE-2026-000001 reach Reformas Lema?").
In: the quote and whom it goes to, as with an invoice: from ERPlora's address, a person of the business (without one,
whoever sends); from an account of the business, an address (without one, the one on the customer's card).
Out: an email and its line on the sheet. A draft becomes "Pending" when the sending is asked for, also if the email then
does not leave, and announces `invoice.quote.sent`; any other does not change. Announces `invoice.quote_email.requested`
and, once it ends, `invoice.quote_email.sent` or `invoice.quote_email.failed`. If the same request is sent again after a
network failure, the customer does not get it twice.
If it fails: with nobody to send it to, "Send" marks the field and sends nothing; to the assistant or through the API, "Enter the email to send
the quote to.". A mistyped address shows under its field and nothing is sent, and from ERPlora's address one that is
nobody's of the business is not either, as with an invoice.
If what was written on the sheet cannot be saved, the window does not open and the sheet says why. If the email cannot
leave, the sheet does not say it was sent: it says "Not sent to …" and, on top, "The quote was not sent by email" with
the reason, as with an invoice. It is sent again with the same button. An owner's account without an email and a demo do
not send, and the business's 50 emails an hour count those of invoices and those of quotes together. One that does not
exist, "Quote not found.". From an account of the inbox, the same as with an invoice.
Involved: INVOICE-F26, INVOICE-F33, INVOICE-F31, CUSTOMER-F16, INVOICE-F36, INVOICE-F37, INVOICE-F39,
EMAIL_INBOX-F20, INVOICE-F43

### INVOICE-F35 Convert an accepted quote into an invoice
<!-- from WORKBOOK.md sha256:1c05f17202f9 -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quote sheet, Invoice sheet, assistant, API
Steps:
1. Once the customer has accepted the quote, press "Convert into invoice" on its sheet, or ask the assistant ("turn quote
   PRE-2026-000001 into an invoice") or use the API.
2. The sheet of the invoice opens, not issued, with what the quote says: the customer, "Attention of", the items with
   their sections and notes, the free blocks and the footnote. Each item that came from the catalog carries the VAT rate
   its tax category has today, the one the invoice takes, and the sheet's total is the invoice's; if the rate changed
   since the quote, the sheet says so, because the customer accepted another amount.
3. Change what is needed before issuing it, as on a manual invoice: the text, the quantity or the price of an item, the
   title of a section, a note, "Attention of" or the footnote; remove with "⋮ › Remove" the row or the block that should
   not go to the invoice, or add others. Choose the series (to begin with, the default one or "FACT"), the date (today
   to begin with), the due date, the payment method and the IBAN (to begin with, the business's payment details) and the
   IRPF withholding.
4. The customer comes from the quote, with the tax ID and the address of their Customers card; if it lacks them, type
   them: a full invoice needs them. Another card can be chosen, or the card taken away: without a card, the invoice goes
   to the customer written and is linked to no card. If the card was merged into another in Customers, the details of the
   one that stays come out; if it was deleted, it is as if it had been taken away: the quote's name comes out, and the tax
   ID and the address are typed.
5. Press "Issue invoice". The invoice comes out with its number of its series, its page opens and says which quote it
   comes from, and the quote becomes "Invoiced" with the number of its invoice and a button that opens it. Until then
   nothing is kept, and leaving the sheet with changes asks first. The assistant shows the card with the quote first and waits for
   you to confirm; to whoever may make quotes but not issue invoices it shows no card nor names the customer, and
   tells them they lack the permission.
6. To invoice only a part (a job done in stages), remove on the sheet the items not invoiced yet or lower their quantity,
   and issue it. The quote becomes "Partially invoiced", with the number of each invoice. When "Convert into invoice" is
   pressed again, the sheet brings only what is left: each item with the quantity it lacks, with its section and that
   section's notes. A section already invoiced in full does not come back, neither its title nor its notes. Once no item
   lacks anything, the quote becomes "Invoiced".
7. The invoice may also carry more than what is left to invoice, as for a job that took longer or something unforeseen:
   raise the quantity of an item above what it lacks or add a row that is not in the quote. The item counts its whole
   quantity as invoiced and the new row counts on none; once no item lacks anything, the quote becomes "Invoiced".
8. If one of its invoices is later rectified in full, or the full invoice that replaced its receipt, what that invoice
   invoiced of each item is missing again: the quote becomes "Partially invoiced" and "Convert into invoice" brings it
   back, or "Accepted" if none of its invoices is left uncancelled. It still says the number of each of its invoices,
   the cancelled one too.
In: the accepted or partially invoiced quote and what the invoice needs that the quote does not carry. Without a customer
card, its quote's; with an empty `customer_id` (what the sheet sends when the card is taken away), none. Without a
customer's name, the quote's; with an empty one, none. Without rows,
what is left to invoice of the quote; without "Attention of", footnote or blocks, the quote's. The sheet always sends its
own, and each item that comes from one of the quote's carries that one's position in it (`quote_position`). The sheet
reads the quote with `invoice.quote.get`, which says of each item the rate the rule of its tax category gives it today
(`invoice_tax_rate`; without a category or without a rule today, none), and starts with it.
Out: the invoice, issued as in INVOICE-F03 (it announces `invoice.invoice.issued` and VeriFactu registers it), with the
rows, "Attention of", footnote and blocks the sheet sends and the quote's template (INVOICE-F39), and its amounts worked
out as on a manual invoice; and the quote linked with it both ways: the quote says the number of each invoice made from
it and each invoice, that of the quote it comes from. Each item of the invoice with a `quote_position` adds its quantity
to what is already invoiced of that item of the quote, also beyond what it lacked; the quote is left "Partially
invoiced" if some item still lacks something, or "Invoiced" if not. Announces `invoice.quote.invoiced` for each invoice.
Collecting the invoice does not change the quote. Rectifying it in full (or the F3 that replaced its receipt) takes off
each item what that invoice added to it: the quote is left "Partially invoiced", or "Accepted" if none of its invoices
is still uncancelled, and its list and its sheet refresh with `invoice.invoice.rectified`.
If it fails: only an "Accepted" or "Partially invoiced" one is converted: a draft, pending, rejected or already invoiced
one, "Only an accepted or partially invoiced quote is turned into an invoice. Nothing was issued.". A row that says it
comes from something that is not an item of that quote, "That row is not an item of this quote.". The rest, as when
issuing a manual invoice: on an invoice series, without the customer's name, tax ID or address, "Some parts of the
invoice are not complete yet." and each gap under its field; an inactive series, a date after today or missing business
details are said on the sheet, under their field when they are about a field, and what was written stays. If the tax category
of an item was deactivated in Taxes after the quote was made, the reason shows under its row and says which one to
restore. Whoever cannot
issue invoices does not see the button. Nothing is issued, no number is spent and the quote stays as it was. If the
server's answer does not arrive, "Retry" opens the invoice that had already gone out, as with an invoice by hand: that part of the
quote is not invoiced twice.
Involved: INVOICE-F03, INVOICE-F08, INVOICE-F30, INVOICE-F31, INVOICE-F11, INVOICE-F36, INVOICE-F38, INVOICE-F39, INVOICE-F47, CUSTOMER-F07, CUSTOMER-F13, TAX-F21

### INVOICE-F36 Write a quote on its sheet
<!-- from WORKBOOK.md sha256:442bfef47301 -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quotes, Quote sheet, assistant, API
Steps:
1. In **Quotes**, **+** opens the sheet of a new quote: a full page that is the document itself, and what you see is what
   comes out in the PDF. Pressing a quote in the list opens its sheet.
2. At the top, what the app fills in and cannot be removed: the issuer, with the business's tax details, and the customer.
   The customer is typed by hand or looked up in Customers, and their card fills in the name, the tax ID and the
   address; "Attention of" is this quote's contact person ("Technical director") and does not change the card.
3. In the table, "Item" adds an item (description, quantity, price before tax and rate); "Section", a title that groups
   the items below it up to the next section ("Store migration"); and "Note", a line of text with no amount between the
   items. Each section ends with its "Subtotal", the sum of the bases of its items. The base, the tax and the total are
   worked out by the app while you type; sections and notes add nothing.
4. The **+** between two blocks adds a free block: "Titled text" (the purpose, what is not included, what is needed from
   the customer, the scope and the terms), "Payment terms" (a text with title that brings the payment method and the IBAN
   of the business's payment details), "Footnote" (only one: it always goes below the totals, above the first annex) or
   "Annex" (a text with title that starts on a new page in the PDF). Texts are plain: line breaks are kept, and a list is
   written with a dash at the start of each line.
5. Each free block and each row moves by dragging its handle, with "⋮ › Move up" or "⋮ › Move down", or with the
   keyboard: Space on the handle lifts it, the arrows move it, Space drops it and Escape leaves it where it was. A block
   goes before the table or after the totals: dragged, it stays on its side, and with the menu or the keyboard it crosses
   to the other. The footnote does not move. "⋮ › Duplicate" copies a row or a block and "⋮ › Remove" removes it, with a
   notice that lets you undo it.
6. Press "Save". A new quote stays "Draft", with its number, and can still be changed while it is a draft or pending; also
   through the assistant ("add a maintenance section with 10 hours at €45") or the API, with the rows and the blocks in
   their order.
7. Accepted, rejected or invoiced (partially or whole), instead of the sheet comes its A4, the server's, the same as its
   PDF, and it can no longer be changed; an accepted or partially invoiced one has "Convert into invoice", which opens
   the sheet of its invoice with what is left to invoice of the quote, where everything changes before it is issued.
8. On a narrow screen (a phone, or a tablet with the assistant's panel open), the sheet takes the full width, each item
   reads in three lines, the bar's actions go to its "⋮", the total and "Save" stay at the bottom, with no notice covering
   them (the one of a removed row comes up above them), and menus come up from the bottom. On a tablet held upright, if
   the title does not fit beside the buttons, the actions go to the "⋮" too, and the total and "Save" to the bottom.
In: the customer or their card, "Attention of", the rows in their order (through the API, each one says whether it is an
item, a section or a note; a section or a note carries only its text) and the free blocks in their order, each with its
title and its text.
Out: the quote with its rows and its blocks in the order of the sheet, the same in its PDF (INVOICE-F33) and in its email
(INVOICE-F34); announces `invoice.quote.created` or `invoice.quote.updated`. A section or a note has no quantity, price,
rate or amount.
If it fails: with something half done, "Save" sends nothing: above the sheet it says "Some parts of the quote are not
complete yet." and each gap shows under its row, its block or the customer: a half-written item, "Write its description,
quantity, price and rate."; a section without a title, "Write the title of the section."; an empty note, "Write the text
of the note."; a block without text, "Write the text of the block."; without a customer, "Enter the customer's name or
choose their card."; and without any item, "Add at least one item." under the table. A blank item, with neither a description nor a price
(the one a new sheet starts with or the one "Item" adds), does not count: "Save" takes it off the sheet and saves the
rest. With more than 100 rows it is not saved, and it says so above the sheet and under the table: "At most 100 rows fit, counting items, sections and notes, and there are 101.".
Each gap goes as soon as what it points at changes, without pressing "Save" again: the customer's when it is
written, the table's when an item is written, a row's or a block's when it changes; the notice above goes with the first
change, and a new "Save" with something half done says again what is missing. What the server refuses shows and goes
the same way. An item whose tax category was deactivated in Taxes says so under its row, with the two ways out: "“Sala
grande” cannot be sold: its tax category “Alquiler” is deactivated. Restore it in Taxes › Categories. You can also type
the tax % of the line again.". The rest, as when making a quote.
If it cannot be saved, above the sheet shows "The quote could not be saved", the reason and "Your changes are still on
the sheet.", with "Retry", and what was written stays. If the server's answer to a new quote does not arrive (the
connection drops), "We couldn’t confirm whether the quote was saved" and "Retry won’t save it twice." show: if it had
already been saved, that one opens, without spending another number. If something is changed first and it had already been
saved, no other is saved and the sheet says which one it is: "Quote PRE-2026-000004 was already saved, as it was before
your latest changes. Open it in Quotes: saving again makes another quote.". Leaving with unsaved changes asks "Discard changes?", and what is discarded does not come back when the sheet is opened again. An
accepted, rejected or invoiced one is not changed: "This quote can no longer be changed: a quote is changed only while
it is a draft or pending.".
Involved: INVOICE-F28, INVOICE-F29, INVOICE-F31, INVOICE-F33, INVOICE-F34, INVOICE-F35, INVOICE-F37, INVOICE-F39, INVOICE-F40, CUSTOMER-F17, INVOICE-F47, TAX-F21

### INVOICE-F37 Move a quote from draft to pending
<!-- from WORKBOOK.md sha256:a13a92fd8078 -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quotes, Quote sheet, assistant, API
Steps:
1. A new quote is born "Draft", already with its number: it can be left half done and finished another day.
2. When it is ready, email it from its sheet, which moves it to "Pending". If you gave it to the customer some other way,
   press "Mark as sent" on its sheet (it shows only while it is a draft and saves what was written first), or tell the
   assistant ("I've already given quote PRE-2026-000003 to Reformas Lema") or use the API.
3. In **Quotes**, the list says "Draft" on the ones not sent yet, and the "Status" filter has "Draft".
In: the draft quote.
Out: the quote "Pending", with its usual number; announces `invoice.quote.sent`. A draft is changed like a pending one
(INVOICE-F36) and is accepted or rejected the same way (INVOICE-F30), because the customer can answer a quote handed over
in person. Only a pending one whose validity has passed says "Expired".
If it fails: one that is no longer a draft does not change: "This quote is no longer a draft.". If what was written on the
sheet cannot be saved, it is not marked and the sheet says why. One that does not exist, "Quote not found.".
Involved: INVOICE-F28, INVOICE-F30, INVOICE-F31, INVOICE-F34, INVOICE-F36

### INVOICE-F38 Issue a manual invoice on its sheet
<!-- from WORKBOOK.md sha256:1fac2c5ac622 -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Invoices, Invoice sheet, assistant, API
Steps:
1. In **Invoices**, **+** opens the sheet of a new invoice: the same as the quote's, with what is proper to an invoice, as
   in the manual invoice: the series, the date (the issue date, which is also the operation date), the due date,
   the payment method and the IBAN (at first, the business's payment details) and, under the totals, the IRPF
   withholding.
2. The customer is looked up in Customers, and their card fills in the name, the tax ID and the address that a full
   invoice needs; what is corrected or deleted on the sheet is what the invoice says. "For the attention of" is optional.
3. Items, sections with their subtotal, notes and free blocks (text with title, footer note and annex) are added, moved and
   removed as in the quote. The payment method is not a block of the "+": it is the invoice's own.
4. Press "Issue invoice": it is issued and its page opens. Until then nothing is saved, and leaving with changes asks
   "Discard changes?"; what is discarded does not come back when the sheet is opened again.
5. Once issued, its page is its A4, the one the server makes, with its rows and its blocks in the order of the sheet,
   its series number, the VeriFactu QR and, above it, the receipt, and it is printed, downloaded in PDF and sent as
   always. Correcting it is a rectifying invoice.
6. Through the assistant or the API, the manual invoice takes the same rows and the same blocks, in their order.
In: what the manual invoice takes (INVOICE-F03), with the rows in their order (each one an item, a section or a note), the
free blocks and "For the attention of".
Out: the invoice issued as in INVOICE-F03, with its rows and its blocks in the order of the sheet, on its page, its paper,
its PDF and its public page. A section or a note has no quantity, price, rate or amount: it does not count in the base,
the tax or the total, nor in the breakdown or in the per-rate tax rounding. The description of the operation sent to
VeriFactu is made only from the items, and the record, its hash and its QR are the same with sections and notes as
without them. The rectifying invoice of an invoice with sections carries only its items.
If it fails: as when issuing a manual invoice; an empty section or note and an invoice without items, as in the quote.
Nothing is issued, no number is spent and what was written stays on the sheet.
Involved: INVOICE-F03, INVOICE-F08, INVOICE-F17, INVOICE-F18, INVOICE-F25, INVOICE-F26, INVOICE-F35, INVOICE-F36, INVOICE-F39, INVOICE-F40, INVOICE-F47

### INVOICE-F39 Save and choose the template of quotes and invoices
<!-- from WORKBOOK.md sha256:1479f927c25d -->
Status: done
Actor: employee, manager, owner, administrator, assistant
Screen: Quote sheet, Invoice sheet, assistant, API
Steps:
1. On the sheet of a quote or an invoice, "⋮ › Save as template" opens the template window: its "Name", its "Logo" (at
   first, the business's, the one in Settings), its "Colour" (at first, the sheet's) and "Use for new documents", on when
   it is the first template. If the sheet uses a template, "Save to" chooses between "A new template", which is how it
   opens, and that template, to change it.
2. "Save" stores in the template the sheet's free blocks with their texts, the footer note, the logo and the colour; the
   customer and the items are not stored. The sheet goes on with that template, except the sheet of the invoice of a quote,
   which always carries the quote's.
3. Every new quote and every new invoice is born from the template used for new documents, with its blocks already
   written, its logo and its colour, also after another template is saved from a sheet that is discarded. Without any saved template, they are born as until now ("Standard"): without
   blocks, with the business's logo and the usual colour.
4. On a desktop, the sheet's template is chosen in the bar; on a tablet and a phone, or if the buttons do not fit in the bar, in the "⋮". On a new sheet with
   nothing written yet, it brings the blocks and the footer note of the template chosen; changing the template of a
   document already started changes only the logo and the colour: the blocks written stay. Without saved templates there
   is nothing to choose.
5. The sheet shows its template's logo above the business's name and, in its colour, the title and the total, as its A4.
6. In its window, with that template chosen in "Save to", "Remove the template" asks and deletes it; its documents move to
   the one used for new documents, or stay without a template when the deleted one was it.
7. Through the API and by asking the assistant ("make new quotes start from the Renovations template", "delete the
   Works template") the templates are seen, saved, chosen for new documents and deleted; a change changes only what is
   said. A template's own logo is uploaded with the image file, as the business's is; for the
   assistant it is attached in the chat ("put this logo on the Renovations template") and its card says the template and
   the image. Removing it gives it back the business's.
8. A quote or a manual invoice made through the API or by the assistant is born from the template for new documents, or
   from the one named ("make a quote for Bodas Mar with the Works template: 10 hours at 40 €"): it brings its blocks and
   its footer note, except those sent, which stay as written even when empty. A draft or pending quote moves to another
   template by changing it ("use the Works template on quote PRE-2026-000007"): only the logo and the colour change,
   never its blocks or its texts. The invoice of a quote carries the quote's template and, when it has none, the one for
   new documents, always with the quote's texts.
9. The A4 of a quote or an invoice carries on top, above the business's name, its template's logo (in colour, at most
   60 × 22 mm, whole and in its own shape) and, in its colour, the title and the total: on its detail, in the PDF, in the
   email, on the system printer and on the page where a customer asks for the invoice of their receipt.
   Without a logo of its own, the template shows the business's. A document without a template (the invoice of a sale, a
   rectifying invoice, the one that replaces a receipt, the ones from before there were templates) comes out with the look
   of the template for new documents and, if there is none, with the business's logo and the usual colour.
In: the name, the logo, the colour, the blocks and the footer note, and whether it is the one for new documents.
Out: the template, one of the business's; only one is used for new documents. Announces `invoice.template.saved` or
`invoice.template.deleted`. Each quote and each invoice remembers its template: its A4 comes out with the logo and the
colour the template has when it is printed, downloaded or sent, also one already issued, which changes how it looks but
not what it says: neither changing nor deleting its template touches its amounts, its number or its VeriFactu record, nor
does the template it is born from. The receipt from the receipt printer does not change.
If it fails: if the logo's file cannot be read, the A4 comes out without a logo and with everything else. Without a name,
"This field is required." on the "Name"; another template with the same name, even in other capitals, "There is already a template with that name." (changing only the capitals of its own is saved); a colour that
is not one, "That colour is not valid." (in the window, "Write the colour as #RRGGBB, for example #1A73E8.", and it does not
save); a logo that is not an image or is too large, the same notice as the logo in Settings: in the window, each under
its field, which goes as soon as that field is corrected and does not come back when "Save" is pressed with another
field wrong, and what was written stays. A template that does not exist, "This template does not exist.", without making
the document or spending a number; in the window, under "Save to". If the templates cannot be read, the new sheet says
"The templates could not be read", why, and offers "Retry", instead of opening without its texts. An employee chooses the template of their document, but only the manager, the owner and
the administrator see "Save as template"; through the API, the others are told they have no permission.
Involved: INVOICE-F03, INVOICE-F04, INVOICE-F18, INVOICE-F25, INVOICE-F26, INVOICE-F28, INVOICE-F29, INVOICE-F33, INVOICE-F34, INVOICE-F35, INVOICE-F36, INVOICE-F38, BASE-F134

### INVOICE-F40 Ask the assistant for items and blocks for the open sheet
<!-- from WORKBOOK.md sha256:a0b0ef1ecaee -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quotes, Invoices, assistant
Steps:
1. With the sheet of a quote or a manual invoice open, open the assistant: its panel docks at the side and the sheet
   switches to its narrow view, with narrow margins so that no figure is cut; on a phone, the assistant takes the whole
   screen.
2. Ask it for what you want to add: "add a line of 4 h of training at €45", "add a maintenance section with 10 hours at
   €45", "add a payment terms block", "put a note: hourly rate, €45". It goes on the sheet even when it is named like a
   service or a product of the catalogue ("add an item of keratin treatment at €45"): the assistant only creates a
   service or a product, or adds to a sale of the POS, if you expressly ask it to ("create the keratin treatment at €45
   in Services"), and then with its card, as always.
3. What it proposes appears on the sheet highlighted, in its place, with "Accept" and "Undo", and the assistant says what
   it added and where. Rows go at the end of the table or of the section you name; a block, above the table, under the
   totals or, if it is an annex, at the end. What is proposed does not count in the total until it is accepted.
4. What is still proposed is changed or removed by talking too ("better at €50", "remove that note"): it changes in its
   place and keeps waiting, and the assistant says how it was left.
5. "Accept" leaves it on the sheet like the rest; "Undo" removes it. The assistant knows it in its next answer: it does
   not give as pending what was already accepted or undone. Nothing is saved until "Save" (or "Issue invoice"), and what
   is still proposed then is not saved.
In: what the person asks, with the sheet open.
Out: the rows and the blocks proposed on the sheet, with their amounts worked out by the app. The assistant saves nothing
and asks for no confirmation in its panel: what is proposed is accepted on the sheet.
If it fails: without the sheet open, the assistant makes or changes a saved quote as always, with its card. On an
accepted, rejected or invoiced quote, for whoever only looks and on an issued invoice, the sheet takes no proposals. If
it does not understand a price, a rate or the section where it goes, it asks before proposing. If what it is asked to
change is not proposed, because it was already accepted or typed by hand, it says so: that is changed by hand on the
sheet.
If you ask for several things at once and one cannot be done, the sheet does none of them and the assistant knows it: it
does not take any of the others as done until the sheet does them.
Involved: INVOICE-F28, INVOICE-F29, INVOICE-F36, INVOICE-F38, INVOICE-F41, INVOICE-F42

### INVOICE-F41 Bring a quote in PDF, Word or Excel onto the sheet with the assistant
<!-- from WORKBOOK.md sha256:74d91a55617a -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quotes, assistant
Steps:
1. Open the sheet of a new quote and, in the assistant, attach the quote you already have in PDF, Word or Excel: "fill the
   sheet with this quote", "fill the sheet with this PDF" or "put this quote into the app".
2. The assistant reads it and proposes it on the sheet, highlighted and with "Accept" and "Undo": the customer with
   their "For the attention of", the items by section with their notes, the texts before the table above it, the terms
   and the closing texts under the totals and, as an annex, everything that comes after the terms. The customer is looked
   up in Customers by their tax ID and, if no card has it, by their name: if a single card matches, it comes with its tax
   ID and address and "Accept" picks it; if not, only the document's name comes, which is what a quote without a card
   keeps.
3. The amounts, the subtotals and the total are worked out by the app from the document's quantities, prices and rates.
   Adjust by talking what is still proposed ("remove the note at the end", "raise the hourly rate to €45") and by hand
   what you already accepted.
4. "Accept" leaves it on the sheet, and "Save" stores it as a draft quote: the blank item the sheet starts with does
   not count and goes when saving.
In: the file, in PDF, Word or Excel, and what the person asks.
Out: the sheet filled in with what is proposed, which is not saved until "Save".
If it fails: a file that cannot be opened (protected or damaged), the assistant says so and proposes nothing. What it does
not understand (a line without a price, a rate that is not of the business's tax territory) it asks before proposing it.
With two cards that match, without permission to see customers or when Customers cannot be read, only the name comes,
and the card is picked with "Assign customer". The sheet of a manual invoice does not take the customer from the
assistant: its recipient goes in its head. What is already accepted is not changed by talking: the assistant says so
and it is changed by hand.
If one of several adjustments asked for at once cannot be made, the sheet makes none of them and the assistant
knows it.
Involved: INVOICE-F28, INVOICE-F36, INVOICE-F37, INVOICE-F40, INVOICE-F42

### INVOICE-F42 Change by talking what is already on the sheet
<!-- from WORKBOOK.md sha256:84b53d3888f3 -->
Status: not done — the assistant only changes what is still proposed; what is accepted or typed by hand is changed by hand (hub#3106)
Actor: employee, manager, administrator, assistant
Screen: Quotes, Invoices, assistant
Steps:
1. With the sheet of a quote or a manual invoice open, ask the assistant to change or remove something already on the
   sheet, accepted or typed by hand: "raise the hour to €45", "remove the materials section".
2. The change appears on the sheet as a proposal over what changes, with "Accept" and "Undo": what goes, struck through,
   and what is new, highlighted. Until it is accepted, the total is the sheet's without the change.
3. "Accept" changes it on the sheet; "Undo" leaves it as it was. Nothing is saved until "Save".
In: what the person asks, with the sheet open.
Out: the change proposed on the sheet, which is not saved until "Save".
If it fails: if it does not know which row or which block it is, it asks before proposing.
Involved: INVOICE-F40, INVOICE-F41

### INVOICE-F43 Download the PDF the customer received in each email
<!-- from WORKBOOK.md sha256:ca30e065f8de -->
Status: done
Actor: employee (those of their invoices and those of every quote), manager, administrator and owner (all), accountant
(those of the invoices), assistant
Screen: Invoice detail, Quote sheet, assistant, API
Steps:
1. In **Invoices**, open the invoice, or in **Quotes**, the quote. In "Email", each email that went out ("Sent to … on
   …") carries a button with the download icon: "Download the sent PDF".
2. Press it: the PDF that email carried is downloaded, the same file and with the same name the customer received,
   even if the quote, the issuer or the documents' template changed afterwards. Each email has its own: if it was sent
   twice with a change in between, each line gives what went out in it. In the installed app it stays in Downloads and
   a notice says where.
3. "Download PDF" still gives the document as it is now; what was sent never changes.
4. The same can be asked of the assistant ("give me the PDF I sent Reformas Lema with quote PRE-2026-000001"), which
   leaves it under its answer, or through the API.
In: the email, one of the invoice's or the quote's.
Out: the file as it went out. Nothing changes, it is not seen in Files and it does not count in the plan's space for
files.
If it fails: an email that did not go out ("Not sent to …", "Sending to …") has no copy and no button, and neither do
the ones sent before copies were kept. If its copy could not be kept when it was sent, the email goes out all the same
and its line says so: "A copy of the PDF was not kept."; that email has no button. If the copy cannot be read right
now, "The sent PDF could not be downloaded. Try again.". An employee only downloads those of their invoices; someone
else's, "Invoice not found.". One of a quote that does not exist, "Quote not found.". The accountant downloads those of
the invoices; the quotes are not theirs.
Involved: INVOICE-F26, INVOICE-F34, INVOICE-F25, INVOICE-F33, INVOICE-F29

### INVOICE-F44 See the month's income on the Home
<!-- from WORKBOOK.md sha256:7d4ed2e180c2 -->
Status: done
Actor: owner, administrator, manager, accountancy firm
Screen: Home
Steps:
1. On the Home, at the very top, the panel «Income in December» (the business's current month, in its time zone) says
   what came in this month without VAT, «1 to 18», and under it the total with VAT.
2. If the month before had documents, it says how much it goes up or down against the same days of that month, with an
   arrow as well as the colour («12% vs November»), and draws the month's running line over the month before's, dashed
   and grey.
3. At its foot, what comes from invoices and what comes from tickets, and what is still to be collected of the month's
   documents with how many invoices they are («Still to collect €1,210.00 · 3 invoices»), only if something is.
4. The whole card leads to the income report.
5. «Customize panel» also has the small version, «Income this month (small)», with the figure, the trend and a small line.
In: the documents issued in the month by their issue date.
Out: nothing changes. The figure moves by itself when a document is issued, rectified or paid. Invoices and receipts
count; a rectifying invoice takes off in its month; a voided sale leaves its receipt and its rectifying invoice, which
cancel out; the invoice that replaces a receipt is not counted again.
If it fails: while it loads, with nothing issued or on error, the card does not open the report. With nothing issued it
says «Nothing issued this month yet» and offers «New invoice» to whoever may issue; if it could not be read, «Retry».
Involved: INVOICE-F45, INVOICE-F01, INVOICE-F03, INVOICE-F08, INVOICE-F19, BASE-F06

### INVOICE-F45 See the income report
<!-- from WORKBOOK.md sha256:2bd00ace2b7f -->
Status: done
Actor: owner, administrator, manager, accountancy firm, assistant
Screen: Income
Steps:
1. In **Invoicing → Income**, or from the Home's panel, choose the period: this month (by default), last month, the
   quarter or the year. The period is in the address: a reload or its link shows the same one.
2. See the days it counts, its income without VAT compared with the same stretch of the period before, the VAT charged
   with the total with VAT, what is still to be collected of its documents and how many documents were issued, with the
   average ticket.
3. Below, the last 12 months with the period's own highlighted, the taxable base by VAT rate and the five best customers,
   without VAT. Each customer counts by their card and shows the name of their latest document: two customers with the
   same name show apart and one who changes name shows only once; a document with no card counts by its tax ID and, if
   it has none, by its name. A receipt turned into a full invoice counts, in the receipt's period, for that invoice's
   customer, and the invoice's rectification takes it off.
4. «Download in Excel» saves the documents issued on those days, as the invoice list's download does, and its columns
   add up to the figures of this screen: the full invoice that replaces a receipt comes without amounts, with the
   receipt's number, even when the receipt belongs to another period, which is where it counts.
5. The same can be asked of the assistant («how much have we invoiced this month?», «which customers have we invoiced the
   most this year?»).
In: the period; the documents issued in it by their issue date, counted as in the Home's panel.
Out: nothing changes; everything moves by itself when a document is issued, rectified or paid.
If it fails: each figure and each chart says it could not be loaded and offers «Retry»; whoever does not see everyone's
invoices has no tab and the API answers that they have no permission.
Involved: INVOICE-F24, INVOICE-F44, INVOICE-F46, BASE-F119

### INVOICE-F46 Ask the assistant how much the business has invoiced
<!-- from WORKBOOK.md sha256:6d6fe59f1b92 -->
Status: done
Actor: owner, administrator, manager, accountancy firm, assistant
Screen: assistant
Steps:
1. Ask the assistant: "how much have I invoiced this month?", "how much did we invoice last month?", "how is the quarter
   going against the previous one?", "who are my top customers this year?".
2. It answers with the figures of the period, the same as the revenue report: the revenue without VAT and how it goes
   against the same stretch of the previous period, what was rectified, the VAT and the total with VAT; and, if asked,
   the split by VAT rate or the top customers.
3. For a given month, quarter, half-year or year ("how much did we invoice in October?", "and in the first
   quarter?", "and last year?") it answers the same for that period, on the business's calendar, compared with the one
   before: October against September, the first quarter against the last one of the year before, the second half-year
   against the first, last year against the one before. A month without a year is the latest one that has started
   (October, asked in December, is this year's); the period under way counts up to today.
4. For any dates ("how much did we invoice from 1 July 2025 to 30 June 2026?") it answers the same for those days,
   both included, compared with the same days just before. It is the same count the Expenses Dashboard uses with
   "Dates" (EXPENSE-F12).
In: what the person asks; the same documents the revenue report counts.
Out: the answer; nothing saved.
If it fails: if it does not understand the period, it asks which one; if the period has not started yet, it says
so; dates that end before they start are no period, and it says so. To whoever does not see everyone's invoices and
the business totals (an employee) it says they have no permission to see the business's revenue.
Involved: INVOICE-F44, INVOICE-F45, BASE-F119, EXPENSE-F12

### INVOICE-F47 Add a product or a service of the catalog to a quote or an invoice
<!-- from WORKBOOK.md sha256:e2239325c8d5 -->
Status: done
Actor: employee, manager, administrator, assistant
Screen: Quote sheet, Invoice sheet, assistant, API
Steps:
1. On the sheet of a quote or an invoice, next to "Item", "Section" and "Note", the button with the search icon, "Add from
   the catalog", opens the "Product or service" search under the table, with the first of the catalog in sight; pressing
   it again closes it. It is there only if the business has Inventory or Services on and whoever writes may see
   its products or its services.
2. Type part of the name or the SKU, without minding capitals or accents ("cafe" finds "Café con leche"). The list shows
   the products and the services that match, each with its price without tax and whether it is a product or a service;
   with only one
   of the two apps, only its own. Those on sale with their tax category come up; a sold-out product too, because a quote
   or an invoice does not depend on today's stock. If no rule of Taxes applies to that category yet (in the Canary
   Islands, Ceuta or Melilla, until theirs are created), it comes up all the same, with "Tax rule missing" in the place of its price.
3. Choose one: an item is added at the end of the table with its name, quantity 1, its price without tax and the rate of
   its tax category. If its price is for a quantity ("100 g", "1 kg"), the description says it. If the price on its card
   includes the tax (as the Sales settings say in "Prices include VAT"; without Sales, it does, as at a till), the tax is
   taken off, and the item's amount may end up a cent away from the price on the card. The search stays open and empty
   to add another.
4. That item is changed, moved and removed like any other: its text, quantity, price and rate. Writing an item by hand
   stays as always.
5. When the quote is saved or the invoice issued, each item remembers which product or service it came from, and when the
   quote is converted into an invoice the invoice's item keeps it and starts with the rate its tax category has today, the
   one the invoice takes; opened again, the quote starts with the one it takes when saved. While its rate is not changed, the item carries the tax
   category of its product or service, which is what says how it is taxed (for example, exempt); with the rate changed,
   it counts as a rate written by hand.
6. The rate of those items is the one of the document's date: when it changes, they change with it and the total shows what
   will be saved or issued. If the category's rule carries an equivalence surcharge, the totals add it on a row of its own,
   "Equivalence surcharge 5.2%", with its base.
7. The assistant is asked for the same in words ("is there a product called Lomo in this business?"). If Inventory or
   Services is not on, it does not take the catalog for an empty one: it says which app keeps the products or the services
   and that it is off. Whoever runs the business is offered to turn it on, with the usual card; whoever cannot
   turn apps on is told that whoever runs the business does it.
In: what is searched; the products of Inventory and the services of Services, asked by their name
(`inventory.product.list`, `service.service.list`) only if the app is on and with the permissions of whoever writes; and
"Prices include VAT" of Sales (`sale.settings.get`) if Sales is on.
Out: the item on the sheet, with nothing saved until "Save" or "Issue invoice"; saved, the line of the quote or the
invoice with its product (`product_id`) or its service (`service_id`) and its tax category (`tax_category_key`). The
invoice of a sale also carries the service of each line, as it already carries its product. It does not take stock off,
does not apply the prices of Price Lists and does not change the product or the service.
If it fails: without Inventory or Services on, or without permission to see their products or their services, the button
is not there and the sheet stays as now; the assistant and the API say which of the two is not on, to whoever could see what is theirs. If nothing matches, "No matches". If the catalog
does not answer, the search says "Could not load the options", with "Retry", and the item is still written by hand. A product or
a service without a tax category does not come up: it is completed on its card. Choosing one whose tax rule is missing adds
nothing and the search says why: "“Tax advice” cannot be added yet: no tax rule applies to its tax category “Product —
general” here. Create its rule in Taxes › Rules."; the notice goes away when something else is searched. If the product or the service is later
deleted or archived, the item stays in the quote and the invoice as it was saved.
Involved: INVOICE-F29, INVOICE-F35, INVOICE-F36, INVOICE-F38, INVENTORY-F27, SERVICE-F10

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:1328e586eb58 -->

Everything can be asked for through the screens, the assistant (by voice or by text, with the person's own
session) and the API, with the same rules and the same permissions. Designed for voice: an invoice is named
by its number (`FACT-2026-000012`), a sale by its number of the day (`20261014-0003`), a customer by their
name, their phone or their email (as in Customers) and a series by its code.

What reads or touches an issued invoice (the list, the invoice, its document, its PDF, its paper and its emails, turning it into a full
invoice, marking it paid and rectifying it) and the invoice of a sale only reach the ones the person sees: without
"See all invoices", the ones they issued, the ones of their sales and what rectifies or replaces one of them. One
they do not see does not exist for them
(404 `invoice.not_found`; someone else's sale, 404 `sale.sale_not_found`). An API key or an automation, which are
not a person, reach all the ones their permission opens. The numbering (its gaps and the book of numbers) is the
whole series'.

Through the assistant, what is said in words is looked up as the action will look it up, and the card shows what it
finds, in full: "Customer: Luis Gómez" when "Luis" was said, a quote with its number as it is numbered even when said
in small letters, and the invoice and the sale by their number. When emailing, marking paid, printing, rectifying or
turning into a full invoice an invoice, when issuing one by hand or the one of a sale, and when making, changing,
accepting, rejecting, marking as sent, emailing or turning into an invoice a quote, words that fit several customers,
or a number or words that fit none, draw no card: the assistant hears which ones fit, or that it does not exist, and
asks which one. The "yes" holds only for what the card showed: if before confirming another one fits what was said
better, nothing is touched and the new card comes up.

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:a3f49c088714 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The invoices, with search, filters (also the overdue ones not paid), sorting and pages (up to 100) | view | F16 | `invoice.invoice.list` |
| An invoice with its lines, breakdown and links, by its id or its number | view | F17, SALES_ORDER-F09 | `invoice.invoice.get` |
| The invoices the list's search and filters keep, in an Excel (a row per invoice and tax rate) | view everyone's | F24 | `invoice.invoice.export` |
| What the invoices of a search and its filters add up to, with VAT: what was invoiced, what is still to be collected and what is overdue, with how many they are | view (each their own) | F16 | `invoice.invoice.totals` |
| The income of a period: base, VAT and total, invoices and receipts, documents and their average, still to collect, the running total by day and the change against the period before | view everyone's | F44, F45, F46 | `invoice.invoice.revenue` |
| The breakdown of the income of a period: the last 12 months, the base by VAT rate and the five best customers | view everyone's | F45, F46 | `invoice.invoice.revenue_breakdown` |
| What each customer owes: the sum of their issued unpaid invoices (less what they withhold and what their rectifying invoices took off) and the overdue part of it, of all their invoices whoever issued them | view | SALES_ORDER-F01 | `invoice.invoice.owed` |
| The receipt its code opens (number, date and total) and, if it has one, its full invoice with its VeriFactu QR | the public page | F04 | `invoice.public.ticket` |
| The current invoice of a sale | view | F20 | `invoice.invoice.by_source` |
| The printable document (A4 HTML) of an invoice | view | F18 | `invoice.invoice.document` |
| The A4 of an invoice as its detail shows it (the page its PDF is printed from, with the VeriFactu QR), served as a page for the screen's frame | view | F17 | `invoice.invoice.page` |
| The PDF of an invoice, with the VeriFactu QR, in a file | view | F25 | `invoice.invoice.pdf` |
| The emails an invoice was sent in (to whom, when, how each one ended and whether it keeps the PDF it carried), the email on the customer's card and whom of the business it may go to | view | F26, F43 | `invoice.email.list` |
| The PDF an email of an invoice carried, the very file the customer received | view | F43 | `invoice.email.copy` |
| The rectifying invoice that rectifying an invoice would issue, without issuing it or using a number (what the assistant shows before its confirmation and inside it) | rectify | F08 | `invoice.invoice.rectification_preview` |
| The rate a typed line starts with: the territory's general rate, from its own rule in Taxes (empty without it) | issue | F03 | `invoice.invoice.line_defaults` |
| The products of Inventory and the services of Services an item can carry, with search and up to 50: its description, its price without tax, the rate and the tax category; which catalogs whoever writes may take them from and which of the two apps is not on | issue | F47 | `invoice.catalog_item.search` |
| The rate a typed line starts with on a quote's sheet, the same as on a manual invoice | make quotes | F36 | `invoice.quote.line_defaults` |
| The products and the services an item of a quote can carry, the same as on an invoice | make quotes | F47 | `invoice.quote.catalog` |
| The rate and the equivalence surcharge each tax category gives an item on the invoice's date | issue | F47 | `invoice.invoice.category_rates` |
| The same on a quote's date | make quotes | F29, F47 | `invoice.quote.category_rates` |
| The series, with search, filters and pages | view | F12, F13 | `invoice.series.list` |
| The next number of a series, without using it up | view | F13 | `invoice.series.peek_next` |
| The next number of a series with another prefix, format and number, before saving them | keep the series | F13 | `invoice.series.preview` |
| A series, by its id or its code, and how it is named outside its screen: its code, its year and its name | view | F13 | `invoice.series.get` |
| A refund from Sales, by its id: the sale it refunds, what was refunded and the number of its rectifying invoice | view | F09, F10 | `invoice.refund.get` |
| The name of the product or the service of an item, by its id, as Inventory or Services name it to whoever writes: only for the assistant's card; what does not exist, an app turned off or what that person cannot read is not named | view | F47 | `invoice.record.get` |
| The invoice an action takes by its number said, among the ones the person sees: what the assistant's card reads to name it and what it checks before showing it; it is no assistant tool and has no API route | issue, view or rectify | F05, F08, F18, F19, F26 | `invoice.invoice.find` |
| The quote an action takes by its number said, likewise | make quotes | F29, F30, F34, F35, F37 | `invoice.quote.find` |
| The sale an invoice is issued from, by its number of the day, as Sales gives it to issue its document (also one another person charged), likewise | issue | F06 | `invoice.invoice.sale` |
| The customer an invoice is made out to, by their name, phone or email, as Customers looks them up, likewise; none when none is said | issue | F03, F05, F35 | `invoice.invoice.customer` |
| The customer of a quote, likewise; none when none is said or when its card is unlinked | make quotes | F28, F29 | `invoice.quote.customer` |
| Whether the year's numbering is ready | view | F14 | `invoice.numbering.status` |
| The gaps of the numbering | view | F15 | `invoice.numbering.gaps` |
| The book of numbers given | view | F15 | `invoice.numbering.allocations` |
| The issuer and the payment details | view | F21, F27 | `invoice.issuer.get` |
| The issuer and the payment details a quote's sheet prints, the same | view the quotes | F36 | `invoice.quote.issuer` |
| The quotes, with search, filters (also the expired ones), sorting and pages (up to 100) | view the quotes | F31 | `invoice.quote.list` |
| A quote with its rows, its blocks and its amounts, by its id or its number | view the quotes | F31, F36 | `invoice.quote.get` |
| The numbering of the year's quotes: prefix, format and the number the next one will carry, without spending it | view the quotes | F32 | `invoice.quote_numbering.get` |
| The number the next quote would carry with another prefix and format, before saving them | keep the series | F32 | `invoice.quote_numbering.preview` |
| The PDF of a quote, in a file | view the quotes | F33 | `invoice.quote.pdf` |
| The A4 of a quote that is no longer written as its page shows it (its PDF's), served as a page for the screen's frame | view the quotes | F31 | `invoice.quote.page` |
| The emails a quote was sent in (to whom, when, how each one ended and whether it keeps the PDF it carried), the email on its customer's card and whom of the business it may go to | view the quotes | F34, F43 | `invoice.quote_email.list` |
| The PDF an email of a quote carried, the very file the customer received | view the quotes | F43 | `invoice.quote_email.copy` |
| The templates of quotes and invoices, by name: which one is for new documents, its colour and the logo it shows (its own or, without one, the business's) | make quotes | F39 | `invoice.template.list` |
| A template, by its id, with the blocks and the footer note documents are born with | make quotes | F39 | `invoice.template.get` |
| How an ERPlora invoice is going (by the SaaS's `id`) | only the system | F23 | `invoice.invoice.platform_status` |
| The A4 of an ERPlora invoice, in its language | only the system | F23 | `invoice.invoice.platform_document` |
| Whether the platform hub can issue now (in production, only with real filing with the AEAT open) | only the system | F23 | `invoice.invoice.platform_health` |

All of them but the Excel, the PDFs, the screen's A4s and the catalog search can be followed live.

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:abb5f582dc9d -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Issues an invoice by hand, with its date and, if wanted, its due date, its payment details and its IRPF withholding; it is born from its template | issue | F03, F38, F39, F40 | `invoice.invoice.create` |
| Issues the invoice of a charged sale (also the reaction to its charge) | issue | F01, F02, F06 | `invoice.invoice.create_from_sale` |
| Replaces a receipt by a full invoice | issue | F04, F05 | `invoice.invoice.substitute` |
| Issues, with the receipt's code and the customer's details, the full invoice that replaces it, and answers it with its VeriFactu QR | the public page | F04 | `invoice.public.substitute` |
| Marks an issued invoice as paid | issue | F19 | `invoice.invoice.mark_paid` |
| Rectifies an invoice | rectify | F08 | `invoice.invoice.rectify` |
| Issues the rectifying invoice of a refund (also the reaction to it) | rectify | F09, F10 | `invoice.invoice.rectify_from_refund` |
| Issues the rectifying invoice of a voided sale (also the reaction to it) | rectify | F07 | `invoice.invoice.rectify_from_void` |
| Creates a series | keep the series | F12 | `invoice.series.create` |
| Changes a series | keep the series | F13 | `invoice.series.update` |
| Saves the issuer | set up the issuer | F21 | `invoice.issuer.update` |
| Saves the payment details (only what is sent) | set up the issuer | F27 | `invoice.payment_details.update` |
| Makes a draft quote, numbered in the quote numbering, with its rows and its blocks; it is born from its template | make quotes | F28, F36, F39, F40, F41 | `invoice.quote.create` |
| Changes a draft or pending quote (only what is sent; an empty card unlinks it, and another template changes only its logo and colour) | make quotes | F29, F36, F39, F40 | `invoice.quote.update` |
| Marks a draft or pending quote as accepted | make quotes | F30 | `invoice.quote.accept` |
| Marks a draft or pending quote as rejected | make quotes | F30 | `invoice.quote.reject` |
| Marks a draft quote as sent, which makes it pending | make quotes | F37 | `invoice.quote.mark_sent` |
| Emails a quote with its PDF (only once per request key); a draft becomes pending | make quotes | F34, F37 | `invoice.quote_email.send` |
| Issues by hand an invoice of an accepted or partially invoiced quote, with its rows or those sent and its template, and leaves it partially invoiced or invoiced | make quotes and issue | F35, F39, F40 | `invoice.quote.convert` |
| Changes the prefix and the format of the quote numbering | keep the series | F32 | `invoice.quote_numbering.update` |
| Creates a template with its name and, if said, its colour, its blocks, its footer note and whether it is the one for new documents (only one is) | keep the series | F39 | `invoice.template.create` |
| Changes a template (only what is sent), also whether it is the one for new documents (only one is) | keep the series | F39 | `invoice.template.update` |
| Deletes a template; its documents move to the one for new documents | keep the series | F39 | `invoice.template.delete` |
| Uploads a template's own logo, or removes it and gives it back the business's | keep the series | F39 | `invoice.template.logo_set`, `invoice.template.logo_remove` |
| Sends the A4 page of an invoice to the Printing queue (with no printer to take it, it fails and says why) | view | F18 | `invoice.invoice.print` |
| Emails an invoice with its PDF (once per request key) | issue | F26 | `invoice.email.send` |
| Takes an email, of an invoice or of a quote, to send it, keeps how it ended and the copy of the PDF it carried and, only when one is left stuck, hands over again the ones nobody took and tells as not confirmed the ones that stopped half-way | system only | F26, F34 | `invoice.email.claim`, `invoice.email.record`, `invoice.email.resume` |
| Saves the issuer as the system; nothing calls it today | only the system | — | `invoice.issuer.sync` |
| Issues an ERPlora invoice with its VeriFactu record | only the system | F23 | `invoice.invoice.issue_platform` |

### What it announces
<!-- from WORKBOOK.md sha256:875332402111 -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| Document issued | Every new F1, F2, F3 and R1–R5 | `invoice_id`, `number`, `series`, `invoice_type`, `total`, `source_type`, `sale_id`, `source` (`{type, sale_id, refund_id, void}`: which Sales charge, refund or void it comes from), `rectifies_id`, `substitutes_id` | `invoice.invoice.issued` |
| Invoice rectified | A rectifying invoice corrects an invoice | `invoice_id` (the original), `number`, `status`, `rectification_id`, `rectification_number`, `remaining` | `invoice.invoice.rectified` |
| Invoice paid | Mark as paid | `invoice_id`, `number`, `paid_at` | `invoice.invoice.paid` |
| New series | Create a series | `id`, `code`, `year` | `invoice.series.created` |
| Series changed | Change a series | `id`, `code`, `year`, `fields` | `invoice.series.updated` |
| Issuer changed | Save or receive the issuer, or save the payment details | `source` | `invoice.issuer.updated` |
| Quote made | Making a quote | `quote_id`, `number`, `total` | `invoice.quote.created` |
| Quote changed | Changing a quote | `quote_id`, `number`, `fields` | `invoice.quote.updated` |
| Quote sent | Marking a draft as sent, or asking for its email | `quote_id`, `number` | `invoice.quote.sent` |
| Quote accepted or rejected | Marking it | `quote_id`, `number` | `invoice.quote.accepted`, `invoice.quote.rejected` |
| Quote invoiced, partially or whole | Issuing an invoice from it | `quote_id`, `number`, `invoice_id`, `invoice_number` | `invoice.quote.invoiced` |
| Quote numbering changed | Changing its prefix or its format | `year`, `fields` | `invoice.quote_numbering.updated` |
| Template saved or deleted | Saving a new template, changing it, uploading or removing its logo, or deleting it | `template_id`, `name` | `invoice.template.saved`, `invoice.template.deleted` |
| Email asked for, sent or not sent | Asking to email an invoice, the mail server taking it or it not leaving | `id` (of the email), `invoice_id`, `number`; never the address | `invoice.email.requested`, `invoice.email.sent`, `invoice.email.failed` |
| Email of a quote asked for, sent or not sent | The same, with a quote | `id` (of the email), `quote_id`, `number`; never the address | `invoice.quote_email.requested`, `invoice.quote_email.sent`, `invoice.quote_email.failed` |

Contract of the source with Sales: `source.type` is the document's `source_type` (`sale`, `manual`,
`substitution`, `rectification`, `refund`, `void`); `source.sale_id` the sale it comes from (also in its F3
and in its rectifying invoices), `source.refund_id` the refund of a rectifying invoice by refund, and
`source.void` is `true` in that of a void. With it `sale.sale.record_invoice` links to its charge, its
refund or its void a document that stayed "pending" and was issued later: Invoicing asks for it by name in
the same operation that issues it (also with "Issue now", the API, the assistant or a retry of the hub), so
the sale and its document match when it ends; Sales' reaction to this notice, when it arrives later, no
longer changes anything.

What each notice refreshes: the list, the detail, the invoice of a sale and the document, with "issued",
"rectified" and "paid"; the series, the next number, the status of the numbering, the gaps and the book,
with "issued" and those of the series; the emails of an invoice, with the three notices of the email and with the changes
of the customer's card; the issuer, with "issuer changed"; the list and the sheet of the quotes, with their six
notices; the emails of a quote, with the three notices of its email and with the changes of the customer's card; the
quote numbering, with "quote made" and "quote numbering changed"; and the templates, with "template saved", "template
deleted" and the change of the business's logo, the one a template without its own shows; with the three, also the
document, which carries its logo and its colour. The page of an invoice and the sheet of a quote, which say their
template, also with "template saved" and "template deleted".

### What it reacts to
<!-- from WORKBOOK.md sha256:5c9c43d84efd -->

| Notice | From | What it does | Service |
|---|---|---|---|
| Sale charged (`sale.sale.completed`) | Sales | Issues its F2 or its F1 (F01, F02) | `invoice.invoice.create_from_sale` |
| Sale refunded (`sale.sale.refunded`) | Sales | Issues the rectifying invoice of the refund (F09, F10) | `invoice.invoice.rectify_from_refund` |
| Sale voided (`sale.sale.voided`) | Sales | Issues the rectifying invoice of the whole receipt (F07) | `invoice.invoice.rectify_from_void` |
| A customer's data erased (`customer.customer.erased`) | Customers | Takes the address off the emails of their invoices and of their quotes; the invoices and the quotes are kept (F26, F34) | `invoice.email.forget_customer` |

Each reaction runs as the system, in its own transaction, and is idempotent: one per sale, one per refund
and one per void. Sales asks for the document first within its charge, its void or its refund; the hub's
notice delivery hands it these notices afterwards and, if that one stayed "pending", retries it at 2, 4,
8… seconds up to 8 times; after that, it comes out with "Issue now" (INVOICE-F06).

### What it needs from other apps
<!-- from WORKBOOK.md sha256:9250e60515cb -->

- **Sales** (by name, not a requirement: it is Sales that requires Invoicing, and a business can invoice without the
  POS): `sale.sale.invoice_source`, by name and with the platform's permission, to issue
  the document of a sale or the rectifying invoice of its void: the sale as it was charged, with its lines and
  what each was worth before any discount and, if it is voided, when and why, locked until the issue ends
  (INVOICE-F01, INVOICE-F02, INVOICE-F06, INVOICE-F07); `sale.refund.invoice_source`, likewise, to issue the
  rectifying invoice of a refund: the refund with what goes back and what the sale had given back up to it,
  with the sale locked the same way (INVOICE-F09, INVOICE-F10); `sale.sale.get`, by name, to find the sale
  whose invoice is asked for as whoever asks sees it (their own, without "See everyone's sales"): being able to
  see invoices is enough (INVOICE-F20); `sale.refund.get`, by name and with the platform's permission, to name
  a refund by its id (INVOICE-F09, INVOICE-F10); `sale.receipt_code.resolve`, likewise, to know which sale a
  receipt's code opens and whether it has expired (INVOICE-F04); and `sale.sale.record_invoice`, likewise, to
  give the sale, its void or its refund the document it was waiting for (INVOICE-F06). With Sales turned off there
  are no sales to issue from; the public page says the code opens no receipt (INVOICE-F04) and what is asked about a
  sale or a refund answers that Sales is not active. For the price of a catalog item it reads "Prices include VAT"
  with `sale.settings.get`, likewise (INVOICE-F47); without Sales, prices include it, as at any till.
- **Taxes** (requirement): the rule frozen in each line of the sale (tax, regime, qualification, rate and
  surcharge) and, in the manual entry by category, the rule in force on the day of the invoice (`resolve_tax`, in the
  business's tax territory); the tax of a territory (`tax_kind_of`, `business_tax_kind`) for what has no
  rule: the line with a typed rate (the business's territory) and that of a sale whose rule no longer
  exists (the territory the line froze when it was charged); rounding half up (`round_half_up`); and, to take the tax
  out of a catalog price that includes it, today's rule of its category and its split (`split_amount`)
  (INVOICE-F47). The
  name of the tax of the rate of a typed line ("VAT %", "IGIC %", "IPSI %") is read by the screen from
  `tax.settings.get` (`tax_kind`, with `useTaxKind()` of Taxes), the only source:
  `invoice.invoice.line_defaults` only gives the general rate and does not repeat the tax. What has already been issued is labelled by what it declared (the tax of its
  breakdown; "Tax %" if it mixes), never by today's territory: the same rule as the Sales tax figure
  (SALE-F28), which says the tax of the period's sales, "Taxes" if they mix, and the territory's only
  without sales.
- **Customers** (requirement): the customer's card (name or company, tax ID, address and country) that
  fills in the tax details in the manual entry, in the replacement and in the F1 of a sale that does not
  bring them; their email, the one proposed when an invoice is emailed (F26); and, on the sheet of a quote,
  `customer.customer.list` and `customer.customer.detail` to find the card of the customer of a document brought
  in with the assistant (F41).
- **Platform**: the business's currency (`base.business.get`, that of its country), which the invoice you
  make by hand keeps; and its logo, the one a template without its own and the A4 of a document without a template show
  (INVOICE-F39).
- **Inventory and Services** (by name, without requirement): `inventory.product.list` and `service.service.list`, with
  the permissions of whoever writes, to search the products and the services an item can carry (INVOICE-F47); with the
  app turned off or without permission to see what is theirs, that catalog does not come out; one turned off is told by
  its name and what it is for (`base.app.get`).
- **Printing** (by name, without requirement): `printing.job.create` with the A4 page of an invoice for
  the system printer (F18), in a savepoint of its own; without Printing turned on, without a system
  printer or if it refuses it, nothing is queued and the device prints it.
- **VeriFactu** (by name, without requirement): `verifactu.record.by_invoice`, the QR that A4 page carries.
- **Platform, the mail** (`base.business_mail`): ERPlora's sender, which only delivers to the business's people
  (`recipients`, `is_member`), the owner's email for the replies and the mail server (F26).

### Who uses it
<!-- from WORKBOOK.md sha256:de1305bbeb00 -->

| App | What for | Service |
|---|---|---|
| VeriFactu | Record every issued document and chain its fingerprint | `invoice.invoice.issued` + the invoice (requires `invoice`) |
| VeriFactu | Its "Create test invoice" | `invoice.invoice.create` |
| Sales | Issue the document of its charge, its void and its refund, within them (requires `invoice`) | `invoice.invoice.create_from_sale`, `invoice.invoice.rectify_from_void`, `invoice.invoice.rectify_from_refund` |
| Sales and Printing | The issuer of their papers | `invoice.issuer.get` |
| Platform (Home) | The steps "Your business details" (F21) and "Your invoice numbering" (F14) of "Finish setting up your business" | `invoice.issuer.get`, `invoice.numbering.status` |

### Who can do what
<!-- from WORKBOOK.md sha256:648e3f82503f -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| View invoices, series, numbering and issuer; print and download an invoice in PDF | yes | yes | yes | yes | `invoice.view_invoice` |
| View everyone's invoices (without it, only theirs: the ones they issued, the ones of their sales and what rectifies or replaces them) | yes | yes | yes | no | `invoice.view_all_invoices` |
| Download the issued invoices in Excel | yes | yes | yes | no | `invoice.view_all_invoices` |
| Issue by hand, invoice a sale, replace a receipt, mark as paid, email an invoice | yes | yes | yes | yes | `invoice.add_invoice` |
| Rectify (by hand, by refund and by void) | yes | yes | yes | no | `invoice.rectify_invoice` |
| Create and change series, the quote numbering and the templates of quotes and invoices | yes | yes | yes | no | `invoice.manage_series` |
| View the quotes, download them in PDF and see their emails | yes | yes | yes | yes | `invoice.view_quote` |
| Make, change, mark as sent, accept, reject and email quotes, and see the templates | yes | yes | yes | yes | `invoice.add_quote` |
| Set up the issuer and the payment details | yes | yes | no | no | `invoice.manage_issuer` |
| Ask for the full invoice of a receipt with its code (the public page, without a session) | yes | yes | no | no | `invoice.public` |

The roles arrive from the SaaS with a prefix (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).
Receiving the issuer from the SaaS (`invoice.sync_issuer`) belongs to no role: only to the system. Whoever opens
the receipt's public page holds `invoice.public`, without a session and without any other permission; no automation
issues from it alone (high risk, as replacing a receipt at the counter).

The accountancy firm (`hub_accountant`) only has "View invoices, series, numbering and issuer; print and download an invoice in PDF" and "View
everyone's invoices": it opens, prints and downloads in PDF (INVOICE-F25) and in Excel (INVOICE-F24) everyone's invoices issued, without
issuing, rectifying or setting up anything. The quotes are not the firm's business: it does not see them. Converting a
quote into an invoice takes both permissions, making quotes and issuing (`invoice.add_quote` and `invoice.add_invoice`).
