## What it is for and who it is for
<!-- from WORKBOOK.md sha256:9d490871898b -->

Printing is where you add the business's printers, say what comes out of each one (receipts, kitchen and bar
orders, labels) and see whether the paper is coming out. The paper is taken out by the ERPlora app on the device next
to the printer; if something does not come out, the queue says so and lets you retry or cancel it.

### In detail
<!-- from WORKBOOK.md sha256:34c98cfd0c75 -->

Printing is where the business **adds its printers, says what comes out of each one and sees whether the
paper is coming out**. Each printer has a name ("Till", "Kitchen"), its connection (network, USB,
Bluetooth or the system printer), its paper width (58 or 80 mm) and its **role**: receipts,
kitchen, bar or labels. The other apps (Sales when charging, Cash register when closing the shift, Inventory for
the labels) **ask** Printing for their printouts, and Printing puts them in the business's **print queue**;
the device with the ERPlora app installed next to the printer turns them into paper and
confirms. Only **devices set up** with their printers print: a session on any other
device does not take anybody's paper. If something does not come out, the queue says so and lets you retry or cancel it.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:0200b781a9ea -->

- The **owner** and the **administrator**: everything; they also retry and cancel stuck jobs.
- The **manager**: adds and changes printers, the devices that print and the settings, and asks for
  printouts.
- The **employee**: does not open its screens (by its address, "No access" (BASE-F118)); asks for printouts from where they work (a receipt at the till).

It serves the hair salon and the restaurant alike: both print the receipt and the labels; the kitchen and
bar order is the restaurant's only.

Printing **does not compose** what is printed (the receipt belongs to Sales, the invoice to Invoicing, the
shift report to Cash register, the label to Inventory) and **does not talk to the printer**: the device's app
does. A browser does not reach the printers: from it you print through the device set up here, and the app is only
needed on the one next to the printers.

## Reference adopted
<!-- from WORKBOOK.md sha256:2c6e906f12b5 -->

ERPlora does not invent flows: it adopts the ones the market has already proven.

