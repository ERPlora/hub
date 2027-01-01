## What it is for and who it is for
<!-- from WORKBOOK.md sha256:22089feb9808 -->

Expenses keeps what the business **receives** from its suppliers: the **invoices** (electricity, goods,
the accountant) and the **receipts** (fuel, the hardware shop). Drop the PDF or take a photo; the
program reads the document and proposes its data; the person checks them beside the document and
confirms. With what is confirmed and what is invoiced comes the **balance**: what comes in, what goes
out, the VAT that will be due and what is owed to suppliers.

### In detail
<!-- from WORKBOOK.md sha256:49eb1a3f471a -->

- The balance is seen by month, quarter, half-year or year, also for past periods, or between any two dates, and
  always by each document's issue date.
- Each document makes an expense **"Reading"** at once; the program reads it apart, without the person
  waiting, and leaves it **"To review"** with the data proposed.
- Nothing counts in the balance until the person **confirms** it. The reading only proposes: the sums
  are done by the program.
- The same document twice, or the same invoice in another photo, shows as a **warning**, never as a
  block: the person decides.
- Documents are kept as they are and are also seen in **Files**, in the "Expenses" folder.
- In **Statements** you upload the statement you download from your bank and see which **charges** have no
  invoice: each charge is matched with an uploaded expense of the same amount and a nearby date, and what
  does not match is justified by uploading its invoice or marking that it needs none.

### Who uses it
<!-- from WORKBOOK.md sha256:dc881397636d -->

- The **owner**, the **administrator** and the **manager** upload, review, confirm, correct and delete
  unconfirmed expenses, change suppliers and see the balance.
- The **accountant** sees the expenses, the suppliers and the balance, without changing anything.
- The **employee** does not see it.
- Only the **owner** and the **administrator** see **Statements**: a statement carries more than the expenses
  (payroll, transfers to people), so neither the manager nor the accountant get it.

## Reference adopted
<!-- from WORKBOOK.md sha256:efdbb4b84261 -->

It is the expenses app with a review queue of Holded, Quipu, QuickBooks, Xero and Odoo: the document is
dropped, the AI reading proposes the data and the person checks them in a queue before they count. The
statuses are Holded's ("Analysing", "Review", "Confirmed"). The identical file is stopped on upload,
without spending a reading, as in AutoEntry and Dext; the same invoice (supplier, number and year) warns
with a way out, as in AutoEntry, Xero, Holded and Quipu, because the number is read by an AI and may be
wrong.

The data of an expense are those of the register of received invoices (Spanish VAT Regulation, art. 64):
the consecutive register number, the date, the supplier with its tax ID, the base, the rate and the VAT
of each VAT rate, and the total. The categories are the expense subgroups of the Spanish chart of
accounts (60 and 62), the ones accountants use: Goods and materials, Utilities, Rent, Professional
services, Repairs and maintenance, Insurance, Advertising, Transport, Bank fees and Other.

