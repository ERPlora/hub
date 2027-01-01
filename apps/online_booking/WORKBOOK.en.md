## What it is for and who it is for
<!-- from WORKBOOK.md sha256:16eab9012c93 -->

Online booking is the page where your customers book an appointment on their own, without calling: they pick the
service, the professional, the day and a free time, and the appointment goes into the Appointments diary. Here you
see and handle those bookings and set up the page and its rules.

### In detail
<!-- from WORKBOOK.md sha256:f21eec578b69 -->

Online booking is **the door through which a customer asks for an appointment on her own, from outside,
without calling**: she picks the service, the professional (or "No preference"), the day and a free time,
leaves her name and her phone, and the appointment goes **into the Appointments diary**, like any other,
with the origin "Online booking". If the business confirms by hand, it is born **Pending** and waits in
the **Bookings inbox**; if it confirms by itself, it is born **Confirmed**. The customer gets an
appointment number and a personal link with which she sees her booking and cancels it within the
business's policy.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:ae2f3fc2d5b3 -->

- The **customer**, on the business's booking page (no account and no password).
- The **employee** sees in the inbox the online bookings of **their own diary**.
- The **manager** sees every online booking and confirms, completes, marks as no-show or cancels them.
- The **owner** and the **administrator**: besides, they delete them and set up the booking page.
- The **customer's phone and email** on a booking are seen only by whoever holds the data permission "View
  customer contact details" (BASE-F119), which the four roles hold today. Whoever lacks it sees the booking and the
  customer's name, without her phone or email, on no screen, API, live inbox or assistant answer, and does not find
  a booking by them. The customer's booking page does not change.
- The **assistant** (by voice or by text, with the session of the person speaking) does the same: "confirm
  Ana's booking for tomorrow", "which online bookings are pending?", "cancel booking APT-20261016-0003".
  Before an action it asks to confirm with its card (BASE-F97), which names each record as the diary names
  it, never by its identifier: the booking by its customer, its day, its time and its professional
  ("Booking: Lucía Pérez · Tuesday, March 5, 2030 · 10:00 · Ana López"), as the inbox does in "Cancel …'s
  booking?"; the services and the professional of a booking from the page, by their names. What the person
  asking cannot see, or what no longer exists, is left out.

## Reference adopted
<!-- from WORKBOOK.md sha256:632f1c64f5ac -->

**Fresha, Treatwell, Booksy, Square Appointments, Vagaro, Mindbody, Odoo Appointments and SimplyBook.me**
(table and links in "Market decisions"): the online booking **is an appointment of the diary** from the
very first moment (it takes the slot), with a setting for automatic or manual confirmation; the page asks
for name and mobile; the customer manages her booking with the link of the confirmation, and cancelling
from there respects the business's notice.

## Before you start
<!-- from WORKBOOK.md sha256:c92212a500ce -->

1. Online booking switches on with it **Appointments**, **Customers**, **Services** and **Staff** (and,
   through Appointments, **Schedules**), and they cannot be switched off while it is on.