- [Square — receipt, order and label printers](https://squareup.com/help/us/en/article/5530-set-up-a-printer):
  each printer is added in the point of sale with its name, its connection and what it prints
  (receipts, kitchen tickets, labels); one test print per printer.
- [Toast — printing and kitchen stations](https://doc.toasttab.com/doc/platformguide/platformKDSWorkflowUsingCourses.html):
  each document comes out of its station's printer; the kitchen order is not diverted to the receipt printer.
- [Toast — offline mode](https://doc.toasttab.com/doc/platformguide/platformOfflineMode.html) and
  [Square — offline mode](https://squareup.com/help/es/es/article/7777-process-card-payments-with-offline-mode):
  a job that cannot come out **waits** and it is flagged; recovering it does not duplicate it.
- Epson TM and Star (manuals of the 58 and 80 mm thermal printers): the paper width belongs to each
  printer, not to the business.
- [escpos-printer-db](https://github.com/receipt-print-hq/escpos-printer-db), the profile database of python-escpos
  and escpos-php: each printer has its profile (how it draws an image, which character sets it has and under which
  table number); Printing's factory table numbers are those of its generic profiles.
- Lightspeed and Odoo POS: the print queue with retry and "open drawer on checkout" through the
  receipt printer.
- [AEAT — SIF and VERI*FACTU](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu.html):
  the receipt carries the verification QR and the reprint is a copy ("DUPLICATE"); the table's bill carries
  no number, QR or payment, and warns that it is not an invoice. Whoever composes the document puts that in.

## Before you start
<!-- from WORKBOOK.md sha256:cf75bb436135 -->

- **Switch Printing on** in the business. It needs no other app.
- **The ERPlora app installed** on the device next to the printer (on its network, with its
  USB cable or paired by Bluetooth). That device takes the paper out of the queue; from a browser
  the printers cannot be reached. The other devices, like the waiters' phones, do not need the app: they come in
  through the browser and what they ask for comes out of the printers through it.
- A **thermal printer** (ESC/POS) for receipts, orders and labels, switched on; for A4 (a
  full invoice), the computer's system printer.

Initial setup, step by step:

1. Open **Printing → Printers** and press "Add printer". Type its name, choose the connection,
   type its address (the IP from its configuration sheet, the Bluetooth MAC or the name of the USB
   queue), the paper width and its role (PRINTING-F03, PRINTING-F04).
2. On the device next to the printer, open **Printing → Devices**, press "Print
   from this device", give it a name and tick the printers it reaches (PRINTING-F18). Until it
   reaches a receipt printer, Home reminds you with "Set up your printer" (PRINTING-F01).
3. Press "Test" on the printer's row and check that the test page comes out (PRINTING-F05).
4. In **Printing → Settings** decide whether the receipt comes out on its own when charging, whether the drawer
   opens with it, how many copies and, if you have several printers with the same role, which one is each role's
   (PRINTING-F06).
5. The receipt header and footer are written in the Sales settings, not here.
6. Charge a test sale and check in **Printing → Queue** that the job comes out and ends up "Printed"
   (PRINTING-F07, PRINTING-F01).

## Screens
<!-- from WORKBOOK.md sha256:987ea6940844 -->

Four tabs at the bottom, the same as the menu: **Printers**, **Devices**, **Queue** and **Settings**.

### Printers
<!-- from WORKBOOK.md sha256:19eb01357420 -->
Here you see at a glance whether the paper comes out. At the top, one card per role (Receipt, Kitchen, Bar, Label)
says whether it has a printer and a device, how much is waiting in the queue and which printer it comes out of. Below
are your printers, with their connection, their paper and their state. With "Add printer" you add one by its address,
or with "Search printers" you find it on the network; a network printer straight out of the box you switch to
automatic from that search, with "Set up my network printer". On each row, "Test" prints a test page and "Test the
drawer" opens the drawer connected to it.

#### Detail
<!-- from WORKBOOK.md sha256:fb85d251770e -->
Menu **Printing → Printers**. Title "Printing". Two areas, in this order:

- **Print queue**: one card for each role that has a printer or jobs
  waiting (a new business sees none), with its name ("Receipt", "Kitchen", "Bar",
  "Label"), its state ("Ready", "Waiting, no printer", "No device", "Device off", "Session closed", "With errors"),
  "Waiting: N · the
  oldest has waited 3 min" or "Nothing waiting", the failed ones ("Failed: N"), the ones nobody knows whether they
  came out ("Unknown: N"; the card shows even with only those) and which printer it comes out of now:
  "Prints on: Till." (the one chosen in the settings or, if none, the first active one with that role). If
  it has jobs waiting that no device set up can take out, "No device" shows with
  "No device set up here prints it: set one up in Devices.". If the device is set up
  but has given no sign for 90 s and some job has already waited a minute, "Device off" shows with "The device
  that prints it is not responding: switch it on and open the ERPlora app on it."; if it is not off but lost its
  session because someone entered on another device and the plan covers no more at a time, "Session closed" shows
  with "The device that prints it lost its session when someone entered on another one: your plan covers no more
  devices at a time. Enter on it again, or add devices to your plan.". If the device is on but the printer does not
  answer (switched off or off the network) and some job has already waited a minute, "With errors" shows with what
  the device said: "The printer does not answer. Check that it is on and connected.". A
  role with jobs waiting more than a minute and no active printer raises the orange warning
  "3 print jobs for Kitchen have been waiting 3 min. No active printer has this
  role: add one below or give this role to one of them." ("1 print job … has been waiting …" if there is one). With
  everything empty (no unknown one either): "All clear: nothing is waiting in the queue.". Read error: "Could not
  read the print queue." with "Retry".
- **Printers**: the table with Name, Role, Connection, Address, Paper, Status and Active (on the phone, what does not
  fit shows when the row opens; the status is the last to leave the table). The status is "Ready", "Waiting" (it has jobs that have not come out for more than a
  minute), "With errors" (the last attempt failed: underneath, "Last error: …", said as in PRINTING-F19) or
  "Inactive". Per row:
  "Edit", "Test", "Test the drawer" (not on the system printer, which has no drawer) and
  "Deactivate"/"Activate"; "Test" and "Test the drawer", only on an active one. In the table's bar, "Add printer"
  (the "+") and, beside it, the magnifying glass "Search printers" (PRINTING-F02), each one with its icon alone. Empty: "No printers yet. Add the one at your till by its address.". A note reminds that the paper is
  taken out by the ERPlora app on the device next to the printer; in a browser it adds "a browser cannot reach
  printers", and inside the app it does not talk about browsers.

The **New printer / Edit printer** window has "Name", "Connection" ("Network", "USB", "Bluetooth",
"System printer (A4)"), "IP address or name" and "Port" (network; 9100 from the factory), "Bluetooth
MAC" (Bluetooth), "USB queue name" (USB), "Paper width" (80 mm or 58 mm; not on the system
one; underneath, "Kept with the printer: the ERPlora app fits each line to the paper (58 mm: 32 characters, 80 mm:
48)."), "Automatic cut" (not on the system one), "Role" and "Active", with "Save" and "Cancel". At the end, folded,
the "Advanced" section (not on the system one) with "Only if the paper comes out wrong as an image: print the lettered
test and choose the line that shows € correctly.", the "Print the lettered test" button (when editing a printer
already saved; on a new one, "Save the printer to print the lettered test.") and the fields of the print profile:
"Print mode", "Graphic command", "Character set" and "Code table" (empty: none). A refusal of one of those fields
unfolds the section.

The **Search printers** window lists what the device's app finds (name, connection and
address), each one with "Add" or "Already added", with "Search again", "Add by its address" and
"Close"; while it searches, "Searching for printers…". Inside the app, when it can set up some brand of network
printer, it also carries "Set up my network printer" (PRINTING-F25).

The **Set up my network printer** window has "Brand" (the ones the app can set up; today, Iggual and Xprinter, which
are plugged into the router, and Iggual WiFi and Epson WiFi, which are put on the business's WiFi: PRINTING-F27 and
PRINTING-F28). With a cable brand, it lists the printers of that brand that answer, also a new one at its factory address: "Iggual · 192.168.1.100" and under it
"Fixed address · MAC …" or "Automatic address · MAC …", each one with "Set up" (the one with a fixed address), "Add"
(the one already on automatic) or "Already added" (the business already has a printer at that address). While it
searches, "Looking for Iggual printers…"; while it sets one up, "Switching the printer to automatic… it takes a few
seconds.", and the window does not close until it is done. At the bottom, "Search again" and "Close".

Whoever cannot change printers does not see "Search printers", "Add printer", "Edit" or
"Deactivate"; whoever cannot print does not see "Test", "Test the drawer" or "Print the lettered test".

### Devices
<!-- from WORKBOOK.md sha256:3130ef6aa03b -->
Here you set up the devices that take the paper out: the one next to the printers, with the ERPlora app open. Only
the devices on this list print, with anybody's session. From that device, "Print from this device" sets it up with
the printers it reaches; the list says when each one was last seen, and on each row you can change it or retire it.

#### Detail
<!-- from WORKBOOK.md sha256:1117ad364aa7 -->
Menu **Printing → Devices**. Title "Devices that print". Underneath, a note about the device it is being looked at on: "This device prints for: Till,
Kitchen." (in green); if it is not set up, to whoever manages the printers "This device does not print yet:
«Print from this device» sets it up with the printers it reaches." and to everybody else "This device does not
print here: someone who manages the printers sets it up from it.". In a browser, to everybody and in blue: "From a
browser you print through the device set up here: what you ask for comes out of the printer of its role. The ERPlora
app is only needed on the device next to the printers: install it there and set it up from the app, in Printing →
Devices.", with one button per system to download it underneath, as in PRINTING-F21.

The table, by name (on the phone, what does not fit shows when the row opens): Name (with "This device" on its own, and "Session closed" on the one
that lost its session because someone entered on another device and the plan covers no more at a time), Printers (an
inactive one, "Kitchen (inactive)"), Last seen ("3 min ago" or "Never") and Set up by. For each one with its session
closed, above the table and in amber: "“Bar tablet” is not printing: it lost its session when someone entered on
another device." with "Your plan covers no more devices at a time: enter on it again, or add devices to your plan.";
it goes away as soon as someone enters on it again. Whoever manages
the printers sees "Print from this device" at the top (only inside the app and if this one is not set up) and on each row
"Edit" and "Retire". Empty: "No device prints yet. Set up the one next to the printers
from that device.". Error when loading: "Could not load the devices." with "Retry".

The **Print from this device / Edit device** window explains "Only the devices set up here print, with
anybody’s session. Choose the printers this device reaches: on its network, by
its cable or paired by Bluetooth." and has "Device name" and "Printers it reaches" (one
checkbox per active printer, "Till · Receipt"), with "Save" and "Cancel". Without a name: "Type its name."; without
printers: "Choose the printers this device reaches."; with no active printer at all: "There is no
active printer yet: add one in Printers first.". "Retire" asks "Retire Counter till?"
with "It will print nothing more; what it was printing is left "Unknown" for you to check the paper. To print
from it again, set it up again from it.", "Yes, retire" and "Back".

### Queue
<!-- from WORKBOOK.md sha256:45e61ff37d01 -->
The queue is every print job that has been asked for, from the most recent to the oldest, with its document, its
printer and its status: Pending, Sent, Printed, Failed, Unknown or Cancelled. Filter it by status, role or printer, or
search by document number. A stuck job is sent again with "Retry" or withdrawn with "Cancel"; an "Unknown" one (the
printer cut off halfway and nobody knows whether the paper came out) waits for someone to look at the paper and choose
one of the two.

#### Detail
<!-- from WORKBOOK.md sha256:1f4481bf7569 -->
Menu **Printing → Queue**. Title "Print queue". The table of jobs, from the most recent to the
oldest, 50 per page: Document ("Receipt T-000123", or "Receipt · 14/10/26 23:05" if it carries no number),
Role, Printer, Status ("Pending", "Sent", "Printed", "Failed", "Unknown: check the paper", "Cancelled"), Attempts,
Asked on
and Detail ("Last error: …", "No answer from the device", "Cancelled by Ana · Reason: …", "Sent again
by Ana"); on the phone the document and its status show, and the rest shows when the row opens, each value with its
name before it ("Asked on Dec 23, 2026, 9:04 PM", "Role Receipt", "Attempts 1"); with more room, the first to come back
to the table is when it was asked. Filters by status,
role and printer (the status one offers "Unknown: check the paper" too), and a search by document number. If the
list has any "Unknown" job, a notice above it says "Nobody knows whether it came out: check the printer, then try it
again or cancel it.". Whoever may
manage the queue sees on each row "Try again" and "Cancel" on a job that is waiting, failed, unknown, or sent and
without an answer once its time is up; "Cancel" opens a window with "Reason (optional)", "Yes, cancel" and
"Back". Empty: "No print jobs.". Error when loading: the message with "Retry".

### Settings
<!-- from WORKBOOK.md sha256:68ae2f052244 -->
Here you decide how the business prints: whether the receipt comes out on its own on checkout, whether the drawer
opens with it, how many copies come out, whether the receipt, the bill and the invoice carry the business's logo,
whether devices without their own printer can print the bill and the receipt and, if you have several printers with
the same role, which one prints each thing. The receipt's header and footer are written in the Sales settings: this screen's note takes you there.

#### Detail
<!-- from WORKBOOK.md sha256:5e34a14ab4fe -->
Menu **Printing → Settings**. A card "Receipt settings" with "Print receipt on checkout", "Open drawer on
checkout", "Print the logo" ("On the receipt, the table bill and the invoice; never on the kitchen orders. The logo is
uploaded in Settings › Business."), "Devices without their own printer can print the bill and the receipt" ("Off, only a device set up
with its own receipt printer prints them. Kitchen orders always print.") and "Receipt copies" (1, 2 or 3); another "Printer of each role" with a dropdown per
role ("Receipt", "Kitchen", "Bar", "Label"): "The first active one of this role" or one of its
active printers; the chosen one later switched off stays named, "Kitchen (inactive)", and says below "It is
inactive: meanwhile, it comes out of the first active one of this role.". The note "The receipt header and footer are part of your till settings,
where the receipt is printed from." with the link "Open the receipt settings" (if Sales is switched on). "Save settings" saves what
changed and says "Settings saved.". Whoever cannot change them does not open them:
by its address, "No access" (BASE-F118). Loading: "Loading settings…". Error: "Could not load the
settings." with "Retry"; when saving, "Could not save the settings." with the reason, also below the
role whose printer it refuses (PRINTING-F06).

## States of each screen
<!-- from WORKBOOK.md sha256:058214f5d50b -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" (in Settings, "Loading settings…") while the first result arrives. |
| Empty | Printers: "No printers yet. Add the one at your till by its address."; Devices: "No device prints yet. Set up the one next to the printers from that device."; Queue: "No print jobs."; the state of printing, "All clear: nothing is waiting in the queue.". |
| Error | The warning of its screen with "Retry"; a refused action shows in its window, next to its field, or in a notice. |
| Reconnecting | What is drawn stays; a strip warns "Reconnecting…" until the connection comes back. |
| App inactive | "This app is not available in this business" (BASE-F26) |
| No permission | What they cannot do does not appear (in Devices, neither "Print from this device", nor "Edit", nor "Retire"); the settings, by its address, "No access" (BASE-F118). |

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:7d83e59ccb2b -->

In "Print from this device", "Edit device", "New printer" and "Edit printer", the phone's Back button asks "Discard
changes?" when something typed or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes
the window without saving. With the window as it opened, Back closes it without asking (BASE-F05).

## Flows
<!-- from WORKBOOK.md sha256:abd385f4a443 -->

| ID | Flow | Vertical | Status |
|---|---|---|---|
| PRINTING-F01 | See how printing is going | common | done |
| PRINTING-F02 | Find a network printer without typing its address | common | partial — the search on a network without internet access has yet to be tried on a device |
| PRINTING-F03 | Add a printer by its address | common | done |
| PRINTING-F04 | Assign what comes out of each printer | common | done |
| PRINTING-F05 | Do a test print | common | done |
| PRINTING-F06 | Choose how the business prints | common | done |
| PRINTING-F07 | Print the receipt when charging | common | done |
| PRINTING-F08 | Reprint a receipt or an invoice | common | done |
| PRINTING-F09 | Print the table's bill | restaurant | done |
| PRINTING-F10 | Print the order in the kitchen and at the bar | restaurant | done |
| PRINTING-F11 | Reprint an order | restaurant | done |
| PRINTING-F12 | Print a barcode label | common | done |
| PRINTING-F13 | Open the drawer when charging | common | done |
| PRINTING-F14 | Get a print job unstuck | common | done |
| PRINTING-F15 | Go to the receipt text, which is written in Sales | common | done |
| PRINTING-F16 | Send to print from the assistant | common | done |
| PRINTING-F17 | Print the cash register closing | common | done |
| PRINTING-F18 | Take the paper out: the device picks up and confirms the jobs | common | done |
| PRINTING-F19 | See the state of a printer | common | done |
| PRINTING-F20 | How long the hub keeps the print jobs | common | done |
| PRINTING-F21 | See in System who prints and where to get the ERPlora app | common | done |
| PRINTING-F22 | Print the receipt and open the drawer at the till that charges | common | done |
| PRINTING-F23 | Test the drawer of a printer | common | done |
| PRINTING-F24 | The business's logo comes out on the receipt, the bill and the invoice | common | done |
| PRINTING-F25 | Switch to automatic a network printer straight out of the box | common | done |
| PRINTING-F26 | Leave the bill and the receipt to the main till | common | done |
| PRINTING-F27 | Set up a WiFi printer straight out of the box | common | partial — yet to be tried with a printer: a wrong WiFi password, the photo of its sheet, other units and another family |
| PRINTING-F28 | Set up an Epson WiFi printer straight out of the box | common | not done — done following Epson's documentation, yet to be tried with a printer |

### PRINTING-F01 See how printing is going
<!-- from WORKBOOK.md sha256:954809ed2eba -->
Status: done
Actor: administrator, manager; the employee, only on the Home
Screen: Home, Printers, Queue
Steps:
1. On **Home**, while no device set up reaches an active receipt printer,
   "Finish setting up your business" brings "Set up your printer" ("Register the device that
   prints your customers' receipts, so the first sale comes out on paper."), "Recommended", to
   whoever manages the printers. "Set up" leads to **Printing → Devices**; the
   step is "Done" as soon as that device is set up, switched on or not.
2. If a role has jobs that have been waiting a minute or more and nothing takes them out (no device set up reaches
   its printer, or they wait for a printer and none reaches one of its role, or the one that reaches it has given no
   sign for 90 s: it is off or without the ERPlora app open; or the device is on but its printer does not answer: it
   is switched off or off the network), the bell of
   everybody who sees Printing shows one row per role: "Nothing is printing “Receipt”" (or "Kitchen", "Bar",
   "Label") with how many are waiting, urgent for "Kitchen" and "Bar" (an order that does not come out on paper is a
   dish or a drink nobody makes) and a warning for "Receipt" and "Label", with "They will not come out until a device
   with the ERPlora app open can print them." or, if the device is on but the printer does not answer, with what the
   device said ("The printer does not answer. Check that it is on and connected."), the same as that role's card. "See
   the printers" opens **Printing → Printers**, where the card of that
   role says why: "No device" and "No device set up here prints it: set one up in
   Devices.", "Device off" and "The device that prints it is not responding: switch it on and open the
   ERPlora app on it.", "Session closed" and "The device that prints it lost its session when someone entered on
   another one: your plan covers no more devices at a time. Enter on it again, or add devices to your plan." when it
   is not off but its session was closed because someone entered on another device and the plan covers no more at
   a time (the Free one covers one), "With errors" and what the device said ("The printer does not answer. Check
   that it is on and connected.") when the device is on but the printer does not answer, or "Waiting, no printer" if
   it has no active printer. While the device tries again with the printer still off, the row stays: it does not
   come and go with each attempt.
3. If a job of a role is left "Unknown" (the printer cut off halfway, or the device did not answer in time, and
   nobody knows whether the paper came out), the bell of everybody who sees Printing shows one row per role: "Check
   the paper of “Kitchen”" (or "Receipt", "Bar", "Label") with how many, urgent for "Kitchen" and "Bar" (an order
   that did not come out is a dish nobody makes) and a warning for "Receipt" and "Label", with "Nobody knows whether
   it came out: check the printer, then print it again or discard it in the queue.". "See the queue" opens
   **Printing → Queue**, where it is decided. The row goes away on its own as soon as none of that role is still
   "Unknown": it is printed again, cancelled, or the device confirms late that it did come out. If a "Kitchen" or "Bar"
   order uses its last attempt (the printer stayed silent) and is left "Failed", the bell shows "Printing failed in
   “Kitchen”" (or "Bar") with how many, urgent, with "It will not come out by itself: print it again or discard it in the
   queue." and "See the queue"; the row goes away on its own as soon as none is still "Failed": it is printed again or
   cancelled.
4. Open **Printing → Printers**: the role cards say whether each one has a printer and which one
   prints it, how many are waiting and since when.
5. Open **Printing → Queue** to see each job with its status, its attempts and its last
   error.
6. If a role shows "Waiting, no printer" or there is an orange warning, the paper is not coming out: give that
   role to a printer in **Printing → Printers** or get the job unstuck in **Printing → Queue**.
In: the business's queue, printers and devices.
Out: nothing saved. What depends on the clock (how long it has been waiting, the orange warning, "Waiting",
"Device off" or "Session closed" on the role's card and a sent job that did not answer in time) is recalculated on its own every
30 s, without waiting for another change or reloading; "All
clear" requires nothing waiting, sent without confirmation, failed or unknown. The screens refresh on their own when a job is queued, sent, printed, fails,
is retried or is cancelled. The Home step and the bell rows change on their own, without
reloading, when a job is queued, fails or is cancelled (the bell rows also when one is printed or left "Unknown": with a
printer that did not answer, that changes what waits), when a device is set up, changed or retired and when a printer
changes; the "Check the paper" ones, when a job is left
"Unknown" and when it is printed again, cancelled, confirmed late or forgotten (PRINTING-F20); what the clock moves (a job that
reaches the minute, a device that stops giving signs or comes back) is picked up on its own every 30 s by the bell
and by the role's card while something is waiting (a read that fails keeps the last one). The row goes away on its own
when a switched-on device can take out what is waiting through a printer that answers (the printer prints again) or
the queue of that role empties (there is no "mark as read").
If it fails: "Could not read the print queue." with "Retry"; "All clear" is not drawn when
the read fails. A device that is set up but switched off does make the bell ring, once the minute has passed: the Home
step stays "Done" (being set up is enough), but nobody is printing. A job that has waited less than a
minute does not make it ring (a device that restarts is not an alarm). The same with the device on and its printer
off: the ERPlora app says it does not answer, the job goes back to the queue and, once the minute has passed, the same
row rings, urgent for "Kitchen" and "Bar".
Involved: PRINTING-F14, PRINTING-F18, CASH_REGISTER-F08, BASE-F01, BASE-F57

### PRINTING-F02 Find a network printer without typing its address
<!-- from WORKBOOK.md sha256:d250724a936c -->
Status: partial — the search is in Printers and the ERPlora app on the device does it for the
business opened from it at erplora.com; since version 1.1.34 of the app, also on a network without internet
access (it goes through the network of its Wi-Fi or its cable). It has yet to be tried on a device, with a real
printer, on such a network
Actor: administrator, manager
Screen: Printers
Steps:
1. In **Printing → Printers**, press the magnifying glass "Search printers", beside the "+" in the table's bar.
2. The device's app searches the network (on the phone, also the paired Bluetooth ones; on the
   computer, its USB queues) and lists what it finds: name, connection and address. One that gives no name of
   its own shows one in the language of whoever is looking, like "Network printer (192.168.1.50)". The ones the
   business already has say "Already added"; office printers (A4) are not offered.
3. Press "Add" on the one you want: "New printer" opens with its name, connection, address and
   paper already filled in; choose its "Role" and press "Save" (PRINTING-F03).
4. If it does not show up, "Search again" or "Add by its address"; if it is a network printer straight out of the box,
   "Set up my network printer" (PRINTING-F25).
In: what the device's app finds.
Out: the printer added to the business, as in PRINTING-F03.
If it fails: from a browser, "A browser cannot search for printers: add it by its
address."; without permission for the local network, "The app is not allowed to search the local network: allow it
in the device’s settings and search again." (never an empty list); with the app not linked, "This
app is not linked to this business: open the business from the app to search for its printers."; if the search
fails, "Could not search for printers."; with no results, "No printer found. Check
that it is on and on the same network, or add it by its address.".
Involved: PRINTING-F03, PRINTING-F25

### PRINTING-F03 Add a printer by its address
<!-- from WORKBOOK.md sha256:21255af71ad7 -->
Status: done
Actor: administrator, manager
Screen: Printers
Steps:
1. Press "Add printer", the "+" in the table's bar. Beside it, the magnifying glass "Search printers" finds a printer
   on the network without typing its address.
2. Type the "Name" ("Till", "Kitchen"), choose the "Connection" and type its address: the IP (or the
   network name) and the port for a network one (the IP is on the configuration sheet the printer prints
   when you switch it on with the feed button (FEED) held down, let go as soon as it starts printing); the MAC for a
   paired Bluetooth one; the
   name of the system queue for a USB one. The "System printer (A4)" carries no address: it is
   the computer's.
3. Choose the "Paper width" and the "Role", and press "Save".
4. "Printer added" shows and it appears in the table.
5. The printer also keeps its **print profile**, with which the app on the device composes the paper:
   - the "Print mode": "Graphic" (the app sends the paper as an image) or "Text" (it sends the text with the
     printer's character set);
   - the "Graphic command" of the graphic mode: "Raster (GS v 0)", "Graphics (GS ( L)" or "Column (ESC *)";
   - the "Character set" of the text: CP437, CP850, CP852, CP858, CP1252 or UTF-8;
   - the "Code table" the app selects on the printer before the text (from 0 to 255), or none;
   - and the "Automatic cut" of the paper at the end.

   Every printer, also the ones already added, prints the paper as an image out of the box (graphic with Raster,
   CP858, table 19 and cut): every letter comes out and there is no mode or character set to choose. The text mode,
   with its character set and its table, stays as an advanced option for a printer that does not print images
   well: in the printer's window, "Automatic cut" is in sight and the rest is folded under "Advanced". If another character set is chosen without saying the table, the generic one of that set is put:
   CP437 → 0, CP850 → 2, CP852 → 18, CP858 → 19, CP1252 → 16 and UTF-8 → none. The table can be changed, because
   each firmware numbers its own in its own way. The profile is changed like the rest of the printer, also by asking
   the assistant ("put the kitchen printer in text mode"); when it is changed, what is not said stays as it was. The
   system printer keeps it but does not use it: it prints A4 pages through the computer's dialog.
In: the name, the connection, the address, the paper, the role and, if given, the print profile.
Out: the business's printer (announces: `printing.printer.created`).
If it fails: the field marked with the reason: "There is already a printer with that name.", "Type a valid IP or
network name (for example 192.168.1.100).", "The port goes from 1 to 65535.", "Type the MAC
as AA:BB:CC:DD:EE:FF.", "Type the print queue's name as the system gives it (no
spaces, slashes or #).", "The system printer prints A4 pages: give it the Receipt role.", "The code table goes
from 0 to 255.". Without a name, "Give the printer a name.". Each notice shows under its field and goes as soon as that field changes,
without tapping "Save" again; another field's stays until its own changes.
Involved: PRINTING-F02, PRINTING-F04, PRINTING-F05

### PRINTING-F04 Assign what comes out of each printer
<!-- from WORKBOOK.md sha256:e25d4d3f719f -->
Status: done
Actor: administrator, manager
Screen: Printers, Settings
Steps:
1. When adding or editing a printer, choose its "Role": "Receipt" (receipt, invoice, the table's
   bill, cash register report, delivery note), "Kitchen" (orders), "Bar" (bar orders) or "Label"
   (barcode labels).
2. If there are several printers with the same role, in **Settings → Printer of each role** choose the
   one that prints it; if you do not choose, it comes out of the first active one with that role (by name).
3. "Deactivate" leaves a printer out without deleting it: it gets no new jobs and its jobs that are
   waiting keep waiting (retrying them sends them to whichever printer fits then). If it was the one
   chosen for its role, Settings keeps it chosen and named, "Kitchen (inactive)", with "It is inactive:
   meanwhile, it comes out of the first active one of this role." below, and once switched on its role comes
   out of it again.
In: each printer's role and, if there are several, the chosen one.
Out: each document comes out of the printer of its role. A printer is not deleted: the queue names it.
If it fails: if no active printer has the role, the job **waits** in the queue without a
printer ("Waiting, no printer") and comes out as soon as one has it; not Kitchen's order, because Kitchen
then does not send it. In settings, a printer of another
role or an inactive one is refused: "That printer does not have this role.", "That printer is inactive.".
Involved: PRINTING-F01, PRINTING-F06, INVENTORY-F25, PRINTING-F22

### PRINTING-F05 Do a test print
<!-- from WORKBOOK.md sha256:2bdffdbd9b51 -->
Status: done
Actor: administrator, manager
Screen: Printers
Steps:
1. Press "Test" on the printer's row.
2. "Test page sent to the queue of Till." shows and "Test page" appears in the queue.
3. The device that prints for that printer, with the ERPlora app open, takes it out right away:
   the business's name (the one Invoicing has; without Invoicing or without permission to read it,
   "ERPlora"), "Printer OK", the date and the printer's address. A system printer prints the page in
   A4 with the same. In the queue, the page ends up "Printed".
4. The page comes out with the printer's print profile, as everything else will: if the accents or
   the "€" come out as other letters, the character set or the table are not those of its firmware; if it comes out
   blank or striped, the graphic command is not its own. Change them and test again.
5. The test page never opens the drawer: the drawer is tested apart.
6. Every printer prints as an image by default, and that is how the "€" and any letter come out. Text mode is only
   needed if the image does not come out well, and its character set is chosen by looking at the paper, without
   knowing about tables: the lettered test prints, instead of the test page, one line per possible set (from A to E)
   with the "€" and the accents. "Which line shows € correctly?": the one chosen leaves the printer in text with that
   line's set and table ("The printer prints as text with line B."); "None of them" leaves it as an image ("The
   printer prints as an image."), also if a line had been chosen before. It is asked for with "Edit" on the printer's
   row, "Advanced" and "Print the lettered test" ("Lettered test sent to the queue of Till: look at the paper."), or
   by asking the assistant.
In: the printer and, for the lettered test, that it is asked for that way.
Out: a "Test page" job for that printer (announces: `printing.job.queued`).
If it fails: an inactive printer is not tested: "That printer is inactive: activate it to test it.".
If the paper does not come out, the page goes back to the queue with the device's error (with the printer switched
off: "The printer does not answer. Check that it is on and connected.") and, after 5 attempts, ends up "Failed": in **Printing → Queue** it is retried or cancelled.
If the printer cuts off halfway through the page, it is left "Unknown" and is not sent again by itself: it is
decided in **Printing → Queue**.
The system printer has no lettered test: "The system printer prints A4 pages through the computer: it has no
character set to choose.". If the lettered test is not queued, the window says so beside the button: "Could not
print the lettered test." with the reason.
Involved: PRINTING-F03, PRINTING-F18, PRINTING-F23

### PRINTING-F06 Choose how the business prints
<!-- from WORKBOOK.md sha256:368035b22e23 -->
Status: done
Actor: administrator, manager
Screen: Settings
Steps:
1. Open **Printing → Settings**.
2. Switch "Print receipt on checkout", "Open drawer on checkout", "Print the logo" and
   "Devices without their own printer can print the bill and the receipt" on or off, choose the "Receipt copies" and, if
   you want, the printer of each role.
3. Press "Save settings" (off until you change something). What you changed is saved; the rest stays
   as it was, and "Settings saved." shows above the button.
   What is changed while it is saving is not lost: it stays on screen, still to save.
In: the business's decisions.
Out: the print settings, a single row (announces: `printing.settings.updated`). Without saving,
the factory ones always hold: receipt on checkout on, drawer off, logo on, the bill and the receipt from any device,
one copy, no printer chosen.
If it fails: "Could not save the settings." with the reason; if it names a role's printer (deactivated,
deleted or moved to another role while it was being chosen), the reason shows only below that role, once:
the notice above "Save settings" does not repeat it. As
in the form windows, the notice goes as soon as something is changed and a role's reason as soon as
another printer is chosen for it; both come back if the next try is refused too. A refusal that names no
field goes with the first change. If the read fails, the screen does not
show values and offers "Retry". Without permission, "No access".
Involved: PRINTING-F07, PRINTING-F13, PRINTING-F22, PRINTING-F24, PRINTING-F26, BASE-F134

### PRINTING-F07 Print the receipt when charging
<!-- from WORKBOOK.md sha256:bb6ed344ccaf -->
Status: done
Actor: employee
Screen: Sell (from Sales)
Steps:
1. The employee charges in **Sales → Sell**.
2. Together with the charge, Sales asks Printing for the receipt: the simplified receipt or the full invoice,
   with the VeriFactu QR and the name of whoever charged it ("Cashier: Bea Ruiz"): the one in "My profile" in
   this business, else their Staff record's, else their account's. With no name to print, the paper has no such
   line: never their email nor an internal id, because the customer takes the receipt away. The receipt states
   each tax rate applied with its quota, one line per rate and with the name of the tax that was charged, the same
   as on screen: "VAT 10% €5.48"; in a business of the Canary Islands, "IGIC 7% €0.10"; in one of Ceuta or
   Melilla, "IPSI 4% €0.06". The full invoice also carries its table of rate, base and quota.
3. If "Print receipt on checkout" is on, the receipt goes into the queue of the Receipt role
   with the copies from the settings and, if "Open drawer on checkout" is on and cash came in, with the
   order to open the drawer (PRINTING-F13); the device takes it out (PRINTING-F18). After charging, Sales says
   which printer it went to and, if no device is printing that printer right now, that it waits in its queue until the
   one next to it is on and set up in Printing → Devices: "In Till's queue, but no device is printing now: …".
4. With Printing not switched on, without an active receipt printer or with the fiscal document still pending,
   nothing is queued: the receipt comes out through the device's dialog. Repeating the same charge
   does not print another receipt.
In: the receipt composed by Sales.
Out: a job in the queue, or nothing if the business does not print when charging.
If it fails: a sale **never fails** because of printing: if Printing is not switched on, refuses the receipt or
fails, Sales charges anyway and the receipt comes out through the device's dialog. A job that does not come out stays in
the queue (PRINTING-F14). With "Devices without their own printer can print the bill and the receipt"
off, a device without a receipt printer of its own charges anyway and its receipt does not come out, not even through the
dialog: it is reprinted from the main till (PRINTING-F26).
Involved: SALE-F08, PRINTING-F13, PRINTING-F18, PRINTING-F22, PRINTING-F26, REDSYS-F07

### PRINTING-F08 Reprint a receipt or an invoice
<!-- from WORKBOOK.md sha256:f35f7881576e -->
Status: done
Actor: administrator, manager, employee
Screen: Sales, Invoices (from those apps)
Steps:
1. On the sale's or the invoice's card, press "Print" ("Print / PDF" in Invoices).
2. Sales asks Printing for the receipt (or the full invoice) marked as a copy ("DUPLICATE"), with the
   sale's cashier, not whoever reprints it; Invoicing
   asks for the invoice's A4 page, in the language of whoever prints and with its VeriFactu QR, for the
   system printer. The screen says which printer it went to; in Sales, as in F07, also that it waits in its queue
   if no device is printing it right now.
3. With Printing not switched on, without a printer that accepts it (a receipt one for the receipt; a system one for the
   A4 page) or with the fiscal document still pending, nothing is queued: it comes out through the device's
   dialog; in Invoices, with the A4 of the invoice's card, the same as its PDF.
In: the document marked as a copy.
Out: a job in the Receipt queue; an A4 invoice goes to the system printer. Each press, one
paper.
If it fails: as in F07. With "Devices without their own printer can print the bill and the receipt"
off, from a device without a receipt printer of its own the receipt is not reprinted: "The bill and the receipt are printed at the main till: this device has no receipt printer of its own."
(PRINTING-F26).
Involved: SALE-F31, PRINTING-F22, PRINTING-F26

### PRINTING-F09 Print the table's bill
<!-- from WORKBOOK.md sha256:56513c6a4ce4 -->
Status: done
Actor: employee
Screen: Sell (from Sales)
Steps:
1. With the bill open, press "Print bill".
2. Sales asks for the bill (no number, no QR, no payment and with the warning that it is not an invoice) and the screen
   says which printer it went to and, as in F07, whether it waits in its queue because no device is printing it right
   now; with Printing not switched on or without an active receipt printer, it comes out through the device's dialog.
In: the bill with its lines.
Out: a job in the Receipt queue. Each press prints one bill.
If it fails: "A bill has lines to charge for: this one has none.". With "Devices without their own printer can print the bill and the receipt"
off, from a device without a receipt printer of its own the bill is not printed: "The bill and the receipt are printed at the main till: this device has no receipt printer of its own."
(PRINTING-F26).
Involved: SALE-F15, PRINTING-F22, PRINTING-F26

### PRINTING-F10 Print the order in the kitchen and at the bar
<!-- from WORKBOOK.md sha256:44a0a2950e4c -->
Status: done
Actor: employee
Screen: Sell (from Sales)
Steps:
1. In **Sales → Sell**, with the bill open, the waiter presses "Send order" (or "Send
   RUSH").
2. Kitchen opens the order and asks Printing for one sheet per printer: the dishes of each station, by their
   role ("Kitchen" or "Bar") or by the station's own printer (KITCHEN-F08).
3. Each sheet goes into the queue of the printer of its role with the table, the number, the round, the
   waiter and its dishes, each one with its extras (one line each) and its note, all of it in the
   business's language, whoever sends the order (KITCHEN-F08); the device takes it out (PRINTING-F18).
In: the order from Kitchen (table, waiter, round and dishes).
Out: one job per printer in the Printing queue.
If it fails: the order is not diverted to the receipt printer. If no active printer has its role, Kitchen
does not send it to the queue: the kitchen works with its display and the bell gives no warning. If the
printer exists but no device that is on takes it out, it waits in the queue and the bell warns
(PRINTING-F01). Paper never blocks the waiter.
Involved: KITCHEN-F08, KITCHEN-F18, PRINTING-F04, PRINTING-F18

### PRINTING-F11 Reprint an order
<!-- from WORKBOOK.md sha256:c23f8b49dbb9 -->
Status: done
Actor: employee, manager
Screen: Tickets (from Kitchen)
Steps:
1. In **Kitchen → Tickets**, on the order's row, "⋮ → Reprint".
2. Kitchen asks Printing for another sheet for each printer of its dishes, marked as a copy (KITCHEN-F09).
In: the order.
Out: a new job with another key each time, in the queue of the printer of its role.
If it fails: as in PRINTING-F10, except that without any active printer of its role Kitchen says so and
sends nothing to the queue; if Printing refuses it, Kitchen says its reason.
Involved: KITCHEN-F09, PRINTING-F10

### PRINTING-F12 Print a barcode label
<!-- from WORKBOOK.md sha256:0371b27fdd2c -->
Status: done
Actor: administrator, manager, employee
Screen: Product card (from Inventory), Printers
Steps:
1. In **Inventory → Products**, open the product's card and press "Print barcode".
2. Inventory asks Printing for the label: it goes into the queue of the printer with the "Label" role,
   with the product's name, its SKU as the barcode and its price. The printer draws the code
   and the device that picks up that printer's jobs takes it out.
3. In **Printing → Printers**, the "Label" card of "Print queue" says how many are waiting and which
   printer they come out of.
In: the product's name, its SKU (the barcode) and its price in the business's currency.
Out: a job in the Label queue. Each press prints one label.
If it fails: without a printer with the "Label" role, the label **waits** in the queue (it never comes out of the
receipt printer) and the "Label" card says so: "Waiting, no printer" and "Waiting: N". As soon as
a printer has that role, the card names it ("Prints on: …") and turns "Ready" if a set-up device
reaches it (if not, "No device"); that device takes out the labels that were waiting, from the
oldest to the newest.
Involved: INVENTORY-F25, PRINTING-F01, PRINTING-F04, PRINTING-F18

### PRINTING-F13 Open the drawer when charging
<!-- from WORKBOOK.md sha256:ff7f8ba99efb -->
Status: done
Actor: employee
Screen: Sell (from Sales)
Steps:
1. With "Open drawer on checkout" on in **Printing → Settings**, charge in **Sales → Sell** with
   cash (alone or in a mixed payment).
2. The charge (F07) asks for the receipt with the order to open the drawer connected to the receipt printer; with
   the receipt switched off, a drawer-only job. A charge without cash (card, Bizum…) does not open the drawer,
   as in Square, Toast, Odoo, Shopify and Lightspeed: there is nothing to put in it.
3. The device that prints the receipts takes out the receipt and, afterwards, opens the drawer (PRINTING-F18).
In: the setting and whether the charge carried cash.
Out: the order to open the drawer, in the same job as the receipt; the device sends it to the drawer
when it takes out the job (PRINTING-F18).
If it fails: if the receipt does not come out, the drawer does not either; the job goes back to the queue, or is left
"Unknown" if the printer cut off halfway (PRINTING-F14). If the receipt comes out and the
drawer does not answer (the printer was switched off, or the drawer is not connected to it), the device's screen says so:
"The cash drawer did not open: check that “Till” is on and connected.", and the receipt, which already came out, is not
printed again; the drawer is opened by hand. A drawer-only job that does not open warns the same way and goes back to the queue with
the device's error. To check the drawer without charging, PRINTING-F23.
Involved: PRINTING-F06, PRINTING-F07, PRINTING-F22, PRINTING-F23

### PRINTING-F14 Get a print job unstuck
<!-- from WORKBOOK.md sha256:71408cfce933 -->
Status: done
Actor: owner, administrator
Screen: Queue
Steps:
1. In **Printing → Queue**, find the "Failed" job, the "Unknown: check the paper" one (the status filter sets them
   apart, and while one is in the list a notice above it says what to do with it), the "Sent" one that did not
   answer ("No answer from the device") or the one still "Pending".
2. An "Unknown" job is one nobody knows whether it came out: the printer cut off with part of the paper already sent,
   or the device that had it did not answer in time. It is not sent again by itself, so that it does not come out
   twice: look at the printer and decide. If it came out whole, "Cancel"; if it did not come out, or came out cut,
   "Try again". If the device confirms later that it did come out, it ends up "Printed" on its own.
3. "Try again" sends it back to the queue with the attempts at zero, towards whichever printer fits now:
   "Sent back to the queue: the next device to connect will print it.".
4. "Cancel" asks for a reason (optional) and withdraws it: "Job cancelled. It will not be printed.". It stays in
   the queue with who (by their name or, if they have none, by what goes before the @ of their email,
   never the whole email), when and why.
In: the job and, when cancelling, the reason.
Out: the job waiting again or cancelled (announces: `printing.job.retried`, `printing.job.cancelled`); nobody
deletes it by hand: the queue forgets it 30 days after it finished (PRINTING-F20).
If it fails: "Only a pending, failed or unknown job, or a sent one that did not answer, goes back to the queue; this
one is …", "A job that is printing or has printed is not cancelled; this one is …". Without permission the
buttons are not seen.
Involved: PRINTING-F01, PRINTING-F18, BASE-F119

### PRINTING-F15 Go to the receipt text, which is written in Sales
<!-- from WORKBOOK.md sha256:6b283cc7f829 -->
Status: done — the receipt header and footer live in the Sales settings, and the Settings note leads
there
Actor: administrator
Screen: Settings
Operations: none
Steps:
1. Open **Printing → Settings**.
2. The header and footer note leads, with "Open the receipt settings", to the Sales settings,
   where the receipt text is written.
In: nothing.
Out: nothing: the receipt text is saved in the Sales settings.
If it fails: with Sales switched off, the note shows without the link.
Involved: SALE-F02

### PRINTING-F16 Send to print from the assistant
<!-- from WORKBOOK.md sha256:6ab45ad1b04e -->
Status: done
Actor: administrator, manager, employee
Screen: Assistant
Steps:
1. Ask the assistant "Print a test on the kitchen one", "print a test page on the till one",
   "change the IP, the paper and the name of the till printer", "retry the failed label
   jobs", "test the drawer of the till printer" or "how is the till's printer doing?".
2. The assistant does the same as the screens, naming the printer by its name and the job by
   its number, and answers with what it has done. Before changing something, its confirmation card says the
   printer and the device by their name, the job as the queue titles it (its document and its number) and
   the document of a new job with the queue's word, never by an identifier; what whoever
   asks cannot see, or what is no longer there (a retired device), does not show on the card.
   The printer and the job said in words are looked for before the card is shown, as the action will look for them,
   and the card says the one it found, never the words said: "test the zza-cocina" says "ZZA-Cocina", and "retry
   t-000123", the job as the queue titles it ("Receipt T-000123"; of several jobs with that number, the newest,
   which is the one the action takes). Asked for by its role ("the kitchen one") or by a name the business does
   not have, the card comes with the name of its own ("ZZA-Cocina"), and it never comes for a printer or a job the
   business does not have nor, when choosing the printer of a role, for one of another role or an inactive
   one. If it does not know which one it is, it asks. The "yes" holds only for what the card showed: if another job
   with that number arrives first, it retries or cancels none and shows the card again.
3. What it leaves in a queue no device that is on prints (none set up with that printer, or the one
   that has it, off) it does not call printed: it says it waits in that printer's queue and will come
   out when a device set up to print it does.
In: the request.
Out: the same as the screen.
If it fails: the same as the screen, with the server's words.
Involved: PRINTING-F05, PRINTING-F14, PRINTING-F19, PRINTING-F23

### PRINTING-F17 Print the cash register closing
<!-- from WORKBOOK.md sha256:4a8df525c78e -->
Status: done
Actor: employee
Screen: Session detail (from Cash register)
Steps:
1. In the session detail, "Print".
2. Cash register asks Printing for the X report (open session) or the Z report (closed) for the Receipt role, and says which
   printer it went to.
3. With Printing not switched on or without an active receipt printer, nothing is queued: the device's dialog
   prints it.
In: the report (session, cashier, float, closing and movements).
Out: a job in the Receipt queue; each press, one paper.
If it fails: as in F07.
Involved: CASH_REGISTER-F16, PRINTING-F22

### PRINTING-F18 Take the paper out: the device picks up and confirms the jobs
<!-- from WORKBOOK.md sha256:b270dcf5a7c1 -->
Status: done
Actor: the owner, the administrator or the manager (they set up the device) and the device's app
(it picks up)
Screen: Devices
Steps:
1. On the device next to the printers, whoever manages the printers opens **Printing →
   Devices**, presses "Print from this device", gives it a name ("Counter till") and ticks the
   printers it reaches. From that moment that device prints with anybody's session: the list
   marks it "This device" and the note says "This device prints for: …". If whoever manages the printers
   prints from the ERPlora app on a new device (the bill or the receipt at the till, an A4 invoice, a product's label,
   the receipt of an online payment, a test page) on an active printer that no device set up here prints, that device
   is also set up by itself, as "Device 1" (or whatever number comes next), with that printer, and takes the paper out
   at once, without going through Devices. It is only set up inside the ERPlora app: in a browser "Print from this
   device" is not offered, because no printer can be reached from it, and the note says what to do and offers to
   download the app.
2. With the ERPlora app open on that device —on any screen and with anybody's session—, the app
   connects to Printing to print: it says which device it is and which are the printers of its setup, and from there on
   it takes out on its own the paper of its active printers as soon as it reaches the queue, without anybody touching anything. In a browser
   it does not connect: no printer can be reached from it.
3. The device asks for the next job of its printers. Printing gives it the oldest one waiting (for that
   printer, or without a printer and of its role), marks it "Sent" with a 90 s deadline, adds one attempt and notes
   which device has it, by its name. While it prints one, it does not ask for another of the same role:
   when it finishes it, it asks for the next one, until the queue is empty.
4. The device prints it with the printer's print profile (its paper, its mode, its character set, its table and
   its cut) —the first copy as the original and the others of a receipt or an invoice
   as "DUPLICATE"— and confirms: "Printed". If it could not even connect to the printer on the first copy, it reports
   the error: it goes back to the queue up to 5 attempts and then ends up "Failed". If the printer cut off with part of
   the paper already sent, or a copy fails, for whatever reason, after another one came out (sending it again would
   print another original), it says so: the job is left "Unknown" and is not sent again by itself, because nobody
   knows what came out: it is decided in **Printing → Queue**. After a failure, the device does not ask for that role again until another
   job arrives, somebody presses "Try again" in the queue or the app connects again: a printer without paper does not use up
   the 5 attempts in a moment.