Comparing with the bank is how Xero, Odoo, Sage and Declarando do it when there is no connection to the
bank: the statement is uploaded as a file. The matching is QuickBooks's: the same amount and the expense's
date between 90 days before and 20 after the charge, one to one, with the description to break a tie, as
Holded and Quipu do. What does not match stays in sight to upload its invoice or leave it out ("no invoice
needed"), and "Not this one" undoes a wrong match.

## Before you start
<!-- from WORKBOOK.md sha256:d0597da0b7df -->

- Expenses needs **Invoicing**: the income and the output VAT of the balance come from it, and turning
  Expenses on turns it on.
- Reading spends **one assistant message** of the plan per document. With the month's messages used up
  you can still upload and fill in by hand.
- Documents count in the **plan's space**, like those of Files, with a limit of 25 MB per file.

## Screens
<!-- from WORKBOOK.md sha256:7633b2b07c75 -->

Expenses opens from **"My apps"** on its list of **Expenses**, as Invoicing opens on its list of invoices. Its screens
are the tabs at the bottom, as in the other apps: Expenses, Suppliers, Statements, Dashboard and Settings (this one,
only for whoever may change the settings); the review of an expense opens from the list. The Dashboard is the app's
report, with the balance in it, and it also opens from the balance panel on the Home.

### Dashboard
<!-- from WORKBOOK.md sha256:4e933177ed21 -->
The app's report for the period you choose (month, quarter, half-year, year or between two dates): what comes in, what
goes out, the result and what is pending payment to suppliers, with the VAT to pay as an estimate. Below, what is left
to review, the expenses by month and by category, the suppliers you spent most on and the next due dates; the expense
figures, a category or a supplier open the list with those expenses.

#### Detail
<!-- from WORKBOOK.md sha256:dc8d50b27001 -->
The app's report, with a single period for the whole page: Month, Quarter, Half-year or Year, with arrows to the
previous and the next period, also of past years, or "Dates", with a start date and an end date instead of the
arrows; it opens on the current month and everything counts by the issue date. The period goes in the address.
From top to bottom:
- the period's figures: Income, Expenses, Result (with "Positive result" or "Negative result") and Pending
  payment to suppliers, with how many expenses they are;
- below, "To review" and "No invoice data", of all dates; for whoever sees the bank, "Charges without invoice" of the
  period (EXPENSE-F29); and Output VAT, Input VAT and VAT to pay (or, if it comes out in your favour, VAT to
  offset), as an estimate;
- the expenses by month in bars, for the twelve months up to the period's last one, which is highlighted;
- the expenses by category and the suppliers you spent most on (the first five);
- the latest documents to review and the next due dates.

"Expenses", "Pending payment", "To review" and "No invoice data" open the list with those expenses (the last
three, on "All dates"); a category or a supplier, the list of that period filtered by it; with "Dates", the list
opens on those same dates; a document to review
or a due date, its expense. The expenses by month, the latest to review and the next due dates carry a button
that opens the list with all of them.

#### On the Home
<!-- from WORKBOOK.md sha256:0bed140feef8 -->
A panel with the balance — income, expenses and result — of the period chosen in it (Month, Quarter, Half-year, Year or "Dates", with the same selector as the Dashboard), and the expenses to review and still to pay; it opens the app's Dashboard on that period.

### Expenses
<!-- from WORKBOOK.md sha256:dba8b324d737 -->
The list of what was received, newest first, with its supplier, its date, its total, its status ("Reading", "To
review" or "Confirmed") and whether it is paid. Above it you choose the period and see what was spent, what is pending
payment and what is overdue; you search by supplier, tax ID or number, or filter. With the icon buttons you upload
invoices and receipts or take a photo, and on a computer you can also drop them on the screen; tapping a row opens its
review, with the document on one side and its data on the other, to confirm it.

#### Detail
<!-- from WORKBOOK.md sha256:733ae9c90138 -->
The list of what was received, newest first: Supplier, Register, Number, Date ("Nov 30, 2026",
or "11/30/26" when its column is narrow), Base, VAT, Total, Status
("Reading", "To review" or "Confirmed") and Payment ("Paid" or "Pending", with its due date); Supplier,
Number, Date, Total, Status and Payment sort the whole list when their header is tapped; while a
document is being read, its base and VAT show "—". On a phone the supplier and the total stay in sight, and
the rest shows when the row is opened; with more width the status, the date and the payment come in first.
Above it, the period: Month, Quarter, Half-year, Year, "Dates" (a start date and an end date, without arrows)
or "All dates", with arrows to the previous and the next period; it opens on the current month. Below it, three
figures with what the list adds up to: "Spent", "Pending payment" and "Overdue"; tapping one leaves those expenses in
the list (EXPENSE-F10). Search by supplier, tax ID or number, and filters by status ("Reading", "To review",
"Confirmed", "Pending payment" or "Overdue"), kind (invoice or receipt), category, payment, supplier and "No invoice
data". Icon buttons to **upload** (pick one or several PDFs or
images) and to **take a photo**. On a computer, files can also be dragged and dropped anywhere on the screen: while they are
dragged, the whole screen darkens as behind a window and a card in the middle shows an icon, "Drop your invoices and
receipts here" and the formats; on a phone or a tablet there is no dragging. With no expenses, the list invites to drop them or to use the upload button. An expense to review that may be a duplicate carries the mark
"Possible duplicate", and one whose reading found no invoice datum, "No invoice data". Tapping a row opens the review;
after uploading a single document, its review opens by itself.

#### Expense review
<!-- from WORKBOOK.md sha256:4baffaeb3933 -->
The document on one side and the form on the other (on a phone, or on the tablet with the assistant beside it, the
document folded on top). The document zooms in and out from its bar: a photo always keeps its proportions
and, zoomed in, can be scrolled through whole. Fields:
Kind ("Invoice" or "Receipt"), Supplier (name and tax ID), Number, Date, one row per VAT rate (Base,
Rate and VAT), Withholding (rate and amount), Total, Category, Payment ("Paid" or "Pending" and Due
date). With VAT rows, the total is worked out by the program: the sum of bases and VAT less the
withholding. While the
document is being read, it is already in view and the data show in grey with "This expense is still being
read"; when the reading ends, the form fills in by itself, without reloading. While the expense is to review, if the reading could not be done, the reason shows on top and
the form stays empty to fill in by hand, and if it may be a duplicate, the warning shows on top with the expenses it
matches; a confirmed expense shows neither. To whoever only sees the expenses, the warning says why it was not read or
that it may be a duplicate, offering nothing to do.
Actions: "Confirm", "Discard" (only unconfirmed), "Mark as paid", "Read again" (if the assistant did not
answer or the messages ran out) and opening the document. If the expense goes with a charge of the bank statement,
"Payment seen in the statement" shows under the form with the charge's date and description.
Each expense is a page of its own, with its address: a reload or its link, also in another tab, brings it back as it
was. In the bar, **Copy link** (only the icon) copies that address and says "Link copied", also for whoever only sees
the expenses; "All reviewed", at the end of the queue, is no expense and does not carry it.

#### In Files
<!-- from WORKBOOK.md sha256:a8deb48392e3 -->
The **"Expenses"** folder, with one folder per year and, inside, "Received invoices" and "Receipts".
Each document is named `<date> <supplier> <number>` and carries "Open the expense". In Files they are
only seen and downloaded: renaming, moving or deleting them is done from the expense.

### Suppliers
<!-- from WORKBOOK.md sha256:fd87ee9fd703 -->
The list of suppliers (name, tax ID and how many expenses they have, each column sorting it) and their card, where the name and
the tax ID are changed. A supplier is born when its first expense is confirmed. The card opens in a window over the
list, with an address of its own: a reload or its link, also in another tab, brings it back open, and on a phone it
fills the screen. On top, beside close, **Copy link** (only the icon) copies that address and says "Link copied". The
browser's or the phone's back closes it and leaves the list as it was.

### Statements
<!-- from WORKBOOK.md sha256:9350739c23d3 -->
Here you upload the statement you download from your bank (Excel, CSV, PDF or photo) and see its charges, starting
with those without an invoice. Each charge is matched with the expense of the same amount and a nearby date; to the one
that does not match you upload its invoice, link it to an expense or mark that it needs none. In "Statements" are the
statements uploaded, which are deleted with their charges.

#### Detail
<!-- from WORKBOOK.md sha256:c3f8c1efc8dd -->
Two lists chosen at the top, "Charges" and "Statements", with an icon button to **upload a statement**
(Excel, CSV, PDF or photo); on the computer, the statement can also be dragged and dropped anywhere on the screen.

- **Charges**: what went out in the statements uploaded, newest first: Date, Description (with who was paid and
  the bank's remarks under it, when the statement brings them), Amount, Status ("No invoice", "With invoice" or "No
  invoice needed"), Invoice (the expense it matches, named as Expenses names it, by its supplier or, while it is not
  read yet, by its document, with its number and its date, and under it the difference when its amount is not the
  charge's) and Statement. It opens on "No invoice";
  search by description, payee or remarks and filters of status, statement and dates, which go in the
  address, as the list open does. Date, Description and Amount sort it. On the phone the description and the
  amount stay in sight. Icon actions: on a charge without invoice, **upload the invoice**, **link to an expense**
  and **no invoice needed**; on one with an invoice, **Not this one**, and its invoice opens the expense; on one that
  needs none, **invoice needed**.
- **Statements**: the statements uploaded, last first: Name, Uploaded, Period (the date of the first
  charge and of the last), Charges (how many it had) and Status ("Reading", "Read" or "Not read", with its reason). Tapping one opens its charges; the icon action
  **delete** removes it with its charges.

### Settings
<!-- from WORKBOOK.md sha256:da21ef439198 -->
Two sections, side by side when they fit, with a single "Save":
- **Sending to the accountant**: "Send the expenses of each period", "Send to" (one or more people of the business with
  an email, "Name · email", with the note "People of the business. Invite your accountancy firm to the business to choose
  it.") and "Every" (month or quarter). Below, the next sending with its period and the last one made: to
  how many emails it went and, if one did not go, why.
- **Payment reminders**: "Remind me of the expenses to pay" and "Days before the due date". Below, how many
  expenses are overdue now and how many fall due within that time.

## States of each screen
<!-- from WORKBOOK.md sha256:897c24840b7c -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" in the list, the suppliers and Settings; on the Dashboard, each figure, the chart and each list are painted in grey until they arrive, and on changing the period the previous one's figures never show; in the review, the document and the form are painted as they arrive. |
| Reading | The expense shows in the list with "Reading" and updates by itself, without reloading, when the reading ends. In the review, the document is in view and the data show in grey until it ends; then the form fills in by itself. |
| Empty | In a period without expenses, "No expenses in this period"; in "All dates", "No expenses yet"; both with upload and take a photo. With a search or a filter, "No results". On the Dashboard, the figures of a period with nothing show zeros; without confirmed expenses, the categories and the suppliers say "No confirmed expenses in this period"; without due dates, "No upcoming due dates", and with nothing to review, "Nothing left to review". |
| Error | "The expenses could not be loaded" with the reason and "Retry"; a failure never shows as an empty list. On the Dashboard, "The balance could not be loaded" with the reason and "Retry"; the figure or the block that could not be loaded says so with "Retry", without covering the others. In Settings, "The settings could not be loaded" with the reason and "Retry". In Statements, "The charges could not be loaded" or "The statements could not be loaded", with the reason and "Retry". |
| Statements empty | Without statements, "You have not uploaded any statement yet", with upload; with statements and no charge without invoice, "No invoice is missing"; with a search or a filter, "No results". |
| Reading not done | The reason, in view in the review: the month's assistant messages are used up, the document could not be read, it is too large to read or the assistant did not answer. The expense stays "To review" to fill in by hand. |
| No invoice data | The reading ended without a failure but read no datum: the review says "We could not find invoice data in this document." and "You can fill it in by hand.". The expense stays "To review" and in the list carries the mark "No invoice data". |
| Another currency | The document is in a currency other than the business's: the review says "This document is in USD" (its own) and "Write its amounts in EUR: what your bank charged." (the business's). The reading leaves its amounts empty and the expense stays "To review". |
| App inactive | "This app is not available in this business" (BASE-F26). |
| No permission | What the person cannot do does not appear; arriving by another door, "You don't have permission". On the Dashboard, whoever does not see the business's figures has "You do not have permission to see business figures" and "The balance is hidden, not zero." instead of the period, the figures, the chart and the breakdowns, never zeros, and still sees "To review", "No invoice data" and the latest to review. |

## Flows
<!-- from WORKBOOK.md sha256:1788af5acc8d -->

| ID | Flow | Status |
|---|---|---|
| EXPENSE-F01 | Upload invoices and receipts | done |
| EXPENSE-F02 | Take a photo of an invoice or a receipt | done |
| EXPENSE-F03 | Read the document and propose its data | done |
| EXPENSE-F04 | Review and confirm an expense | done |
| EXPENSE-F05 | Decide on a possible duplicate | done |
| EXPENSE-F06 | Fill in by hand an expense that could not be read | done |
| EXPENSE-F07 | Discard an unconfirmed expense | done |
| EXPENSE-F08 | Correct a confirmed expense | done |
| EXPENSE-F09 | Mark an expense as paid | done |
| EXPENSE-F10 | See the expenses and the ones left to review | done |
| EXPENSE-F11 | See and correct a supplier | done |
| EXPENSE-F12 | See the balance of income and expenses | done |
| EXPENSE-F13 | See the period's balance on the Home | done |
| EXPENSE-F14 | See the expenses' documents in Files | done |
| EXPENSE-F15 | Ask the assistant about the expenses and the balance | done |
| EXPENSE-F16 | Pick up a reading left half-way | done |
| EXPENSE-F17 | Read a document again | done |
| EXPENSE-F18 | Send the expenses to the accountant every month or every quarter | done |
| EXPENSE-F19 | Remind of the expenses to pay | done |
| EXPENSE-F20 | Upload the bank statement in Excel or CSV | done |
| EXPENSE-F21 | See the bank charges and the ones without invoice | done |
| EXPENSE-F22 | Match the charges with the expenses | done |
| EXPENSE-F23 | Upload the invoice of a charge | done |
| EXPENSE-F24 | Mark that a charge needs no invoice | done |
| EXPENSE-F25 | Let go of a wrongly matched expense | done |
| EXPENSE-F26 | Delete a statement | done |
| EXPENSE-F27 | Read a statement in PDF or a photo | done |
| EXPENSE-F28 | Link a charge with an expense already in Expenses | done |
| EXPENSE-F29 | See on the Dashboard the bank charges without invoice | done |
| EXPENSE-F30 | Fill in the business's own fields on a supplier and search by them | done |

### EXPENSE-F01 Upload invoices and receipts
<!-- from WORKBOOK.md sha256:a409f34a42a0 -->
Status: done
Actor: owner, administrator, manager
Screen: Expenses
Steps:
1. In **Expenses**, drop one or several PDFs or images anywhere on the screen (on the rows, the empty list, the
   space below it, the top bar or the menu), or tap the upload button and pick them. If the drag leaves the
   window or Escape is pressed, nothing is uploaded.
2. The list moves to "All dates", with no search or filters, because a document not read yet has no
   date, and each file shows at once on top as an expense "Reading".
3. With a single file, as soon as it is uploaded its review opens: the document in view and
   the data in grey while it is read, which fill in by themselves when the reading ends. With several, they
   stay in the list and each one is reviewed from it.
4. The reading goes on apart: the person can keep working or upload more. While any is left
   to read, "Reading N of M" shows above the list, and it goes once none is being read any more, also when
   one of them was discarded meanwhile.
In: the files, up to 25 MB each.
Out: one expense "Reading" per file, with the document kept as it is; Expenses announces each one
(`expense.expense.uploaded`). A file identical to one already uploaded (the same content, whatever its
name) makes no other expense and spends no reading: "That file was already uploaded" and, if it was the
only one, the expense that exists opens; in a batch, the notice carries "Open expense". Two different
files with the same name are two expenses.
If it fails: a file over 25 MB, "That file weighs more than 25 MB"; with no space left in the plan,
"There is no space left for that file", with the plan's space; in both cases nothing of that file is
kept and the others go on. If it was the only one, no review opens: the failure stays in the list with
"Retry".
Involved: EXPENSE-F03, EXPENSE-F04, EXPENSE-F05, BASE-F40

### EXPENSE-F02 Take a photo of an invoice or a receipt
<!-- from WORKBOOK.md sha256:2c27fe7ece26 -->
Status: done
Actor: owner, administrator, manager
Screen: Expenses
Steps:
1. In **Expenses**, on the tablet or the phone, tap the camera button: the device's camera opens.
2. Take the photo and accept it: it uploads like any document and its review opens while it is read.
3. For the next document, go back to the list and repeat.
In: the photo, as the device takes it.
Out: the same as EXPENSE-F01. The photo is kept as it is; to be read it is sent smaller.
If it fails: the same as when uploading a document; without camera permission, the device says so and a photo
already taken can be picked.
Involved: EXPENSE-F01, EXPENSE-F03, EXPENSE-F04

### EXPENSE-F03 Read the document and propose its data
<!-- from WORKBOOK.md sha256:a8491ee3a8fa -->
Status: done
Actor: the system
Screen: none (the result is seen in Expenses and in the review)
Steps:
1. After a document is uploaded, the Hub sends it to be read apart, never while the person waits: the
   whole PDF, or the photo made smaller.
2. The reading returns the data of the form: kind, supplier and tax ID, number, date, VAT rows,
   withholding, total, category and payment.
3. The Hub keeps what was read as a proposal, works out the total from the VAT rows, leaves the
   expense "To review" and checks whether it may be a duplicate. The list and the review
   that are open update by themselves. The total printed is what was paid: if the document brings a single VAT
   row that does not add up to it (a base read with the VAT inside), that row's base is the total less its VAT,
   plus the withholding. If the document is in a currency other than the business's, the expense keeps that currency
   and the reading writes none of its amounts (the VAT rows, the withholding and the total), which the person writes
   in the business's currency: nothing is converted. A document that does not say it is paid does not change the
   payment: an expense already "Paid" (uploaded from a bank charge, for instance) stays so.
In: the document kept in EXPENSE-F01; one assistant message of the plan.
Out: the expense "To review" with the data proposed; Expenses announces it (`expense.expense.read`). A
datum the reading could not read, or that does not hold (a date that does not exist, a VAT rate outside
0 to 100, a category not on the list), stays empty to be filled in. An invoice in which the reading
finds no VAT but does find the total (one from a supplier outside Spain, an exempt fee) comes with one
row at 0 % whose base is the total (plus the withholding, if it carries one), instead of leaving "VAT
rates" without rows; a receipt with no VAT read stays without rows. If it read no datum at all (the
document is neither an invoice nor a receipt), the review says "We could not find invoice data in this
document." and "You can fill it in by hand." (EXPENSE-F06), and in the list it carries the mark "No invoice
data", by which it is filtered (EXPENSE-F10).
If it fails: if the assistant is busy for a moment, the expense stays "Reading" and is sent again a few
minutes later, up to three times; if it still does not answer, it stays "To review" with
"The assistant did not answer". What waiting does not mend leaves the expense "To review" with no
proposal and its reason in view: the month's messages used up, a document that cannot be read (a file
that is not a PDF or an image, a damaged or protected one, one the assistant refuses) or a PDF over
9 MB. What cannot be read is never sent and spends no message. It is filled in by hand
or, if the assistant did not answer or the messages ran out, read again.
Involved: EXPENSE-F01, EXPENSE-F05, EXPENSE-F06, EXPENSE-F16, EXPENSE-F17

