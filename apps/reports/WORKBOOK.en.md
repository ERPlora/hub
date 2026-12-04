## What it is for and who it is for
<!-- from WORKBOOK.md sha256:9460d39e4627 -->

Reports is a **notebook** where the business asks for what it wants to see of its data in its own words ("how much did
I sell this month?", "which products sell the most and which the least?", "at what times do I sell the most?") and
each answer stays as a **block**: a sentence, its figures and a chart or a table. Blocks are changed, repeated, ordered
and saved together as a **report**, which is calculated again with the data of the moment each time it is opened.

- The AI neither calculates nor makes up figures: it writes a small program (Python) over the business's data, and
  that program is run by an isolated environment, outside the Hub's server, without internet and without access to any
  database. Every figure shown comes from that calculation.
- The Hub reads the data with the permissions of whoever asks: nobody sees in a block what they would not see on their
  screen.
- Opening a saved report, repeating a block or changing the period spends no assistant messages: the saved program is
  run again. Only asking for a block or a change counts as a message, one per request.

Who uses it:

- The **owner**, the **administrator** and the **manager** ask for blocks, save, rename, duplicate and delete reports,
  and open the ones there are.
- The **employee** does not see Reports.

## Adopted reference
<!-- from WORKBOOK.md sha256:9b71639df933 -->

It is the market's answer to "ask your data": Shopify Sidekick, Square AI, Toast IQ, Lightspeed AI, Stripe Sigma and
Power BI answer a question in plain language with a sentence, a chart and its table, offer suggested questions, start
from the data being viewed and let you save and export. Blocks that the AI fills with Python run apart are how data
tools work (ChatGPT's data analysis, Hex, Deepnote): common charts are drawn on screen and the others arrive as an
image. The periods ("Today", "This month", "Last month"…) are Shopify's and Square's relative ones: a "This month"
report opened next month shows the new month.

## Before you start
<!-- from WORKBOOK.md sha256:aa77e0c45735 -->

- The Reports app has to be on in **Apps**, and so do the apps of the data you want to see: Sales, Inventory
  (products), Customers, Invoicing or Cash register. The data of an app that is off is not offered.
- Asking for a block uses the business's assistant: the plan needs messages left. Nothing else spends them.

## Screens
<!-- from WORKBOOK.md sha256:a075305a9446 -->

Reports has two screens: the **Reports** page, with the saved reports, and the **notebook**, where blocks are asked for
and seen.

### Reports
<!-- from WORKBOOK.md sha256:13a48df3281c -->
One card per saved report, with its title, a preview of its first block, how many blocks it has and when it was
calculated. "New report" asks "With what data?" (Sales, Products, Customers, Invoices or Cash register) and opens the
notebook with them. "More actions" (⋮) of each card: "Rename", "Put a block on Home", "Duplicate" and "Delete".

### Notebook
<!-- from WORKBOOK.md sha256:29f28fe447d1 -->
At the top, the report's title, "Save to Reports", "Export" and the data it uses, with its period ("This month"…). In
the middle, the blocks, in order. At the bottom, the "What do you want to see" box with "Ask" and the suggested
questions. Each block carries its request as its title, the sentence with the answer, its figures and its chart or
table, and its buttons: the chart kinds it allows ("Line chart", "Bar chart", "Bar list"), "View the data table", "View
the code" and "Repeat the calculation"; in "More actions" (⋮), "Ask for a change", "Duplicate", "Move up", "Move down",
"Export" and "Delete". On a desktop the conversation with the assistant stays at one side; on a tablet and a phone only
the blocks are shown.

## States of each screen
<!-- from WORKBOOK.md sha256:7f78ccac46a4 -->

| State | What the person sees |
|---|---|
| Loading | A spinner while the reports or the notebook arrive. |
| Empty | On Reports, "No reports yet" with "New report"; in the notebook, "What do you want to see?" with the suggested questions. |
| Calculating | The block shows its steps: "Reading sales", "Writing the calculation", "Calculating" and, when needed, "Correcting an error in the calculation". |
| Corrected by itself | The block comes with its result and the note "The first calculation gave an error and corrected itself". |
| No data | "There are no sales in that period" (with the name of the data asked for). |
| No answer | "I cannot get that from the business's data. Try something like this:" and the suggested questions. |
| Too much data | "There is too much data in the sales to calculate at once: shorten the period or filter more." Nothing is calculated on half the data. |
| No permission for some data | "You cannot see the sales: ask whoever runs the business for that permission." The rest of the report is calculated. |
| Error | "It could not be calculated" with "Retry". |
| Messages used up | "You have used this month's messages. Saved reports are still recalculated." with "See plans". |
| App inactive | "This app is not active in this business". |
| No permission | Reports is not in the menu; if reached another way, "You do not have permission". |

## Flows
<!-- from WORKBOOK.md sha256:23467d7d20ee -->

| ID | Flow | Status |
|---|---|---|
| REPORTS-F01 | Ask for a block | partial |
| REPORTS-F02 | Ask for a change to a block | partial |
| REPORTS-F03 | Change the chart kind | partial |
| REPORTS-F04 | View the data table and the code | partial |
| REPORTS-F05 | Repeat a block's calculation | partial |
| REPORTS-F06 | Duplicate a block | partial |
| REPORTS-F07 | Move a block | partial |
| REPORTS-F08 | Delete a block | partial |
| REPORTS-F09 | Save the report | partial |
| REPORTS-F10 | Open a saved report, recalculated | partial |
| REPORTS-F11 | Change the report's period | partial |
| REPORTS-F12 | Rename a report | partial |
| REPORTS-F13 | Duplicate a report | partial |
| REPORTS-F14 | Delete a report | partial |
| REPORTS-F15 | Export the report, a table or a chart | not done |
| REPORTS-F16 | Analyze a list | partial |
| REPORTS-F17 | Put a block on Home | not done |

### REPORTS-F01 Ask for a block
<!-- from WORKBOOK.md sha256:22d4f1aa7b9c -->
Status: partial — the calculation, the saved block, the error that goes back to the assistant and the limits are done;
the notebook's screen is missing
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. In the notebook, write what you want to see in "What do you want to see" and press "Ask", or tap a suggested
   question.
2. A new block appears at the end with its steps: "Reading sales", "Writing the calculation", "Calculating".
3. The assistant chooses the data needed and writes the calculation; the Hub reads that data with your permissions and
   hands it to the isolated environment, which runs the calculation.
4. The block shows the sentence with the answer, its figures and its chart or table. If the first calculation fails,
   the assistant corrects it once on its own and the block says so: "The first calculation gave an error and corrected
   itself".
In: the request and the business data it asks for, read with each app's lists (sales, products, customers, invoices or
cash register), filtered by the report's period.
Out: the block saved in the notebook, with the request, the calculation, the data it uses and its result; Reports
notifies (`reports.block.calculated`). It counts as one assistant message.
If it fails: no data in the period, "There are no sales in that period", with nothing calculated; a request the
business's data does not answer ("what will the weather be on Saturday?"), "I cannot get that from the business's
data" with the suggested questions; more than 50,000 rows or more than 5 MB in some data (or more than 6 MB in all),
"There is too much data in the sales to calculate at once: shorten the period or filter more"; data you cannot see,
"You cannot see the sales: ask whoever runs the business for that permission"; the app of that data off, "The sales
are not available: their app is off"; a calculation longer than 30 seconds or still failing after the correction, or
the isolated environment not answering, "It could not be calculated" with "Retry"; no messages left in the plan, "You
have used this month's messages" with "See plans".
Involved: BASE-F93, BASE-F104

### REPORTS-F02 Ask for a change to a block
<!-- from WORKBOOK.md sha256:e1730d7e0058 -->
Status: partial — the server is done; the notebook's screen is missing
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. In the block's "More actions" (⋮), press "Ask for a change": suggested changes appear ("Lowest to highest", "Only the
   top 5") and a "What change do you want" box.
2. Tap a change or write it and press "Apply the change".
3. The assistant rewrites that block's calculation and the block is calculated again in its place, with the changed
   request as its title.
In: the block with its request, its calculation and its data.
Out: the same block with the new calculation and its result (`reports.block.calculated`). It counts as one message.
If it fails: a change that cannot be applied leaves the block as it was and says so: "I could not apply that change.
Try one of the suggestions"; the other failures, as in REPORTS-F01.
Involved: BASE-F93

### REPORTS-F03 Change the chart kind
<!-- from WORKBOOK.md sha256:96f1d2a48b18 -->
Status: partial — the chosen kind is saved; the notebook's screen is missing
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. On a block with a chart, tap another of the kinds it allows: "Line chart", "Bar chart" or "Bar list".
2. The chart changes at once, with the same figures: nothing is calculated again and no messages are spent.
In: the block's result.
Out: the chosen kind, saved with the block, for the next time it is opened (`reports.block.updated`).
If it fails: if the block no longer exists, "This block no longer exists".
Involved: none

### REPORTS-F04 View the data table and the code
<!-- from WORKBOOK.md sha256:ec325e3b0678 -->
Status: partial — the block keeps its figures and its code; the notebook's screen is missing
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. Press "View the data table": under the chart appears the table with its figures, which can be exported to CSV.
2. Press "View the code": the block's Python appears, read-only, with "Copy the code".
3. Press either of them again to close it.
In: the saved block.
Out: nothing changes.
If it fails: a block not calculated yet shows no table.
Involved: none

### REPORTS-F05 Repeat a block's calculation
<!-- from WORKBOOK.md sha256:7e326d4f8758 -->
Status: partial — the recalculation is done; the notebook's screen is missing
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. Press "Repeat the calculation" on the block (or "Retry" on a block that failed).
2. The block shows "Calculating" and comes back with the data of this moment.
In: the block's saved calculation and the data of now, read with your permissions.
Out: the new result (`reports.block.calculated`). It does not call the assistant nor spend messages.
If it fails: as in REPORTS-F01, except that there is no correction: a calculation that fails stays with "It could not
be calculated" and "Retry".
Involved: none

### REPORTS-F06 Duplicate a block
<!-- from WORKBOOK.md sha256:04ed28b6177b -->
Status: partial — the server is done; the notebook's screen is missing
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. In the block's "More actions" (⋮), press "Duplicate".
2. The copy appears right below, with the same request, the same calculation and the same result.
In: the block.
Out: the new block (`reports.block.created`), ready to be asked for a change without touching the original.
If it fails: if the block no longer exists, "This block no longer exists".
Involved: none

### REPORTS-F07 Move a block
<!-- from WORKBOOK.md sha256:5e93b0c056a6 -->
Status: partial — the server is done; the notebook's screen is missing
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. In the block's "More actions" (⋮), press "Move up" or "Move down".
2. The block swaps places with the one beside it; the first does not move up and the last does not move down.
In: the order of the blocks.
Out: the new order (`reports.block.updated`).
If it fails: if the block no longer exists, "This block no longer exists".
Involved: none

### REPORTS-F08 Delete a block
<!-- from WORKBOOK.md sha256:8febf55c8652 -->
Status: partial — the server is done; the notebook's screen is missing
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. In the block's "More actions" (⋮), press "Delete".
2. The block disappears and the ones below move up.
In: the block.
Out: the block deleted (`reports.block.deleted`).
If it fails: if it no longer exists, "This block no longer exists".
Involved: none

### REPORTS-F09 Save the report
<!-- from WORKBOOK.md sha256:963935a49fad -->
Status: partial — the server is done; the notebook's screen is missing
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. Write the report's title at the top of the notebook.
2. Press "Save to Reports": the icon fills in and the report appears on the Reports page.
In: the notebook with its blocks.
Out: the report saved with its title (`reports.report.updated`), which everyone who may see Reports sees. An unsaved
notebook belongs only to whoever opened it and is discarded when they start another.
If it fails: an empty title or one longer than 120 characters is shown next to the title and nothing is saved.
Involved: none

### REPORTS-F10 Open a saved report, recalculated
<!-- from WORKBOOK.md sha256:8babe03d5815 -->
Status: partial — the recalculation and each person's last result are done; the screen is missing
Actor: owner, administrator, manager
Screen: Reports, Notebook
Steps:
1. On Reports, tap the report's card.
2. The notebook opens with its blocks and each one is calculated again with the data of this moment and the report's
   period.
In: the saved blocks with their calculation, and the data read with the permissions of whoever opens it.
Out: the new results (`reports.block.calculated`). It does not call the assistant nor spend messages. Each person sees
the last result they calculated themselves, never someone else's, who may have seen data they do not see.
If it fails: a block with data the person opening it cannot see says "You cannot see the sales" and the others are
calculated; the other failures, as in REPORTS-F05.
Involved: none

### REPORTS-F11 Change the report's period
<!-- from WORKBOOK.md sha256:5703dd7ead42 -->
Status: partial — the period and the recalculation are done; the notebook's screen is missing
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. Tap the period, at the top of the notebook, and choose another: "Today", "Yesterday", "Last 7 days", "Last 30 days",
   "This week", "Last week", "This month", "Last month", "This year", "Last year", "Custom" (from and to) or "All".
2. Every block is calculated again with that period.
In: the new period; the days are counted on the business's clock and the week starts on Monday.
Out: the period saved with the report (`reports.report.updated`) and the new results. No messages are spent. Data
without dates (products, customers) does not change with the period.
If it fails: a "Custom" period whose "To" is before its "From" is shown next to the dates and nothing changes.
Involved: none

### REPORTS-F12 Rename a report
<!-- from WORKBOOK.md sha256:4a5f2e976b5e -->
Status: partial — the server is done; the Reports page is missing
Actor: owner, administrator, manager
Screen: Reports
Steps:
1. In the card's "More actions" (⋮), press "Rename".
2. Write the new title and confirm.
In: the report.
Out: the new title (`reports.report.updated`).
If it fails: an empty title or one longer than 120 characters is shown next to the field and nothing changes.
Involved: none

### REPORTS-F13 Duplicate a report
<!-- from WORKBOOK.md sha256:462fb9ea0d67 -->
Status: partial — the server is done; the Reports page is missing
Actor: owner, administrator, manager
Screen: Reports
Steps:
1. In the card's "More actions" (⋮), press "Duplicate".
2. A new card appears with the title followed by "(copy)" and the same blocks.
In: the report and its blocks.
Out: the new report, already saved (`reports.report.created`).
If it fails: if the report no longer exists, "This report no longer exists".
Involved: none

### REPORTS-F14 Delete a report
<!-- from WORKBOOK.md sha256:182e204adddd -->
Status: partial — the server is done; the Reports page is missing
Actor: owner, administrator, manager
Screen: Reports
Steps:
1. In the card's "More actions" (⋮), press "Delete".
2. Confirm in "Delete this report and its blocks?". The card disappears.
In: the report.
Out: the report and its blocks, deleted (`reports.report.deleted`). It cannot be undone.
If it fails: if it no longer exists, "This report no longer exists".
Involved: none

### REPORTS-F15 Export the report, a table or a chart
<!-- from WORKBOOK.md sha256:96485179e25b -->
Status: not done
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. In "Export", at the top of the notebook, choose "Report as PDF", "Report as Excel" or "Jupyter notebook (.ipynb)".
2. On a block, "Export the table to CSV" or "Export" in its menu gets its table as CSV or its chart as an image.
3. The file is downloaded to the device.
In: the blocks with their last result.
Out: the file. No messages are spent.
If it fails: a block not calculated is not exported until it is calculated.
Involved: BASE-F112

### REPORTS-F16 Analyze a list
<!-- from WORKBOOK.md sha256:34e379f0bd79 -->
Status: partial — a new report already takes a list's data and filters; the "Analyze" button and the notebook are
missing
Actor: owner, administrator, manager
Screen: Notebook (reached from the lists of Sales, Products, Customers, Invoices and Cash register)
Steps:
1. On the list, with the filters you want, press the "Analyze" button, next to "Export".
2. A new notebook opens with that list and its filters as data, ready to ask for the first block.
In: the list and its filters.
Out: the new notebook, unsaved (`reports.report.created`).
If it fails: without the permission to ask for blocks, the button does not appear.
Involved: none

### REPORTS-F17 Put a block on Home
<!-- from WORKBOOK.md sha256:dd6f9f121b77 -->
Status: not done
Actor: owner, administrator, manager
Screen: Reports
Steps:
1. In the card's "More actions" (⋮), press "Put a block on Home" and choose the block.
2. The block appears on Home as a panel and is recalculated as in the notebook.
In: the block.
Out: the panel on the Home of whoever put it there.
If it fails: if the block is deleted, the panel disappears.
Involved: none

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:34ce4e383372 -->

The screens, the assistant and the API use the same operations, with the same rules and the same permissions. The
usual assistant can be asked which reports are saved ("which reports have I saved?"); blocks are asked for in the
notebook, and reports are renamed, duplicated and deleted from their card.

### What it offers: queries (they read, change nothing)
<!-- from WORKBOOK.md sha256:05402335cf9c -->

| What it gives | Who may | Flows | Service |
|---|---|---|---|
| The saved reports, with their title, how many blocks they have and when they were calculated; search by title and pages (up to 100 per page); followed live | view | F09, F10, F12–F14 | `reports.report.list` |
| A report with its blocks; each block, with the last result calculated by whoever asks | view | F01–F11 | `reports.report.detail` |
| The data whoever asks may use, with its columns | view | F01, F16 | `reports.source.list` |
| The tools the notebook offers the assistant | manage | F01, F02 | `reports.tool.list` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:a7b8033fd4da -->

| What it does | Who may | Flows | Service |
|---|---|---|---|
| Opens a new notebook, unsaved, with its data and its period | manage | F01, F16 | `reports.report.create` |
| Saves the notebook with its title | manage | F09 | `reports.report.save` |
| Changes the title | manage | F12 | `reports.report.rename` |
| Changes the period | manage | F11 | `reports.report.set_period` |
| Duplicates a report with its blocks | manage | F13 | `reports.report.duplicate` |
| Deletes a report with its blocks | manage | F14 | `reports.report.delete` |
| Calculates a new or changed block with the calculation the assistant writes | manage | F01, F02 | `reports.block.run` |
| Calculates a block again with its saved calculation | view | F05, F10, F11 | `reports.block.recalculate` |
| Saves the chosen chart kind | manage | F03 | `reports.block.set_chart` |
| Duplicates a block right below | manage | F06 | `reports.block.duplicate` |
| Moves a block | manage | F07 | `reports.block.move` |
| Deletes a block | manage | F08 | `reports.block.delete` |

### What it notifies
<!-- from WORKBOOK.md sha256:c3b02f5d0f58 -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| New report | Opening a notebook or duplicating a report | Which one (`id`) | `reports.report.created` |
| Report changed | Saving, renaming or changing the period | Which one (`id`) | `reports.report.updated` |
| Report deleted | Deleting | Which one (`id`) | `reports.report.deleted` |
| Block calculated | Asking for, changing, repeating or recalculating a block | The block (`id`) and its report (`report_id`) | `reports.block.calculated` |
| New block | Duplicating a block | The block (`id`) and its report (`report_id`) | `reports.block.created` |
| Block changed | Moving it or changing its chart kind | The block (`id`) and its report (`report_id`) | `reports.block.updated` |
| Block deleted | Deleting a block | The block (`id`) and its report (`report_id`) | `reports.block.deleted` |

The list of reports is refreshed with all of them.

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:0f0d0bb80801 -->

Reports reacts to no notice of other apps. It reads their data with each one's lists, by name and with the permissions
of whoever asks or recalculates; if the app is off, that data is not offered.

| Data | App | Query |
|---|---|---|
| Sales | Sales | `sale.sale.list` |
| Products | Inventory | `inventory.product.list` |
| Customers | Customers | `customer.customer.list` |
| Invoices | Invoicing | `invoice.invoice.list` |
| Cash register (the cash register sessions) | Cash register | `cash_register.session.list` |

### Who may do what
<!-- from WORKBOOK.md sha256:f1ef10061113 -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| View and recalculate reports | yes | yes | yes | no | `reports.view` |
| Ask for blocks and manage reports | yes | yes | yes | no | `reports.manage` |

Besides, each block needs the permission to see the data it uses (for example, to see the sales).