5. If the device goes down without answering, once the deadline has passed the job is left "Unknown", like one cut
   off halfway: the hub does not know whether the paper came out. If the connection drops, the app connects again on its own, waiting a little longer each time (up to
   30 s), and the first thing it does is confirm what it printed and did not get to confirm, so that it does not come out twice.
   If it dropped while the app was in the background (on Android, when switching to another app for a moment), as soon
   as the app is in front again it connects at once, without waiting for its next try, and takes out what is queued.
   If the session ends, the business is cancelled or suspended, Printing is switched off or the device stops
   printing for any printer, it stops trying. If the session was closed because someone entered on another device
   and the plan covers no more at a time, the list marks it "Session closed" and says why it does not print, and
   the queue says so instead of "Device off", until someone enters on it again. Before that happens, whoever enters
   on the other device sees that this one will be left out and which printers it prints on ("Prints on Bar,
   Kitchen"), and chooses to enter anyway or to cancel.
6. While the ERPlora app on the device is connected to print, it says it is there when it connects and in
   each heartbeat (every 30 s), with the session of whoever uses it, an employee's too; setting it up from it and
   asking for a job also count. With each one, Printing notes on which of the business's devices (the browser or the
   app someone entered on) that session is, to know whether the plan's cap closed it. The list shows it in "Last seen". If 90 s pass without signs, it
   counts as switched off: its jobs make the bell ring once the minute has passed.
