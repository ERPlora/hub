## What it is for and who it is for
<!-- from WORKBOOK.md sha256:d24736f6d9ee -->

Reports answers with figures and charts what you ask about your business in your own words: "how much did I sell this
month?", "which products sell the most and which the least?", "at what times do I sell the most?". Each answer stays as
a block of a notebook, with its sentence, its figures and its chart or its table. The notebook is saved as a report and,
every time you open it, it is calculated again with the data of that moment, without asking again. It is for the owner
and for whoever runs the business.

### In detail
<!-- from WORKBOOK.md sha256:17f988595ec7 -->

- **Nobody makes up the figures.** The assistant does not calculate: it writes the calculation and an isolated
  environment runs it with the business's data. Every number you see comes from that calculation, also those of the
  sentence.
- **Each request spends one message** of your plan's assistant, also when the calculation fails the first time and
  fixes itself. Opening a report, recalculating it, changing the chart, seeing the data and exporting spend none.
- **Each person sees their own.** The data is read with the permissions of whoever asks for or opens the report: a
  report saved by the owner, opened by a manager who does not see the business's totals, does not show them those
  totals.
- **Nothing of the figures is saved.** A report keeps what was asked and how it is calculated; the figures are
  calculated when it is opened, when it is exported and in its Home panel.
- **Line charts, bar charts and bar lists** are drawn by the app and tell the value when you move your finger or the
  mouse over them. Any other chart (a pie, a scatter plot) comes as an image.
- **From a list**: in Sales, Products, Customers, Invoices and Cash register, **Analyze** opens a new report with that
  list and its filters already set.
- **It exports**: the report to PDF and to Excel, each table to CSV, each chart as an image and the whole notebook for
  Jupyter.
- **A block can go to Home** as one more panel.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:19205c9f0547 -->

- The **owner**, the **administrator** and the **manager** ask for blocks, save reports, open them, export them and put
  blocks on Home, each with the data their role sees.
- The **employee** does not see Reports; the owner can give it to them in their role.
- The **assistant** (by voice or by text, with the session of whoever speaks) tells which reports there are and opens,
  renames, duplicates or deletes them: "what reports do I have?", "open the one of sales by hour". Charts are asked for
  inside the notebook.

## Reference adopted
<!-- from WORKBOOK.md sha256:e341f72f0a09 -->

**Square AI, Toast IQ and Shopify Sidekick** answer in plain language about the business's data, with a sentence,
figures and a chart, and with the permissions of whoever asks (Toast IQ requires the sales reports permission; Square
AI, being an owner or an administrator). **Shopify** saves the question as its own exploration and calculates it again
when it is opened, like **Stripe Sigma**, which saves the query with its line or bar chart. **Square AI and Power BI**
pin a chart on the home dashboard. **ChatGPT's data analysis** runs Python in an isolated environment, draws bar and
line charts as interactive ones and the rest as images. Table and links in "Market decisions".

## Before you start
<!-- from WORKBOOK.md sha256:33ffcf87103a -->

1. Turn on **Reports** from the store. It uses the assistant: it needs a plan that includes it, and each request spends
   one of the month's messages.
2. Have data: charged sales, products, customers, invoices or cash register shifts. Reports reads the lists of the apps
   you have turned on.

## Screens
<!-- from WORKBOOK.md sha256:d523da5c7c88 -->

The **Reports** menu has one screen with the saved reports; each report opens in its notebook.

### Reports
<!-- from WORKBOOK.md sha256:31e1052abe41 -->
Here are the business's saved reports, as cards. From here you start a new one or open a saved one.

#### Detail
<!-- from WORKBOOK.md sha256:8fbd1d9161fa -->
**Reports** menu. Each card tells the report's name, how many blocks it has and who saved it last and when (the time
if it was today, "Yesterday", or the date, on the business's clock), from the most recent to the oldest. Search box
"Search report…" by name. Tapping a card opens its notebook. On each card, the "⋮" with **Rename**, **Duplicate** and
**Delete**. **New report** is the button with the "+".