### EXPENSE-F04 Review and confirm an expense
<!-- from WORKBOOK.md sha256:85face742805 -->
Status: done
Actor: owner, administrator, manager
Screen: Expense review
Steps:
1. In **Expenses**, tap an expense "To review": it opens with the document beside the form, or above it
   when the screen leaves no room for both (the phone, or the tablet with the assistant beside it). After
   uploading a single document it opens by itself, and the form fills in as soon as the
   reading ends. That page has an address of its own: with **Copy link**, in the bar, it goes to another person, who
   opens it as it is if they can see the expenses.
2. Check what was proposed against the document and correct what is needed. In a VAT row, the VAT is
   worked out from the base and the rate (at 0 %, 0) as long as it is not typed by hand. So is the total:
   with VAT rows it is the sum of bases and VAT less the withholding as long as it is not typed by hand, and
   a total typed that does not add up to them shows "The total does not add up" with the one the rows give.
   The VAT rate and the withholding % are typed with a comma or a point ("5,2" is 5.2 %) and shown like
   the other figures of the language ("21", "5,2" in Spanish).
3. Tap "Confirm", or Enter in a text field. The expense gets its register number, the next of the
   year, and counts in the balance from that moment. In "Document type" and "Payment", Enter only picks
   the option, and in the date it opens the calendar. Once confirmed, the next one to review opens; after the
   last one "All reviewed" shows, with how many expenses were registered in that run, their total and their input
   VAT. It is only for that moment: the expense, opened again, shows its document and its data.