7. From any device, whoever manages the printers changes in the list the name or the printers of
   a device ("Edit") or retires it ("Retire", after confirming it): the app on that device notices it
   at once, prints for its new printers or stops printing, and the jobs it had are left "Unknown" when
   their deadline expires. A retired device does not receive jobs again, not even with
   the session of whoever manages the printers: it has to be set up again from it ("Print from this
   device").
In: the device's name and the printers it reaches; when asking, its printers; when confirming, the
result.
Out: the device set up, changed or retired (announces: `printing.device.registered`,
`printing.device.updated`, `printing.device.retired`) and the job with its status (announces: `printing.job.claimed`,
`printing.job.printed`, `printing.job.failed`, `printing.job.outcome_unknown`). That the device is there announces nothing to anybody: each heartbeat every
30 s would wake up every screen; the bell looks at the clock.
If it fails: a device nobody set up, or a retired one, picks up nothing even if the session can print: "This
device is not set up to print here: someone who manages the printers sets it up in Printing →
Devices.", and the queue does not change; printing from a retired device does not set it up again, nor
does printing from a new one only on inactive printers, nor from a browser, nor with the session of someone who does not
manage the printers, nor on a printer another device set up here already prints, even if it is off: the paper waits in
the queue and Sales says so. Asking
for jobs of a printer the device does not have is refused ("This device does not print for “Kitchen”…").
Confirming twice is one confirmation. A late confirmation from the same device (a slow printer with
copies goes past the 90 s and the job had already been left "Unknown", or someone had already sent it back to the
queue) is accepted: the paper came out and it is not printed again. A confirmation or a failure from another device, or from a hand-out that is not its own, is refused and changes
nothing. Setting up without a name or without active printers warns in its field, and the notice goes as soon as
that field changes (the name is typed, a printer is ticked), without tapping "Save" again; the other's stays until
its own changes. It is only set up from the device itself, and not in a browser: "Print from this device" is not
there, so the queue keeps saying that no device set up here prints it and the Home keeps "Set up your printer". The queue and the list name each device by its name, never by its identifier: with it
anybody could pretend to be the till.
Involved: PRINTING-F03, PRINTING-F05, PRINTING-F07, PRINTING-F14, PRINTING-F21, PRINTING-F22, BASE-F57

### PRINTING-F19 See the state of a printer
<!-- from WORKBOOK.md sha256:bbcbb9379453 -->
Status: done
Actor: administrator, manager; the employee, from the assistant
Screen: Printers
Steps:
1. The "Status" column of each printer says "Ready", "Waiting", "With errors" or "Inactive", with
   its last error. The ERPlora app says what happened with a code and the screen tells it in the
   reader's language, with what to do: the printer does not answer (switched off, off the network or out
   of Bluetooth range: "The printer does not answer. Check that it is on and connected."), the app may not use Bluetooth, the printer's address is not valid, the
   device could not prepare the document (the app needs updating), or the printer cut off with part of the paper
   already sent ("The printer cut off partway through the paper: check whether it came out whole."). The system's detail stays in the
   device's log. An app older than the codes says it in its own words, shown as they are until it is
   updated.
