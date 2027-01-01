## What it is for and who it is for
<!-- from WORKBOOK.md sha256:3a679387f7c3 -->

Time clock is your business's working-day record: each person on the team clocks in on arrival, takes their breaks
and clocks out on leaving, with one tap. The manager sees everyone's working days, corrects the wrong ones with a
reason that stays in their history and exports the month in CSV for the accountant or the Labour Inspectorate. No
working day is ever deleted.

### In detail
<!-- from WORKBOOK.md sha256:a555ff60ba5a -->

It is the business's **working-day record**. Each person on the team clocks in on arrival and clocks out
on leaving, with their breaks in between, with one tap and without choosing anything: whoever clocks is
the person of the session, through the Staff record linked to their account. The manager sees the
working days of the whole team, corrects the wrong ones (always with a reason, which stays in the
history) and exports the month in CSV for the accountant or the Labour Inspectorate.

In Spain every business with employees must record the start and the end of each working day, keep it
for four years and make it available to the worker, their representatives and the Inspectorate (art.
34.9 of the Workers' Statute, Royal Decree-law 8/2019). That is why:

- **No working day is ever deleted**, and a working day only changes with a **correction with a reason**,
  which leaves a new row in its history that is never deleted or edited either.
- **The worker sees their own working days** and who corrected them, when and why.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:6d6d4eb2b904 -->

- The **employee** clocks in, clocks out and takes their breaks, sees their working days and their
  correction history, and exports their working days in CSV. They do not open the settings: by its address, "No access" (BASE-F118).
- The **manager**, the **administrator** and the **owner** also see the working days of the whole team
  and who is in right now, correct working days with a reason, clock someone else in or out (through the
  assistant or the API: "clock Ana out") and change the settings.

## Reference adopted
<!-- from WORKBOOK.md sha256:266787dc11e0 -->

- **Odoo Attendances, Square Team, Toast and Lightspeed**: a working day is one person's clock-in and
  clock-out, with breaks inside; only one open working day per person.
- **Toast and Square**: the manager edits a working day with a trail (before, after, who and why).
- **Square, Factorial and Homebase**: the workplace radius is required only from personal devices; the
  counter POS never asks for the location, and clocking out is never blocked.
- **Homebase and Deputy**: the manager can clock someone on their team in or out, and who did it is
  kept.
- The time clock does not calculate payroll or overtime: on the market, that is another product.

## Before you start
<!-- from WORKBOOK.md sha256:f2c4b724528e -->

1. The **Staff** app turned on: a clocking belongs to a **Staff record** (Time clock needs it and turns
   it on with it).
2. Each person who is going to clock has their record in **Staff** **linked to their account** ("Hub
   user", STAFF-F03). An account without a linked record sees "Your user is not linked to any staff
   record" and cannot clock.
3. To require the phone to be at the workplace, a manager turns it on in **Settings** and sets the
   workplace location (ATTENDANCE-F04), and an administrator chooses "Personal — a device only you use"
   on each person's phone, from that same phone, in **Settings › This device** (BASE-F62). By default no
   location is asked for.

## Screens
<!-- from WORKBOOK.md sha256:7c7582f8acc8 -->

### Clock in
<!-- from WORKBOOK.md sha256:412ed607eed7 -->
Here you clock yourself. The big button changes with the moment: "Clock in" and, once in, "Start break" or "End
break" and "Clock out". At the top you see whether you are in or on a break, since what time and how long you have
been in, which runs by itself; beside it, what you worked today and your recent days. Whoever has the session open is
the one who clocks, through their Staff record.

#### Detail
<!-- from WORKBOOK.md sha256:b8d6b9d31278 -->
Reached from the app's menu, "Clock in". At the top, "Hello, Ana" and "It is 9:00 AM"; in the middle,
the state ("You are clocked out", "Clocked in since 9:00 AM", "On break since 1:00 PM"), the time since the
clock-in, which runs by itself, and the big button of the moment: "Clock in", or "Start break" / "End
break" and "Clock out". On the right (below on a phone), "Today" (Worked and Breaks, which run by
themselves) and "Recent days" (the last ten, with their status: "Open", "Closed" or "Needs review", as in
Records). Anyone on the team can open it.

### Records
<!-- from WORKBOOK.md sha256:83f3a705bde5 -->
Here are the month's working days, with their clock-in, their clock-out, their breaks, the time worked and their
status: "Open", "Closed" or "Needs review" if nobody clocked out. Each person sees their own; the manager sees the
whole team's and who is clocked in now, and corrects a wrongly clocked day with its reason. "History" shows who
changed a working day and why, and **Download**, on the table's bar, gives the month in Excel, PDF or CSV.

#### Detail
<!-- from WORKBOOK.md sha256:5a9252e2b60b -->
Reached from the app's menu, "Records". A table of the working days of the chosen month: Date, Person,
Clock-in, Clock-out, Breaks (min), Worked, Status and Location, with the actions "Correct" and "History" on
each row, which name the day and the person ("Correct: Mon, Oct 5 · Ana López"). An employee sees only their
own (without the Person column, with "History"); the manager sees those of the whole team, sortable by date
or by person, with the filters "Person" (with a search box), "Month" and "Status", which go in the address like the
search (on reloading, going back or opening the link they stay the same), and above the table
"Clocked in now": how many people have their working day open and who, since what time and whether they are
on a break. On the table's bar, **Download** (BASE-F138), whose CSV is the one for the Inspection (ATTENDANCE-F10).
On a narrow screen the columns leave the table one at a time, "Breaks
(min)" and "Location" first, and wait under the row, which opens with its arrow; the date never leaves and
the person is the last to leave. On a phone, the manager sees the day and the person and opens the row for
the rest; the employee sees the day and its status.

#### Home panel
<!-- from WORKBOOK.md sha256:d3d945b616ee -->
The Hub's **Home** shows the "Clocked in now" panel by default, grouped as "Time clock" in **Customize
panel**: the number of people who have their working day open right now, the same one "Clocked in now"
says above Records. Only whoever sees the working days of the whole team has it; an employee does not.

### Settings
<!-- from WORKBOOK.md sha256:44c22bc52cff -->
Here a manager decides whether whoever clocks in from their own phone is asked for their location, how far from the
workplace they may clock in and where the workplace is. They also choose after how many hours a working day nobody
closed becomes "Needs review". Only whoever can change them sees this tab.

#### Detail
<!-- from WORKBOOK.md sha256:9308c25772dc -->
The app's "Settings" tab. "Require location when clocking in from a personal device" (below it, where a
device is marked as personal), "Allowed radius", "Workplace location" (Latitude, Longitude and "Use my
current location") and "Flag for review after (hours)". Only a manager or an administrator opens and saves
it; an employee, by its address, "No access" (BASE-F118).

## States of each screen
<!-- from WORKBOOK.md sha256:a92fdabf7140 -->

| Screen | Loading | Empty | Error |
|---|---|---|---|
| Clock in | "Loading…" | "No working days yet" in Recent days; without a linked record, "Your user is not linked to any staff record" | "The time clock could not be loaded…" and "Retry" |
| Records | "Loading working days…" | "No working days this month." (or "Nothing matches your search or filters.") | "The working days could not be loaded." and "Retry" |
| History | "Loading history…" | "This working day has never been corrected." | "The history could not be loaded." |
| Settings | loading indicator | — | the notice and "Retry" |
| Home "Clocked in now" panel | a grey bar where the number goes | "0" if nobody is in | "Unavailable" on the panel; the others carry on |

On all three pages: "Reconnecting…" while the live connection recovers (what is painted stays), "This
app is not available in this business" (BASE-F26) if it is turned off and "You do not have permission" if the role
does not reach. In Records, a month or a filter not read yet says "Loading working days…" until the connection is
back, never "No working days this month." nor the days of the filter before.

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:196df0e68d0e -->

In the "Correct working day" window, the phone's Back button asks "Discard changes?" when something typed
or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window without saving.
With the window as it opened, Back closes it without asking (BASE-F05); a time rewritten by itself in the business's time zone is no change.

## Flows
<!-- from WORKBOOK.md sha256:de11284d01f5 -->

| Flow | What | Vertical | Status |
|---|---|---|---|
| ATTENDANCE-F01 | Clock in on arrival and clock out on leaving | common | done |
| ATTENDANCE-F02 | Take a break without leaving the working day | common | done |
| ATTENDANCE-F03 | Clock in from a phone when the business asks for the location | common | done |
| ATTENDANCE-F04 | Set the workplace location and when a forgotten working day is reviewed | common | done |
| ATTENDANCE-F05 | Flag for review a working day nobody closed | common | done |
| ATTENDANCE-F06 | See my working days of the month and who corrected them | common | done |
| ATTENDANCE-F07 | See the working days of the whole team | common | done |
| ATTENDANCE-F08 | Correct a wrongly clocked working day, with its reason | common | done |
| ATTENDANCE-F09 | See who changed a working day, when and why | common | done |
| ATTENDANCE-F10 | Export the month in CSV for the accountant or the Inspectorate | common | done |
| ATTENDANCE-F11 | See who is clocked in now | common | done (server, screen and Home panel) |
| ATTENDANCE-F12 | Clock someone else in or out | common | done (assistant and API) |
| ATTENDANCE-F13 | Close the open working day of whoever is terminated | common | done (reaction through the outbox relay) |

### ATTENDANCE-F01 Clock in on arrival and clock out on leaving
<!-- from WORKBOOK.md sha256:da3dabee5e42 -->
Status: done (server and screen)
Actor: owner, administrator, manager, employee
Screen: Clock in
Steps:
1. Open Time clock, on the "Clock in" tab. You see "You are clocked out" and the "Clock in" button.
2. Tap "Clock in". You see "Clocked in at 9:00 AM.", "Clocked in since 9:00 AM" and the time since the
   clock-in, which runs by itself.
3. When you finish, tap "Clock out". You see "Clocked out at 5:00 PM." and the "Clock in" button comes
   back.
4. "Today" shows the time worked and "Recent days" the working day, "Closed".
5. A working day that crosses midnight (from 22:00 to 06:00) is a single one and counts whole on the day
   it started (the business's day, not the device's).
In: the person of the session and their Staff record.
Out: the working day saved with the server's time, open on clocking in and closed on clocking out; the
clock-in and clock-out notices; "Clocked in now" goes up and down.
If it fails: clocking in with a working day already open is refused with "You already have an open
working day: clock out before clocking in again." and the screen shows the open working day (two taps at
once leave a single working day); without a linked record, "Your user is not linked to any staff record:
ask a manager to link it in Staff."; with the record inactive or on leave, "That staff record is not
active (inactive or on leave), so it cannot clock in." (clocking out still works); without a connection,
the error and "Retry".
Involved: STAFF-F03, ATTENDANCE-F05, ATTENDANCE-F11

