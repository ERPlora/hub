## What it is for and who it is for
<!-- from WORKBOOK.md sha256:329392f0b388 -->

Appointments is the agenda of a business that works by appointment, such as a hair salon, a beauty salon or a barber
shop. Each appointment joins a customer, the services they have done and the professional who attends them at a time,
without stepping over the business's opening hours or the team's time off, and keeps what happens to it until it is
attended and charged.

### In detail
<!-- from WORKBOOK.md sha256:10879edc3c90 -->

Appointments is **the agenda of a business that works by appointment** (hair salon, beauty salon, barber
shop). Each appointment joins a customer from **Customers**, one or more services from **Services** (cut +
colour) and a professional from **Staff** at a time, without stepping over the business's opening hours
(**Schedules**), the professional's shift or time off, or another appointment of theirs, and it keeps
everything that happens to it from the moment it is booked until it is attended, charged or called off.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:20332441333f -->

- The **employee** sees **their own agenda**: books appointments for themselves, confirms them, starts
  them, finishes them, moves them, cancels them and charges them. They do not see their colleagues'
  appointments.
- The **manager** sees and manages the whole team's agenda, and blocks time.
- The **owner** and the **administrator**: they also delete appointments and change the booking settings.
- The **customer's phone and email** on an appointment are seen only by whoever holds the data permission "View
  customer contact details" (BASE-F119), which the four roles hold today. Whoever lacks it sees the appointment and
  the customer's name, without her phone or email, on no screen, API, live agenda or assistant answer, and does not
  name a customer by her phone or email: those words only match a name for them.
- The **customer** books, moves and cancels on their own when the business allows it (through WhatsApp or
  through online booking, via the API), always with the business's notice rules.
- The **assistant** (by voice or by text, with the session of whoever is speaking) does all of the above:
  "tomorrow at 10 with Ana, a haircut for Lucía", "move Lucía's appointment to Thursday", "cancel the one
  at 12". Before an action it asks to confirm with its card (BASE-F97), which names each record as the
  screens name it, never by its identifier: the professional by their name ("Professional: Ana López"),
  the appointment by its customer, day, time and professional ("Appointment: Lucía Pérez · Monday,
  Nov. 16, 2026 · 10:00 AM · Ana López"), and each one when several are deleted at once ("Appointments:
  …"), the repeating appointment as the list of repeating appointments titles it ("Repeating
  appointment: Lucía Pérez · Every week · Monday · 10:00 AM") and the blocked period by its title, its day,
  its time and its professional ("Blocked period: Training · Monday, Nov. 16, 2026 · 2:00 PM · Ana
  López"). What the person asking may not see, or what no longer exists, is left out.
  By voice, a blocked period is named by its title or its day ("remove the training block": the
  assistant looks for it among the blocked periods from today on, without asking for the date) and a
  series by its customer ("Lucía's standing appointment", "Lucía's weekly series").

## Reference adopted
<!-- from WORKBOOK.md sha256:2f5b18a00eab -->

- **Fresha, Vagaro, Mangomint, Square Appointments, Booksy and Phorest**: the day's agenda by
  professional, dragging the appointment to another time or another professional, week view, several
  services in one appointment, the states booked → confirmed → in progress → completed / cancelled / no
  show, charging the appointment at the till without typing it again, and a cancellation policy that binds
  the customer, not the business.
- **Google Calendar / RFC 5545**: editing a series "only this appointment" or "this one and the following
  ones", never all of them, and the series keeps its wall-clock time when the official time changes.
- **Mindbody/Booker**: the front desk can note down an appointment that has already started.
- Decisions that rule here: the business's opening hours live only in Schedules,
  charging is done by the till (Appointments only notes which sale it was charged with), the clock is
  always the business's and series are edited with a cut.

## Before you start
<!-- from WORKBOOK.md sha256:ba4f3322845d -->

1. Appointments turns on with it **Customers**, **Services**, **Staff** and **Schedules**, and they cannot
   be turned off while Appointments is on.
2. In **Services**, add the bookable services with their price and their duration, and assign to each one
   the professionals who perform it. A service with nobody assigned can be performed by the whole bookable
   team (the rule belongs to Appointments).
3. In **Staff**, add the professionals and mark them **Bookable**. If you want the agenda to respect their
   shift, create their weekly schedule; without a schedule, only their approved time off stops them from
   being booked.
4. In **Schedules**, confirm the business's week and set the public holidays. A day without any opening
   hours rule (neither the week nor an exception) lets anyone book at any time.
5. The agenda always paints the **business clock**, in its time zone, never the device's: if the
   device is in another time zone, a notice says so.
6. Check the Appointments **Settings** (notice periods, overlaps, cancellation by the customer, calendar
   window).
7. To charge from the agenda, **Sales** has to be on and you have to be able to sell in it.

## Screens
<!-- from WORKBOOK.md sha256:a25595f75cd9 -->

Appointments opens from the **Appointments** menu and has two tabs: **Agenda** and **Settings** (the latter
only for whoever can change them). What a person cannot do is greyed out or does not appear, and the app
refuses it even if they try through the API or through the assistant.

Besides, Appointments puts the **Visit history** block at the end of a customer's card in **Customers**: their last
10 appointments, the most recent first, with services, professional, state and notes (the internal one first).

### Agenda
<!-- from WORKBOOK.md sha256:f25063f45d48 -->
Here is the business's agenda, always on its clock. Change the day with the arrows or with **Today** and choose how
to see it: as a **List**, **By professional** (one column per professional on the day, one row on the week) or the **Repeating**
appointments. With **Add appointment** you pick the customer, the services, the professional and one of the free
times; on the grid, tapping a slot books at that time with that professional. Tap an appointment to see its card
and, from its row, confirm it, start it, complete it, charge it at the till, move it or cancel it; you can also drag
it to another time or another professional. The **N to confirm** notice shows you every appointment customers have
booked that is waiting for your confirmation, whatever its day.

#### Detail
<!-- from WORKBOOK.md sha256:00674b4b745a -->
A bar with the day (‹ date field › and **Today**, always in the same place, and behind them the date in words, which a
phone leaves out; the field opens the calendar to jump to a date), **Filter by
status** (the chosen one goes in the address: on reloading or opening the link it stays), the **N to
confirm** notice when there are pending bookings made by customers, and the **List · By professional ·
Repeating** switch (on a phone, icons only). In **List** and in **By professional**, also **Day · Week**. The day,
the view and **Day · Week** go in the address too.

- **List**: columns Time, No., Customer, Service, Professional and Status, the search "Search customer,
  service…" (it also searches the number and the professional) and, on each row, **Charge, Edit, Confirm, Start, Complete, No-show, Cancel, History and
  Delete**. The one that does not apply to the appointment's state is greyed out, not hidden; **Charge** is
  greyed out if the appointment is already charged and is called **Go to the check** while its check is
  still open at the till (then No-show, Cancel and Delete are greyed out). **No-show** can be tapped before the
  appointment's time, and then it says why not yet (APPOINTMENT-F09). The actions name the appointment by its
  time and its customer ("Charge: 10:00 · Lucía Pérez"); what does not fit on the phone shows when the row opens,
  the customer first. Confirm, Start, Complete, No-show and Cancel say in a notice that leaves by itself whose
  appointment it is and how it stands now ("…'s appointment: …."), because on the phone the Status
  does not fit on the row.
- **By professional · Day**: like the day view of hair salon agendas, one column per bookable professional and an
  "Unassigned" column if there are appointments without a professional (two appointments that overlap share the
  column, side by side, and one that overlaps none takes the whole column even if two others are at the same time
  at another hour of the day); the calendar hours run downwards (and, if that day has an appointment before or after them, also the
  whole hours it takes to see it, with no free slots to tap), at the scale of the usual agendas, which the magnifier
  above the agenda changes: **Zoom out** shows more hours and **Zoom in**, more of each appointment
  (APPOINTMENT-F29). The agenda takes the
  height the screen leaves and scrolls inside, with the professionals' names at the top and the hours on the left
  always in view (on the phone, or with many professionals, sideways too); today it opens half an hour before the
  business's time and another day, at the hour it opens. What the business has closed or blocked is shaded (what is
  closed, according to Schedules; there you cannot tap to book). Each column is wide enough for the customer's name on
  one line, and each appointment puts the customer and, below, the services, on the lines its length holds (at the
  usual size, three in a half-hour appointment, so the customer and their service read whole). What does not fit, in
  a shorter
  appointment, ends in "…", and the whole appointment (time, customer and services) shows on its card when tapping it
  and, with a mouse, when hovering over it. A professional who no longer takes appointments (not bookable, inactive,
  left) keeps their column, behind the bookable ones, on the days they still have appointments, and above the agenda
  a notice "Ana no longer takes new appointments: their appointments for the day stay in their column so you can
  move them to someone else.". Above the agenda, next to the magnifier, **Block time** (for whoever manages blocks)
  and **Add appointment**. Tapping a free slot opens the new appointment with that professional and that time; in
  "Unassigned" and in the column of someone who no longer takes appointments, with the time only, and the professional
  is picked in the new appointment (whoever also manages blocks first chooses, in a menu next to the slot, between **New appointment** and **Block
  this slot**); tapping a block opens it for whoever manages blocks, and for everyone else it is only painted;
  tapping an appointment opens its card; dragging an appointment moves it to another time, up or down, or to another
  professional's column, and the grip on its bottom edge changes its length (with the mouse, on release; on a touch
  screen, holding down before dragging).
- **By professional · Week**: one row per professional and one column per day of the week, with each day's
  appointments in order. Tapping an appointment opens its card; dragging it to another day or another row
  moves it keeping the time. The **+** of each day opens the new appointment on that day with that professional; in
  "Unassigned" and in the row of someone who no longer takes appointments, the professional is picked in the new
  appointment.