4. If the supplier had no card (by its tax ID; without tax ID, by its name), it is created.
In: the expense "To review".
Out: the confirmed expense, with its year and its register number; Expenses announces it
(`expense.expense.confirmed` and, with a new supplier, `expense.supplier.created`). Confirming again an
expense already confirmed changes nothing.
If it fails: a datum that is missing or does not hold shows under its field, also the base, the rate or
the VAT of a row, and nothing is confirmed; what has no field in the form shows in a notice. The
supplier, the date and the total (or the VAT rows) are always needed; for an invoice, also the number
and at least one VAT row: with none, under "VAT rates" it says "Add at least one VAT line. If the
invoice has no VAT, use 0%.". The supplier's tax ID is not needed: the invoice of a foreign supplier may
carry none. A field's reason goes as soon as that field is corrected, also those
of a row's VAT and of the total when the program works them out; going from "Invoice" to "Receipt"
takes away those of the number and of the VAT rows, and going to "Invoice", the total's; adding a VAT row
takes away "Add at least one VAT line", and removing a row, the reasons of that row and of the ones after
it. Tapping "Confirm" again says again what is still missing. If "Confirm" is refused, what was changed
meanwhile is still in the form. If it may be a duplicate, the possible duplicate warning shows. An expense still being read: "This expense is still being read".
A link to an expense that no longer exists, also one copied wrong: "This expense no longer exists", with no "Retry".
Leaving the review with a correction not saved, also that of a confirmed expense, first asks "Discard
changes?": "Keep editing" keeps it and "Discard changes" leaves without it, and the expense, opened again, shows as
saved. Going to another expense with the arrows does not ask, and the correction is still there on coming back to
it; leaving the review from that other expense does ask about it, and with "Discard changes" the first one also shows
as saved. When leaving because that other expense is discarded, "Keep editing" takes you to the first
one, with its correction.
Involved: EXPENSE-F01, EXPENSE-F05, EXPENSE-F11, EXPENSE-F12

### EXPENSE-F05 Decide on a possible duplicate
<!-- from WORKBOOK.md sha256:e11812e51dc0 -->
Status: done
Actor: owner, administrator, manager
Screen: Expense review
Steps:
1. An invoice to review from the same supplier (by its tax ID; without tax ID, by its name), with the same
   number and of the same year as another expense, or a receipt without number with the same supplier, date
   and total, shows with the warning "Possible duplicate" and the expenses it matches.
2. The person picks "Discard" or "It's another invoice", which confirms the expense all
   the same.
In: the expense to review and those that match it, confirmed or to review.
Out: that of EXPENSE-F07 or that of EXPENSE-F04. Once confirmed, neither it nor the confirmed expenses it matched
carry the mark or the warning, also after reloading; one to review that matches keeps it until it is decided on.
If it fails: the same as when confirming or discarding an expense.
Involved: EXPENSE-F03, EXPENSE-F04, EXPENSE-F07

### EXPENSE-F06 Fill in by hand an expense that could not be read
<!-- from WORKBOOK.md sha256:59a914ee8a1a -->
Status: done
Actor: owner, administrator, manager
Screen: Expense review
Steps:
1. In **Expenses**, tap an expense "To review" with no proposal: on top it says why it was not read or,
   if the reading ended without reading any datum, "We could not find invoice data in this document." and
   "You can fill it in by hand.".
2. Fill in the form looking at the document and tap "Save" to go on later, or "Confirm". What is changed
   while it saves stays as typed, unsaved until the next "Save".
In: the expense "To review" with its reason, or with no datum read.
Out: the expense with the data written; Expenses announces it (`expense.expense.updated`), and on
confirming, that of EXPENSE-F04.
If it fails: the same as when confirming an expense.
Involved: EXPENSE-F03, EXPENSE-F04

### EXPENSE-F07 Discard an unconfirmed expense
<!-- from WORKBOOK.md sha256:797a479bf06e -->
Status: done
Actor: owner, administrator, manager
Screen: Expense review
Steps:
1. In the review of an unconfirmed expense, tap "Discard": "Discard this expense and its document?"
   shows.
2. Tap "Discard" to confirm ("Cancel" deletes nothing). You are back on the list as you left it, with
   its period, its filters and its search, also if you reached the expense with the arrows of the review,
   and the expense is gone, without the review ever saying that it could not be loaded.
In: an expense "Reading" or "To review".
Out: the expense and its document, deleted; Expenses announces it (`expense.expense.discarded`). If it
was being read, the reading that arrives afterwards does nothing.
If it fails: a confirmed expense is not discarded: "This expense is already confirmed". If it no longer
exists, "This expense no longer exists".
Involved: EXPENSE-F05

### EXPENSE-F08 Correct a confirmed expense
<!-- from WORKBOOK.md sha256:70cebcf9a006 -->
Status: done
Actor: owner, administrator, manager
Screen: Expense review
Steps:
1. Open a confirmed expense and change what is needed. It no longer shows why it could not be read, "Read
   again" or the possible duplicate warning.
2. Tap "Save". The expense keeps its register number; the balance, Files and the supplier update.
In: the confirmed expense.
Out: the corrected expense; Expenses announces it (`expense.expense.updated`). If the corrected supplier
has no card (by its tax ID; without tax ID, by its name), it is created (`expense.supplier.created`). Saving without changing anything
announces nothing.
If it fails: a confirmed expense cannot be left without a datum confirming needs: it
shows under its field, goes as soon as it is corrected and nothing is saved.
Involved: EXPENSE-F04, EXPENSE-F14

### EXPENSE-F09 Mark an expense as paid
<!-- from WORKBOOK.md sha256:d52473582090 -->
Status: done
Actor: owner, administrator, manager
Screen: Expenses, Expense review
Steps:
1. In the list or in the review of a pending expense, tap the paid button.
2. The expense becomes "Paid" and no longer counts as pending payment.
In: an unpaid expense.
Out: the paid expense; Expenses announces it (`expense.expense.paid`). An expense matched with a charge of the bank
statement is already paid by itself (EXPENSE-F22). Marking again one already paid changes nothing. To leave it pending again, the expense is corrected (EXPENSE-F08).
If it fails: an expense still being read: "This expense is still being read".
Involved: EXPENSE-F08, EXPENSE-F12

### EXPENSE-F10 See the expenses and the ones left to review
<!-- from WORKBOOK.md sha256:b66280daa792 -->
Status: done
Actor: owner, administrator, manager, accountant
Screen: Expenses, Dashboard
Steps:
1. Open **Expenses**: the list of the current month shows, newest first, 50 per page (up to 100), with the
   base, the VAT and the total of each expense. The current month is the business's, and it moves to the next
   one by itself at midnight while the screen stays open; on the Dashboard and the Home's panel too.
2. Change the period: Month, Quarter, Half-year or Year, with arrows to the previous and the next one,
   also of past years; "Dates", with whatever start date and end date you want (on choosing it, those of
   the period you had come up), or "All dates". The dates are the document's issue dates, never when it was
   uploaded or confirmed; a document still being read has no date and only shows in "All dates".
3. Above the list, three figures say what it adds up to with its search, its filters and its period, but its
   status: "Spent", the total with VAT of the confirmed expenses; "Pending payment", what is still to pay of them;
   and "Overdue", the part of that whose due date has passed, on the business's day. Each figure says how many
   expenses it counts, the same ones its status leaves in the list. Tapping "Spent" leaves the confirmed ones;
   "Pending payment", the ones still to pay, and "Overdue", the overdue ones; tapping the picked figure again shows
   them all. The figure of what the list shows comes picked. On a phone each figure takes its own row, with the whole
   amount. Whoever does not see the business's figures has no strip.
4. Search or filter, and tap an expense to open it. The status "Pending payment" leaves the confirmed expenses not
   paid yet, and "Overdue", those of them whose due date has passed: the same rule as their figures and as the
   Dashboard's "Pending payment".
5. Or open the **Dashboard** tab: it gives "To review" and "No invoice data", the latest documents to review
   and "Pending payment". Tap "To review", "No invoice data" or "Pending payment" to see only those in the
   list, across all dates (with "Pending payment", its figure comes picked), or tap a document to review it.
In: the business's expenses.
Out: nothing saved. The figures move by themselves when an expense is confirmed, corrected or paid. A period without
expenses says "No expenses in this period".
If it fails: "The expenses could not be loaded" with the reason and "Retry"; if the figures cannot be read, each one
says so with "Retry", and the list stays.
Involved: EXPENSE-F04

### EXPENSE-F11 See and correct a supplier
<!-- from WORKBOOK.md sha256:87a349592ddb -->
Status: done
Actor: owner, administrator, manager; the accountant only sees it
Screen: Suppliers
Steps:
1. Open **Suppliers** and tap one: its name, its tax ID and its expenses. That window has an address of its own: with
   **Copy link** it goes to another person, who opens it as it is, and back closes it.