### ATTENDANCE-F02 Take a break without leaving the working day
<!-- from WORKBOOK.md sha256:489913cc5854 -->
Status: done (server, screen and assistant)
Actor: owner, administrator, manager, employee
Screen: Clock in (or the assistant)
Steps:
1. With the working day open, tap "Start break". You see "Break started at 1:00 PM." and "On break since
   1:00 PM"; the button becomes "End break".
2. On returning, tap "End break". You see "Break ended at 1:30 PM.".
3. You can take as many breaks as you like, one after another.
4. If you tap "Clock out" in the middle of a break, the break ends at that very moment.
5. In "Today", "Breaks" adds up the break time and "Worked" already discounts it.
6. You can also ask the assistant ("put me on a break", "I'm back"): before doing it, it asks for confirmation
   with "Start a break in Time clock" or "End the break in Time clock", and the receipt says the same. If
   someone else is named, the card says who by their name.
In: the person's open working day (ATTENDANCE-F01).
Out: each break saved inside its working day; the break started and ended notices.
If it fails: without an open working day, "There is no open working day: clock in first."; with a break
already running, "A break is already running."; ending a break that does not exist, "There is no running
break to end."; on a forgotten working day, open more hours than set in Settings, "This working day has been open
more than 12 hours and is waiting for review…".
Involved: ATTENDANCE-F01, ATTENDANCE-F05, ATTENDANCE-F12