- **Repeating**: see the [Repeating](#repeating) screen.
- **To confirm**: when you tap **N to confirm** (or "Confirm the appointments" in the bell), the list shows, instead
  of the day, every pending appointment that has not started yet, whatever its day, the soonest first and each with
  its date and time, under the notice "These are the appointments waiting for your confirmation, whatever their day."
  with **Back to the agenda**. They are the same ones the notice counts. The day, the status filter and the views do
  not apply and are hidden; tapping **N to confirm** again or **Back to the agenda** brings the day back. With none:
  "No appointments left to confirm.".
- **Add appointment** button → **New appointment**, a wide panel in two columns (on a phone, the whole screen in
  one column). On the left, who and what: Customer (search "Search by name,
  phone, email…"; if they are not there, **+ New customer** creates them with name and phone without leaving),
  Services (one or more, in order, with their **Total**), Professional (only those who perform all those services)
  and, folded until asked for, Notes for the customer and Internal notes. On the right, when: Day, "Duration (min)"
  and the **Free times**. "Duration (min)" is one-tap buttons (15, 30, 45, 60, 90 and 120) and **Other** to type it;
  by default it marks the sum of the durations and, once changed, **Use the sum** goes back to it. The free times
  are big buttons split into one tab per span of the professional's shift that day, each with how many free times
  it has left, under the sentence of the shift ("Pablo Serrano works today …", with their hours); below, **Enter another
  time**. The foot sums up what is chosen beside the buttons: "12:00 PM – 12:30 PM · 30 min" and, under it, the day
  and the professional. "Duration (min)" and the **Total** come with the professional's own duration and price for
  each service (Services, "Professionals who perform it"), or the catalogue's if they have none; it is what the
  appointment books. A service priced "Free" is booked at 0, even if its card or the professional still has a price. Amounts are in the business's currency, its country's, with its decimals (BASE-F50:
  "65,00 zł" in a business in Poland; "—" while the business has not answered, never in euros or with guessed
  decimals) and are grouped from four digits ("1.234,56 €"; in English, "€1,234.56").
  Notices: "This appointment starts in the past. It will be saved at that time." and the professional who
  does not perform a service.
- **Edit** → **Edit appointment**: the same panel, with the customer, the number and the status of the appointment
  on top (the customer is not changed); Services, Professional, Day, "Duration (min)", Time and the notes (those
  with text come open) and **Save changes**; below, folded, the history.
- Dialogs: **Overlapping appointment** (**Book anyway** / **Pick another time**), **Edit repeating
  appointment** (**This appointment only** / **This and all following appointments**), **Cancel the
  appointment** (optional reason), **Delete the appointment** (confirmation), **Block time** and **Blocked time**
  (with the remove icon), **Remove block** (confirmation) and, for a block that repeats, **Change repeating block**
  and **Remove repeating block** (**This one only** / **This and the following ones**).

#### Repeating
<!-- from WORKBOOK.md sha256:61b0223ca081 -->
Third segment of the Agenda. Table: Customer, Service, Professional, Repeats (for example "Every
week · Monday · 11:00"), Starts, Ends ("No end", "After {n} appointments" or the date; with a number and a date,
whichever comes first, as the old series does when it is split) and **Active** (switch). On each row: **Edit
series**, **Book appointments** (on a paused series too, which then asks to reactivate it: APPOINTMENT-F13) and
**Delete** (asks for confirmation), which name the
series by its customer and how it repeats ("Edit series: Lucía Pérez · Every week · Monday · 11:00"); what does not
fit on the phone shows when the row opens, how it repeats first. The
add button opens **New repeating appointment** (Customer, Services, Professional, Repeats, Day of the
week, Starts on, Time, "Duration (min)", "Ends on (optional)", "Number of appointments (optional)") with **Create
repeating appointment**; editing opens **Edit repeating appointment** with "From" and **Save from this
occurrence on**; the search is "Search customer or service…" and the filters, "Repeats" and "Active" ("Yes" or
"No"). After booking, only what happened shows: "{n}
appointments booked" and, if any did not fit, "{n} could not be booked" with each date and its reason (if
they were all there already, "Nothing new to book: its {n} appointments were already booked"), and if dates
are left, "The dates from {date} on are not booked yet: tap «Book appointments» on the series to book
them.".

#### Appointment card
<!-- from WORKBOOK.md sha256:69e336501e5c -->
When you tap an appointment: number, state, customer, services with their price, professional, time,
notes, whether it is charged and its **History**: each change with its time on the business clock, who
made it ("Requested by the customer" when it was them) and what changed.

### Settings
<!-- from WORKBOOK.md sha256:98c7d383336f -->
Here you decide the agenda's rules for the whole business: the default length of an appointment, how far ahead
customers can book and how many days ahead at most, whether overlapping appointments are allowed, whether the
customer can cancel on their own and with how many hours' notice, what time the calendar starts and ends, how many
minutes apart the slots are, whether the appointments customers book are confirmed by themselves and whether,
when an appointment is charged, the till offers to book the next one. Change what you
need and tap **Save**.

#### Detail
<!-- from WORKBOOK.md sha256:47894be8b819 -->
**Settings** tab (only for whoever can change them): "Default duration (minutes)", "Minimum booking notice
(minutes)" (only for the bookings made by the customer), "Book at most this far ahead
(days)" (under it, "0 = no limit"), "Allow overlapping appointments (the front desk is warned first)",
"Let customers cancel their appointment", "Minimum cancellation notice (hours)", "Calendar starts at
(hour)", "Calendar ends at (hour)", "Slot interval (minutes)", "Confirm bookings made by the customer
automatically" and "Offer to book the next appointment when charging one"; **Save** button.

## States of each screen
<!-- from WORKBOOK.md sha256:61209d427420 -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" while the first result arrives; on moving to another day or week, nothing of the day or week left behind shows while the new one's arrives: **List** shows as loading and "By professional · Day" has a loading bar on the top edge of the agenda; under Services and Professional, "Loading services…" / "Loading professionals…"; in the free times of the appointment panel, "Looking for free times…" over grey buttons. |
| Empty | In **List**, "No appointments for this day." or, in **Week**, "No appointments this week."; with a search or **Filter by status** that leaves none, "No appointments match your search or filter."; "No repeating appointments yet."; with no bookable professionals, "No bookable professionals yet."; in the new appointment, "There are no bookable services yet. Add them in Services." and "There are no bookable professionals yet. Add them in Staff.", which stay while typing; with services or professionals to offer, a text in **Services** or **Professional** that matches none, "No matches". In the free times: while services, professional or day are missing, "Pick the services, a professional and a day to see the free times."; with no times in any span, "No free times that day for this professional. You can still pick a time.", and with none only in the open span, "No free times from 9:00 AM to 1:00 PM for this professional. You can still pick a time."; if the professional does not work that day, that they do not work and "Pick another day or another professional.". |
| Error | The notice of the table, the grid or the free times with "Retry". A refusal of a form shows inside the form, each reason under its field, without losing what was typed, and each refused field loses its reason as soon as that field is corrected, even if another one says the same (hub#888), the pickers too (**Services**, when one is added, and **Professional**, when another one is chosen). A conflict (409) shows above the button and in a notice. |
| Reconnecting | What is painted stays; a strip warns "Reconnecting…". |
| App inactive | "This app is not available in this business" (BASE-F26). |
| No permission | What they cannot do does not appear; if it arrives through another door, "You do not have permission". |
| Another time zone | "This device is on a different time zone. The agenda always shows the business clock: {zone}.", with the zone by the name it is picked by on erplora.com ("Canaries (Western European Time)"). |

Dates, times and amounts show in the format of the language of whoever is looking and on the business
clock.

## Unsaved changes on Android
<!-- from WORKBOOK.md sha256:8bbcfe6718c8 -->

In this app's create and edit windows, the phone's Back button asks "Discard changes?" when something typed
or chosen has not been saved: "Keep editing" keeps it and "Discard changes" closes the window without saving.
With the window as it opened, Back closes it without asking (BASE-F05).

## Flows
<!-- from WORKBOOK.md sha256:83c81643d824 -->

| ID | Flow | Status |
|---|---|---|
| APPOINTMENT-F01 | Book an appointment from the agenda | done |
| APPOINTMENT-F02 | See which times are still free | done |
| APPOINTMENT-F03 | Confirm a pending appointment | done |
| APPOINTMENT-F04 | Move an appointment or change its professional or services | done |
| APPOINTMENT-F05 | Cancel an appointment from the agenda | done |
| APPOINTMENT-F06 | The customer cancels or moves their own appointment | done |
| APPOINTMENT-F07 | Start the service | done |
| APPOINTMENT-F08 | Complete the appointment | done |
| APPOINTMENT-F09 | Mark that the customer did not show up | done |
| APPOINTMENT-F10 | See an appointment's history | done |
| APPOINTMENT-F11 | Delete an appointment | done |
| APPOINTMENT-F12 | Create a repeating appointment | done |
| APPOINTMENT-F13 | Book the appointments of a series | done |
| APPOINTMENT-F14 | Edit a series from this appointment on | done |
| APPOINTMENT-F15 | Pause, reactivate or delete a series | done |
| APPOINTMENT-F16 | Block time in the agenda | done |
| APPOINTMENT-F17 | Charge the appointment at the till | done |
| APPOINTMENT-F18 | Appointment booked by the customer | done |
| APPOINTMENT-F19 | Adjust the booking rules | done |
| APPOINTMENT-F20 | See a customer's appointments on their card | done |
| APPOINTMENT-F21 | Book several appointments at once (voucher or course) | done |
| APPOINTMENT-F22 | Change the notes or the contact details of an appointment | done |
| APPOINTMENT-F23 | Merge the appointments when two customer cards are merged | done |
| APPOINTMENT-F24 | Empty a customer's data when the card is erased | done |
| APPOINTMENT-F25 | A professional leaves with upcoming appointments | done |
| APPOINTMENT-F26 | A service is archived with appointments or series that use it | done |
| APPOINTMENT-F27 | See the week's agenda | done |
| APPOINTMENT-F28 | Get the system notice of a new or cancelled appointment | done |
| APPOINTMENT-F29 | Change the size of the agenda by professional | done |
| APPOINTMENT-F30 | The customer gets a reminder before their appointment | not done |

Whoever asks for something on behalf of the customer without being a person of the team (a step of an
automation, the WhatsApp conversation, online booking) is judged and answered **as the customer**: they do
not have the front desk's exceptions (a time already past, inside the minimum notice, **Book anyway** over
an overlap, cancelling outside the policy) and they do not read the customer's contact details, the notes
or the reason for a cancellation (APPOINTMENT-F01, F06, F18 and F20). As they are nobody of the team, they have
no appointments of "their own": what they are allowed on them (booking, moving, confirming or editing) counts
for those of any professional, just as the customer books with whoever she likes; what they are not allowed,
they do not do (APPOINTMENT-F01 and F04).

### APPOINTMENT-F01 Book an appointment from the agenda
<!-- from WORKBOOK.md sha256:6357555d94d7 -->
Status: done
Actor: employee (for themselves), manager, assistant
Screen: Agenda
Steps:
1. Tap **Add appointment**, or in "By professional" tap a free slot (it fills in professional and time; whoever
   may also block time first chooses **New appointment** in the slot's menu). It also arrives already filled in
   from the till, when an appointment is charged whole.
2. Pick the customer (searched by name, phone or email, and by phone or email only by whoever sees the customers'
   contact details; if they are not there, **+ New customer** creates them with name and phone), one or more services and the professional. With services picked, only the
   professionals who are **Active and Bookable and perform all of them** show; if a service has nobody
   assigned, for that service the whole bookable team counts. "Duration (min)" marks the sum of the
   durations (the professional's own if they have one, otherwise the catalogue's); one tap or **Other** changes it.
3. Pick the day and tap one of the **Free times**, in the tab of the span of the shift you want, or pick another
   time in **Enter another time**.
4. Tap **Add appointment**. If the business allows overlaps and that time clashes with another appointment
   of the professional, answer "Overlapping appointment".
5. "Appointment APT-20261116-0001 booked: Monday, November 16, 10:00 AM." comes, also when the agenda shows another
   day, and the appointment shows on its day as **Confirmed** with its number.
6. Through the assistant, the confirmation card puts first the customer, the day and the time and the service; then
   the professional.
In: the customer's card (Customers), the services with their price and duration (Services), the
professional and who does what (Staff and Services), the business's opening hours (Schedules) and the
professional's shift and time off (Staff); when arriving from the till after charging an appointment
(APPOINTMENT-F17), that appointment (`appointment.appointment.get`).
Out: the appointment with the customer's name, phone and email and each service's name, price and
duration **frozen** (changing the catalogue later does not change the appointment), its "Booked" line in
the history and the appointment-created event (`appointment.appointment.created`), the same for a single
appointment, one of a batch and one of a series.
If it fails: the reason shows inside the panel, without losing what was typed: outside the business's
opening hours, the professional does not work at that time, blocked slot, the professional already has an
appointment, too far ahead, the customer, the service or the professional do
not exist or cannot be booked. The customer's one, shown under her search, goes away as soon as another
customer is chosen, without saving again. From the front desk neither the minimum notice nor a time already past
refuses (the past time only warns before saving); an automation does not have those exceptions. An employee
only books for themselves; an automation allowed to book, with any professional. Two people
who book the same slot of the same professional at once: one gets in and the other gets the refusal.
Involved: CUSTOMER-F11, CUSTOMER-F25, CUSTOMER-F30, SERVICE-F10, SERVICE-F33, STAFF-F16, SCHEDULE-F11, BASE-F119,
BASE-F114 (ERPlora's staff recovers from a separate copy the appointments the business no longer has, each by this same
booking; a deleted one comes back the same, APPOINTMENT-F11), APPOINTMENT-F17 (when an appointment is
charged, the till asks for the next one)

### APPOINTMENT-F02 See which times are still free
<!-- from WORKBOOK.md sha256:e818cdcbe31a -->
Status: done
Actor: employee, assistant, customer
Screen: Agenda (new appointment and editing)
Steps:
1. With services, professional and day picked, the **Free times** appear as big buttons, in one tab per span of
   the day the professional works, each with how many free times it has left (with a single span there are no
   tabs), under the sentence of the shift ("Pablo Serrano works today …", with their hours; another day, with its date).
   The tab of the chosen time opens or, if none, the first with free times. While something is missing, in their
   place: "Pick the services, a professional and a day to see the free
   times.".
2. The candidate times come every "Slot interval (minutes)" inside the calendar window ("Calendar starts
   at (hour)", "Calendar ends at (hour)"). Only the one that fits whole shows: inside the business's
   opening hours (Schedules: that day's stretch or the small hours of the day before), inside the
   professional's shift and outside their time off (Staff), with no block and no other appointment of
   theirs; with overlaps allowed, a taken time also shows. The appointment can end exactly at closing time.
3. Each appointment leaves its **buffer** free after it: the largest of its services, once even when it has several
   (the "Buffer after (min)" of each service, in its form in Services; a new one that does not give it takes the one
   in "Default buffer time (min)" of Services → Settings). The time offered also leaves
   its own before the next appointment: with a 15-minute buffer, after an appointment from 10:00 to 10:30 the first
   free time is 10:45. The buffer only keeps other appointments away: it does not have to fit in the opening hours,
   a block does not cut it and it is not drawn in the agenda. Booking, moving or bringing back an appointment is
   judged the same way.
4. With the times come the **spans of the day** the professional works, in order: the business's opening
   hours crossed with their shift and without their time off, inside the calendar window (without a shift,
   the day minus their time off). Blocks and appointments do not split them (the free times already say
   that) and two spans back to back are one. With no spans, they do not work that day.
5. From the front desk the times inside the minimum notice show too (marked), never those already past; to
   the customer, only those that respect the minimum notice.
6. Without a professional (the assistant: "what times are free tomorrow for a haircut?"), each time says
   which professionals have it free, and the spans are the business's opening hours: there is no shift to
   show.
7. When asking whether a specific time can be booked, the answer says why not; which appointments it
   clashes with is told only to whoever can see that agenda (to an employee, about a colleague, only
   "already has an appointment").
In: the business's opening hours, the shift and the time off, the blocks, the appointments, the buffer of each
service and the settings.
Out: the list of times and the spans of the day the professional works; it saves nothing.
If it fails: "The free times could not be loaded. You can still pick a time." with
**Retry**; the picked time is judged when saving. With no times in any span of the day: "No free times that day for this
professional. You can still pick a time."; if only the open span has none and another one does, the notice speaks of
that span: "No free times from 9:00 AM to 1:00 PM for this professional. You can still pick a time.". If they do not work that day: "Pablo does not work on Thursday, November 26."
and "Pick another day or another professional.", with no times and no **Enter another time**, because any time of that
day would be refused when saving; with no time yet, **Add appointment** saves nothing and marks **Day** with "That
professional does not work that day. Pick another day or another professional.".
Involved: SCHEDULE-F11, STAFF-F16, SERVICE-F33, SERVICE-F02, ONLINE_BOOKING-F13

### APPOINTMENT-F03 Confirm a pending appointment
<!-- from WORKBOOK.md sha256:2af3387ccd2d -->
Status: done
Actor: employee (their own), manager, assistant
Screen: Agenda
Steps:
1. Come in from the **N to confirm** notice (you tap it and see every appointment to confirm, whatever its day,
   each with its date: the same ones the notice counts), from the bell in the top bar (its notice "N appointments to
   confirm", "Customers are waiting for you to confirm their bookings before they start.", opens that same list with
   "Confirm the appointments", and its deadline is the start of the soonest one) or search for the **Pending**
   appointment.
2. Tap **Confirm** on its row.
3. The appointment becomes **Confirmed**, a notice says so, it leaves the list of those to confirm, the history says "Confirmed" and the
   **N to confirm** notice goes down; the bell too, at once, and it stops counting it.
In: a pending appointment (the one the customer booked with automatic confirmation turned off).
Out: the confirmed appointment, its history line and the `appointment.appointment.confirmed` event.
If it fails: "This appointment can no longer be confirmed: it is not pending any more."; nothing is
written.
Involved: APPOINTMENT-F30

### APPOINTMENT-F04 Move an appointment or change its professional or services
<!-- from WORKBOOK.md sha256:4b000ad9d804 -->
Status: done
Actor: employee (their own), manager, assistant
Screen: Agenda
Steps:
1. Tap **Edit** (or tap the appointment in "By professional"): "Edit appointment" opens, with the professional's
   free times that day (the appointment's own time counts as free). At the top, the customer's name closes the
   panel and opens her card in Customers (whoever may view customers); with unsaved changes it first asks
   "Discard changes?". If she has allergies noted, the panel warns them in view so the team reads them before
   starting.
2. Change Day, Time, "Duration (min)", Services or Professional and tap **Save changes**. If the appointment belongs
   to a series, choose **This appointment only** or **This and all following appointments**.
   From the front desk it can be taken to a time already past (to note down what
   already happened). An appointment booked with another length than its services' sum opens with **Use the
   sum**, which takes it to that sum. The panel's **Total** and length are the ones saved: those booked while the
   services stay, even with another professional, and the professional's (or the catalogue's) once they change. The
   appointment always opens with the professional it was booked with, even if Services no longer lists them for it:
   who does the services is looked at when the services change or another professional is chosen.
3. Shortcut: in "By professional" drag it to another time or another professional (on the day, to another column;
   on the week, to another day or another row). Dragging does not take it to a time already past (that, from the
   panel). On the day, the grip on the bottom edge changes the length, in steps of "Slot interval (minutes)":
   never less than one slot nor past the end of that day's agenda. If the appointment belongs to a series, dropping it
   asks the same question as the panel (**This appointment only** or **This and all following appointments**);
   closing it without choosing leaves it where it was. A floating notice that leaves by itself says
   "Appointment moved." or "Duration changed.".
4. The appointment keeps its number and the history says "Time changed", "Duration changed", "Time and duration
   changed", "Professional changed" or "Service changed".
In: a **Pending** or **Confirmed** appointment.
Out: the moved appointment (new services bring their name and price from the catalogue and their
duration, the professional's own if they have one; a new professional keeps the price and the duration),
its history and the `appointment.appointment.rescheduled` event.
If it fails: the reason in the panel and in a notice; a dragged block goes back to its place and a stretched
one to its size. An appointment in progress, completed, cancelled or no-show does not move (**Edit** is greyed
out). With its check open at the till its day, time, length and notes change, but not its services nor its
professional: "This appointment has a check open in the till: charge it or void it there first." An employee only moves their own; an automation allowed to move them, those of any professional, by the
customer's rules. If her allergies cannot be read, the panel says "The customer's allergies could not be loaded."
and the appointment can still be edited.
Involved: SERVICE-F33, STAFF-F16, SCHEDULE-F11, CUSTOMER-F32

### APPOINTMENT-F05 Cancel an appointment from the agenda
<!-- from WORKBOOK.md sha256:f4b823e4b1f9 -->
Status: done
Actor: employee (their own), manager, assistant
Screen: Agenda
Steps:
1. Tap **Cancel** on a pending, confirmed or no-show appointment.
2. "Cancel Lucía's appointment (Tuesday 14, 10:00)? Its time becomes free." with the optional reason; tap
   **Cancel the appointment**.
3. The appointment becomes **Cancelled** (the slot becomes free), a notice says so and the history says "Cancelled", who
   and the reason.
In: a pending, confirmed or no-show appointment, without its check open at the till.
Out: the `appointment.appointment.cancelled` event.
If it fails: "This appointment can no longer be cancelled in its current state." (in progress, completed
or already cancelled); with its check open at the till, "This appointment has a check open in the till:
charge it or void it there first.".
Involved: ONLINE_BOOKING-F05

### APPOINTMENT-F06 The customer cancels or moves their own appointment
<!-- from WORKBOOK.md sha256:e5957acaaaa0 -->
Status: done
Actor: customer (through WhatsApp or online booking)
Screen: none
Steps:
1. The automation asks to cancel or move **on behalf of the customer**, saying who they are.
2. The appointment has to be theirs; if it is not, the answer is the same as if it did not exist (it does
   not let anyone find out which appointments there are).
3. To cancel, the policy applies: "Let customers cancel their appointment" and "Minimum cancellation
   notice (hours)". Once an appointment's time has come, the customer can no longer cancel it, whatever the
   notice, and the reason says it has already started.
4. To move, the minimum notice and the same rules as a booking made by the customer apply.
5. The history keeps "Requested by the customer" with the reason, and also who on the team noted it down.
6. Doing it on behalf of the customer does not give more permissions: whoever notes it down only changes
   the appointments they could already change (an employee, their own, and they do not hand them over to
   a colleague). A person of the team can cancel outside the policy; an automation, never.
7. An automation only cancels if it asks first: an **Ask the assistant** step with "Ask me first" that is allowed to,
   after a yes from someone who can change any professional's appointments; then it works on anyone's appointment,
   under the same policy (FLOW-F28, FLOW-F38). Without that question, it cannot. The exception is the **Cancel**
   button of the reminder (APPOINTMENT-F30, WHATSAPP_INBOX-F39): it is not an automation interpreting what the
   customer writes, but the customer themselves cancelling their own appointment with a tap, and it applies at once
   under their policy, without asking the team.
In: the customer's appointment and the cancellation and notice settings.
Out: the cancelled or moved appointment, its "Requested by the customer" line and the
`appointment.appointment.cancelled` or `appointment.appointment.rescheduled` event.
If it fails: `appointment.customer_cancellation_disabled`, `appointment.cancellation_notice_required`,
`appointment.too_soon`, `appointment.appointment_not_found` or `permission_denied`.
Involved: FLOW-F28, FLOW-F38, APPOINTMENT-F30, WHATSAPP_INBOX-F39, ONLINE_BOOKING-F14

### APPOINTMENT-F07 Start the service
<!-- from WORKBOOK.md sha256:912d6d7eafe9 -->
Status: done
Actor: employee (their own), manager
Screen: Agenda
Steps:
1. When the customer arrives, tap **Start** on their pending or confirmed appointment.
2. The appointment becomes **In progress**, a notice says so and the history says "Service started".
In: a pending or confirmed appointment.
Out: the `appointment.appointment.started` event.
If it fails: "This appointment cannot be started in its current state."
Involved: none

### APPOINTMENT-F08 Complete the appointment
<!-- from WORKBOOK.md sha256:6201e01a7569 -->
Status: done
Actor: employee (their own), manager
Screen: Agenda
Steps:
1. When finished, tap **Complete** on the appointment in progress (or confirmed).
2. The appointment becomes **Completed** and a notice says so. Charging it at the till also completes it.
In: an appointment in progress or confirmed.
Out: the `appointment.appointment.completed` event.
If it fails: "This appointment cannot be completed in its current state."
Involved: ONLINE_BOOKING-F03

### APPOINTMENT-F09 Mark that the customer did not show up
<!-- from WORKBOOK.md sha256:17415731418a -->
Status: done
Actor: employee (their own), manager
Screen: Agenda
Steps:
1. Once the appointment's time has passed, tap **No-show** on a pending or confirmed appointment.
2. The appointment becomes **No-show**, a notice says so, the slot is freed and the history says "Did not show up".
In: a pending or confirmed appointment whose time has already passed.
Out: the `appointment.appointment.marked_no_show` event.
If it fails: before its time, "It is not the appointment's time yet: it cannot be marked as a no-show.";
in another state, "This appointment cannot be marked as a no-show in its current state.";
with its check open at the till, "This appointment has a check open in the till: charge it or void it there first."
Involved: ONLINE_BOOKING-F04

### APPOINTMENT-F10 See an appointment's history
<!-- from WORKBOOK.md sha256:f055105d6f2f -->
Status: done
Actor: employee (their own), manager
Screen: Agenda
Steps:
1. Tap **History** on the row (in any state) or open the appointment's card.
2. Each change with its time on the business clock, who made it (a team member, by their name, the one in My
   profile or, without it, their account's, or, if they have none, by what goes before the @ of their email, never
   the whole email; "Requested by the customer" if it was them; "Done by the platform" if no person did: the
   system, an automation or a recovery from a separate copy; an API key, by its name) and what changed (from which
   professional or service to which, the new time if it changed and, if the length changed, the one before and the
   one now: "Duration: 30 min → 60 min"). A deleted appointment that ERPlora's staff brought back
   from a separate copy keeps its lines and adds "Deleted" and "Restored".
3. It is read-only: a single button, **Close**.
In: an appointment in any state.
Out: nothing (it only reads).
If it fails: "The appointment history could not be loaded."
Involved: APPOINTMENT-F11, BASE-F114, BASE-F119

### APPOINTMENT-F11 Delete an appointment
<!-- from WORKBOOK.md sha256:0eb9eadd7614 -->
Status: done
Actor: owner, administrator
Screen: Agenda
Steps:
1. Tap **Delete** and confirm "Delete APT-…? Day to day it is better to Cancel, which keeps the
   record.".
2. The appointment disappears from the agenda (it is archived, not destroyed).
3. Through the assistant, when the appointment came from a repeating one, the answer knows whether that one is still
   active, is paused, has ended or was deleted: only of one still active can it warn that it may book more appointments.
In: a pending, confirmed, cancelled or no-show appointment that is not charged.
Out: the `appointment.appointment.deleted` event.
If it fails: "This appointment cannot be deleted: it is in progress, completed or charged."; with its check
open at the till, "This appointment has a check open in the till: charge it or void it there first." An appointment deleted by mistake that has not come yet is recovered by
ERPlora's staff from a separate copy of the business: THE SAME one comes back to the agenda, as it was when
it was deleted, with its number, its customer, its services, its professional, its time, its notes, its series and its
history, which adds the line "Restored". It never comes back for
a customer the business no longer has. If it was still booked, it only comes back if it fits as a new booking from
the agenda: if its time is no longer free or no longer fits the opening hours, or one of its services or its
professional can no longer be booked, it does not come back and Recoveries says why; a cancelled one comes back
cancelled. One the business booked again (the same customer at the same time, or its series on that date) stays as it
is. Only one the business no longer has comes back as a new appointment, booked like any other (another number and
without its history; one of its services the business made again, with its name in its category, counts as the same),
under the same conditions.
Involved: APPOINTMENT-F10, BASE-F114

### APPOINTMENT-F12 Create a repeating appointment
<!-- from WORKBOOK.md sha256:1b469e897bae -->
Status: done
Actor: employee (for themselves), manager, assistant
Screen: Repeating
Steps:
1. In **Repeating**, tap **New repeating appointment**.
2. Pick the customer, the services, the professional (only those who perform them), the repetition (every
   day, every week, every two weeks or every month), the day of the week if it applies, the start day, the
   time, the minutes and, if you want, "Ends on (optional)" or "Number of appointments (optional)".
3. Tap **Create repeating appointment**: the series is created and its appointments are booked up to the
   maximum booking notice of the settings.
4. Through the assistant, the confirmation card puts first the customer, when it repeats (the first day, the time
   and how often) and the service; then the professional. Once confirmed, it answers how many appointments were booked
   and the dates of the first and the last one: three Fridays from 8 January go "from 8 to 22 January", even if the
   maximum booking notice reaches further.
In: the customer, the services and the professional (Customers, Services and Staff) and the Appointments
settings.
Out: the active series, its appointments and the `appointment.recurring.created` event.
If it fails: the reason in the panel; if the series was created and some date did not fit, they are listed
with their reason.
If the server's answer does not arrive (the connection drops): "We couldn’t confirm whether the repeating appointment
was created. Creating it again won’t create it twice."; tapping **Create repeating appointment** again, if the series had
already been created, keeps that one, books no appointment twice and the notice says what was already there ("Nothing
new to book: its 3 appointments were already booked"). If something is changed first and it had already been created,
nothing more is created: "The repeating appointment for Lucía Pérez was already created, as it was before your latest
changes. Find it in Repeating: creating it again creates another one."; if it was deleted meanwhile, "That repeating
appointment does not exist in this business.".
Involved: SERVICE-F33, BASE-F114 (ERPlora's staff recover from a separate copy the series the business no longer has
with this same creation, after its appointments: it books no date that already has an appointment; a deleted one comes
back the same, APPOINTMENT-F15)

### APPOINTMENT-F13 Book the appointments of a series
<!-- from WORKBOOK.md sha256:6cdd07d12627 -->
Status: done
Actor: employee, manager, assistant
Screen: Repeating
Steps:
1. Tap **Book appointments** on the series' row.
2. The dates of the window (from today to the maximum advance booking; with 0, 90 days) that were not given
   yet are booked, at most 50 per round; the screen goes on by itself with the next round.
3. A date that does not fit (closed, the professional does not work, block, another appointment, past,
   too soon) is skipped and listed with its reason; the others are booked. A date that was cancelled by
   hand is not booked again.
4. A notice that floats says only what happened: how many appointments were booked ("8 appointments booked") and, if
   any did not fit, how many could not be booked, with each date and its reason; then it stays until it is closed. If they were all there
   already: "Nothing new to book: its 8 appointments were already booked".
5. If the series still has no date in the window, the notice says there is nothing to book yet because its
   next date is further ahead than the maximum advance booking, and that you tap «Book appointments» on the
   series when it gets closer.
6. Through the assistant, the answer says how many appointments were booked and the dates of the first and the last one;
   if there was nothing new to book, it says so without giving dates.
In: an active series and the maximum advance booking of the settings.
Out: the booked appointments, each with its `appointment.appointment.created` event.
If it fails: a paused series asks to reactivate it ("That repeating appointment is paused: reactivate it to book
its appointments."); one without dates, "This repeating appointment has no dates left to book.".
Involved: SCHEDULE-F11, STAFF-F16

### APPOINTMENT-F14 Edit a series from this appointment on
<!-- from WORKBOOK.md sha256:bab59e9e8526 -->
Status: done
Actor: employee (their own), manager, assistant
Screen: Repeating, Agenda
Steps:
1. Tap **Edit series**, or change an appointment of the series in the Agenda (from its panel or by dragging it) and
   choose **This and all following appointments**.
2. Change the time, the minutes, the repetition, the day of the week, the professional or the services. With
   other services, "Duration (min)" becomes what their professional takes to do them, unless you have typed
   another; changing only the professional leaves it as it was. The panel says from which date it applies, how
   many appointments it reaches and, if there are any, how
   many will not be touched and why: already charged, with their check open at the till, or already started
   or completed. They are the same ones the notice counts on saving.
3. Tap **Save from this occurrence on**.
4. What is before today, what is cancelled, in progress, completed or charged is not touched. The
   appointments that still fall on the pattern are moved; those that no longer fall on it are cancelled;
   those that do not fit stay as they were and are listed; the new dates are booked by themselves (if the
   series is active: editing a paused series leaves it paused; the one that was paused because its
   professional left books again when it is given another one). An appointment cancelled because it no
   longer falls on the pattern frees its date: if the pattern comes back, it is booked again. What has its
   check open at the till is not touched either. If you take the appointment to another day in the Agenda, that same
   appointment goes to that day and the series repeats from it on.
5. A floating notice says only what happened: how many appointments move, with whom and with which services they
   go now, how many new dates are booked, how many are cancelled, how many are left alone (charged, with their
   check open at the till or already started, each by its name), which stay at their time and which
   new dates could not be booked, with their day and the reason; if they are more than the 50 booked at once, it says
   from which date they are missing and that **Book appointments** on the series books them; if no appointment had to change, "Saved: no appointment had to change.". It leaves by itself, unless an
   appointment stays at its time or a new date could not be booked: then it stays until it is closed.
6. Through the assistant, the confirmation card puts first the series, from when and what changes of when it
   repeats, and then the new professional and services.
In: a series and the date from which it changes.
Out: the series split in two (the old one ends the day before) or, if the change starts on its first date,
the same series edited; the `appointment.recurring.updated` event.
If it fails: "Ends on (optional)" before the date of the change or the start of the series, in that field
("The end cannot be before the start."). If the appointment you take to another day does not fit there, or can no
longer move (charged, with its check open, started, cancelled or past), nothing changes and the Agenda says why.
Involved: none

### APPOINTMENT-F15 Pause, reactivate or delete a series
<!-- from WORKBOOK.md sha256:816167289b26 -->
Status: done
Actor: employee (their own), manager, assistant
Screen: Repeating
Steps:
1. Turn off the **Active** switch so that it stops booking; turn it on to reactivate it.
2. **Delete** asks to confirm that the customer's repeating appointments are deleted; the appointments
   already booked are kept.
3. Through the assistant, each appointment already booked says how the repeating appointment it comes from stands:
   active, paused, ended (no dates left) or deleted.
In: a series.
Out: `appointment.recurring.updated` or `appointment.recurring.deleted`.
If it fails: "The repeating appointment's status could not be changed." and the series stays as it was. A series
deleted by mistake is recovered by ERPlora's staff from a separate copy of the business if in the copy it
was still booking (active, with its professional and not ended): THE SAME one comes back to **Repeating**, active, with
its customer, its services, its professional, its repetition and the appointments it had already booked. It books
nothing by itself: its next dates are booked with **Book appointments**, which skips those that already have an
appointment. It only comes back if it could be created today: if its customer is no longer in the business, or its professional or one of its
services can no longer be booked, it does not come back and Recoveries says why. One the business created again (the
same customer, repeating the same way on the same day at the same time) stays as it is. One the business no longer has
is created again as a new series.
Involved: BASE-F114

### APPOINTMENT-F16 Block time in the agenda
<!-- from WORKBOOK.md sha256:4ccf7feb345b -->
Status: done
Actor: manager, assistant
Screen: Agenda (By professional), assistant
Steps:
1. Ask the assistant for a block with title, start and end, type (holiday, vacation, break, lunch, meeting,
   maintenance or other), whether it is all day and, if it belongs to a professional, which one.
2. Or create it from the "By professional" agenda: **Block time**, above the agenda, opens the dialog with the
   title (empty, it takes the type's name), the type (break, lunch, meeting, maintenance or other), **For**
   (empty, **Whole business**; or one professional), the day, **Starts** and **Ends** or **All day** (with its
   **Last day**, which one with times that ends on a later day shows too; changing the day moves both), and
   **Repeats**: doesn't repeat, every day, every week, every two weeks or every month,
   **Until** a day (included). **Block** turns on once it has its times and, if it repeats, its last day; what is
   missing is said above the button. In "By professional · Day", whoever may block and taps a free slot chooses,
   in a menu next to the slot, between **New appointment** and **Block this slot**, which opens the same dialog
   with that day, that time (an hour's block) and that professional filled in; whoever blocks but does not book
   goes straight to the dialog. A floating notice that leaves by itself says "Time blocked.".
3. From that moment nobody can book in that slot; without a professional, it blocks the whole business. An
   all-day block covers those whole days, in the booking and in the free times.
4. The "By professional" agenda of the day paints it striped in its column (or in all of them, if it is the business's).
   Two blocks that fall together in a column (the business's and the professional's, for example) share it, side by
   side, like two appointments at the same time.
5. Tapping a painted block opens it in **Blocked time** to change it (**Save changes**) or remove it with its
   remove icon. A one-off asks for confirmation before removing it and does not become a repeating one. One that
   repeats first asks **This one only** or **This and the following ones**: what comes before that day stays as
   it was, and the repeating block is cut in two; changing its repetition (how often or until when) applies from
   that day on and asks nothing. A date changed on its own still belongs to its repetition. A floating
   notice that leaves by itself says "Block changed." or "Block removed.".
6. Through the assistant, the confirmation card puts first whose the block is (if it is a person's), its start and
   its end as one period ("Nov 26, 2026, 2:00 – 3:00 PM") and what it is.
In: the professional (Staff), if the block is theirs.
Out: `appointment.blocked_time.created` / `appointment.blocked_time.updated` /
`appointment.blocked_time.deleted`.
If it fails: "The end cannot be before the start." under "Ends", which goes when "Starts" or "Ends" is
corrected; a repetition that ends before its first day, "A block
cannot stop repeating before its first day"; changing from a date backwards, "This change starts before the
date chosen: it would also change earlier blocks"; removing or changing one that is no longer there, "That
blocked period does not exist in this business.".
If the server's answer does not arrive (the connection drops): "We couldn’t confirm whether the time was blocked.
Blocking it again won’t block it twice."; tapping **Block** again, if the block had already been made, keeps that one
(with all its dates, if it repeats) and makes no other. If something is changed first and it had already been made,
nothing more is made: "The block Training was already made, as it was before your latest changes. Find it in the
agenda: blocking the time again makes another block.".
Involved: none

### APPOINTMENT-F17 Charge the appointment at the till
<!-- from WORKBOOK.md sha256:bcec11ac28c0 -->
Status: done
Actor: manager, employee (their own appointments), with the right to sell in Sales
Screen: Agenda
Steps:
1. Tap **Charge** on the appointment's row.
2. Appointments opens at the till a check linked to the appointment, titled with the customer and the
   appointment's number ("Lucía · APT-20261116-0001"), with a **service** line for each service of the appointment (as if it were tapped in "Services"
   of the till), with the professional who performed it and **at the price it was booked at**
   (the professional's own included; 0 if the service was "Free"), even if the catalogue has changed or the service has been archived since then, and
   takes you to
   **Sales** with that check on screen. The check already has **the appointment's customer assigned**,
   as if she had been chosen in "Assign customer".
3. At the till products or discounts are added, a service
   can be paid with a **voucher** of the customer and it is charged like any sale: the sale is the
   customer's and the purchase counts on her card. If the customer is taken off or changed
   at the till, going back with **Go to the check** leaves it as the till left it.
4. An appointment has **a single check**: while it is still open, the button is called **Go to the check**
   and goes back to it (it never opens another one, even if it is tapped at the same time on two devices);
   if the check is voided at the till, **Charge** opens a new one. With the check open, the appointment is
   not cancelled, nor marked as no-show, nor deleted, nor given other services or another professional: first
   the check is charged or voided. Its day, time, length and notes do change.
5. When the last line of its check is charged, the appointment is **charged** and, if it was not already,
   **Completed**; **Charge** is greyed out. If only part of it is charged at the till, the appointment stays
   uncharged and **Go to the check** takes you to what is left; if what is left is taken off the check at
   the till, the check closes and the appointment is charged with what was paid. If the sale is voided, the appointment stops
   being charged and **Charge** is active again; if it was charged in parts and one is voided, the new check
   carries only the services of that part, never what is already paid nor what was taken off the check, not even if it was taken off the new one. If the
   check is **split** at the till, what goes to the other one is still the appointment's and its customer's: **Go to the check** takes
   you to wherever something of it is left to charge, and the appointment is charged with the last part. If it is
   **merged** with another one, the appointment follows the check that stays and is charged with it; if both were of
   appointments, both are charged. In its history, «Charged», the «Completed» the charge brings and «Sale voided» say who charged
   or voided the sale at the till, like every other change.
6. When the appointment is charged whole, the sale's document in the till offers **Book next appointment**:
   the agenda opens with **New appointment** already filled in with the charged
   appointment's customer, services and professional, on today's day; only the day and the time are left
   to pick, then **Add appointment**. It can be closed without booking. It is not offered when only part
   of the check is charged, nor to someone who cannot book appointments, nor with **Offer to book the
   next appointment when charging one** turned off in Settings.
In: a pending, confirmed, in progress or completed appointment that is not charged; for the next one,
the appointment just charged (`appointment.appointment.get`) and the Appointments settings, which the
till reads when it opens the document (`appointment.settings.get`).
Out: the check open in Sales (`sale.order.opened`) and here `appointment.appointment.check_opened`; on
charging, the Sales event `sale.sale.created_from_appointment` (or `sale.order.completed`, if the check closes when what
was left is taken off) and here `appointment.appointment.charged`;
on voiding the check, `sale.order.voided` and here `appointment.appointment.check_closed`.
If it fails: "A cancelled or no-show appointment is not charged."; already charged, also if the till has just
charged it and the event has not arrived yet, "This appointment is already charged."; a service without a tax
category, the notice that it needs one in Services before charging; with Sales turned off, "The till (Sales) is not
active in this business: the appointment cannot be charged there."; a price
that is not the appointment's, the Sales sentence; without the right to sell, the Sales notice. If the
customer's card is no longer available (deleted, merged into another or with its data erased) or whoever
charges has no right to assign customers, the check opens all the same, without a customer, and the till still
offers "Assign customer". If that appointment can no longer be read when the next one is asked for,
"That appointment could no longer be read. Add the next one with “Add appointment”.".
Involved: APPOINTMENT-F01, APPOINTMENT-F19, SALE-F26, SALE-F27, SALE-F30, SALE-F38, CUSTOMER-F19, CUSTOMER-F20

### APPOINTMENT-F18 Appointment booked by the customer
<!-- from WORKBOOK.md sha256:cb00b37449d2 -->
Status: done
Actor: customer (WhatsApp, online booking)
Screen: none
Steps:
1. The automation offers the free times (APPOINTMENT-F02) and books with origin "WhatsApp" or
   "Online booking".
2. With **Confirm bookings made by the customer automatically** turned on (factory setting), it is born
   **Confirmed**; turned off, it is born **Pending** and adds to **N to confirm** and to the bell in the top
   bar ("Appointments to confirm"), on every device of whoever sees that agenda. If a service of the
   appointment has **Requires confirmation** (Services), it is born **Pending** even if the setting is on.
3. Always with the minimum notice, never in the past nor on top of another appointment of the
   professional.
4. The appointment gives its day and its time ready to be told to the customer ("Wednesday, December 2,
   2026", "17:00"), in their language and on the business clock.
In: the free times, the customer's card (the conversation recognises them by their phone) and the
Appointments settings.
Out: the **Confirmed** or **Pending** appointment with its origin and the `appointment.appointment.created`
event.
If it fails: too soon (`appointment.too_soon`), in the past (`appointment.in_past`) or the time already
taken (`appointment.slot_taken`); the automation offers another time.
Involved: CUSTOMER-F26, ONLINE_BOOKING-F01, ONLINE_BOOKING-F13

### APPOINTMENT-F19 Adjust the booking rules
<!-- from WORKBOOK.md sha256:7160445748f9 -->
Status: done
Actor: owner, administrator, assistant
Screen: Settings
Steps:
1. Open the Appointments **Settings** tab.
2. Change the settings and tap **Save**: "Settings saved." Only what changes is saved.
   What is changed while it is saving is not lost: it stays on screen, still to save.
   "Calendar starts at (hour)" and "Calendar ends at (hour)" set the times offered and the hours the day's agenda
   always shows; an appointment already booked outside them is still seen.
   With **Offer to book the next appointment when charging one** (on by default), charging an
   appointment whole makes the till offer to book the next one.
3. Leaving **Appointments → Settings** with a change not saved first asks "Discard changes?": "Keep editing" keeps it
   and "Discard changes" leaves without it, and the settings, opened again, show as saved.
In: the current Appointments settings.
Out: `appointment.settings.updated`.
If it fails: each reason under its field, once, without losing what was written: the notice "The
settings could not be saved." above "Save" does not repeat it; a calendar that ends before it starts, "The
calendar has to end after it starts.", under the end hour (under the start hour if only that one was
changed), which goes when either of them is corrected. As in the form
windows, the notice goes as soon as something is changed and a field's reason as soon as that field is
corrected; both come back if the next try is refused too. A refusal that names no field goes with the first
change.
Involved: APPOINTMENT-F17, ONLINE_BOOKING-F13, ONLINE_BOOKING-F14

### APPOINTMENT-F20 See a customer's appointments on their card
<!-- from WORKBOOK.md sha256:6d7d1097b46f -->
Status: done
Actor: whoever sees the agenda
Screen: Visit history (Customers card)
Steps:
1. Open the card in **Customers**.
2. At the end, the **Visit history** block shows their last 10 appointments, the most recent first, with
   the day and the time, the services, the professional, the state and the notes (the internal one first).
In: the customer's appointments that whoever is looking can see. Through the API or the assistant the customer is
named by her name (whole or a part of it, with or without accents, as the Customers list finds her: "Lucía", "Lucia
Fernandez"), her phone or her email; by phone or email, only by whoever sees the customers' contact details
(BASE-F119). If several customers fit, the answer says which, to choose one.
Out: nothing (it only reads). An automation reads it without notes or reasons.
If it fails: "The visit history could not be loaded." · empty: "No appointments yet for this customer."
Involved: CUSTOMER-F24, BASE-F119

### APPOINTMENT-F21 Book several appointments at once (voucher or course)
<!-- from WORKBOOK.md sha256:7451bfceb21f -->
Status: done
Actor: manager, assistant
Screen: none
Steps:
1. Ask the assistant for several appointments for the same customer, services and professional (up to
   50).
2. They are all booked or none: if one does not fit, it says which one and why.
In: the customer, the services, the professional and the dates with their time.
Out: the booked appointments, each with its `appointment.appointment.created` event.
If it fails: "{time}: {reason}" of the first one that does not fit; none is booked.
Involved: none

### APPOINTMENT-F22 Change the notes or the contact details of an appointment
<!-- from WORKBOOK.md sha256:bf04e155e27f -->
Status: done
Actor: employee (their own), manager, assistant
Screen: Agenda (Edit), assistant
Steps:
1. In "Edit appointment" change the notes, or ask the assistant to correct the phone or the email. **Edit** is
   only on a pending or confirmed appointment that is not charged; the notes of any other one are changed
   through the assistant.
2. Only what is sent changes. The phone is saved in international format, with the country prefix;
   one that is not a valid number is refused and nothing is saved.
3. Whoever does not see the customers' contact details gets the appointment without the customer's phone or
   email; changing the notes leaves them as they were.
In: an appointment.
Out: `appointment.appointment.updated` (without a history line if only notes or contact details change).
If it fails: the invalid phone is refused without saving anything ("That phone is not a valid number for the
business's country. Check it, or type it with its international prefix (for example +44…)."); an appointment that
does not exist, "That appointment does not exist in this business.".
Involved: CUSTOMER-F11, BASE-F119

### APPOINTMENT-F23 Merge the appointments when two customer cards are merged
<!-- from WORKBOOK.md sha256:25d0c3843999 -->
Status: done
Actor: system
Screen: none
Steps:
1. In **Customers** two cards are merged (`customer.customer.merged`).
2. All the appointments and series of the absorbed card go to the one that stays; the names saved in each
   appointment do not change. Repeating it changes nothing else.
In: the Customers event with the card that stays and the absorbed one.
Out: `appointment.appointment.reassigned`.
If it fails: it is never left half done (all or nothing) and it retries by itself.
Involved: CUSTOMER-F13, ONLINE_BOOKING-F09

### APPOINTMENT-F24 Empty a customer's data when the card is erased
<!-- from WORKBOOK.md sha256:568e7d6a2e0c -->
Status: done
Actor: system
Screen: none
Steps:
1. In **Customers** the personal data of a card are erased (`customer.customer.erased`).
2. Their appointments (in any state, also the deleted ones) are left without name, phone, email, notes and
   cancellation reason; their series without name, and paused; their history without names or reasons; and
   the appointment-created notices they left, without their name.
3. Where the name was, the agenda says "Deleted customer". The appointment, its number, the services, the
   price, the professional, the time, the state and the sale stay.
In: the Customers event with the erased card.
Out: the emptied appointments, series, history and notices.
If it fails: it is never left half done (all or nothing) and it retries by itself.
Involved: CUSTOMER-F16, ONLINE_BOOKING-F12

### APPOINTMENT-F25 A professional leaves with upcoming appointments
<!-- from WORKBOOK.md sha256:88419810a07d -->
Status: done
Actor: system
Screen: none
Steps:
1. In **Staff** someone is marked as having left (`staff.member.terminated`).
2. Their upcoming pending or confirmed appointments go to the **Unassigned** lane, with "Professional left:
   to be reassigned" in their history, and the agenda warns "{n} appointments have no professional: assign
   them by editing or dragging them to a professional.". The notice counts only those that can still be
   assigned (pending or confirmed and not charged): once cancelled, completed or charged, no longer. Their
   series are paused.
3. Deactivating someone or marking them not bookable does not touch their appointments: they stay in their
   column with the notice "… no longer takes new appointments".
In: the Staff event with the professional who left.
Out: `appointment.appointment.unassigned` for each appointment and the paused series.
If it fails: it is never left half done (all or nothing) and it retries by itself.
Involved: STAFF-F06

### APPOINTMENT-F26 A service is archived with appointments or series that use it
<!-- from WORKBOOK.md sha256:e6a81a173942 -->
Status: done
Actor: system
Screen: none
Steps:
1. In **Services** a service is archived (`service.service.archived`).
2. Nothing is cancelled or changed (the market: Fresha, Phorest, TimeTap): the appointments already booked
   keep it (name, price and duration frozen) and can be charged and moved, with their free times when
   edited; it is no longer offered for booking.
3. A series that uses it skips its new dates with the reason "A service of this series can no longer be
   booked." (`service_unavailable`) until it is edited with another service.
4. Before archiving, Services can ask how many upcoming appointments use it
   (`appointment.appointment.count_active_for_service`).
In: the archived service (Services).
Out: nothing changes in Appointments.
If it fails: a new booking with that service is refused (`appointment.service_not_bookable`).
Involved: SERVICE-F04

### APPOINTMENT-F27 See the week's agenda
<!-- from WORKBOOK.md sha256:2c0f2144314d -->
Status: done
Actor: employee (theirs), manager
Screen: Agenda (By professional · Week)
Steps:
1. In "By professional", tap **Week**: one column per day, from Monday to Sunday, and one row per
   professional; ‹ › moves week by week.
2. Each day's appointments come in order, one below the other. In "List", **Week** shows the appointments
   of the seven days: each row says the day, the time and the customer, as the day's list does, on a phone too,
   where the day and the time go onto two lines.
In: the week's appointments and the bookable professionals.
Out: nothing (it only reads).
If it fails: "The professionals could not be loaded." with **Retry**, instead of the grid.
Involved: ONLINE_BOOKING-F08

### APPOINTMENT-F28 Get the system notice of a new or cancelled appointment
<!-- from WORKBOOK.md sha256:a64f83b43792 -->
Status: done
Actor: employee (those of their agenda), manager
Screen: System notice, Agenda
Steps:
1. A customer books or cancels by themselves (WhatsApp, online booking).
2. At once, the device with the ERPlora application installed warns about it with a system notice, even
   if nobody is looking at the screen: "New appointment" or "Appointment cancelled" with the customer's
   name and, below, the services, the day and the time, and with whom.
3. What the front desk does is not notified (whoever does it already knows), and an employee only hears
   about their own agenda.
4. Tapping the notice opens the Agenda on that appointment's day.
5. On Android, the first time there is something to notify, the application asks first with a sentence of
   its own, "Let us keep you posted", with "Not now" and "Turn on notices"; then Android asks. After
   "Not now" it does not ask again by itself.
In: the bookings and cancellations the customer made in the last 24 hours.
Out: nothing (it only reads).
If it fails: if the connection drops or the application is opened again, those of the last 24 hours arrive
again and the device does not repeat a notice it already gave; the first day of a device it only learns
the ones that were already there, without notifying them all at once. In a browser there is no system
notice: what is waiting is seen in the Agenda. On Android, with notices denied, none shows. A customer
whose data were erased shows without a name ("New appointment").
Involved: BASE-F113, BASE-F133

### APPOINTMENT-F29 Change the size of the agenda by professional
<!-- from WORKBOOK.md sha256:15ece71b3876 -->
Status: done
Actor: employee, manager
Screen: Agenda (By professional · Day)
Operations: none
Steps:
1. In "By professional · Day", next to the magnifier above the agenda, tap **Zoom in** to see more of each
   appointment (in a half-hour one the customer and their service read whole even when they are long) or **Zoom
   out** to see more hours on the screen; scroll down the agenda for the ones that do not fit.
2. There are four sizes; the button that cannot go any further is greyed out. The hours, the appointments, what is
   blocked and what is closed change size together, and the hour that was at the top of the agenda stays at the top.
3. Tapping a slot, opening an appointment and dragging it work the same at any size.
4. This device remembers the last size and the agenda opens that way next time. Each device keeps its own: the
   front-desk tablet and the phone can have different ones.
In: nothing (it only changes how the agenda looks).
Out: nothing.
If it fails: a browser that keeps nothing (private mode) changes the size all the same, but opens the agenda at the
usual size each time.
Involved: none

### APPOINTMENT-F30 The customer gets a reminder before their appointment
<!-- from WORKBOOK.md sha256:eb1dccf61d2f -->
Status: not done — the scheduled task that gives notice when the appointment enters the window and the customer's
confirmation from the message are missing (hub#2859)
Actor: the platform, customer
Screen: none (it shows in the Agenda and in the appointment's history)
Steps:
1. A scheduled task of Appointments checks every minute the appointments that enter the reminder window: those that
   start within 24 hours, are still pending or confirmed and have not already received the reminder. For each one it
   records that it already has it and raises the notice `appointment.appointment.reminder_due`, once per appointment and time.
2. An appointment booked or moved to a time that starts within less than 24 hours gets no reminder, nor does a
   cancelled, completed or no-show one. If the system was down, the appointments that are still pending or confirmed
   and entered the window meanwhile get it on return, once.
3. The notice starts the factory automation "Tell the customer by WhatsApp before their appointment" of the WhatsApp
   Inbox (WHATSAPP_INBOX-F39), which the business turns on in Automations. Appointments does not send the message: it
   only says which appointment enters the window. The reminder goes out by WhatsApp; email is left for when
   Automations can send emails to customers (hub#3254): the Email Inbox already sends them, but Automations does not yet.
4. The customer gets the WhatsApp with the day, the time, the service and the professional, and two buttons: **Confirm**
   and **Cancel**.
5. **Confirm** does not change the appointment's state: it leaves the **«Confirmed by the customer»** mark (seen in
   the Agenda and in the history) with its own notice `appointment.appointment.customer_confirmed`, never
   `appointment.appointment.confirmed`, so the team-confirmation notice does not go out (WHATSAPP_INBOX-F23). A Pending
   one stays Pending until the team confirms it (APPOINTMENT-F03). If the mark was already there, they are told and the
   button changes nothing.
6. **Cancel** cancels their appointment with the customer's policy (APPOINTMENT-F06): "Let customers cancel their
   appointment" and "Minimum cancellation notice (hours)". Out of time, or with cancellation off, it is explained and
   the appointment stands. In the history it records "Requested by the customer", as in F06.
7. The button acts on the appointment the reminder named, never on another of the customer's even if they booked
   another afterwards (WHATSAPP_INBOX-F38). The reminder goes out once per appointment and time: the moment of the
   change counts like the booking's, so moving the appointment to a time that starts within less than 24 hours sends
   no reminder, and to a farther one sends one for the new time (the old time's is not repeated).
In: the business's appointments with their time, their status and the customer's card; the customer's cancellation and
notice settings.
Out: the notice `appointment.appointment.reminder_due` for each appointment and time that enters the window, once; the
«Confirmed by the customer» mark (`appointment.appointment.customer_confirmed`) or the cancelled appointment
(`appointment.appointment.cancelled`) with its line in the history when the customer taps the button.
If it fails: an appointment without a card or without a phone gets nothing; the reason for what does not go out stays
in the automation's history (WHATSAPP_INBOX-F39), never in the Agenda.
Involved: APPOINTMENT-F03, APPOINTMENT-F06, WHATSAPP_INBOX-F23, WHATSAPP_INBOX-F38, WHATSAPP_INBOX-F39, FLOW-F33

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:011ff419d66e -->

Everything can be asked for through the screens, the assistant (by voice or by text, with the session of
whoever is speaking) and the API, with the same rules and the same permissions. An appointment is named by
its id or by its number (`APT-…`); a customer, by their id, their name, their phone or their email (by phone or
email, only by whoever sees the customers' contact details); a service and a professional, by their id or their
name; a time, as the business's wall-clock date and time ("2026-10-15 10:00"). If a name matches several, it says
which ones and asks to choose.

Through the assistant, an appointment said by its number and a professional, a service or a customer said in words are
looked up as the action will look them up, and the card shows what it finds, in full: "Professional: Bea Ruiz" when
"Bea" was said, "Haircut" when "cut" was said, "Customer: Lucía Pérez" when "Lucía" was said, and the appointment by
its customer, its day, its time and its professional. When an appointment is cancelled or moved, the customer said only
counts if she asks herself; if the team cancels it, the card does not name her. If what was said matches several or
none, no card comes up: the assistant hears which ones match, or that it does not exist, and asks which one. The "yes"
holds only for what the card showed: if before confirming another one matches what was said better, nothing is touched
and the new card comes up. That lookup asks for the same permission as the action, never the one to see the agenda.

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:e1e42ca339ef -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The appointments of a range of days, by professional, state, customer or search, in pages (up to 100) | see appointments (all or their own) | F01–F11, F27 | `appointment.appointment.list` |
| A whole appointment (the customer's phone and email, only to whoever sees the customers' contact details) | see appointments | F04, F10, F22 | `appointment.appointment.get` |
| The history of an appointment | see appointments | F10 | `appointment.appointment.history` |
| A customer's last appointments, with notes, or only the ones still standing | see appointments | F20 | `appointment.appointment.list_for_customer` |
| How many upcoming appointments use a service | see appointments | F26 | `appointment.appointment.count_active_for_service` |
| How many customers' bookings are waiting for confirmation | see appointments | F03, F18 | `appointment.appointment.count_to_confirm` |
| What the customer booked or cancelled by themselves in the last 24 hours, the newest first | see appointments (all or their own) | F28 | `appointment.appointment.notices` |
| The professionals of the agenda (the bookable ones and those who keep appointments) | see appointments | F01, F04, F25, F27 | `appointment.agenda.lanes` |
| The free times of a day and the spans the professional works | see availability | F02, F18 | `appointment.availability.slots` |
| Whether a specific time can be booked and why not | see availability | F02 | `appointment.availability.check` |
| The blocks of a range | see availability | F16 | `appointment.blocked_time.list` |
| The series, with search and filters | see appointments | F12–F15 | `appointment.recurring.list` |
| A series with what a change from a date reaches | see appointments | F14 | `appointment.recurring.get` |
| The settings | see appointments | F19 | `appointment.settings.get` |
| The appointment said by its number when changing, charging or deleting it: what the assistant's card reads to name it and what it checks before showing it; it is not a tool of the assistant and has no route in the API | change appointments or delete appointments | F03–F05, F07–F09, F11, F17, F22 | `appointment.appointment.find` |
| The professional said when booking, moving an appointment, in a series or in a block, likewise | book, change appointments or manage blocks | F01, F04, F12, F14, F16, F21 | `appointment.staff.find` |
| A service said of an appointment or of a series: what the card reads to name it, likewise | book or change appointments | F01, F04, F12, F14, F21 | `appointment.service.find` |
| The services said of an appointment or of a series: what it checks before showing the card, likewise | book or change appointments | F01, F04, F12, F14, F21 | `appointment.service.find_all` |
| The customer said when booking an appointment, several or a series, likewise | book | F01, F12, F21 | `appointment.customer.find` |
| The customer who asks herself to cancel or move her appointment, likewise (none if the team does it) | change appointments | F06 | `appointment.customer.asking` |
| What each offered service costs and lasts booked with no professional chosen, as the booking page tells it: that of whoever does it, «from» the lowest when they do not all charge the same, and the service's length when they do not all take the same; the website's catalog reads it, it is not a tool of the assistant and has no route in the API | see availability | WEBSITE-F05 | `appointment.service.terms` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:2b2e0d697119 -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Books an appointment | book (or book for themselves) | F01, F18 | `appointment.appointment.create` |
| Books up to 50 appointments, all or none | book | F21 | `appointment.appointment.bulk_create` |
| Moves an appointment, changes its professional or services | change appointments (or their own) | F04, F06 | `appointment.appointment.reschedule` |
| Changes notes, contact details (and, if sent, the time) | change appointments | F22 | `appointment.appointment.update` |
| Confirms / starts / completes | change appointments | F03, F07, F08 | `appointment.appointment.confirm`, `.start`, `.complete` |
| Marks as no-show | change appointments | F09 | `appointment.appointment.mark_no_show` |
| Cancels (also on behalf of the customer) | change appointments | F05, F06 | `appointment.appointment.cancel` |
| Deletes an appointment / several | delete appointments | F11 | `appointment.appointment.delete`, `.bulk_delete` |
| Brings a deleted appointment back to the agenda, the same one | the platform only (when recovering from a separate copy) | F11 | `appointment.appointment.restore` |
| Opens the appointment's check at the till | change appointments + sell | F17 | `appointment.appointment.charge` |
| Creates, changes or removes a block | manage blocks | F16 | `appointment.blocked_time.create`, `.update`, `.delete` |
| Creates a series and books its window | book | F12, F13 | `appointment.recurring.create` |
| Books the dates of a series | book | F13 | `appointment.recurring.materialize` |
| Edits a series from a date | change appointments | F14 | `appointment.recurring.update` |
| Pauses / reactivates / deletes a series | change appointments | F15 | `appointment.recurring.deactivate`, `.activate`, `.delete` |
| Saves the settings (only what is sent) | settings | F19 | `appointment.settings.update` |

Cancelling, marking as no-show, charging and deleting are **high risk** for the assistant: it asks for
confirmation before doing them.

### What it announces
<!-- from WORKBOOK.md sha256:1313227f6a8e -->

| Event | When | What it carries |
|---|---|---|
| `appointment.appointment.created` | Booking (one per appointment of the batch and of the series) | The appointment, its number, the customer (with their name, emptied when their data are erased), the professional and its time |
| `appointment.appointment.confirmed`, `.started`, `.completed`, `.marked_no_show`, `.cancelled`, `.deleted` | Each change of state | The appointment; `confirmed`, also `by_customer` when it is born confirmed because the customer booked it |
| `appointment.appointment.restored` | A deleted appointment comes back to the agenda (recovering from a separate copy) | The appointment |
| `appointment.appointment.rescheduled` | Moving (time, professional or services) | The appointment, the new time and the new professional |
| `appointment.appointment.updated` | Changing notes or contact details | The appointment |
| `appointment.appointment.charged` / `.uncharged` | Sale charged / voided | The appointment and the sale |
| `appointment.appointment.check_opened` / `.check_closed` | **Charge** opens its check / the check is voided at the till, or closes with a part voided | The appointment and the check |
| `appointment.appointment.unassigned` | Its professional leaves | The appointment |
| `appointment.appointment.reassigned` | Merging of cards | The card that stays and the absorbed one |
| `appointment.blocked_time.created`, `.updated`, `.deleted` | Blocks | The block |
| `appointment.recurring.created`, `.updated`, `.deleted` | Series | The series |
| `appointment.recurring.restored` | A deleted series comes back to Repeating (recovering from a separate copy) | The series and its customer |
| `appointment.settings.updated` | Saving settings with some change | Nothing |

The events carry identifiers, never notes or reasons (they may carry health data).

### What it reacts to
<!-- from WORKBOOK.md sha256:d9d8eec46b92 -->

| Event of another app | What Appointments does | Flows |
|---|---|---|
| `customer.customer.merged` (Customers) | Moves appointments and series from the absorbed card to the one that stays | F23 |
| `customer.customer.erased` (Customers) | Empties the customer's data in appointments, series, history and notices | F24 |
| `staff.member.terminated` (Staff) | Their upcoming appointments go to "Unassigned"; their series are paused | F25 |
| `sale.sale.created_from_appointment` (Sales) | With the last line of its check, notes the sale on the appointment and completes it; with one part, or already charged, nothing changes (409 if the appointment is cancelled, no-show or deleted) | F17 |
| `sale.order.completed` (Sales) | If the check closed when what was left was taken off, with a part already charged, notes the sale on each appointment that had something on it and completes it; that of an appointment already charged, or of no appointment, changes nothing | F17 |
| `sale.sale.voided` (Sales) | From each appointment it charged and leaves with a service unpaid, removes the charged mark and the check | F17 |
| `sale.order.voided` (Sales) | Releases the voided check: **Charge** opens a new one, or goes to the check a part was moved to | F17 |
| `sale.order.merged` (Sales) | The appointment whose check was merged with another moves to the one that stays | F17 |

### Contract with Sales
<!-- from WORKBOOK.md sha256:412e188cfe54 -->

Sales is not a requirement of Appointments: Appointments uses its operation `sale.order.open` by name, with
the session of whoever charges (their right to sell), and reacts to its events. The check carries
`appointment_id`, the title "{customer} · {no.}" and one service line per service (`service_lines`,
SALE-F38: `service_id`, `staff_id` = the professional and `booked_price` = the booked price, which Sales
checks against `appointment.appointment.get`: `services[].service_id` and `services[].price`), so that a
voucher of the customer can pay for it (`sale.order.apply_voucher`, SALE-F27); never open-price lines.
Charging the check emits `sale.sale.created_from_appointment` with `sale_id` and `appointment_id`, once for each
part charged and for each appointment with something on it; voiding the sale, `sale.sale.voided` with `sale_id` and
`appointment_ids`. Merging its check with another emits `sale.order.merged` with `from_order_id`. With each event, and when
opening a check, Appointments asks Sales what is charged of the appointment (`sale.sale.of_appointment`: which open check has something of it left to charge, whether one was charged until nothing was left on it, the services paid and voided, and those taken off
a charged check) and only what no sale pays is owed, without what was taken off; taking off what was left of a check
with a part charged closes it and emits `sale.order.completed` with `order_id` and `appointment_ids`; voiding the open check, `sale.order.voided` with `order_id`.
The appointment keeps its check (`order_id`) while it is open: charging again looks it up with
`sale.order.get` and, if it is still open, returns it without opening another one (Sales, for its part,
returns the open check of an appointment with `already = true`).

### Who can do what
<!-- from WORKBOOK.md sha256:3bea7a7c248c -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| See the whole agenda | yes | yes | yes | no | `appointment.view_appointment` |
| See their own agenda | yes | yes | yes | yes | `appointment.view_own_appointment` |
| Book for anyone | yes | yes | yes | no | `appointment.add_appointment` |
| Book appointments for themselves | yes | yes | yes | yes | `appointment.add_own_appointment` |
| Change any appointment (states, move, cancel, charge, series) | yes | yes | yes | no | `appointment.change_appointment` |
| Change their own appointments | yes | yes | yes | yes | `appointment.change_own_appointment` |
| Delete appointments | yes | yes | no | no | `appointment.delete_appointment` |
| See availability and blocks | yes | yes | yes | yes | `appointment.view_schedule` |
| Block time | yes | yes | yes | no | `appointment.manage_schedule` |
| Settings | yes | yes | no | no | `appointment.manage_settings` |
| See the customer's phone and email (data permission of the platform, BASE-F119) | yes | yes | yes | yes | `base.view_customer_contact` |

"Their own" appointments are those of the Staff record linked to their account; an employee without a
linked record sees the agenda empty with the notice "Your account is not linked to any Staff record: there
is no agenda of yours to show.".