2. The assistant answers it by the printer's name.
In: the printer.
Out: its state, how many jobs are waiting and since when, when it last printed and its last
error.
If it fails: with a name the business does not have, it says which ones it has, by their name and their role:
"There is no printer called “Cocina”. The business's printers: “ZZA-Barra” (Receipt) and “ZZA-Cocina” (Kitchen).".
Involved: PRINTING-F01

### PRINTING-F20 How long the hub keeps the print jobs
<!-- from WORKBOOK.md sha256:a1e8bae881b6 -->
Status: done
Actor: system
Screen: none
Steps:
1. A job stays in the queue while it waits, while the device prints it and after it
   finishes ("Printed", "Cancelled", "Failed" or "Unknown"), with its number, its role, its printer and its stamps;
   when it is printed or cancelled it already lets go of the document.
2. In the first hour after a job has been finished for 30 days, the queue forgets those that finished more than 30
   days ago (an "Unknown" one, 30 days after a device last took it); while none has, it does not run. One waiting or
   sent is never touched.
3. From that moment it no longer shows in **Printing → Queue** nor counts in the state of printing.
In: nothing: the platform does it on its own.
Out: the jobs finished more than 30 days ago, deleted (announces: `printing.job.pruned`, with
how many). Asking for the same document again afterwards puts it back in the queue.
If it fails: if one hour cannot clean up, the next one does; a job is never deleted before its
time.
Involved: PRINTING-F01, PRINTING-F14