### ATTENDANCE-F03 Clock in from a phone when the business asks for the location
<!-- from WORKBOOK.md sha256:112769649a51 -->
Status: done (server and screen)
Actor: owner, administrator, manager, employee
Screen: Clock in
Steps:
1. The business has turned on, on the "Settings" tab, "Require location when clocking in from a personal
   device" and the person uses their own phone or laptop, on which an administrator chose "Personal — a device
   only you use" from that same device, in Settings › This device. If they change it with Clock in open, the
   screen follows it without reloading.
2. Under the button you see "Your location is checked when you clock in from this device.". Tap "Clock
   in". You see "Getting your location…"; the first time, the phone asks for permission.
3. Inside the radius, you clock in as always and the working day keeps the position, the accuracy and the
   distance to the workplace, which **the Hub calculates** (it does not trust the one the device says). Under the
   button you see "You are 33 m from the workplace.".
4. Outside the radius you do not clock in and it says so: "You are 850 m from the workplace, outside the
   allowed 100 m. Move closer to clock in, or clock in at the counter.".
5. Clocking out is never blocked: the position is kept if it can be read and, if not, you clock out
   anyway. With a position, you see the clock-out's distance; without one, none (never the clock-in's).
6. On the counter POS (a shared device) the location is never asked for, even with the setting turned
   on; nor in a browser in which nobody has signed in with their account, which clocks like the counter.