2. Change the name or the tax ID and tap "Save".
In: the supplier.
Out: the changed supplier; Expenses announces it (`expense.supplier.updated`). The expenses already
registered keep the name and tax ID of their document.
If it fails: a tax ID another supplier already has, "There is already a supplier with that tax ID.",
under the tax ID; an empty name shows under its field. Each reason goes as soon as its field is
corrected. The link of a supplier that no longer exists says "This supplier no longer exists." and leaves the list;
whoever only sees the suppliers (the accountant) sees the list, without the window.
Involved: EXPENSE-F04

### EXPENSE-F12 See the balance of income and expenses
<!-- from WORKBOOK.md sha256:2f46255b0589 -->
Status: done
Actor: owner, administrator, manager, accountant
Screen: Dashboard
Steps:
1. Open **Expenses** and tap the **Dashboard** tab: it shows the current month. Pick the period type (Month,
   Quarter, Half-year or Year) and move to the previous or the next one with the arrows, also to past years; or
   pick "Dates" and set the start date and the end date, for example from 1 July to 30 June for a fiscal year
   that is not the calendar one (on choosing it, those of the period you had come up). On changing to another
   type, the current period of that type comes up if the one on view holds the business's today (from "Q4" to
   "Month", the current month), and otherwise the one where the period on view starts (from "Q2" to "Month",
   April). The period stays in the address: reloading or sharing the link shows the same one.
2. Look at the figures, the expenses by month, the expenses by category, the suppliers you spent most on and
   the next due dates. Tap a category or a supplier to see its expenses of the period in the list, on the
   same dates.
In: Invoicing's income for the same period (INVOICE-F45, INVOICE-F46) and the confirmed expenses by their
issue date, never by when they were uploaded or confirmed: a March invoice confirmed in December counts
in March, in the first quarter, in the first half-year and in its year.
Out: nothing saved. The figures:
- Income: Invoicing's for the period, without VAT.
- Expenses: of each confirmed invoice, its bases; of each confirmed receipt, its total, because its VAT
  is not deducted.
- Result: income less expenses. It is what the business is left with once its VAT is settled: the VAT to pay is
  already taken off and the VAT to offset, already counted.
- Output VAT (from Invoicing), input VAT (the VAT of the confirmed invoices, never of receipts) and their
  difference, as an estimate: "VAT to pay" if the output VAT is larger, or "VAT to offset", as a
  positive amount, if the input VAT is larger.
- Pending payment: the total of the confirmed unpaid expenses, of any date, and how many they are.
- Upcoming due dates: the ten confirmed unpaid expenses with the nearest due date, of any date, overdue ones
  first.
- Expenses by month: those of each of the twelve months up to the period's last one, counted as Expenses.
- Expenses by category and suppliers you spent most on: the period's expenses, counted as Expenses; of the
  suppliers, the five you spent most on.
If it fails: "The balance could not be loaded" with the reason and "Retry". A period that has not started yet,
also dates that start after today, is not a failure: "That period has not started yet." shows under the period
picker and each block of the period says there is no data, with no "Retry"; "Pending payment" and the upcoming
due dates, which are of any date, stay in view. If what is pending cannot be loaded, its figure and the upcoming
due dates say so with their own "Retry", without touching the rest.
Involved: INVOICE-F45, INVOICE-F46, EXPENSE-F04, EXPENSE-F13

### EXPENSE-F13 See the period's balance on the Home
<!-- from WORKBOOK.md sha256:ec91d081f716 -->
Status: done
Actor: owner, administrator, manager, accountant
Screen: Home
Steps:
1. Open the **Home**: the balance panel gives the income, the expenses and the result of the period, with the
   same selector as the app's Dashboard: Month, Quarter, Half-year or Year, with arrows to the
   previous and the next one, or "Dates", with a start date and an end date.
2. Choose another kind of period: it comes up as on the Dashboard, the panel remembers it on this
   device and, each time you come back to the Home, also from another screen, it opens on the current period of
   that kind. The dates chosen with "Dates" and the period reached with the arrows last for that visit.
3. Tap it to open the app's Dashboard on the same period.
In: the same as EXPENSE-F12, for the chosen period; if none was ever chosen, the current month.
Out: nothing saved in the business; the device remembers the kind of period, not the period reached with the
arrows nor the dates chosen.
If it fails: the panel says it could not be loaded, without covering the rest of the Home. A period that has not
started yet is not a failure: "That period has not started yet." shows under the period picker, the panel says
there is no data in that period and what is pending payment stays in view.
Involved: EXPENSE-F12

### EXPENSE-F14 See the expenses' documents in Files
<!-- from WORKBOOK.md sha256:6e0da7333fce -->
Status: done
Actor: owner, administrator, manager
Screen: Files
Steps:
1. In **Files**, open the "Expenses" folder: one folder per year with "Received invoices" and
   "Receipts".
2. Each document is named with its date, its supplier and its number; open it, download it or tap
   "Open the expense".
In: the confirmed expenses and their documents; an unconfirmed expense does not show here.
Out: nothing saved. Correcting an expense changes the name and the folder of its document without
moving it in the store; discarding it deletes it.
If it fails: the same as BASE-F72.
Involved: BASE-F136, BASE-F72, EXPENSE-F08

### EXPENSE-F15 Ask the assistant about the expenses and the balance
<!-- from WORKBOOK.md sha256:62d3be6d0045 -->
Status: done
Actor: owner, administrator, manager, accountant
Screen: the assistant
Steps:
1. Ask the assistant, for example "how much have I spent this quarter?", "how much did I spend in the
   first half of 2026?", "how much did I spend from 1 July 2025 to 30 June 2026?", "which invoices do I have
   to review?" or "what do I owe my suppliers?".
2. Ask for a change, for example "mark Iberdrola's March invoice as paid": the assistant shows the card
   and does it when you say yes.
3. Attach in the chat an invoice, a receipt or the bank statement, as a PDF or a photo, and ask it to keep it: it goes
   into Expenses or Statements as if you uploaded it yourself. With the invoice of a charge, say which charge it is.
4. Ask for an expense's document, for example "give me the document of the Iberdrola expense": it comes under its answer, with the
   button to download it.
5. Whoever sees the bank asks about the charges, for example "which bank charges have no invoice?", and asks to link one
   with its expense, let go of one that is not its own or mark that it needs no invoice. The card says the charge's
   description, day and amount. To delete a statement it also asks to type the confirmation word, and says how many
   charges are deleted with it.
In: the expenses, the suppliers, the balance, the statements and their charges, and the settings the person can see; and
the file they attach. The charges of a statement can also be written in the chat; an Excel or a CSV is imported in
Statements.
Out: that of each flow it asks for (EXPENSE-F01, EXPENSE-F04, EXPENSE-F07 to EXPENSE-F11, EXPENSE-F14, EXPENSE-F17 to
EXPENSE-F21 and EXPENSE-F23 to EXPENSE-F29). Asked how
much is left, the balance's result and, if at all, the VAT to pay or to offset apart, as in EXPENSE-F12. Beside the
result, the assistant reads what it is, in the person's language: "What the business is left with, the VAT to pay
already taken off" or "What the business is left with, the VAT to offset already counted".
If it fails: the same as in each flow; without permission, the assistant does not offer what cannot be
done. If the charge, the statement or the expense no longer exists, if that expense already goes with another charge or
if the document cannot be read again, it says so without showing the card.
Involved: EXPENSE-F01, EXPENSE-F04, EXPENSE-F09, EXPENSE-F12, EXPENSE-F14, EXPENSE-F17, EXPENSE-F21, EXPENSE-F23,
EXPENSE-F24, EXPENSE-F25, EXPENSE-F26, EXPENSE-F27, EXPENSE-F28

### EXPENSE-F16 Pick up a reading left half-way
<!-- from WORKBOOK.md sha256:da3cf99c8356 -->
Status: done
Actor: the system
Screen: none
Steps:
1. Every minute in which some expense "Reading" has its reading time run out (the notice was lost, the
   process stopped half-way or the assistant was busy), the Hub sends it to be read again as in
   EXPENSE-F03, up to three times.
2. With no expense "Reading", nothing is scheduled.
In: the expenses "Reading" with their time run out.
Out: that of EXPENSE-F03.
If it fails: that of EXPENSE-F03; an expense already sent three times that never came back stays "To review"
with "The assistant did not answer".
Involved: EXPENSE-F03