### PRINTING-F21 See in System who prints and where to get the ERPlora app
<!-- from WORKBOOK.md sha256:cfda298711ef -->
Status: done
Actor: owner, administrator
Screen: System · Usage and plan
Steps:
1. With Printing on in the business, **System → Usage and plan** has, below what the business uses, the card
   **Your printer**, the one of the ERPlora app that prints receipts, kitchen orders and labels from the device next
   to the printer. Whoever opens System sees it, the owner and the administrator (BASE-F39). With Printing off
   there is no card: a business that does not print sees none of this.
2. Below, whether the receipt printer answers right now, with the same read and the same colours as the Home's row
   (BASE-F02): "Printer ready — Receipts print by themselves when you charge.", in green; "Printer not connected —
   The device that prints the receipts does not answer: turn it on and open the ERPlora app on it.", "Printer not
   connected" with what the device said ("The printer does not answer. Check that it is on and connected.") if the
   device is on but the receipt printer has not answered since its last attempt, or "Printer not set up — No device
   set up here prints the receipts yet.", in amber. While it checks, a grey line.
3. "Set up printing" opens **Printing → Printers** (PRINTING-F01).
4. In a browser, below, "Download the ERPlora app" with "The ERPlora app is what talks to your printers, the cash
   drawer and the scanners. Choose your system to continue." and one button per system: **Windows** (the one that
   stands out), **Linux** and **Android**. There is no macOS: erplora.com publishes none.