7. That the device is personal is known by the Hub, never said by whoever clocks: neither the screen, nor
   the assistant, nor the API.
In: the location settings (ATTENDANCE-F04) and the mode of the device clocking (BASE-F62).
Out: the working day with the distance, the accuracy and whether it was inside the radius, only at the
moment of clocking; the exact coordinates, only when the business asks for the location and the device
is personal (they are never kept if nobody asked for them). They are kept as long as the working day:
four years. In Records, the "Location" column shows inside or outside.
If it fails: with the permission denied, "Location access is denied…"; without the workplace location
set, "The workplace location is not set yet…"; without a position, "Your location is needed to clock in
from this device…" (also when the assistant is asked from a personal device, which does not send the
position); if the GPS takes more than 15 seconds, "Getting your position took too long. Try again.". In
every case you do not clock in and you can clock in at the counter.
Involved: ATTENDANCE-F04, ATTENDANCE-F12, BASE-F62

### ATTENDANCE-F04 Set the workplace location and when a forgotten working day is reviewed
<!-- from WORKBOOK.md sha256:51a31310e71e -->
Status: done (server and screen)
Actor: owner, administrator, manager, assistant
Screen: Settings
Steps:
1. Open Time clock, on the "Settings" tab.
2. Turn on "Require location when clocking in from a personal device" and choose the "Allowed radius":
   50, 100, 250, 500 or 1000 m. Below it you read "Only a device marked as personal is asked for its
   location; the counter POS never is. Each device is marked shared or personal on the device itself, in
   Settings › This device.".
3. From the workplace itself, tap "Use my current location": the latitude and the longitude are filled
   in and you see the accuracy read. You can also type them by hand, with a comma or a point as the
   decimal mark ("40,4168", "-3,7038"); they are shown with the one of the Hub's language. A negative
   sign is typed with "-" or with the "±" button at the end of each field, because a phone's decimal
   keyboard has no minus sign.
4. In "Flag for review after (hours)" put from 1 to 24 hours (12 if you leave it).
5. Tap "Save" and you see "Settings saved.". Only what changed is sent.
   What is changed while it is saving is not lost: it stays on screen, still to save.