### Notebook
<!-- from WORKBOOK.md sha256:3badec9bc832 -->
Here you ask for what you want to see and keep it in blocks, one under another. At the top, the report's name; at the
bottom, the box to ask.

#### Detail
<!-- from WORKBOOK.md sha256:9c4634b38bc1 -->
It opens with **New report**, with **Analyze** from a list or when opening a saved report. At the top, the report's
name ("Untitled report" until it is saved) and, if it came from a list, the data it starts with ("Sales · This month ·
Card"). In the bar: **Save**; **Recalculate** (the icon of the arrows in a circle), which calculates all the blocks
again; and **Export** (the download icon), with **PDF**, **Excel** and **Jupyter**.

At the bottom, the box "What do you want to see?", with the microphone to ask by voice. With the notebook empty, the
suggested questions for the data you can see come out above it; tapping one asks for it.

Each **block** carries what was asked (small), the sentence, its figures in a row of figure cards and its chart, its
table or its image. With a chart, the selector **Lines**, **Bars**, **List** or **Table** changes how it looks (only
those its data allows). Under the block, **Ask for a change** (the pencil icon) opens the box to change that block. In
its "⋮": **See the data**, **Repeat the calculation**, **Duplicate**, **Move up**, **Move down**, **Download CSV**,
**Download image**, **Put on Home** (or **Remove from Home**) and **Delete**.

#### The block as a Home panel
<!-- from WORKBOOK.md sha256:17c92e59ff3f -->
A block put on Home is one more panel of the board: its first figure, its chart or its bar list, with the report's name
as its title. It is calculated when Home opens, with the permissions of whoever looks, and tapping it opens the report.

## States of each screen
<!-- from WORKBOOK.md sha256:8769a0b882f0 -->

| Screen | Loading | Empty | Error | No permission / app off |
|---|---|---|---|---|
| Reports | the cards loading | "There are no reports yet", with **New report**; with a search, "No results" | "The reports could not be loaded." with **Retry** | "You do not have permission" / "This app is not active in this business" instead of the cards |
| Notebook | when opening a report, each block with "Calculating…"; when asking, the new block with its steps ("Reading the sales…", "Calculating…" and, if the first attempt fails, "Fixing the calculation…"); while saving, **Save** waits | the suggested questions above the box | that of each block, in the block (see below); that of saving or exporting, in a short-lived notice with its reason | the same as Reports |
| Block | "Calculating…" with its steps | "There is no data in this period.", with what was asked | "This block could not be calculated." with **Retry**; "The calculation took too long." and "There is too much data: narrow the period or filter." with **Ask for a change**; "Calculating is not possible right now." with **Retry** if the calculation environment does not answer | "This block uses data you cannot see." or "This block uses an app that is not turned on.", without figures |
| Home panel | that of any panel | "No data" | "Could not be loaded" with **Retry** | it does not come out |

Also, in the notebook: if an error of the calculation fixed itself, the block says so underneath ("An error in the
calculation was fixed"); if what was asked cannot be answered with the business's data, the assistant says so and offers
the suggested questions, without a block; with the month's messages spent, "You have used your plan's assistant
messages this month." with **See plans**, and what is already there can still be seen, recalculated and exported.

## Flows
<!-- from WORKBOOK.md sha256:f29538d6a4ff -->

| ID | Flow | Status | Vertical |
|---|---|---|---|
| REPORTS-F01 | Calculate a block in the isolated environment | not done | all |
| REPORTS-F02 | Ask for a block in the notebook | not done | all |
| REPORTS-F03 | Ask for a change to a block | not done | all |
| REPORTS-F04 | Change the type of chart and see the data | not done | all |
| REPORTS-F05 | Repeat, duplicate, move and delete a block | not done | all |
| REPORTS-F06 | Save the notebook as a report | not done | all |
| REPORTS-F07 | See, rename, duplicate and delete the reports | not done | all |
| REPORTS-F08 | Open a saved report, calculated with the data of now | not done | all |
| REPORTS-F09 | Analyze a list in a new report | not done | all |
| REPORTS-F10 | Export the report to PDF and to Excel | not done | all |
| REPORTS-F11 | Download a block's table as CSV and its chart as an image | not done | all |
| REPORTS-F12 | Download the notebook for Jupyter | not done | all |
| REPORTS-F13 | Put a block on Home as a panel | not done | all |

### REPORTS-F01 Calculate a block in the isolated environment
<!-- from WORKBOOK.md sha256:af4bde2318e2 -->
Status: not done — the Hub's client is there; the isolated environment on AWS and its isolation test in `pre` are missing
Vertical: all
Actor: system
Screen: none (used by the notebook, the saved reports, the exports and the Home panels)
Steps:
1. The Hub reads each source of the block with its app's list query, with the permissions of whoever asks or opens, up
   to 100,000 rows or 20 MB per source, and prepares it as a file.
2. It opens a new session of the isolated environment, only for that calculation, hands it the files, today's date and
   the business's time zone, and runs the block's code for one minute at most.
3. It collects the pieces of the result (the sentence, the figures, the table, the line chart, the bar chart or the bar
   list, the image or the file) and closes the session, whether it went well or not.
In: the block's code, its sources with their filters and the person who asks or opens, with their permissions.
Out: the pieces of the result, or the code's error with its trace. Nothing is saved: neither the figures nor the files.
If it fails: code that fails returns its error (to the assistant in REPORTS-F02 and REPORTS-F03, to the block
elsewhere); after the minute, "The calculation took too long."; a source over the limit, "There is too much data:
narrow the period or filter."; with the environment down or not configured, "Calculating is not possible right now."
with **Retry**. A source the person cannot read, or of an app that is off, is not read: the block says which. The
environment has no way out to any network nor credentials, and a session is never used for another calculation, not
even of the same business.
Involved: REPORTS-F02, REPORTS-F03, REPORTS-F05, REPORTS-F08, REPORTS-F10, REPORTS-F12, REPORTS-F13

### REPORTS-F02 Ask for a block in the notebook
<!-- from WORKBOOK.md sha256:a56ce40b3b23 -->
Status: not done — the notebook and its assistant tool are missing
Vertical: all
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. Open **Reports** and press **New report** (the "+"). The empty notebook comes out with the suggested questions for
   the data they can see: "How much did I sell this month?", "Which products sell the most and which the least?", "At
   what times do I sell the most?".
2. Write in "What do you want to see?" what they want, in their own words or by voice, or tap a suggested one.
3. The new block appears with its steps: which data it reads, the calculation and, if the first attempt fails, "Fixing
   the calculation…".
4. The block stays with the sentence, its figures and a chart or a table, or an image if the chart is not a line chart,
   a bar chart or a bar list. Moving the finger or the mouse over the chart shows the value of that point.
5. If the calculation fixed itself, the block says so underneath: "An error in the calculation was fixed".
6. Ask for the next one: each request adds a block underneath.
In: what the person asks for and the data they can see.
Out: a block in the notebook, not saved until REPORTS-F06; one message of the month's assistant per request, also if
the calculation is fixed.
If it fails: without data in the period, the block says "There is no data in this period." and keeps what was asked.
If what was asked cannot be answered with the business's data (tomorrow's weather, another business's data), the
assistant says so and offers the suggested questions, without a block. If the calculation still fails after fixing
itself, "This block could not be calculated." with **Retry**, which is another request. With the month's messages
spent, "You have used your plan's assistant messages this month." with **See plans**. Offline or with the assistant
down, its usual notice with **Retry**.
Involved: REPORTS-F01, REPORTS-F03, REPORTS-F06, BASE-F93, BASE-F104, BASE-F106

### REPORTS-F03 Ask for a change to a block
<!-- from WORKBOOK.md sha256:689c1db7ede8 -->
Status: not done — the notebook and its assistant tool are missing
Vertical: all
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. Under the block, press **Ask for a change** (the pencil icon).
2. Write the change: "sort it from lowest to highest", "only the card payments", "by weeks instead of by days".
3. The block is calculated again in its place, with its steps, and stays changed.
In: the block, what is asked to change and the data the person can see.
Out: the block changed in its place, not saved until REPORTS-F06; one message of the month's assistant.
If it fails: as REPORTS-F02. If the change cannot be made, the block stays as it was and the assistant says why. To keep
both versions, the block is duplicated first (REPORTS-F05).
Involved: REPORTS-F01, REPORTS-F02, REPORTS-F05

### REPORTS-F04 Change the type of chart and see the data
<!-- from WORKBOOK.md sha256:a151f837ecba -->
Status: not done — the notebook is missing
Vertical: all
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. In a block with a chart, choose **Lines**, **Bars**, **List** or **Table**: the block is drawn that way at once.
2. **See the data** (in its "⋮") opens the table with the values the chart draws.
In: the block already calculated.
Out: the chosen type, which is saved with the report. It does not call the assistant, spends no messages and does not
calculate again.
If it fails: a block with an image does not change type: it is seen or downloaded. **List** only comes out with one
series of values.
Involved: REPORTS-F06, REPORTS-F11

### REPORTS-F05 Repeat, duplicate, move and delete a block
<!-- from WORKBOOK.md sha256:1d3ba8c2d276 -->
Status: not done — the notebook is missing
Vertical: all
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. In the block's "⋮", **Repeat the calculation** calculates it again with the data of now, without the assistant.
2. **Duplicate** puts a copy right below.
3. **Move up** and **Move down** move it one place.
4. **Delete** removes it from the notebook.
In: the block.
Out: the notebook changed, not saved until REPORTS-F06. It spends no messages.
If it fails: repeating the calculation fails as REPORTS-F01, in the block. Leaving the notebook with unsaved changes
asks whether to discard them.
Involved: REPORTS-F01, REPORTS-F06

### REPORTS-F06 Save the notebook as a report
<!-- from WORKBOOK.md sha256:9e33f985ab09 -->
Status: not done — the saved reports and their screen are missing
Vertical: all
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. Press **Save**. The first time it asks for the name and suggests the first thing that was asked.
2. The report stays in **Reports**. Saving an open report again saves its changes.
In: the name and the blocks of the notebook.
Out: the report with its blocks: what was asked in each one, its calculation, its sources with their filters and the
chosen type of chart, who and when; never its figures. Notice `reports.report.created` or `reports.report.updated`.
If it fails: without a name it is not saved; "The report could not be saved." with its reason, and the notebook stays
as it was.
Involved: REPORTS-F07, REPORTS-F08

### REPORTS-F07 See, rename, duplicate and delete the reports
<!-- from WORKBOOK.md sha256:f1328835e827 -->
Status: not done — the saved reports and their screen are missing
Vertical: all
Actor: owner, administrator, manager; the assistant, with the session of whoever speaks
Screen: Reports
Steps:
1. Open **Reports**: the cards of the saved reports, the most recent first. Search by name if there are many.
2. In a card's "⋮", **Rename** changes the name.
3. **Duplicate** creates "Copy of …" with the same blocks.
4. **Delete** asks for confirmation and deletes it; its blocks leave Home.
In: the business's reports.
Out: the report changed, copied or deleted; notices `reports.report.updated`, `reports.report.created` and
`reports.report.deleted`.
If it fails: "The reports could not be loaded." with **Retry**; that of an action, in a short-lived notice with its
reason.
Involved: REPORTS-F06, REPORTS-F08, REPORTS-F13

### REPORTS-F08 Open a saved report, calculated with the data of now
<!-- from WORKBOOK.md sha256:4225e9002127 -->
Status: not done — the saved reports and their screen are missing
Vertical: all
Actor: owner, administrator, manager
Screen: Reports · Notebook
Steps:
1. Tap the report's card.
2. Each block is calculated again with the data of that moment and the permissions of whoever opens it, each with its
   "Calculating…": a "this month" is today's month.
3. **Recalculate** (in the bar) calculates them all again whenever they want.
In: the saved report and the data the person can see.
Out: the blocks with the figures of now. It does not call the assistant nor spend messages.
If it fails: each block fails on its own, as REPORTS-F01. A block whose data the person who opens it cannot see says
"This block uses data you cannot see."; one of an app that is off, "This block uses an app that is not turned on.".
Involved: REPORTS-F01, REPORTS-F06, REPORTS-F07

### REPORTS-F09 Analyze a list in a new report
<!-- from WORKBOOK.md sha256:02d0e3885f1d -->
Status: not done — the button in the five lists and the notebook with its starting data are missing
Vertical: all
Actor: owner, administrator, manager, with permission to see that list
Screen: Sales, Products, Customers, Invoices and Cash register (their list) · Notebook
Steps:
1. In the list, with the filters they want set, press **Analyze** (the chart icon, next to **Export** if the list has
   it).
2. A new notebook opens with that list and its filters as starting data ("Sales · This month · Card") and the suggested
   questions for that data.
3. Ask for what they want to see, as in REPORTS-F02.
In: the list and its filters.
Out: the new notebook, not saved. It spends no messages until something is asked.
If it fails: without **Reports** turned on or without permission to ask for reports, the button does not come out.
Involved: REPORTS-F02, SALE-F28, INVENTORY-F11, CUSTOMER-F02, INVOICE-F16, CASH_REGISTER-F11

### REPORTS-F10 Export the report to PDF and to Excel
<!-- from WORKBOOK.md sha256:b7004189743f -->
Status: not done — the exports are missing
Vertical: all
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. Press **Export** (the download icon) and choose **PDF** or **Excel**.
2. The report is calculated with the data of now and downloaded.
3. The PDF carries the report's name, when it was calculated and by whom, and each block with its sentence, its
   figures, its chart and its table. The Excel carries a summary sheet with the sentences and the figures, and one sheet
   per block with its data.
In: the report and the data the person can see.
Out: the downloaded file. It spends no messages.
If it fails: "The report could not be exported." with **Retry**. A block that cannot be calculated comes out in the
file with its reason, and the rest comes out the same.
Involved: REPORTS-F01, REPORTS-F11

### REPORTS-F11 Download a block's table as CSV and its chart as an image
<!-- from WORKBOOK.md sha256:892a1f973d3c -->
Status: not done — the exports are missing
Vertical: all
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. In the block's "⋮", **Download CSV** downloads the table of its data.
2. **Download image** downloads its chart, or its image, as a PNG, as it looks.
In: the block already calculated.
Out: the downloaded file. It does not calculate again nor spend messages.
If it fails: a block not calculated offers no downloads; if the download cannot be made, a short-lived notice says so.
Involved: REPORTS-F04, REPORTS-F10

### REPORTS-F12 Download the notebook for Jupyter
<!-- from WORKBOOK.md sha256:6458ba4e2976 -->
Status: not done — the exports are missing
Vertical: all
Actor: owner, administrator, manager
Screen: Notebook
Steps:
1. Press **Export** and choose **Jupyter**.
2. A `.zip` is downloaded with the notebook (`.ipynb`: each block with what was asked and its calculation), the data it
   reads, as that person sees it today, and the small piece that shapes the results, to open it in Jupyter.
In: the report and the data the person can see.
Out: the downloaded file. It spends no messages.
If it fails: "The report could not be exported." with **Retry**.
Involved: REPORTS-F01, REPORTS-F10

### REPORTS-F13 Put a block on Home as a panel
<!-- from WORKBOOK.md sha256:b3989c30add0 -->
Status: not done — the Home panel of a block is missing
Vertical: all
Actor: owner, administrator, manager
Screen: Notebook · Home
Steps:
1. In the "⋮" of a block of a saved report, press **Put on Home**. Only blocks with a figure, a chart or a bar list
   offer it.
2. The block comes out on this device's Home board as one more panel, and in "Customize panel" of the others, among the
   available ones.
3. The panel is calculated when Home opens, with the permissions of whoever looks, and does not change until it is
   loaded again. Tapping it opens the report.
4. **Remove from Home**, in the same menu, removes it from every board.
In: the saved block and the data of whoever looks at Home.
Out: the block marked for Home. It spends no messages.
If it fails: like any Home panel: "Could not be loaded" with **Retry**. Whoever cannot see reports does not see the
panel; a deleted block or report disappears from the board.
Involved: REPORTS-F01, REPORTS-F07, BASE-F06, BASE-F07

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:4793ff36ea10 -->

Everything can be asked for through the screen, the API and the assistant (by voice or by text, with the session of
whoever speaks), with the same rules and permissions, except asking for and calculating blocks, which is done in the
notebook: there the assistant uses the tool the notebook offers it while it is open.

### What it offers: queries
<!-- from WORKBOOK.md sha256:96b57939b392 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The saved reports, the most recent first, with a search by name, in pages | see the reports | F07 | `reports.report.list` |
| A report with its blocks: what was asked, the calculation, its sources, the type of chart and whether it is on Home; without figures | see the reports | F08, F13 | `reports.report.get` |
| The data the person can analyze: each list of the apps turned on that they can read, with its columns and its filters, and its suggested questions | ask for reports | F02, F09 | `reports.source.list` |
| Calculates in the isolated environment a new or changed calculation over its sources and gives its pieces, or its error | ask for reports | F01, F02, F03 | `reports.block.run` |
| Calculates a saved block with the permissions of whoever asks | see the reports | F01, F05, F08, F13 | `reports.block.recalculate` |
| The calculated report in PDF, in Excel or for Jupyter | see the reports | F10, F12 | `reports.report.export` |

### What it offers: actions
<!-- from WORKBOOK.md sha256:d26a6413f4ed -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Saves a new report with its blocks | ask for reports | F06 | `reports.report.create` |
| Changes a saved report: its name and its blocks | ask for reports | F06, F07 | `reports.report.update` |
| Duplicates a report | ask for reports | F07 | `reports.report.duplicate` |
| Deletes a report and its Home panels | ask for reports | F07 | `reports.report.delete` |
| Puts a block on Home or removes it | ask for reports | F13 | `reports.block.set_home` |

### What it announces
<!-- from WORKBOOK.md sha256:572e316dc031 -->

| Notice | When | What it carries |
|---|---|---|
| `reports.report.created` | A new report or a copy is saved | The report (`id`) and its name (`name`) |
| `reports.report.updated` | A change of a report is saved, also putting it on Home or removing it | The report (`id`) and its name (`name`) |
| `reports.report.deleted` | A report is deleted | The report (`id`) and its name (`name`) |

### What it reacts to
<!-- from WORKBOOK.md sha256:6c714c3cfb94 -->

To nothing: it reads the lists of the other apps when it calculates.

### Who can do what
<!-- from WORKBOOK.md sha256:81e0b416df7b -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| See the reports, calculate them, export them and see their Home panels | yes | yes | yes | no | `reports.view_report` |
| Ask for reports: ask for and change blocks, save, rename, duplicate and delete reports and put them on Home | yes | yes | yes | no | `reports.change_report` |

The data of each block is also read with the permissions of whoever asks or opens: those of each list and the data
ones, such as "see the business's totals" (BASE-F119).