2. In **Services**, leave **Allow online booking** ticked on the services the customer can book (also from
   this app's Settings). An archived service, or one that cannot be booked in the diary, does not show.
3. In **Staff** and **Schedules**, the same the diary asks for: bookable professionals, their hours and the
   business's. The page offers only the times the diary would give the customer.
4. Open **Online booking → Settings**, switch on **Public page on** and press **Save**. While it is off,
   the page says that the business does not take online bookings. The address given to customers is
   `https://<business>.erplora.com/p/<business>/book`.
5. Every time is on the **business's clock**, in its time zone.

## Screens
<!-- from WORKBOOK.md sha256:088993aecfc3 -->

Online booking opens from the **Online booking** menu and has two tabs: **Bookings** and **Settings** (the
latter only for whoever can change them). What a person cannot do shows greyed out or does not appear, and
the app refuses it even if they try through the API or the assistant.

### Bookings
<!-- from WORKBOOK.md sha256:cb4c1939af82 -->
Here are the appointments your customers have booked from the page, most recent first: the number, the customer with
her phone, the service, the professional, the day, the time and the status. Search or filter to find one and, from
its row, confirm it, complete it, mark it as a no-show, cancel it or delete it. If you are an employee, you only see
the ones in your diary.

#### Detail
<!-- from WORKBOOK.md sha256:e8b3065b2858 -->
A table of 50 rows per page with a search box ("Search customer or phone…"; to whoever does not see
the customers' contact details, "Search customer, service…", which does not look at the phone or the email)
and filters by column behind the filter button of the bar: No., Customer, Service,
Professional, Date (one day) and Status. Columns: **Customer** (with her phone, written as in Customers, "+34 611 222 333", if whoever looks sees the
customers' contact details), **No.** (`APT-…`), **Service**, **Professional**, **Date**, **Time**, **Status** and **Booked** (when she asked for it).
Most recent first; sorted by column. It is the same table on a phone: the customer shows and, if they fit, the date
and the time; the rest shows when the row opens with its arrow. A row's actions name it by its number and its customer
("Confirm: APT-20300305-0001 · Lucía Pérez").

Per row: **Confirm**, **Complete**, **No-show**, **Cancel** and **Delete** (Delete only for whoever can
delete). The one that does not apply to the status shows greyed out; it is not hidden. **No-show** can be tapped
before the booking's time, and then it says why not yet (ONLINE_BOOKING-F04). **Cancel** asks for
confirmation with an optional reason; **Delete** asks for confirmation. Empty: "No online bookings yet."
(with filters: "No booking matches the search."). It refreshes by itself when an online appointment changes
in the diary. Confirm, Complete, No-show and Cancel say in a notice that leaves by itself whose appointment it is and
the state it is left in ("…'s appointment: …."), because on a phone the Status does not fit in the row.

### Settings
<!-- from WORKBOOK.md sha256:c76e1606f75b -->
Here you set up the booking page your customers open: whether it is on, its title, its welcome message, its colour
and which details it asks for, and the booking rules it shares with Appointments and WhatsApp (notice, slot interval,
whether bookings confirm themselves and whether the customer can cancel). Below, you choose which services are booked
online. Your customers open it at your business's address ending in /book, for example
aurora.erplora.com/p/aurora/book.

#### Detail
<!-- from WORKBOOK.md sha256:988cb52fea01 -->
Title "Booking page settings". Three blocks and a **Save** button:

- **Public page**: "Public page on", "Page title", "Welcome message", "Primary colour"
  (`#RRGGBB`), "Email required", "Upcoming bookings per mobile" (1 to 50), "Let the customer choose
  the professional", "Allow notes", "Confirmation message" and "Cancellation policy" (the text the customer
  reads).
- **Booking rules** (they are the rules of Appointments, shared with WhatsApp): "Minimum booking notice
  (minutes)", "Book at most this far ahead (days)" (0 = no limit), "Slot interval
  (minutes)", "Confirm the customer's bookings automatically", "Let the customer cancel her booking"
  and "Minimum notice to cancel (hours)".
- **Services booked online**: the services on offer, each with a switch carrying its name (on, it is booked
  online; it is saved when touched, in Services); the one that cannot be booked in the diary says so ("Not
  bookable in the diary").

On saving: "Settings saved."; a refusal shows under its field ("Could not save").

#### Booking page (the customer, no session)
<!-- from WORKBOOK.md sha256:e78bec7f9f2b -->
Page `/p/<business>/book` at the business's address: anyone opens it, without signing in or seeing anything of the
team's (no menu of theirs). At the top, the business's name, its logo (the business's, uploaded in Settings › Business, served
from the business's own address; without a logo, only the name) and its colour. Also "Book online" and "Choose your
services, a day and a free time, then leave your name and mobile."; below, the title and welcome message of the
Settings and the flow: services with their price (with how it is priced, as on the till: "From €65.00") and length,
professional or "No preference", day, free times, name, mobile, email, note and **Book**. Beside **Book**, the notice of who uses her details and the link to the privacy
policy. With the reCAPTCHA check switched on, Google's badge shows in the bottom right corner while **Book** is on
screen, with no text of ours. With nothing to book online, only that notice shows, without the invitation or the form. Once booked, the
appointment number, the confirmation message, **See my booking**, **Cancel the booking** and **Book another**. With
another business's address, or this one's at another's, there is no page. The confirmation gives a clickable link to
the full address of her booking, including the business's origin (`https://<business>.erplora.com/p/<business>/book/<link>`). Opening it shows the business's header—its name and its logo if it has one—and only her booking: number, services, day, time,
professional and status, and she can cancel it with confirmation if the policy still allows it, or change its time
among the free times of her same services and professional, also with confirmation and under the same policy as
cancelling; one already cancelled, completed, charged or past the cancellation notice does not offer those actions.
An unknown link gives a clear notice, with no details or form.

#### Booking preview (development only)
<!-- from WORKBOOK.md sha256:b9f5c004e1ab -->
Page `/online_booking/preview`, only on the development server: the same flow as the booking page
(service → professional → day and time → details → book → see and cancel with the link), with the same
operations, through the team's session. It is not part of the production version. As in the form windows, the
notice of a refusal goes as soon as something is changed and a field's reason as soon as that field is corrected;
both come back if the next try is refused too. A refusal that names no field goes with the first change. The
cancellation policy of Appointments applies the same when the team tries a booking's link here.

## States of each screen
<!-- from WORKBOOK.md sha256:0350a106b335 -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" in the table; "Loading settings…" in Settings; "Loading the page…" on the booking page; "Loading your booking…" on the personal link. |
| Empty | "No online bookings yet."; with filters, "No booking matches the search."; in Settings without services, "No services yet. Add them in Services."; on the booking page with nothing to book online, only "This business has nothing to book online right now.", without the form. |
| Error | The table's notice with "Retry"; the refusal of a row action, in its confirmation or in a notice that floats, without moving the table; a refusal in Settings, under its field, without losing what was typed; on the booking page, "The page could not be loaded" with the reason ("This business does not take online bookings right now."), and a booking's refusal above **Book** and under its field. On the personal link, the loading reason with "Retry" when it can be repeated, and a cancellation or time-change refusal inside its confirmation. |
| Reconnecting | What is drawn stays; a strip warns "Reconnecting…". |
| App inactive | "This app is not available in this business" (BASE-F26). |
| No permission | What they cannot do does not appear; if they get there another way, "You do not have permission". |

Dates and times show on the business's clock and in the format of the language of whoever looks.

## Flows
<!-- from WORKBOOK.md sha256:51e8ad97901a -->

| ID | Flow | Status |
|---|---|---|
| ONLINE_BOOKING-F01 | The customer books from the booking page | done |
| ONLINE_BOOKING-F02 | Confirm a booking | done |
| ONLINE_BOOKING-F03 | Complete a booking | done |
| ONLINE_BOOKING-F04 | Mark that she did not show up | done |
| ONLINE_BOOKING-F05 | Cancel a booking | done |
| ONLINE_BOOKING-F06 | Delete a booking | done |
| ONLINE_BOOKING-F07 | Set up the booking page | done |
| ONLINE_BOOKING-F08 | See and search the bookings | done |
| ONLINE_BOOKING-F09 | Follow the customer when two cards are merged | done (Appointments does it; the inbox reflects it) |
| ONLINE_BOOKING-F10 | The customer sees her booking with her link | done |
| ONLINE_BOOKING-F11 | The customer cancels her booking with her link | done |
| ONLINE_BOOKING-F12 | Erase a customer's data (GDPR) | done |
| ONLINE_BOOKING-F13 | Offer only times next to other appointments | not done — the setting and the customer's time filter are missing (hub#2868) |
| ONLINE_BOOKING-F14 | The customer changes the time of her booking with her link | not done — the link's public gate and the page's "Change the time" block are missing (hub#2867) |

### ONLINE_BOOKING-F01 The customer books from the booking page
<!-- from WORKBOOK.md sha256:2c5d8d70cbc9 -->
Status: done
Actor: customer (no session); owner or administrator, with the preview or with the assistant
Screen: Booking page (`/p/<business>/book`; in development, the preview too)
Steps:
1. She opens the business's page, with its link or with **Book** on the business's website: its name, its logo
   (the business's, from the business's own address; without a logo, only the name), title, welcome message and
   colour.
2. She picks one or several services (up to 5) among those **booked online**, with their price (in the
   business's currency, its country's: "20,00 zł" in Poland; grouped from four digits: "1.234,56 €"), with how
   it is priced as on the till ("From €65.00", "€65.00 / hour", "Variable · €65.00" or "Free"), and their duration
   if Services shows them ("Show prices", "Show duration"; without prices, no pricing either). The price is the one
   charged: with its VAT if the business sells with prices without VAT (Sales › Settings, "Prices include VAT" off).
   A "Free" service is booked at 0, and at 0 it reaches her check at the till. If not every professional charges the
   same, it shows "From" with the lowest price.
3. If the business allows it, she picks a professional among those who do all those services, or "No
   preference". With one chosen, each service they do shows the price and the duration it has with that person, which
   are the ones booked and charged.
4. She taps the day in the calendar, which opens whole in the middle of the screen, and it is chosen with nothing
   more to press: the **free times** the diary would give the customer show (business hours, the professional's
   shift and absences, blocks, other appointments and the buffer of their services after each one; never inside
   the minimum notice, beyond the maximum, in the past or on top of another appointment).
5. She writes her name, her **mobile** (required), her email (if the business asks for it) and, if allowed,
   a note.
6. She presses **Book**: the appointment goes into the diary with the origin "Online booking", **Confirmed**
   or **Pending** depending on "Confirm the customer's bookings automatically" (and always Pending if a
   service has "Requires confirmation" in Services), and the customer sees her appointment number (such as APT-20261016-0003),
   the confirmation message, her services with the price they are booked at, with its VAT as on the page, and her **personal link**.
In: the services booked online (Services), the professionals who do them (Services and Staff),
the free times and the booking rules (Appointments), the cards of Customers.
Out: the appointment (`appointment.appointment.created` and, if it is born confirmed, `appointment.appointment.confirmed`),
the customer's card **linked by her phone** or created if it does not exist (`customer.customer.created`, with
origin "web"), and the notice `online_booking.booking.created`. If the card has no email, the one she wrote
stays as the appointment's contact (the card is not touched). With "No preference", the appointment goes to
the first professional (by name order) who has that time free. Nothing the page answers tells the name
of the card of that mobile. Whoever books from inside (owner or administrator), with the preview or by
asking the assistant ("book her online, as the customer would…": its card is the confirmation), books with
the same rules as the customer: never with the front desk's exceptions.
If it fails: nothing is written. What is missing when **Book** is pressed (the service, the time, the name, the mobile or the email) is said in its place; the page switched off ("This business does not take online bookings right now."); a
service that is not booked online; picking a professional when the business does not allow it; the time is no longer
free or does not meet the rules (the reason from Appointments); the mobile that is not a valid number; the required
email missing; a note when the business does not take them; **anti-abuse limits**: more than 5 bookings in an hour
from the same device ("…Try again later, or call the business.") or more than 100 in an hour in the
business ("…Try again in a few minutes."), or more
upcoming online bookings with the same mobile than the Settings allow (3 out of the box: "This mobile already
has upcoming bookings…", without saying how many); the form's hidden field filled in, which only a robot fills
("We could not take this booking. Try again, or call the business.", without saying why); the invisible reCAPTCHA
check, which does not see a person ("We could not check that you are a person. Try again."; if Google does not answer,
the booking goes in anyway). Two customers who book the same time of the same
professional at once: one gets in and the other gets "That time is no longer free. Pick another one.". With that
notice in sight, the page reads the day's free times again: the taken one goes and what she had already written stays
(name, mobile, email and note). Tapping the same day again in the calendar reads them again too.
If the server's answer does not arrive (the phone's coverage comes and goes): "We couldn’t confirm whether your booking
was made. Booking again won’t book it twice.", with everything chosen and written still there; pressing **Book** again,
if the booking had already been made, shows that one, with its number and a link that opens it (the one in the lost
answer no longer works), with "No preference" or with her professional, and it counts once for the limits. If something
is changed first and it had already been made, no other one is made: "Your booking APT-… was already made, as it was
before your latest changes. Booking again makes another one; to change that one, call the business.".
If the business changed the price, the pricing or the length of a chosen service while she was booking, nothing is
booked: "The price or the length of a service changed while you were booking: the page shows it now. Check it and book
again.". The page reads the services and the free times again, with what she had already chosen and typed, and tapping
**Book** again books with what it shows now. What Services does not show ("Show prices", "Show duration" off) is not
compared.
Involved: APPOINTMENT-F02, APPOINTMENT-F18, APPOINTMENT-F19, CUSTOMER-F10, CUSTOMER-F11, SERVICE-F10, ONLINE_BOOKING-F13,
WEBSITE-F10

### ONLINE_BOOKING-F02 Confirm a booking
<!-- from WORKBOOK.md sha256:1f48f56ea138 -->
Status: done
Actor: manager, owner, administrator, assistant
Screen: Bookings
Steps:
1. On a **Pending** booking, press **Confirm** (or say "confirm Ana's booking for tomorrow").
2. The appointment becomes **Confirmed** in the diary, a notice says so and its history says "Confirmed".
In: a pending online booking (the page with automatic confirmation off, or a service that
requires confirmation).
Out: `appointment.appointment.confirmed`.
If it fails: "This appointment can no longer be confirmed: it is not pending any more."; if the name fits several
bookings, they are listed and the number is asked for.
Involved: APPOINTMENT-F03

### ONLINE_BOOKING-F03 Complete a booking
<!-- from WORKBOOK.md sha256:c8cc54d25c08 -->
Status: done
Actor: manager, owner, administrator, assistant
Screen: Bookings
Steps:
1. On a **Confirmed** or **In progress** booking, press **Complete**.
2. The appointment becomes **Completed** and a notice says so. It does not charge: charging is the diary's, in the POS.
In: a confirmed or in-progress online booking.
Out: `appointment.appointment.completed`.
If it fails: "This appointment cannot be completed in its current state."
Involved: APPOINTMENT-F08, APPOINTMENT-F17

### ONLINE_BOOKING-F04 Mark that she did not show up
<!-- from WORKBOOK.md sha256:989967fc3ad3 -->
Status: done
Actor: manager, owner, administrator, assistant
Screen: Bookings
Steps:
1. Once the booking's time has passed, on a **Pending** or **Confirmed** one, press **No-show**.
2. The appointment becomes **No-show**, a notice says so and the slot is free again.
In: a pending or confirmed online booking whose time has already passed.
Out: `appointment.appointment.marked_no_show`.
If it fails: before its time, "It is not the appointment's time yet…"; in another status, "This appointment cannot be
marked as a no-show in its current state."
Involved: APPOINTMENT-F09

### ONLINE_BOOKING-F05 Cancel a booking
<!-- from WORKBOOK.md sha256:9315b1fdc5d1 -->
Status: done
Actor: manager, owner, administrator, assistant
Screen: Bookings
Steps:
1. Press **Cancel** on a pending, confirmed or no-show booking.
2. "Cancel Lucía's booking (Tuesday 14, 10:00)?" with the optional reason; press **Cancel the booking**.
3. The appointment becomes **Cancelled** and a notice says so, the slot is free again and the history keeps who and the reason.
In: a pending, confirmed or no-show online booking, not charged.
Out: `appointment.appointment.cancelled`. Declining a pending booking is cancelling it (the market: the
"decline" of a request frees the slot all the same).
If it fails: "This appointment can no longer be cancelled in its current state."; inside the dialog.
Involved: APPOINTMENT-F05

### ONLINE_BOOKING-F06 Delete a booking
<!-- from WORKBOOK.md sha256:ef7ede15e076 -->
Status: done
Actor: owner, administrator, assistant
Screen: Bookings
Steps:
1. Press **Delete** and confirm "Delete booking APT-…? It is better to cancel it, which keeps its history."
   (or ask the assistant for it: its card is the confirmation).
2. The booking disappears from the inbox and from the diary (soft delete: the data is not lost).
In: an online booking that is not in progress, completed or charged.
Out: `appointment.appointment.deleted`.
If it fails: an appointment in progress, completed or charged is not deleted ("This appointment cannot be deleted…").
Involved: APPOINTMENT-F11

### ONLINE_BOOKING-F07 Set up the booking page
<!-- from WORKBOOK.md sha256:29743f73e7cf -->
Status: done
Actor: owner, administrator, assistant
Screen: Settings
Steps:
1. Change the fields of **Public page** and of **Booking rules** and press **Save**: "Settings
   saved.". Only what changes is saved, all together or nothing.
   What is changed while it is saving is not lost: it stays on screen, still to save.
2. The page's logo is the business's: the note "The page’s logo is your business’s." takes you with "Change the
   logo" to **Settings › Business**, where it is uploaded.
3. In **Services booked online**, touch a service's switch: it is saved at once in
   Services.
In: the saved settings (or the out-of-the-box ones: page off, email not required, 3 upcoming bookings per
mobile, choosing a professional and notes allowed) and the rules of Appointments.
Out: `online_booking.settings.updated` (if something of the page changes) and `appointment.settings.updated` (if
a rule changes); a service's switch, `service.service.updated`.
If it fails: a colour that is not a code such as #1A73E8, a number out of range or a text too long, under its field;
nothing is saved. As in the form windows, the notice goes as soon as something is
changed and a field's reason as soon as that field is corrected; both come back if the next try is refused
too. A refusal that names no field goes with the first change.
Involved: APPOINTMENT-F19, SERVICE-F02, BASE-F134, ONLINE_BOOKING-F13, WEBSITE-F10

### ONLINE_BOOKING-F08 See and search the bookings
<!-- from WORKBOOK.md sha256:eda797cf55ce -->
Status: done
Actor: employee (those of their diary), manager, owner, administrator, assistant
Screen: Bookings
Steps:
1. Open **Bookings**: the appointments with origin "Online booking", most recent first.
2. Search by number, name, phone, email, service or professional; filter by column from the filter button
   of the bar; sort. A long name breaks between words inside its column; the day of the appointment and when it was booked
   read whole, and if they do not fit the least important column goes first, read when the row opens. Whoever
   does not see the customers' contact details searches and filters without the phone or the email: they find
   nobody.
3. A specific booking is given by the assistant or the API by its number, or by the customer and the day (by her
   phone or her email, only to whoever sees the customers' contact details).
In: the appointments of Appointments with origin "Online booking" that the person can see.
Out: nothing is written. The row opens nothing by itself: what is done with a booking are its actions.
If it fails: "The bookings could not be loaded" with **Retry**.
Involved: APPOINTMENT-F27, BASE-F119

### ONLINE_BOOKING-F09 Follow the customer when two cards are merged
<!-- from WORKBOOK.md sha256:45034b9aa59d -->
Status: done (Appointments does it; the inbox reflects it)
Actor: system
Screen: none (it shows in Bookings)
Steps:
1. In **Customers**, two cards are merged.
2. Appointments moves the appointments of the absorbed card to the one kept (APPOINTMENT-F23); the inbox shows the booking with
   the card kept and the name the customer wrote when booking. This app does not keep the customer's
   card: nothing more to do, and her link keeps working.
In: the Customers notice with the card kept and the absorbed one, delivered by the worker's relay.
Out: nothing of its own (the Appointments notice, `appointment.appointment.reassigned`).
If it fails: Appointments is never left halfway and the relay retries on its own.
Involved: APPOINTMENT-F23, CUSTOMER-F13

### ONLINE_BOOKING-F10 The customer sees her booking with her link
<!-- from WORKBOOK.md sha256:ba4ede9f9650 -->
Status: done
Actor: customer (no session)
Screen: Booking page (her link's, `/p/<business>/book/<link>`, at the business's address; once booked, the page
itself; in development, the preview)
Steps:
1. She opens the link of her confirmation.
2. She sees whose business it is, with its name and its logo if it has one, as on the booking page; and the number,
   the status, the day and the time, the services with the price they were booked at, with its VAT (if the business shows prices), the
   professional, the cancellation policy and whether she can still cancel and until when. Never the card's name: whoever has the link does not find out whom a mobile belongs to.
3. Once booked, with **See my booking** on the page itself, the confirmation message only stays while the booking is
   as it was born: if the business has already confirmed it, it no longer says "The business will confirm it
   shortly." and its status is enough, **Confirmed**; if it is already cancelled, it says "This booking is cancelled.".
In: the link she got when booking; the cancellation rules of Appointments.
Out: nothing is written. The link stays valid, and keeps saying whose business it is, even if the business switches the
page off.
If it fails: a link that does not exist, revoked, of a deleted booking or of another business: "That booking does not
exist or its link is no longer valid.", with no business's name or logo. The link's address with another business's
name, or at another business's address, opens no page.
Involved: APPOINTMENT-F06

### ONLINE_BOOKING-F11 The customer cancels her booking with her link
<!-- from WORKBOOK.md sha256:62103f6f183c -->
Status: done
Actor: customer (no session)
Screen: Booking page (her link's, `/p/<business>/book/<link>`, at the business's address; once booked, the page
itself; in development, the preview)
Steps:
1. From her link she presses **Cancel the booking**, confirms the booking's number and time, and may write a reason.
2. She presses **Cancel the booking** again in the confirmation. The policy of Appointments applies: "Let the customer
   cancel her booking" and "Minimum notice to cancel". The appointment becomes **Cancelled**, the page says "This
   booking is cancelled.", no longer says it is confirmed or received, and does not offer the action again; its history
   records "requested by the customer".
In: the link of a pending or confirmed booking, not charged.
Out: `appointment.appointment.cancelled`.
If it fails: "Online cancellation is not available. Please contact the business."; "This appointment can only
be cancelled online 24 hours ahead…"; once its time has come, whatever the notice, "This appointment has already
started and cannot be cancelled online…"; one already cancelled or completed, the reason from Appointments.
Involved: APPOINTMENT-F06, APPOINTMENT-F19, ONLINE_BOOKING-F14

### ONLINE_BOOKING-F12 Erase a customer's data (GDPR)
<!-- from WORKBOOK.md sha256:e130a745b1b0 -->
Status: done
Actor: system
Screen: none (it shows in Bookings)
Steps:
1. In **Customers**, the personal data of a card is erased.
2. Appointments empties her appointments (APPOINTMENT-F24); this app **revokes her links** (they stop working) and forgets the
   trace of the device she booked with. Doing it again changes nothing more.
In: the Customers notice with the erased card, delivered by the worker's relay.
Out: nothing of its own: the booking stays nameless in the inbox and its link no longer opens anything.
If it fails: the relay retries the reaction on its own; it is never left halfway.
Involved: APPOINTMENT-F24, CUSTOMER-F16

### ONLINE_BOOKING-F13 Offer only times next to other appointments
<!-- from WORKBOOK.md sha256:2234fb29777b -->
Status: not done — the booking-rules setting and the customer's time filter are missing (hub#2868)
Actor: owner, administrator, assistant (they turn it on); customer (she notices it on the page and by WhatsApp)
Screen: Settings, Booking page
Steps:
1. The switch "Offer only times next to other appointments" is off out of the box and is saved with **Save**, like
   the other booking rules: from **Settings › Booking rules** of Online booking (ONLINE_BOOKING-F07) and from
   **Settings** of Appointments (APPOINTMENT-F19), which is where the rule lives, shared with WhatsApp. Its help
   warns that it may reduce the free times customers see, and that times only come every "Slot interval": if an
   appointment ends off that grid, no time next to it is left after it, and a smaller interval (for example, 5
   minutes) fits better.
2. Turned on, on a day with the professional's appointments or blocks, the customer only sees the times next to
   them: those that start exactly when an appointment ends (with its buffer) or a block ends, or at the start of a
   span the professional works; and those that end exactly before an appointment (leaving the new one's buffer) or
   a block, or at the end of a span. The loose times between two appointments, which leave a gap that cannot be
   sold, are not offered. The filter only keeps the candidate times of the "Slot interval"; it does not add times
   off that grid: if an appointment ends at a time that is not a candidate (with 15 minutes, an appointment from
   10:00 to 10:45 with a 5-minute buffer leaves 10:50 free, which does not show), no time next to it is offered after
   it. With "No preference", the time is offered if it would be offered to some professional when choosing them (by
   the rules of this step and step 3), and the booking goes to the first of those in name order; not to the first who
   has it free, as ONLINE_BOOKING-F01 does with the switch off, because it would land on whoever has it as a loose
   time and leave the gap the setting is meant to avoid. The same by WhatsApp.
3. On a day with no appointments or blocks of the professional, all the free times are offered, as with the switch off.
4. It applies to the booking page and to the WhatsApp automation (APPOINTMENT-F18); the front desk's agenda keeps
   seeing all the times (APPOINTMENT-F02).
In: the free times, the appointments, the blocks and the buffers of Appointments (APPOINTMENT-F02) and the setting.
Out: nothing of its own: the setting travels in the save of ONLINE_BOOKING-F07 and of APPOINTMENT-F19 (`appointment.settings.updated`).
If it fails: if no time fits next to anything, the page shows the no-times state it already has; the front desk does
not change. A refusal when saving the setting, under its field, as in ONLINE_BOOKING-F07 and APPOINTMENT-F19.
Involved: ONLINE_BOOKING-F01, ONLINE_BOOKING-F07, APPOINTMENT-F02, APPOINTMENT-F18, APPOINTMENT-F19

### ONLINE_BOOKING-F14 The customer changes the time of her booking with her link
<!-- from WORKBOOK.md sha256:8ff7b948c7f9 -->
Status: not done — the link's public gate and the page's "Change the time" block are missing (hub#2867); the move with its rules already exists (APPOINTMENT-F06)
Actor: customer (no session)
Screen: Booking page (her link's, `/p/<business>/book/<link>`, at the business's address; once booked, the page
itself; in development, the preview)
Steps:
1. From her link she presses **Change the time** and picks a day and a free time of her same services and
   professional, as when booking; the page shows whether she can still change the time and until when, the same
   notice as for cancelling.
2. She confirms the change with the number and the new day and time. The same policy as for cancelling applies
   (ONLINE_BOOKING-F11): "Let the customer cancel her booking" and "Minimum notice to cancel"; the new time also
   follows the move rules of Appointments (APPOINTMENT-F06), the same as a booking made by the customer. The
   appointment keeps its number, its services and its status, and its history records "requested by the customer".
In: the link of a pending or confirmed booking, not charged, that can still be cancelled (ONLINE_BOOKING-F11).
Out: `appointment.appointment.rescheduled`.
If it fails: one already cancelled, completed, charged or past the cancellation notice does not offer the action;
if the notice passes while the page is open, or Appointments refuses the new time, the refusal shows inside its
confirmation; a link that does not exist, the notice of F10.
Involved: ONLINE_BOOKING-F11, APPOINTMENT-F06, APPOINTMENT-F19

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:648a06142e0f -->

Everything can be asked for through the screens, the assistant (by voice or by text, with the session of the person speaking) and the
API, with the same rules and permissions. A booking is named by its id, its number (`APT-…`) or **the way a
person says it**: the customer (name, phone or email; the phone and the email, only by whoever sees the
customers' contact details) and the day ("Ana's for tomorrow"); with no day, her next
online booking. If it fits several, they are listed and the number is asked for. By voice, the page's ones are
asked for as "Olga's internet booking" or "what I have in the inbox". Said in words, the assistant's card shows the
booking it finds, as the diary names it ("Lucía Pérez · Tuesday, March 5, 2030 · 10:00 · Ana López"), never the words
said; if what was said fits several or none, no card comes up and the assistant asks which one. The "yes" holds only for
the booking the card showed: if before confirming the words come to name another, none is touched and the new card
comes up.

### What it offers: queries
<!-- from WORKBOOK.md sha256:d4d9b5e4544d -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The online bookings, with search, filters and sorting, in pages (up to 100) | view bookings | F08 | `online_booking.booking.list` |
| One booking (the customer's phone and email, only to whoever sees the customers' contact details) | view bookings | F08 | `online_booking.booking.get` |
| The booking that is confirmed, completed, marked as a no-show, cancelled or deleted, said by its number or by the customer and the day: what the assistant's card reads to name it and what it checks before showing it (not an assistant tool) | confirm, change or delete bookings | F02–F06 | `online_booking.booking.find` |
| The page's settings and the booking rules | view bookings | F07 | `online_booking.settings.get` |
| Page, services, free times and booking by link (public) | `online_booking.public` | F01, F10 | `online_booking.public.page`, `.services`, `.slots`, `.booking` |

### What it offers: actions
<!-- from WORKBOOK.md sha256:4dea720d5440 -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Confirms | confirm bookings (+ change appointments) | F02 | `online_booking.booking.confirm` |
| Completes | change bookings (+ change appointments) | F03 | `online_booking.booking.complete` |
| Marks as no-show | change bookings (+ change appointments) | F04 | `online_booking.booking.no_show` |
| Cancels, with a reason | change bookings (+ change appointments) | F05 | `online_booking.booking.cancel` |
| Deletes | delete bookings (+ delete appointments) | F06 | `online_booking.booking.delete` |
| Saves the settings (and the rules of Appointments) | settings (+ Appointments settings for the rules) | F07 | `online_booking.settings.update` |
| Books and cancels from the page (public) | `online_booking.public` | F01, F11 | `online_booking.public.book`, `.cancel` |

No-show, cancel and delete are **high risk** for the assistant: its card asks for confirmation before doing
it, without asking first in the chat (BASE-F97). The actions of
the inbox are done by Appointments with the permission of whoever acts: it takes this app's **and** Appointments'.

### What it announces
<!-- from WORKBOOK.md sha256:374385a29496 -->

| Notice | When | What it carries |
|---|---|---|
| `online_booking.booking.created` | A customer books from the page | The appointment (`appointment_id`), its number, the customer and the time; never notes |
| `online_booking.settings.updated` | Saving the settings with some change of the page | Nothing |

The rest of the facts (confirmed, cancelled, completed, no-show, deleted) are the notices of Appointments.

### What it reacts to
<!-- from WORKBOOK.md sha256:9993e16d68e5 -->

| Notice of another app | What it does | Flows |
|---|---|---|
| `customer.customer.erased` (Customers) | Revokes the links of that card's bookings and forgets the device's fingerprint | F12 |

### Who can do what
<!-- from WORKBOOK.md sha256:f8455f28d2a8 -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| View bookings (those of their diary, if they only see their own in Appointments) | yes | yes | yes | yes | `online_booking.view_booking` |
| Change bookings (complete, no-show, cancel) | yes | yes | yes | no | `online_booking.change_booking` |
| Confirm bookings | yes | yes | yes | no | `online_booking.confirm_booking` |
| Delete bookings | yes | yes | no | no | `online_booking.delete_booking` |
| Set up the page | yes | yes | no | no | `online_booking.manage_settings` |
| Try the public page (preview) | yes | yes | no | no | `online_booking.public` |
| See the customer's phone and email (data permission of the platform, BASE-F119) | yes | yes | yes | yes | `base.view_customer_contact` |

The booking page asks for no session: whoever opens it holds `online_booking.public` and nothing else, also someone of
the team with their session open.