In: nothing from other apps; without saved settings, the default values show.
Out: the settings that Clock in (ATTENDANCE-F03) and the working-day review (ATTENDANCE-F05) read; the
settings changed notice.
If it fails: a latitude or longitude out of range, only one of the two, or hours that are not a whole
number from 1 to 24 are pointed out in their field; with the location required and the workplace not
set, it warns "Set the workplace location or nobody on a personal device will be able to clock in.";
with the location denied, "Use my current location" keeps what was typed and warns, under the button,
"Location access is denied. Allow location in this browser to read the workplace position, or type the
coordinates." (in the installed app, which has no browser, "Location access is denied. Allow location in
your device settings to read the workplace position, or type the coordinates."); an employee does
not open them: by its address, "No access". As in the form windows, the notice goes as soon as something is changed
and a field's reason as soon as that field is corrected (the coordinates, as the pair they are: correcting one
takes both reasons away); both come back if the next try is refused too. A refusal that names no field goes
with the first change. Tapping "Save" with nothing to send is a try too: it says "Settings saved." and takes away the
red notice and the fields' reasons of the last refusal, which do not come back until the next refusal.
Involved: ATTENDANCE-F03, ATTENDANCE-F05

### ATTENDANCE-F05 Flag for review a working day nobody closed
<!-- from WORKBOOK.md sha256:d5011bfbc8bb -->
Status: done (server, worker task and screen)
Actor: system
Screen: none (the "Needs review" badge shows in Clock in and in Records)
Steps:
1. A working day open longer than the hours set in Settings (12 by default) is a forgotten working day:
   the person forgot to clock out. From that moment "Needs review" shows everywhere (Clock in, Records,
   the CSV), without time worked, and it does not count as "Clocked in now". The worker's scheduled task
   flags it in the database in the first quarter of an hour from that moment (while no working day is open,
   it does not run); the Hub also flags it when that person clocks in again.