### EXPENSE-F17 Read a document again
<!-- from WORKBOOK.md sha256:3820f1de86fc -->
Status: done
Actor: owner, administrator, manager
Screen: Expense review
Steps:
1. On an expense "To review" that was not read because the assistant did not answer or because the
   month's messages ran out, tap "Read again".
2. The expense goes back to "Reading" and is read as the first time.
In: the expense "To review" with that reason.
Out: the expense "Reading"; Expenses announces it (`expense.expense.updated`) and, when it ends, that of
EXPENSE-F03. What was written by hand stays where the reading proposes nothing.
If it fails: with another reason (a document that cannot be read), "This document cannot be read again:
fill in the expense by hand". Whoever only sees the expenses (the accountant) reads why it was not read, without "Read
again" or "You can fill it in by hand".
Involved: EXPENSE-F03, EXPENSE-F06

### EXPENSE-F18 Send the expenses to the accountant every month or every quarter
<!-- from WORKBOOK.md sha256:f2f12005f966 -->
Status: done
Actor: owner, administrator, manager
Screen: Settings
Steps:
1. In Settings, turn on "Send the expenses of each period", choose in "Send to" the people of the business who get it
   and choose "Every": month or quarter. The listing leaves from ERPlora's address, so it only goes to people of the
   business, never to an email typed by hand; the accountancy firm, once invited to the business, is one more.
   If whoever sets it up has access to some connected account of the email inbox, Settings also offers "Send from":
   ERPlora on behalf of the business or one of those accounts. From an account, "Send to" becomes "Accountancy firm’s
   emails", where one or more emails are written separated by commas, and the help says which address the replies reach;
   back to ERPlora, only the people of the business stay among the recipients.
2. Tap "Save".
3. On the 1st of each month or of each quarter, each email receives the Excel listing of the confirmed
   expenses of the period that has just ended, by issue date, the same one downloaded from the list.
   From ERPlora, replies go to the owner's email; from an account, the listing leaves from it, as the person who chose
   it, and replies reach that account.
4. Settings says when the next sending is and of which period, and the last one made: to how many
   emails it went and, if one did not go, why.
In: one or more people of the business (by their email) or, from an account of the email inbox, the account and the
emails written; and the frequency.
Out: the settings saved; Expenses announces it (`expense.settings.updated`). Each period goes once to
each email, and the first to go is the one that ends after the sending is turned on or the frequency
changed. Turned off, no more go.
If it fails: an email that is not valid: "Enter a valid email address." under the field; one that is nobody's of the
business (through the API or the assistant): "From ERPlora's address the email only goes to someone of the business, who
forwards it."; turning it on without any email: "Write at least one email."; an account it may not send from: "You
cannot send from that address." under "Send from", and whoever has no access to the account chosen cannot change whom it
goes to either (the rest of the settings, yes). A sending that does not go stays in Settings with its reason (the email
takes no mail, the mail server did not answer, the business has no owner's email for the replies, it is no longer
anyone's email of the business, the address it leaves from no longer accepts its password or lost its permission at
Microsoft) and is not sent again by itself.
Involved: EXPENSE-F10, BASE-F138, EMAIL_INBOX-F20

### EXPENSE-F19 Remind of the expenses to pay
<!-- from WORKBOOK.md sha256:8a3219cea084 -->
Status: done
Actor: owner, administrator, manager
Screen: Settings
Steps:
1. In Settings, turn on "Remind me of the expenses to pay" and write how many days before the due date
   you want the reminder.
2. Tap "Save".
3. While there are unpaid confirmed expenses falling due within that time or already overdue, the bell
   says how many there are, and its button opens the list of the expenses pending payment.
4. On marking them as paid, the reminder goes down by itself.
In: the days before the due date (with 0, only those due today or already overdue).
Out: the settings saved; Expenses announces it (`expense.settings.updated`). The reminder is seen by
whoever may manage the expenses.
If it fails: a number that is not whole or is negative, its reason under the field.
Involved: EXPENSE-F09, EXPENSE-F10

### EXPENSE-F20 Upload the bank statement in Excel or CSV
<!-- from WORKBOOK.md sha256:3360e37c1a65 -->
Status: done
Actor: owner, administrator
Screen: Statements
Steps:
1. Download the account's statement from the bank in Excel (.xlsx) or CSV.
2. In **Statements**, drop it on the screen or press the upload button and choose it. The file is read on the
   device, without sending it whole or spending assistant messages.
3. "Import statement" shows the columns recognised (Date, Description and Amount, or Charge if the bank
   splits charges and credits; and in "Who was paid and remarks", those that say who was paid and what the bank
   notes, such as Beneficiary, Payee, Remarks or More data) and how many charges come out and of which dates.
   Change a column if it is not the right one.
4. Press "Import": the charges enter the list and are matched with the expenses.
In: the statement, with a header row; the rows before the header (the holder, the account) do not count.
Dates like `31/12/2026` or `2026-12-31` and amounts like `-1.234,56` or `-1234.56`.
Out: the statement with its **charges**, the rows with a negative amount (or with an amount in the
charges column), each one positive; the income is not kept. A charge already there (the same date,
description and amount, counted by times) is not repeated; if it now brings the payee or the remarks it lacked,
they are completed. "N charges added" shows and, if some were there already, how many. Expenses announces it
(`expense.statement.imported`).
If it fails: an old .xls, "This Excel is in the old format (.xls): open it and save it as .xlsx or
download the statement in CSV"; a file that cannot be read, "The statement could not be read"; without a
date or an amount column, or without any charge, "No charges with these columns" and nothing is imported;
with every charge uploaded already, "Every charge of this statement was there already" and the statement
is not kept.
Involved: EXPENSE-F21, EXPENSE-F22

### EXPENSE-F21 See the bank charges and the ones without invoice
<!-- from WORKBOOK.md sha256:77f50ba08e24 -->
Status: done
Actor: owner, administrator
Screen: Statements
Steps:
1. Open **Statements**: the list of the charges without invoice, newest first.
2. Change the status to see the ones with an invoice, the ones that need none or all; filter by statement
   or dates, or search by description.
3. On a charge with an invoice, tap its invoice to open the expense.
4. In **Statements**, tap a statement to see its charges.
In: the charges of the statements uploaded.
Out: nothing kept.
If it fails: "The charges could not be loaded" with the reason and "Retry".
Involved: EXPENSE-F20, EXPENSE-F23, EXPENSE-F24, EXPENSE-F25

### EXPENSE-F22 Match the charges with the expenses
<!-- from WORKBOOK.md sha256:db6fa804059e -->
Status: done
Actor: the system
Screen: none (it shows in Statements)
Steps:
1. When a statement is imported, and each time an expense is read, corrected, confirmed or discarded, the pairs are
   worked out again: each charge looks for the expenses with the same amount and the issue date between 90 days
   before and 20 days after the charge. The expenses to review and the confirmed ones count; an expense goes with one
   charge only.