5. Each button opens, outside the hub, the download erplora.com serves at that moment: the store if its listing is
   published or the latest installer; Android, always Google Play (erplora.com's PUBLIC-F24).
6. With the app installed, they set it up to print from that device (PRINTING-F18). Inside the app there is no
   download block: it would be the app offering itself.
In: whether Printing is on in the business, the person's permissions, whether the receipt station gave signs and
erplora.com's addresses.
Out: nothing saved.
If it fails: if which cards apply cannot be read, none shows (never that of an app that is off) and the rest of the
tab says its own; if the printer cannot be checked, "We couldn't check the printer — We don't know whether it is
connected; nothing else is affected.", in grey and never as ready; without erplora.com's addresses the download
buttons do not show (never a button that leads nowhere).
Involved: BASE-F02, BASE-F39, PRINTING-F18

### PRINTING-F22 Print the receipt and open the drawer at the till that charges
<!-- from WORKBOOK.md sha256:4059185a8670 -->
Status: done
Actor: employee (charges and prints); the manager sets up each till with its printers (PRINTING-F18)
Screen: Sell and Sales (from Sales), Session detail (from Cash register), Printers, Settings
Steps:
1. Each till is a device set up in **Printing → Devices** with the printers it reaches: the bar's with "Receipt 1"
   and "Kitchen", the terrace's with "Receipt 2" and "Kitchen".
2. When charging, reprinting a receipt, printing the table's bill or the shift report from a device, the paper comes
   out of that device's receipt printer, and the drawer that opens is its own: charging on the terrace prints the
   receipt on "Receipt 2" and opens its drawer, and "Receipt 1" prints nothing. As in Square, Toast, Odoo, Lightspeed and Shopify: the receipt
   printer, with its drawer, belongs to each till, and the kitchen ones are shared.
3. If the device reaches several active receipt printers, it comes out of the one chosen in **Settings → Printer of
   each role** if it is one of them and, if not, of the first one by name.
4. A device that reaches no active receipt printer, or that is not set up (the office laptop), uses the business's,
   as until now: the one chosen in Settings or, if none, the first active one with that role. In Settings, below the
   "Receipt" dropdown, it says so: "From a device with its own receipt printer, the receipt comes out of its own.".
   With "Devices without their own printer can print the bill and the receipt" off, that device prints neither
   the bill nor the receipt.
5. Kitchen and bar orders, labels and an invoice's A4 page do not change: they come out of the printer of their
   role in the business. What names its printer ("print it on Kitchen", the test page) comes out of that one.
6. After charging, Sales says which printer the receipt went to, and in **Printing → Printers** the "Receipt" card
   says which one it comes out of from the device it is looked at on: "Prints on: Receipt 2.".
In: the device it is asked from (the ERPlora app and the browser say so on every request), the printers it is set
up with and the settings.
Out: the job in the queue of that device's receipt printer, with the order to open the drawer when it applies
(announces: `printing.job.queued`).
If it fails: if the device's receipt printer is off or out of paper, the job waits for it in the queue and is
retried or cancelled in **Printing → Queue**: it never jumps to another till's printer, which would open a drawer
that is not its own. If its printer is deactivated or the device is retired, what it asks for from then on comes out
of the business's, and what the deactivated printer had in the queue goes to the business's, as when deactivating any
printer. With no active receipt printer, as until now: nothing is queued and the paper comes out through the
device's dialog.
Involved: PRINTING-F04, PRINTING-F06, PRINTING-F07, PRINTING-F08, PRINTING-F09, PRINTING-F13, PRINTING-F17,
PRINTING-F18, PRINTING-F26

### PRINTING-F23 Test the drawer of a printer
<!-- from WORKBOOK.md sha256:1558b16effb2 -->
Status: done
Actor: administrator, manager; the employee, from the assistant
Screen: Printers, Assistant
Steps:
1. Press "Test the drawer" on the row of the receipt printer the drawer is connected to, or ask the assistant ("test
   the drawer of the till printer").
2. "Drawer test sent to the queue of Till." appears and "Open the drawer" shows up in the queue.
3. The device that prints for that printer, with the ERPlora app open, opens the drawer and prints nothing. In the
   queue, the job ends up "Printed".
4. It is an equipment test, not a cash movement: it carries no amount, does not need the cash session open and leaves
   nothing in the Cash Register session. It only happens when someone asks for it: neither the test page
   nor anything automatic opens the drawer this way. Opening the drawer with no sale stays out, in Cash
   Register and in the point of sale.
In: the printer.
Out: an "Open the drawer" job for that printer (announces: `printing.job.queued`).
If it fails: an inactive printer is not tested: "That printer is inactive: activate it to test it."; the system
printer has no drawer: "The system printer has no cash drawer: the drawer is connected to a receipt printer.". If the
drawer does not open, the device says so ("The cash drawer did not open: check that “Till” is on and connected.") and
the job goes back to the queue with its error, as when it opens at checkout.
Involved: PRINTING-F05, PRINTING-F13, PRINTING-F16, PRINTING-F18

### PRINTING-F24 The business's logo comes out on the receipt, the bill and the invoice
<!-- from WORKBOOK.md sha256:226b922f699b -->
Status: done
Actor: none: Printing does it when it queues the paper
Screen: none (seen on the paper)
Steps:
1. The business uploads its logo in **Settings › Business** and leaves "Print the logo" on in **Printing →
   Settings**.
2. Every receipt, table bill or invoice asked of the receipt printer carries the logo, in black and white, and the
   printer prints it centred: on the receipt and on the invoice, under the fiscal QR, which goes first; on the table
   bill, at the very top. Kitchen and bar orders, labels and the cash close never carry it. The A4 page of an invoice
   already brings its own, in colour, from Invoicing (INVOICE-F18): Printing puts none on it, and "Print the logo" does
   not take it away.
3. Without a logo, or with "Print the logo" off, the paper comes out as always, without a logo.
In: the business's logo, already turned into printer dots when it was uploaded, and the setting.
Out: the job in the queue with the logo inside its document.
If it fails: a device app that does not read the logo yet prints the paper as until now, without it; in a printer's
text mode, the paper comes out without a logo.
Involved: BASE-F134, PRINTING-F06, PRINTING-F07, PRINTING-F08, PRINTING-F09, INVOICE-F18

### PRINTING-F25 Switch to automatic a network printer straight out of the box
<!-- from WORKBOOK.md sha256:bd5bbb67166e -->
Status: done
Actor: administrator, manager
Screen: Printers ("Search printers" and "Set up my network printer" windows; only inside the ERPlora app)
Steps:
1. Plug the new printer into the router. It leaves the factory with a fixed address (the Iggual, 192.168.1.100) that
   is almost never the one of the shop's network, and that is why "Search printers" does not see it.
2. In **Printing → Printers**, tap "Search printers" and, in the window, "Set up my network printer".
3. Choose the brand of your cable printer in "Brand" (today, "Iggual" and "Xprinter"). The app asks the printers of
   that brand and lists the ones that answer, even on another network: the new one is the one with "Fixed address".
   The app sets up the Xprinter following its maker's documentation: we have not tried it with a printer yet.
4. Tap "Set up" on yours. The app switches it to automatic, the printer restarts and a few seconds later it comes back
   with the address the router gives it.
5. "New printer" opens with its name ("Iggual (192.168.100.174)"), its address and port 9100 already filled in, and
   "Printer ready at 192.168.100.174: give it its role and save it." shows. Choose its "Role" and tap "Save", as when
   adding a printer by its address.
6. One already on automatic says "Add": it does not restart, it is added as it is.
In: the brand and the printer you choose.
Out: the printer on automatic, with its new address, and added to the business as in PRINTING-F03.
If it fails: if none answers, "No Iggual printer answered." (with the brand chosen) and "Check that it is on and plugged
into the router with its cable.". If the printer does not come back with its new address: "The printer did not come back with its new
address. Print its settings sheet with the printer's button and follow its manual to switch it to automatic.". If the
device cannot reach it, "This device could not talk to the printer.". Without permission for the local network, with
the app not linked to the business or if the search fails, the same notices as in "Search printers".
If the business already had a printer at its new address: "The printer is ready: the business already had it at 192.168.100.174.", without
opening "New printer". In a browser, or with an app that cannot set up any brand yet, "Set up my network printer" does
not show.
Involved: PRINTING-F02, PRINTING-F03, PRINTING-F04, PRINTING-F27, HUB_APP-F34 (ERPlora/app)

### PRINTING-F26 Leave the bill and the receipt to the main till
<!-- from WORKBOOK.md sha256:38e79d325692 -->
Status: done
Actor: administrator, manager (the setting); employee (charges or asks for the bill from their phone)
Screen: Settings; Sell and Sales (from Sales)
Steps:
1. In **Printing → Settings**, switch off "Devices without their own printer can print the bill and the receipt" and press
   "Save settings". It starts on, which is how every device prints until now: what one without a printer of its own
   asks for comes out of the business's printer for that role.
2. From then on, on a device that is not set up in **Printing → Devices** with an active receipt printer of its own (a
   waiter's phone, in the browser), the receipt window and the bill window have no print button: instead they say
   "This device does not print the bill or the receipt: they are printed at the main till.", and in **Sales** the row does not offer "Reprint". The bill is
   asked of the employee at the main till.
3. If the request arrives anyway (a screen opened before the change, the assistant, the API), Printing refuses it with
   "The bill and the receipt are printed at the main till: this device has no receipt printer of its own.", and the device's print dialog does not
   open.
4. Charging from that device charges anyway: its receipt comes out neither on the printer nor through the device's
   dialog, and it is reprinted from the main till.
5. The kitchen and bar order always comes out, with the setting on or off, and labels, the cash close and an invoice's
   A4 page stay as until now. The device set up with its own receipt printer does not change at all.
In: the setting and the device it is asked from (the ERPlora app and the browser say so on every request).
Out: the setting saved (announces: `printing.settings.updated`); the bill, the receipt or the invoice on receipt paper
asked for from another device, refused with `printing.main_device_only`.
If it fails: with no device set up with its own receipt printer, with the setting off nobody prints the bill or the
receipt: it is switched on again or the main till is set up from it.
Involved: PRINTING-F06, PRINTING-F07, PRINTING-F08, PRINTING-F09, PRINTING-F10, PRINTING-F18, PRINTING-F22,
SALE-F21, SALE-F29

### PRINTING-F27 Set up a WiFi printer straight out of the box
<!-- from WORKBOOK.md sha256:1570257c59b9 -->
Status: partial — the ERPlora app for Android, since version 1.1.42, and the "Set up my network printer" window do
every step, the manual way with "Enter my printer's details" and "Fill in from a photo" too. Tried with the printer on
a tablet with Android 17 and app 1.1.44: the automatic way with the printer giving out its factory network, as the
button steps leave it; turning down Android's question and trying again; the manual way with a printer's network of
another name and with a password; the printer the business already had, and a WiFi password with symbols, which the
printer keeps as it is. With a printer at
hand, these have yet to be tried: a wrong WiFi password, which leaves it with no network until the button steps are
repeated; the photo of a real configuration sheet; that the address its network hands out is the printer's on other
units too, and a printer of another family (ERPlora/app#123)
Actor: administrator, manager
Screen: Printers ("Search printers" and "Set up my network printer" windows; only inside the ERPlora app for
Android 10 or later)
Steps:
1. Switch on the new printer near the tablet. It does not know the business's WiFi, and that is why "Search printers"
   does not see it.
2. In **Printing → Printers**, tap "Search printers" and, in the window, "Set up my network printer".
3. Choose "Iggual WiFi" in "Brand". The option only shows if the installed app can set it up.
4. "WiFi network" comes already filled in with the network the tablet is connected to. Type its password in "WiFi
   password" and tap "Set up". The password only travels to the printer: it is not kept in the Hub or in any log. Under
   them, "Enter my printer's details" shows from the start, for whoever already has the configuration sheet (step 9).
5. Android asks whether the tablet may connect to the printer's network, "Printer": accept it. The window says
   "Connecting to the printer…", which can last up to a minute: the app waits that long for the printer's network to
   show up before saying it could not connect.
6. The tablet joins the printer's network for a moment, gives it the business's WiFi with the address on automatic,
   restarts it and goes back to its own network by itself. Then it waits for the printer: "Waiting for the printer on
   the business's WiFi…". There is no need to touch the printer.
7. The printer shows up on the business's WiFi and "New printer" opens with its name ("Iggual WiFi
   (192.168.100.175)"), its address and port 9100 already filled in, and "Printer ready at 192.168.100.175: give it
   its role and save it." shows. Choose its "Role" and tap "Save", as when adding a printer by its address.
8. While the app works, the window does not close until it finishes, as when setting up a cable printer: "Cancel"
   only closes it before starting or once there is a result.
9. "Enter my printer's details" shows as soon as the brand is chosen, and if the app cannot connect by itself ("The
   tablet could not connect to the printer.", below) it stays under that notice and the button steps. It opens three
   fields already filled in with the factory values: "Printer's network" (Printer), "Password of that network" (empty:
   it has none) and "Printer's address" (10.10.100.254), with "Correct them with what your printer's configuration sheet says. To print it, switch the
   printer on holding FEED down and let go as soon as it starts printing: only the long sheet comes out.".
10. Instead of typing them, "Fill in from a photo": take a photo of the configuration sheet or pick one already taken.
    The assistant reads from it the mode, the network, its password and the address, with the same photo reading as
    Expenses and the daily menu, and leaves the fields filled in for you to check; nothing is sent to the printer until
    you tap "Set up". With a plan without the assistant or with the month's messages used up (BASE-F104), "Fill in
    from a photo" does not show and the fields are typed by hand.
11. Check the fields and tap "Set up": the app joins that network and talks to that address instead of the
    factory ones, and carries on as in steps 5 to 7. The app takes the printer's address from the printer's own network
    when it can, so the address field is only needed when it cannot. The business's WiFi password is still the one you
    type in "WiFi password": the printer's details only say where it is.
In: the brand, the tablet's WiFi and the password you type, which only passes on its way to the printer; on the manual
way, also the printer's network, password and address, typed or read from the photo of its sheet.
Out: the printer on the business's WiFi, with the address the router gives it, and added to the business as in
PRINTING-F03. The WiFi password is not kept in the Hub.
If it fails:
- if the tablet does not reach the printer's network, because it does not see it (the usual case with a printer as it
  comes out of the box, which looks for a WiFi instead of giving out its own) or because Android's question was not
  accepted, "The tablet could not connect to the printer." and "Accept the connection Android asks for. If it does not
  find the printer, make the printer give out its network:", with these steps and "Enter my printer's details" (step
  9):
  1. "Switch the printer off."
  2. "Switch it on holding FEED down and keep holding: it prints a long sheet and, right after, a short paper. Let go
     when the short one comes out."
  3. "Press FEED once and wait for another short paper. It is in Chinese: there is no need to read it."
  4. "Press FEED once more."
  5. "When it prints the sheet, tap “Set up” on the tablet."
- if the sheet in the photo says the printer is in client mode ("Run mode: STA": it looks for a WiFi instead of giving
  out its own), there is no network to connect to: "Your printer is looking for a WiFi instead of giving out its own.
  Make it give out its network:", with the same button steps;
- if no detail comes out of the photo, the fields stay as they were, with "We have not found the printer's details in
  this photo." and "You can type them in by hand."; if the assistant does not answer or the month's messages run out,
  it says so as when reading an expense (EXPENSE-F03) and the fields are typed by hand;
- if the tablet reaches the printer but it does not answer like the ones of its family, "This printer is not one the
  app can set up." and "Give it the WiFi with its maker's program and then find it with “Search printers”.";
- if the printer then does not show up on the business's WiFi, "The printer did not show up on the business's WiFi."
  and "Check the password and that the network is not WPA3 only, and tap “Set up” again. The printer may no longer
  give out its network: if the tablet does not find it, repeat the button steps."; it is the same notice if the order to
  restart it does not reach it, because the app does not need an answer to that order: the printer keeps giving
  out its network and tapping "Set up" again repeats it all;
- without permission for the local network or with the app not linked to the business, the same notices as in "Search
  printers";
- any other failure of the app, also if the tablet reaches the printer's network but cannot give it the WiFi, "This
  device could not talk to the printer.", as when setting up a cable printer.
If the business already had a printer at its new address: "The printer is ready: the business already had it at
192.168.100.175.", without opening "New printer". In a browser "Set up my network printer" does not show; with an app
that cannot set up this brand, or on an Android earlier than 10, "Iggual WiFi" does not show in "Brand".
Involved: PRINTING-F03, PRINTING-F25, PRINTING-F28, EXPENSE-F02, EXPENSE-F03, COMBO-F20, BASE-F104,
HUB_APP-F36 (ERPlora/app)

### PRINTING-F28 Set up an Epson WiFi printer straight out of the box
<!-- from WORKBOOK.md sha256:035712c51e9c -->
Status: not done — the ERPlora app for Android and the "Set up my network printer" window set it up following Epson's
documentation, but we have not tried it with a printer yet (ERPlora/app#153)
Actor: administrator, manager
Screen: Printers ("Search printers" and "Set up my network printer" windows; only inside the ERPlora app for
Android 10 or later)
Steps:
1. Switch the printer on with no network cable. That way it gives out its own network and prints a sheet with its
   name, its password and a QR code.
2. In **Printing → Printers**, tap "Search printers" and, in the window, "Set up my network printer".
3. Choose "Epson WiFi" in "Brand". The option only shows if the installed app can set it up.
4. "WiFi network" comes already filled in with the network the tablet is connected to. Type its password in "WiFi
   password" and, in "Printer's password", the one on the sheet it printed or on the printer's label. Tapping
   "Set up" marks each of these that is missing with "Fill in this field." and sets up nothing. The passwords only travel to the printer: they are not kept in the Hub or in any log. Under
   them, "Enter my printer's details" shows from the start, as in PRINTING-F27.
5. Tap "Set up". Android asks whether the tablet connects to the printer's network: accept it. The window says
   "Connecting to the printer…".
6. The app gives it the business's WiFi and waits for the printer to restart by itself, about a minute: "Waiting for
   the printer on the business's WiFi…". There is no need to touch the printer.
7. The printer shows up on the business's WiFi and "New printer" opens with its name ("Epson WiFi
   (192.168.100.176)"), its address and port 9100 already filled in, and "Printer ready at 192.168.100.176: give it its
   role and save it." shows. Choose its "Role" and tap "Save", as when adding a printer by its address.
8. While the app works, the window does not close until it ends, as in PRINTING-F27.
In: the brand, the tablet's WiFi, its password and the printer's password, which only pass on their way to the
printer.
Out: the printer on the business's WiFi, with the address the router gives it, and added to the business as in
PRINTING-F03. No password is kept in the Hub. The app does not know this printer's MAC: if the router later changes its
address, the app does not follow it; find it again with "Search printers" or reserve its address in the router.
If it fails:
- if the tablet does not reach the printer's network, "The tablet could not connect to the printer." and "Accept the
  connection Android asks for. If it does not find the printer, switch it on with no network cable so it gives out its
  network.", with "Enter my printer's details", as in PRINTING-F27: it opens the printer's network and address, empty
  because the app finds them by itself, with "Copy them from the sheet it prints when you switch it on with no network
  cable.". With this brand neither the Iggual's button steps nor "Fill in from a photo" show;
- if the printer then does not show up on the business's WiFi, "The printer did not show up on the business's WiFi."
  and "Check the password and that the network is not WPA3 only, and tap “Set up” again. If the tablet no longer finds
  the printer, switch it off and on with no network cable.";
- if the tablet reaches the printer but it does not answer as the app expects, "This printer is not one the app can
  set up." and "Give it the WiFi with its maker's program and then find it with “Search printers”.";
- without permission for the local network, with the app not linked to the business or with any other failure of the
  app, the same notices as in PRINTING-F27.
If the business already had a printer at its new address: "The printer is ready: the business already had it at
192.168.100.176.", without opening "New printer". With an app that cannot set up this brand, or on an Android earlier
than 10, "Epson WiFi" does not show in "Brand".
Involved: PRINTING-F03, PRINTING-F27, HUB_APP-F37 (ERPlora/app)

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:79fbdbb33ea2 -->

The other apps and the assistant use Printing through these operations, by their name; never its tables.

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:a656c54db342 -->

| What it gives | Who may | Flows | Service |
|---|---|---|---|
| The print settings (the factory ones if they were never saved) | view | F06 | `printing.settings.get` |
| The printers, with search by name, filters (role, connection, active) and pages, each one with its state | view | F03, F04, F19, F25 | `printing.printer.list` |
| A printer by id or by name | view | F04 | `printing.printer.get` |
| The devices that print, by name, with their printers, who set them up, when they were last seen and which one is the one asking | view | F18 | `printing.device.list` |
| A device that prints, by its setup id, with its printers (a retired one is no longer there) | view | F16, F18 | `printing.device.detail` |
| The device set up with an identifier, with its printers (for the device's channel, when it connects; with no route or assistant) | print | F18 | `printing.device.get` |
| The state of a printer (by id or name) | view | F19 | `printing.printer.status` |
| The queue, from the most recent to the oldest, with search by document, filters (status, role, printer) and pages | view | F01, F14 | `printing.job.list` |
| A queue job by id or by its document's number (the most recent one), with its title as the queue puts it | view | F14, F16 | `printing.job.get` |
| The queue summary per role, with the printer each one comes out of, how many jobs no device set up can take out, how many have waited a minute without a switched-on device, how many have waited a minute with a printer that does not answer and why, and how many are "Unknown" | view | F01, F22 | `printing.job.summary` |
| How many jobs of a role are "Unknown" (the bell's "Check the paper of “…”"; no route and no assistant: the summary says the same) | view | F01 | `printing.job.count_unknown` |
| How many jobs of a role are "Failed" (the bell's "Printing failed in “…”" of Kitchen and Bar; no route and no assistant: the summary says the same) | view | F01 | `printing.job.count_failed` |
| Whether a role has a set-up device that prints it, switched on or not (the Home step), and how many of its jobs have waited a minute or more in the queue with nothing taking them out: without a switched-on device or with its printer not answering (the bell) | view | F01 | `printing.device.coverage` |
| Whether a role's station answers right now: ready (a set-up device that prints it gave signs in the last 90 s and its printer answers), not connected (set up, but silent, or its printer does not answer, with what the device said) or not set up (none); for the Home's health row and the "Your printer" card | view | F21 | `printing.device.health` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:4570f44b8b09 -->

| What it does | Who may | Flows | Service |
|---|---|---|---|
| Saves the settings (only what is sent) | settings | F06 | `printing.settings.update` |
| Adds a printer | settings | F03, F25, F27, F28 | `printing.printer.create` |
| Changes a printer, or deactivates and activates it | settings | F04 | `printing.printer.update` |
| Queues a printer's test page, or its lettered test | print | F05 | `printing.printer.test` |
| Queues a printer's drawer test: it opens the drawer and prints nothing | print | F23 | `printing.printer.test_drawer` |
| Queues a document (idempotent by its key) | print | F07–F13, F16, F17, F22 | `printing.job.create` |
| Sets up the device it is asked from, with its name and its printers | settings | F18 | `printing.device.register` |
| Changes the name or the printers of a device | settings | F18 | `printing.device.update` |
| Retires a device: it no longer prints | settings | F18 | `printing.device.retire` |
| Notes that the device set up with an identifier is there (for the device's channel, when it connects and in each heartbeat; with no route, no assistant and no notice) | print | F18 | `printing.device.seen` |
| Gives the set-up device the next job of its printers | print | F18 | `printing.job.claim` |
| Confirms a printed job | print | F18 | `printing.job.complete` |
| Reports that a job did not come out, or that nobody knows whether it did | print | F18 | `printing.job.fail` |
| Sends a failed, unknown or unanswered job back to the queue | queue | F14 | `printing.job.retry` |
| Cancels a job | queue | F14 | `printing.job.cancel` |

### What it announces
<!-- from WORKBOOK.md sha256:44d7a7132c44 -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| Settings saved | Saving the settings | Which fields changed | `printing.settings.updated` |
| New printer | Adding a printer | Which one | `printing.printer.created` |
| Printer changed | Editing it, deactivating it or activating it | Which one and which fields | `printing.printer.updated` |
| Job waiting | Queuing (also retrying) | The job, its role and its printer | `printing.job.queued` |
| Job sent | A device picks it up | The job and its printer | `printing.job.claimed` |
| Job printed | The device confirms | The job | `printing.job.printed` |
| Job failed | The device reports it could not print it | The job and whether it is no longer retried | `printing.job.failed` |
| Nobody knows whether it came out | The printer cut off halfway, or the device did not answer in time: it is left "Unknown" | The job | `printing.job.outcome_unknown` |
| Job sent back to the queue | Retrying | The job | `printing.job.retried` |
| Job cancelled | Cancelling | The job | `printing.job.cancelled` |
| Jobs forgotten | The scheduled clean-up deletes what finished more than 30 days ago | How many | `printing.job.pruned` |
| Device set up | Setting it up (or whoever manages the printers printing from it for the first time) | Which one (its record, never its identifier) | `printing.device.registered` |
| Device changed | Changing its name or its printers (or whoever manages the printers printing from it on another printer) | Which one | `printing.device.updated` |
| Device retired | Retiring it | Which one | `printing.device.retired` |

The notices do not carry the document (it may have a customer's name or tax ID): only ids.

### What it reacts to
<!-- from WORKBOOK.md sha256:550413d3b388 -->

Nothing. The apps that print call `printing.job.create` by its name, inside their own
transaction (the sale's, the closing's), and do not wait for a notice.

### What it needs from other apps
<!-- from WORKBOOK.md sha256:68744edecadc -->

Nothing (`requires = []`). It reads nobody's models: whoever prints sends the document already composed. From the platform
it reads the business's logo for the paper (`base.queries.business_logo.print_logo`, PRINTING-F24).

### Who uses it
<!-- from WORKBOOK.md sha256:a528b09e72b6 -->

| App | What for | Service |
|---|---|---|
| Sales | Receipt when charging (with the drawer if cash came in), reprint and the table's bill | `printing.job.create` |
| Invoicing | An invoice's A4 page, for the system printer | `printing.job.create` |
| Cash register | X and Z report | `printing.job.create` |
| Inventory | Barcode label | `printing.job.create` |
| Kitchen | Each station's order and its reprint, only if there is an active printer of its role | `printing.printer.list`, `printing.job.create` |
| `base` (`/ws/print`) | Hand out and confirm jobs | `printing.job.claim`, `printing.job.complete`, `printing.job.fail` |
| `base` (Home and bell) | "Set up your printer" and "Nothing is printing “…”" | `printing.device.coverage` |
| `base` (bell) | "Check the paper of “…”" | `printing.job.count_unknown` |
| `base` (bell) | "Printing failed in “…”" (Kitchen and Bar) | `printing.job.count_failed` |
| `base` (the Home's health row) | "Printer ready", "Printer not connected" or "Printer not set up" | `printing.device.health` |

### Who may do what
<!-- from WORKBOOK.md sha256:bed2d610b6e2 -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| View printers, settings and queue | yes | yes | yes | yes | `printing.view_settings` |
| Printers, devices that print and settings | yes | yes | yes | no | `printing.manage_settings` |
| Print (ask, test the printer and the drawer and, from a set-up device, pick up and confirm) | yes | yes | yes | yes | `printing.print` |
| Retry and cancel jobs | yes | yes | no | no | `printing.manage_jobs` |