2. No clock-out time is invented: neither "Clock out" nor the breaks close it (it answers "This working
   day has been open more than 12 hours and is waiting for review: a manager corrects it. Clock in to
   start a new day."); a manager sets it with a correction (ATTENDANCE-F08).
3. The person can clock in again without waiting for that correction: Clock in offers them "Clock in".
In: the hours of ATTENDANCE-F04.
Out: the working day in "Needs review" status; the working day flagged notice (only for those flagged).
If it fails: if the task does not run, the working day shows "Needs review" anyway and is flagged when the
person clocks in again.
Involved: ATTENDANCE-F04, ATTENDANCE-F08

### ATTENDANCE-F06 See my working days of the month and who corrected them
<!-- from WORKBOOK.md sha256:52e143cf2f6f -->
Status: done (server and screen)
Actor: employee (and anyone, for their own)
Screen: Records
Steps:
1. Open Time clock, on the "Records" tab: you see your working days of the current month, without choosing a
   person.
2. In "Month" you can choose any of the last four years.
3. The open working day shows "Open", with the time worked so far marked "In progress"; the one still to
   be closed, "Needs review".
4. A corrected working day shows with the new times; "History" shows who corrected it, when, the before
   and the after and the reason.
In: their working days and their breaks.
Out: nothing; it only reads.
If it fails: "The working days could not be loaded." and "Retry".
Involved: ATTENDANCE-F09, ATTENDANCE-F10

### ATTENDANCE-F07 See the working days of the whole team
<!-- from WORKBOOK.md sha256:25ae6d008056 -->
Status: done (server and screen)
Actor: owner, administrator, manager
Screen: Records
Steps:
1. Open Time clock, on the "Records" tab: you see the month's working days of the whole team, with each person's
   full name (also of whoever was already terminated: their working days are kept four years).
2. Filter by "Person" (search by name), "Month" and "Status" ("Open", "Closed", "Needs review"), and sort
   by date, clock-in, clock-out, person or status.
3. In "Location" you see whether the clock-in and the clock-out were inside the workplace radius, or "No
   location recorded".
In: everyone's working days and breaks; the names, from the Staff records.
Out: nothing; it only reads.
If it fails: "The working days could not be loaded." and "Retry".
Involved: STAFF-F06, ATTENDANCE-F08, ATTENDANCE-F09, ATTENDANCE-F10, ATTENDANCE-F11

### ATTENDANCE-F08 Correct a wrongly clocked working day, with its reason
<!-- from WORKBOOK.md sha256:aecb86f13c9c -->
Status: done (server and screen)
Actor: owner, administrator, manager
Screen: Records
Steps:
1. In "Records", on the wrongly clocked working day, tap "Correct".
2. In "Correct working day" you see the clock-in and the clock-out in the business's time. Change the
   wrong one; leaving the "Clock-out" empty reopens the working day ("Leave it empty if the working day is
   still open.").
3. Write the "Reason" (required, at least 3 characters) and tap "Save correction".
4. You see "Working day corrected." in a notice that floats and leaves on its own, without moving the
   table; the row shows the new times and the recalculated time worked. Only the part of each break inside the
   new times is taken off, and a break left wholly outside them is not a break of the working day (the breaks keep
   the time they were clocked at).
5. A "Needs review" working day is closed this way: it gets the clock-out and becomes "Closed". A break
   that was still running ends at the new clock-out.
In: the working day (ATTENDANCE-F07).
Out: the working day with the new times and a new entry in its history (ATTENDANCE-F09), which is never
deleted; the working day corrected notice; "Clocked in now" updates.
If it fails: "The clock-out must be after the clock-in." under the clock-out; with only the day or only the time of
the clock-out picked, "Pick both the clock-out day and time, or clear them to leave the working day open." under it,
and nothing is sent nor is the working day reopened; "These hours overlap another
working day of this person." (touching is not overlapping: a working day can start at the instant the
previous one ended); "That person already has another open working day: this one cannot be reopened."
under the clock-out; a future time, "The time cannot be in the future."; without a reason, "Write a reason of at least 3
characters.". If the business's time zone cannot be read, "The business's time zone could not be read, so this
correction cannot be saved yet. Reload the page to try again.", with the button off. Each reason of a field
shows under it and goes away as soon as that field is corrected, even if another one says the same; if the field
is wrong again, each "Save correction" says it under it again and sends nothing.
A refused correction changes nothing and leaves no trace. "Correct" only shows to whoever can correct.
Involved: ATTENDANCE-F05, ATTENDANCE-F09, ATTENDANCE-F11

### ATTENDANCE-F09 See who changed a working day, when and why
<!-- from WORKBOOK.md sha256:9996845161b7 -->
Status: done (server and screen)
Actor: owner, administrator, manager; the employee, for their own
Screen: Records
Steps:
1. In "Records", on a working day, tap "History".
2. In "Correction history" you see each change, from the most recent to the oldest: who (by their name in My
   profile, else their Staff record's, else their account's, or, if they have none, by what goes before the @ of their e-mail; or
   "System"), when, what was "Before", what is "After" and the "Reason".
3. If nobody has corrected it, you see "This working day has never been corrected.".
In: the corrections of ATTENDANCE-F08 and ATTENDANCE-F13.
Out: nothing; the history cannot be edited or deleted.
If it fails: "The history could not be loaded.".
Involved: ATTENDANCE-F08, ATTENDANCE-F13

### ATTENDANCE-F10 Export the month in CSV for the accountant or the Inspectorate
<!-- from WORKBOOK.md sha256:7c5752923865 -->
Status: done (server and screen)
Actor: everyone (the employee, only their working days)
Screen: Records
Steps:
1. In "Records", choose the month (and, as a manager, the person and the status).
2. Tap **Download** on the table's bar and choose **CSV** (Excel and PDF are those of every list); meanwhile the
   button spins.
3. "attendance-2026-10.csv" ("control-horario-2026-10.csv" in Spanish) downloads with one line per working day of
   the filter, all of them, not only those that fit on the screen, in the language of whoever exports it: date, person,
   clock-in, clock-out, break minutes, minutes worked, status ("Open", "Closed" or "Needs review") and whether the
   clock-in and the clock-out were inside the radius ("Yes" or "No"; blank if no location was recorded).
4. The file opens with the accents right in a spreadsheet.
5. Asked of the assistant ("Get me this month's clock-ins for the whole team in a file"), "Download
   attendance-2026-11.csv" appears under its answer, the same file the button gives; the assistant does not paste the
   working days into the chat.
In: the working days of the filter (ATTENDANCE-F06, ATTENDANCE-F07).
Out: the file downloaded on the device; nothing is saved in the Hub.
If it fails: a month without working days downloads only the header; if the download fails, a notice says so and
it can be tapped again.
Involved: ATTENDANCE-F06, ATTENDANCE-F07, BASE-F112 (inside the app and from the assistant), BASE-F138

### ATTENDANCE-F11 See who is clocked in now
<!-- from WORKBOOK.md sha256:66508430d424 -->
Status: done (server, screen and Home panel)
Actor: owner, administrator, manager
Screen: Records ("Clocked in now"), Home
Steps:
1. Open "Records". Above the table, "Clocked in now" says how many people have their working day open
   and who, since what time and whether they are on a break.
2. On the **Home**, the "Clocked in now" panel shows by default with the same number.
3. Both change by themselves as soon as someone clocks in or out, starts or ends a break, or a working
   day is corrected.
4. A "Needs review" working day (or an already forgotten one) does not count: nobody knows whether that
   person is still in. A terminated record does not either (its open working day closes by itself). Whoever
   is on a break does count.
In: the open working days (ATTENDANCE-F01, ATTENDANCE-F08).
Out: nothing; it only reads.
If it fails: the error notice in its place, without covering the table; on the **Home**, the panel says
"Unavailable" and the others carry on.
Involved: ATTENDANCE-F01, ATTENDANCE-F02, ATTENDANCE-F08

### ATTENDANCE-F12 Clock someone else in or out
<!-- from WORKBOOK.md sha256:eeb8ae99bc8b -->
Status: done (assistant and API)
Actor: owner, administrator, manager
Screen: none (assistant and API)
Steps:
1. The manager tells the assistant "clock Ana in" or "clock Ana out" (or calls the API with the person
   by their id or their name).
2. Before clocking, the assistant asks for confirmation and says whom, in "Person", by their name (Ana
   López), never by a code; also when it was said in other words ("Ana", "ana lópez"): the card shows the
   person the clocking's own search finds, not the words said. The manager confirms.
3. The Hub clocks Ana with the server's time, as if she did it, and keeps who did it. It never asks for
   the location, even if the business asks for it and the manager is on their personal phone: the manager
   vouches for her, and the manager's position is not kept on Ana's working day.
In: that person's Staff record.
Out: the same as ATTENDANCE-F01 and ATTENDANCE-F02.
If it fails: an employee cannot clock someone else ("You can only clock yourself in and out."); if the
name fits several people, it says which and asks to choose; if it does not exist, "That person does not
exist in Staff.". In the assistant, none of those cases reaches the card: it hears it first and asks.
Involved: STAFF-F01, ATTENDANCE-F01, ATTENDANCE-F02

### ATTENDANCE-F13 Close the open working day of whoever is terminated
<!-- from WORKBOOK.md sha256:3c12a988392a -->
Status: done (reaction through the outbox relay)
Actor: system
Screen: none
Steps:
1. A manager terminates a person in Staff (STAFF-F06) while they have their working day open.
2. Within a few seconds, Time clock closes that working day (and its running break) at that time, with a
   "System" correction whose reason is "Day closed when the person was terminated in Staff.".
3. In "Records" the working day shows "Closed", with that correction in its "History", and the person no
   longer counts in "Clocked in now".
In: the Staff notice `staff.member.terminated`.
Out: the working day closed, with its entry in the history; the working day corrected notice.
If it fails: if the person had no open working day, nothing is done (nor on a second delivery of the
notice).
Involved: STAFF-F06, ATTENDANCE-F08, ATTENDANCE-F09

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:a18f91113af5 -->

Everything can be asked for through the screens, the assistant (by voice or by text, with the session of
whoever speaks) and the API, with the same rules and the same permissions. A person is named by their id
or by their name ("clock Ana out"); "my working day today" is `attendance.record.current`. Times travel in
ISO 8601 with their zone; durations, in seconds.

### What it offers: queries (they read and change nothing; all but the export can be followed live)
<!-- from WORKBOOK.md sha256:dc8d0890f53c -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| My working day today: my record, whether I am in or on a break and since when, what I worked and the breaks of today and my last ten working days | clock | F01, F02 | `attendance.record.current` |
| The working days, with search by person, filters (person, mine, status, dates) and sorting, in pages (up to 100); the employee, only their own | clock | F06, F07 | `attendance.record.list` |
| A working day with its breaks and the position when clocking (someone else's, only with seeing the team or correcting); its name, the person and the day (Ana López · 6 Oct 2026) | clock | F07, F08 | `attendance.record.detail` |
| The CSV of the working days of the filter (the employee, only their own) | clock | F10 | `attendance.record.export` |
| The correction history of a working day (or of all), from the most recent to the oldest; the employee, of their own | clock | F09 | `attendance.correction.list` |
| Who is clocked in now (how many and who), with search | see the team | F11 | `attendance.presence.list` |
| How many are clocked in now (the Home "Clocked in now" panel) | see the team | F11 | `attendance.presence.count` |
| The people that can be filtered (Staff records, also the terminated ones with working days), with search | see the team | F07 | `attendance.person.list` |
| One of those people by their id, with their name and the status of their record: their own for whoever clocks; anyone for whoever sees the team, clocks others or corrects | clock | F01, F02, F12, F13 | `attendance.person.detail` |
| The person a clocking or a break is for (one's own, or the one named by their id or in words), as the clocking finds them: what the assistant checks before its card and the name it says; it is no tool of the assistant and has no API route | clock | F01, F02, F12 | `attendance.person.check` |
| The settings | clock | F03, F04 | `attendance.settings.get` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:751a3ad69949 -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Clocks in (mine, or another person with "clock others") | clock | F01, F03, F12 | `attendance.record.clock_in` |
| Clocks out (and ends the running break) | clock | F01, F12 | `attendance.record.clock_out` |
| Starts a break | clock | F02, F12 | `attendance.break.start` |
| Ends the running break | clock | F02, F12 | `attendance.break.end` |
| Corrects a working day with a reason (high risk) | correct | F08 | `attendance.record.correct` |
| Saves the settings (only what is sent) | settings | F04 | `attendance.settings.update` |
| Flags the forgotten working days for review (scheduled task, system) | system | F05 | `attendance.record.review_stale` |
| Closes the open working day of a terminated person (reaction, system) | system | F13 | `attendance.record.close_for_terminated` |

There is no action to delete a working day, on purpose: the law asks to keep them four years.

### What it announces
<!-- from WORKBOOK.md sha256:7824fe5606b5 -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| Clocked in | Clocking in | The working day (`id`) and the person (`member_id`) | `attendance.record.clocked_in` |
| Clocked out | Clocking out | The working day and the person | `attendance.record.clocked_out` |
| Break started | Starting a break | The break (`id`), the working day (`record_id`) and the person | `attendance.break.started` |
| Break ended | Ending a break (also when clocking out on a break) | The break, the working day and the person | `attendance.break.ended` |
| Working day corrected | A correction, by the manager or by the system | The working day, the person and the correction (`correction_id`) | `attendance.record.corrected` |
| Working day flagged for review | Only those the review flags | The working day and the person | `attendance.record.flagged` |
| Settings changed | Saving with some change | Nothing | `attendance.settings.updated` |

The notices never carry the position or the reason of a correction (personal data).

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:45c3f801bd45 -->

- **Staff** (`requires = ["staff"]`): the working day belongs to a Staff record (`staff.Member`), and the
  person of the session is found through the record linked to their account. It reads the records'
  names (also the terminated ones) for the table, the CSV and the filter.
- `staff.member.terminated` → `attendance.record.close_for_terminated` (ATTENDANCE-F13), delivered by the
  worker's outbox relay once per notice.
- `staff.member.updated` and `staff.member.terminated` repaint the lists (a person's name or status).
- From the platform: the session and the business's time zone.

### Who can do what
<!-- from WORKBOOK.md sha256:869ea2b4e7ea -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| Clock, see mine, my history, the settings and export mine | yes | yes | yes | yes | `attendance.clock` |
| See the working days of the whole team and who is in | yes | yes | yes | no | `attendance.view_all` |
| Correct working days | yes | yes | yes | no | `attendance.correct` |
| Clock someone else in, out or on a break | yes | yes | yes | no | `attendance.clock_others` |
| Change the settings | yes | yes | yes | no | `attendance.manage_settings` |