2. A charge with a single possible expense, which is possible for no other charge, is matched with it.
3. If there are several, only the expense of the same day as the charge (the issue date equal to the charge's) is
   matched, one to one; and if several are still left, the only one whose supplier the description, the payee or the
   remarks name. Each pair made may leave another charge without doubt, and it is looked at again.
4. If there are still several, nothing is guessed: the charge stays "No invoice" and the expense without charge, for
   the person to upload the invoice from the charge or link it with its expense.
In: the charges and the expenses; the charges of a pair the person made and the rejected pairs do not count.
Out: the charges matched become "With invoice"; Expenses announces each one (`expense.charge.updated`).
Their expense becomes "Paid" if it was not yet, because the charge says the money went out already
(`expense.expense.paid`), and its review shows the charge's date and description. A pair that no longer meets the rule
is let go, and its expense goes back to "Pending" if the pair was what marked it. An expense discarded lets go of its
charge, which looks again.
If it fails: nothing is matched twice; a charge that does not match stays "No invoice". An expense
rejected with "Not this one" never goes back to that charge.
Involved: EXPENSE-F20, EXPENSE-F25, EXPENSE-F28

### EXPENSE-F23 Upload the invoice of a charge
<!-- from WORKBOOK.md sha256:3244a92010a9 -->
Status: done
Actor: owner, administrator
Screen: Statements
Steps:
1. On a charge without invoice, press the upload-the-invoice button and choose the PDF or the photo.
2. The document enters Expenses like any uploaded document, "Reading", and the charge becomes "With invoice" with
   that expense.
3. Review and confirm the expense as always.
In: a charge without invoice and the document, of up to 25 MB.
Out: the expense "Reading" tied to the charge and "Paid", as in EXPENSE-F22; this pair is the person's and matching never
works it out again. Expenses announces it (`expense.expense.uploaded` and `expense.charge.updated`). If the document was
uploaded already, that expense is tied.
If it fails: the same as when uploading a document; if the document is that of an expense that already goes with
another charge, "That invoice already goes with another charge" and it is not tied.
Involved: EXPENSE-F01, EXPENSE-F04

### EXPENSE-F24 Mark that a charge needs no invoice
<!-- from WORKBOOK.md sha256:f072edd02f3b -->
Status: done
Actor: owner, administrator
Screen: Statements
Steps:
1. On a charge without invoice that carries none (a bank fee, a tax, a payroll, a transfer), press the
   no-invoice-needed button: it becomes "No invoice needed".
2. To undo it, on that charge press the invoice-needed button: it goes back to "No invoice" and looks for
   a match.
3. A notice says what it is now, also where the Status column does not fit: 
   "COMISION MANTENIMIENTO: No invoice needed".
In: a charge.
Out: the charge marked or unmarked; Expenses announces it (`expense.charge.updated`). A charge that needs no invoice
touches no expense.
If it fails: a charge that no longer exists, "This charge no longer exists".
Involved: EXPENSE-F21, EXPENSE-F22

### EXPENSE-F25 Let go of a wrongly matched expense
<!-- from WORKBOOK.md sha256:1f16778e1262 -->
Status: done
Actor: owner, administrator
Screen: Statements
Steps:
1. On a charge with an invoice whose expense is not its own, also one linked by hand, press the
   Not-this-one button.
2. The charge lets go of that expense, which is never offered to it again, and looks for another;
   if there is none, it stays "No invoice".
3. A notice says what it is now, also where the Status column does not fit: 
   "RECIBO GESTORIA RUIZ: No invoice".
In: a charge with an invoice.
Out: the charge without that expense; the expense stays in Expenses and goes back to "Pending" if the matching was
what marked it as paid (one the person had marked stays "Paid"); Expenses announces it (`expense.charge.updated`
and, if the payment changes, `expense.expense.updated`).
If it fails: a charge that no longer exists, "This charge no longer exists".
Involved: EXPENSE-F22

### EXPENSE-F26 Delete a statement
<!-- from WORKBOOK.md sha256:d0bbf3c28acd -->
Status: done
Actor: owner, administrator
Screen: Statements
Steps:
1. In **Statements**, press the delete button of a statement: "Delete this statement and its charges?"
   shows.
2. Press "Delete" ("Cancel" deletes nothing).
In: a statement uploaded.
Out: the statement and the charges it brought, deleted; their expenses stay in Expenses, and those its charges had
marked as paid go back to "Pending". Expenses announces it (`expense.statement.deleted`).
If it fails: a statement that no longer exists, "This statement no longer exists".
Involved: EXPENSE-F20

### EXPENSE-F27 Read a statement in PDF or a photo
<!-- from WORKBOOK.md sha256:b25b86ab98e2 -->
Status: done
Actor: owner, administrator; the system
Screen: Statements
Steps:
1. In **Statements**, drop the statement in PDF or a photo, or press the upload button and choose it: it shows in
   **Statements** "Reading".
2. The Hub sends it to be read apart, as the document of an expense; the person can keep working.
3. When it ends, the statement becomes "Read" with how many charges were read and of which dates, and a notice says so
   on the screen, so that it can be seen whether one is missing. Its charges enter the list and are matched.
In: the statement, of up to 25 MB (a PDF is read up to 9 MB); one assistant message of the plan.
Out: the statement "Read" with its charges, the movements with a negative amount, made positive; the income is not
kept and a charge already there is not repeated. The file is deleted when the reading ends. Expenses announces it
(`expense.statement.uploaded` and `expense.statement.read`).
If it fails: the statement stays "Not read", with its reason and without any charge: the reading came back cut short
(a very long statement, which is uploaded in parts or in Excel), no charges were found, the month's messages are used
up, the file cannot be read or is too large, or the assistant did not answer after three sends. A file that is not a
PDF or an image: "A statement is read from a PDF or a photo; an Excel or a CSV is imported as it is". The same file
again gives the statement it already is. A file over 25 MB: "That file weighs more than 25 MB", and it is not
uploaded.
Involved: EXPENSE-F03, EXPENSE-F20, EXPENSE-F22

### EXPENSE-F28 Link a charge with an expense already in Expenses
<!-- from WORKBOOK.md sha256:1df4fdf3837e -->
Status: done
Actor: owner, administrator
Screen: Statements
Steps:
1. On a charge without invoice whose invoice is already in Expenses but was not matched (its amount is not the
   charge's, or several fitted), press the link-to-an-expense button.
2. "Link to an expense" shows a search over the expenses that go with no charge yet, the closest first: the amount
   nearest the charge's and, for the same amount, the nearest date. Each shows the supplier and the number, the date
   and the total; it searches by supplier or number.
3. Choose one and press "Link" ("Cancel" changes nothing).
In: a charge without invoice and an expense already read (to review or confirmed) that goes with no charge and was not
rejected for this one with "Not this one".
Out: the charge "With invoice" with that expense, which becomes "Paid" as in EXPENSE-F22; the person made the pair and
the matching never works it out again. "Not this one" undoes it (EXPENSE-F25). Expenses announces it
(`expense.charge.updated` and, if the payment changes, `expense.expense.paid`).
If it fails: with no expenses to link, "No expenses without a charge"; if the list could not be loaded, "Retry"; an
expense that already goes with another charge, "That invoice already goes with another charge"; a charge that no
longer exists, "This charge no longer exists".
Involved: EXPENSE-F21, EXPENSE-F22, EXPENSE-F25

### EXPENSE-F29 See on the Dashboard the bank charges without invoice
<!-- from WORKBOOK.md sha256:c625bd9cb866 -->
Status: done
Actor: owner, administrator
Screen: Dashboard
Steps:
1. Open the Expenses **Dashboard**: next to "To review" and "No invoice data" is "Charges without invoice", with how
   many charges of the period chosen have no invoice and what they add up to.
2. If a charge of the period goes with an expense of another amount, "Difference in linked" shows under
   it with the sum of those differences, the charge less the expense's total.
3. Tap the figure: Statements opens on the charges without invoice of that period.
In: the charges of the statements uploaded, by their date; those that need no invoice do not count.
Out: nothing saved. If no statement has been uploaded yet, the figure does not say zero: it says "Upload a
statement" and leads to Statements. Whoever does not see the bank does not have it, and whoever sees it without the
business figures sees how many there are, without amounts.
If it fails: the figure says it could not be loaded, with "Retry".
Involved: EXPENSE-F12, EXPENSE-F21, EXPENSE-F28

### EXPENSE-F30 Fill in the business's own fields on a supplier and search by them
<!-- from WORKBOOK.md sha256:798d1f93cd90 -->
Status: done
Actor: owner, administrator, manager; the accountant searches and filters by them
Screen: Suppliers
Steps:
1. The business creates its fields in Settings · Fields, under "Fields of" "Suppliers": the contact person, the
   delivery day…
2. In **Suppliers**, a supplier's window shows them under the tax ID, under "Custom fields", each with its shape. They are
   filled in and "Save" is pressed.
3. The table's search also finds what the text ones say. The select and yes/no ones are its filters; "No" includes the
   suppliers that do not say it.
4. **Download** takes them, each in its column; in the table they are not a column.
In: the business's fields, from the platform.
Out: the supplier with its values; Expenses tells of it (`expense.supplier.updated`). They are internal data: they do not go
in what is sent to the accountant. Like the suppliers, their values do not travel in a backup nor in a template; the
fields do.
If it fails: the reason shows under its field and nothing of the supplier is saved: "This field is required.", "Enter a
number.", "Enter a valid date.". A required field is asked for when saving the window, not when confirming an expense that
adds its supplier.
Involved: BASE-F145, EXPENSE-F11

## Services: what comes in and what goes out
<!-- from WORKBOOK.md sha256:5862baf14624 -->

### What it offers: queries (they read, they change nothing; all can be followed live)
<!-- from WORKBOOK.md sha256:feb73c5becee -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The expenses, with search, filters and pages (up to 100 per page) | view | F10, F15 | `expense.expense.list` |
| A whole expense, with its VAT breakdown, its document and its possible duplicates | view | F04–F09, F15 | `expense.expense.get` |
| An expense's document | view | F04, F14, F15 | `expense.expense.file` |
| How far the reading of some given expenses has got, or that one no longer exists: what the list follows of the files it just uploaded, whatever its period | view | F01, F07, F15 | `expense.expense.statuses` |
| What the expenses of a search add up to: the confirmed ones, those still to pay and the overdue ones | view | F10, F15 | `expense.expense.totals` |
| The suppliers, with search and pages | view | F11, F15, F30 | `expense.supplier.list` |
| A supplier and how many expenses it has | view | F11, F15, F30 | `expense.supplier.get` |
| The balance figures of a period | view the balance | F12, F13, F15 | `expense.balance.summary` |
| The expenses by category, by month and by supplier, and the next due dates | view the balance | F12, F15 | `expense.balance.breakdown` |
| What is owed to suppliers today, with the next due dates | view the balance | F12, F15 | `expense.balance.payable` |
| The "Expenses" folder of Files | view | F14, F15 | `expense.folder.list` |
| When the oldest reading left half-way is due, of an expense or of a statement | the system | F16, F27 | `expense.reading.next_resume` |
| The settings of Expenses, with the next sending to the accountant and the last one | view | F15, F18, F19 | `expense.settings.get` |
| How many unpaid expenses fall due within the reminder's time or are overdue | manage | F19 | `expense.expense.count_due` |
| When the next sending to the accountant is due, or picking up one left half-way | the system | F18 | `expense.period_email.next_due` |
| The bank charges, with search, filters and pages | see the bank | F15, F21 | `expense.charge.list` |
| The statements uploaded, with pages | see the bank | F15, F21, F26 | `expense.statement.list` |
| The expenses a charge can be linked with, the closest first | see the bank | F15, F28 | `expense.charge.candidates` |
| How many charges of some dates have no invoice, what they add up to and the difference of the linked ones | see the bank | F15, F29 | `expense.charge.summary` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:dd3e62036c66 -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Uploads a document and makes its expense "Reading"; the same file again returns the one that exists | manage | F01, F02, F15 | `expense.expense.upload` |
| Changes an expense (only what is sent) | manage | F06, F08, F15 | `expense.expense.update` |
| Confirms an expense and gives it its register number | manage | F04, F05, F15 | `expense.expense.confirm` |
| Deletes an unconfirmed expense and its document | manage | F05, F07, F15 | `expense.expense.discard` |
| Marks an expense as paid | manage | F09, F15 | `expense.expense.mark_paid` |
| Changes a supplier's name or tax ID | manage | F11, F15, F30 | `expense.supplier.update` |
| Sends a newly uploaded expense to be read | the system | F03 | `expense.reading.start` |
| Keeps what was read, or the reason it was not | the system | F03 | `expense.reading.record` |
| Sends again the readings left half-way, of expenses and of statements | the system | F16, F27 | `expense.reading.resume_due` |
| Reads again an expense that was not read because the assistant did not answer or no messages were left | manage | F15, F17 | `expense.reading.retry` |
| Changes the settings (only what is sent) | change the settings | F15, F18, F19 | `expense.settings.update` |
| Prepares the period's sendings to the accountant and picks up the ones left half-way | the system | F18 | `expense.period_email.send_due` |
| Takes a sending waiting to go, so that nobody else sends it | the system | F18 | `expense.period_email.claim` |
| Keeps how a sending ended: whether it went or why not | the system | F18 | `expense.period_email.record` |
| Keeps the charges of a statement read on the device and matches them | manage the bank | F15, F20 | `expense.statement.import` |
| Deletes a statement and its charges | manage the bank | F15, F26 | `expense.statement.delete` |
| Uploads a statement in PDF or a photo and leaves it "Reading" | manage the bank | F15, F27 | `expense.statement.upload` |
| Sends a statement just uploaded to be read | the system | F27 | `expense.statement.read_start` |
| Keeps the charges read of a statement, or why it was not read | the system | F27 | `expense.statement.record` |
| Uploads the invoice of a charge and ties it to it | manage the bank | F15, F23 | `expense.charge.upload_invoice` |
| Marks that a charge needs no invoice | manage the bank | F15, F24 | `expense.charge.mark_not_needed` |
| Asks again for the invoice of a charge | manage the bank | F15, F24 | `expense.charge.mark_needed` |
| Lets go of a charge's expense and never offers it again | manage the bank | F15, F25 | `expense.charge.unmatch` |
| Links a charge with an expense already in Expenses | manage the bank | F15, F28 | `expense.charge.link` |
| Matches the charges without invoice with the expenses | the system | F22 | `expense.charge.match` |

### What it announces
<!-- from WORKBOOK.md sha256:fb81d04aa67d -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| Document uploaded | Uploading a new file | The expense (`id`) | `expense.expense.uploaded` |
| Document read | The reading ends, with data or with its reason | The expense (`id`) | `expense.expense.read` |
| Expense changed | Changing something of an expense, or reading it again | The expense (`id`) | `expense.expense.updated` |
| Expense confirmed | Confirming | The expense (`id`) | `expense.expense.confirmed` |
| Expense deleted unconfirmed | Discarding | The expense (`id`) | `expense.expense.discarded` |
| Expense paid | Marking it as paid | The expense (`id`) | `expense.expense.paid` |
| New supplier | Confirming or correcting an expense of a supplier that has no card | The supplier (`id`) | `expense.supplier.created` |
| Supplier changed | Changing its name or its tax ID | The supplier (`id`) | `expense.supplier.updated` |
| Settings changed | Saving the settings | The fields changed (`fields`) | `expense.settings.updated` |
| Sending to the accountant made | A period's email goes | The sending (`id`) | `expense.period_email.sent` |
| Sending to the accountant not made | A period's email does not go | The sending (`id`) and its reason (`failure`) | `expense.period_email.failed` |
| Statement imported | Importing a statement | The statement (`id`) | `expense.statement.imported` |
| Statement deleted | Deleting a statement | The statement (`id`) | `expense.statement.deleted` |
| Statement uploaded | Uploading a statement in PDF or a photo | The statement (`id`) | `expense.statement.uploaded` |
| Statement read | The reading of a statement ends, with charges or with its reason | The statement (`id`) | `expense.statement.read` |
| Charge changed | Matching it, linking it, letting go of its expense, uploading its invoice or marking whether it needs one | The charge (`id`) | `expense.charge.updated` |

What each notice refreshes: the list and the review, with all those of the expense; the suppliers,
with those of the supplier and the confirmation; the balance, with the confirmation, the change, the
payment and the deletion, and with Invoicing's notices that change its income; the Files folder, with
the confirmation, the change and the deletion; Settings, with the settings changed and each sending made
or not made; the reminder of the expenses to pay, with all those of the expense and the settings changed.

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:b70b0d1d235e -->

- It reacts to its own notice of a document uploaded to send it to be read (EXPENSE-F03), and to that of a statement
  uploaded to read it (EXPENSE-F27).
- It reacts to its notices of an expense read, changed, confirmed and deleted to match the charges
  without invoice (EXPENSE-F22).
- It needs **Invoicing** (`requires`): the income without VAT and the output VAT of the balance come
  from `invoice.invoice.revenue`, with the permissions of whoever asks.
- It uses the plan's assistant, at erplora.com, to read the documents.

### Who can do what
<!-- from WORKBOOK.md sha256:c7fdd510dbef -->

| Permission | Owner | Administrator | Manager | Employee | Accountant | Service |
|---|---|---|---|---|---|---|
| See the expenses and the suppliers | yes | yes | yes | no | yes | `expense.view` |
| Upload, review, confirm and discard expenses and change suppliers | yes | yes | yes | no | no | `expense.manage` |
| See the balance of income and expenses | yes | yes | yes | no | yes | `expense.view_balance` |
| See the bank charges and the statements | yes | yes | no | no | no | `expense.view_bank` |
| Upload and delete statements and justify the bank charges | yes | yes | no | no | no | `expense.manage_bank` |
| Change the settings of Expenses | yes | yes | yes | no | no | `expense.manage_settings` |

The balance shows the whole business's income only to whoever can see everyone's invoices and the
business's figures (Invoicing).
