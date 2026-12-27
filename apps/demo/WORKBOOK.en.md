## What it is for and who it is for
<!-- from WORKBOOK.md sha256:15a0b0a37e89 -->

Demo keeps **items** with a name, a status ("Open" or "Done") and a note, and each item carries a
list of **lines** (text and quantity). It solves no business problem: it is there to check, on the
tablet, that the platform works end to end.

- Whatever is created, changed or deleted on one tablet shows up on the others **in under a second**,
  without reloading.
- "Add line" shows **instantly**, before the server answers; if the server rejects it, the line
  disappears on its own and the reason is shown.
- A person without permission does not see what they cannot do, and the app rejects it even if they
  try through the API.

Who uses it:

- The **owner**, the **administrator** and the **manager** view, create, change and delete items and
  add lines, and see the figures.
- The **employee** only sees the list and the item page.

## Reference adopted
<!-- from WORKBOOK.md sha256:704586ae33bd -->

It is the list-and-detail pattern of any back office on the market (Odoo, Shopify, Square Dashboard):
a paginated list with a search box and a status filter, a detail page with its lines, a form with
the error next to each field, and deletion with confirmation. The line that appears instantly and is
undone if the server rejects it is the "optimistic update" of Linear, Trello or Google Docs. Safely
repeating a request with an identifier set by the client is Stripe's idempotency key. An item page
that is deleted elsewhere, or that the person can no longer see, stops showing it and says why, like
Odoo's "record that no longer exists".

## Before you start
<!-- from WORKBOOK.md sha256:eeb06eba0fbe -->

- You need to sign in with an account that has a role in that business. Demo has no sign-in of its
  own: without a session, it takes you to the ERPlora sign-in, which comes back to the business with
  your role.
- The business is the **first part of the address** (business `a` and business `b`), and each business
  has its own data: the items of `a` do not show in `b`, and saving in `a` only refreshes the screens
  open in `a`.

## Screens
<!-- from WORKBOOK.md sha256:e8b2d9d62529 -->

Demo opens from **"My apps"**, at the top right, and has two screens and two forms.

### Demo
<!-- from WORKBOOK.md sha256:b7f5792fc4bc -->
The tab opens the "Items" list: a table with Name, Status ("Open" / "Done"), Lines (how many it has) and
Updated. A "Search…" box by name (not case-sensitive); the funnel opens "Filters", with the status one
("All", "Open", "Done"); 50 per page (it can be changed), from the most recently changed to the oldest; the
four columns sort the whole list when their header is tapped. On a phone it is the same table, with Name, Status and Lines (Updated shows when the row is opened with its
arrow), and the next ones arrive at the end of the list, down to the last one, never turning into pages. A **"New
item"** button only for those who can manage. Tapping a row
opens the item page. Above it, the figures "Open", "Done" and "Lines", only for those who can manage.

![The list of items on a desktop, with the figures, the search box, the filters funnel and "New item"](docs/img/items-list.png)

### Item page
<!-- from WORKBOOK.md sha256:bcd31bbeadfb -->
Name, status, note and the list of lines (text and quantity, in the order they were added).
The page has its own address (`/demo/items/<id>`), which comes back on a reload and opens from its link, also in
another tab; **Copy link** (the icon alone), for anyone who sees the item, copies it and says "Link copied".
Actions for those who can manage: "Edit", "Mark done" (or "Reopen"), "Delete", "Save note" and "Add line"; on a
phone, "Copy link" and the first three open from "More actions" (⋮), at the top right, so that the name is read
whole. If
someone else changes the note while you are writing it, your note **is not overwritten** and "Updated
elsewhere" is shown, with "Reload" to take the other person's. If the item is deleted elsewhere, or
the person can no longer see it, the page stops showing it and says why.

### New item and Edit item (forms)
<!-- from WORKBOOK.md sha256:9116b77e86b4 -->
Fields Name (required, up to 120 characters), Status and Note. "Save". A value that is not valid is
shown under its field and nothing is saved. Those who cannot manage see "You do not have permission"
instead of the form.

## States of each screen
<!-- from WORKBOOK.md sha256:992ffec56331 -->

| State | What the person sees |
|---|---|
| Loading | "Loading…" on the list and a spinner on the item page while the first result arrives. |
| Empty | "No items yet" (or "No results" if there is a search or a filter), with "New item" if they can create; an item page without lines, "No lines yet". |
| Error | "The items could not be loaded" with "Retry"; on the item page, "The item could not be loaded" with the reason. |
| Reconnecting | What is on screen stays; a banner says "Reconnecting…" until the connection is back. |
| App inactive | "This app is not available in this business" (BASE-F26). It does not retry on its own: it comes back when the app is activated. |
| No permission | What they cannot do does not appear; if they get there another way, "You do not have permission". |

## Flows
<!-- from WORKBOOK.md sha256:e2d8df2aae11 -->

| ID | Flow | Status |
|---|---|---|
| DEMO-F01 | Create an item | done |
| DEMO-F02 | Edit an item | done |
| DEMO-F03 | Delete an item | done |
| DEMO-F04 | Add a line instantly (optimistic and idempotent) | done |
| DEMO-F05 | See the change on another tablet in under a second | done |
| DEMO-F06 | Try it without permission | done |

### DEMO-F01 Create an item
<!-- from WORKBOOK.md sha256:6605e33fa195 -->
Status: done
Actor: administrator, manager
Screen: Demo
Steps:
1. In **Items**, tap "New item": the "New item" form opens.
2. Type the Name; Status ("Open" to begin with) and Note are optional.
3. Tap "Save". You are back on the list and the item comes first, with "no lines".
4. Leaving "New item" with something typed first asks "Discard changes?": "Keep editing" keeps it and "Discard
   changes" leaves without it, and "New item", opened again, is blank.
In: nothing from other apps.
Out: the item, in a single step; Demo announces a new item (`demo.item.created`) and the list and
the figures refresh.
If it fails: an empty Name (or only spaces) or one longer than 120 characters is shown under the
field and nothing is saved.
Involved: none

### DEMO-F02 Edit an item
<!-- from WORKBOOK.md sha256:25d75343898e -->
Status: done
Actor: administrator, manager
Screen: Item page
Steps:
1. On the item page, tap "Edit": "Edit item" opens with the saved data.
2. Change what you need and tap "Save". Only what you touched changes; the rest stays as it was.
3. You are back on the item page with the new data, and the item moves to the top of the list.
4. Without opening the form, on the same page: "Mark done" (or "Reopen") changes the status and
   "Marked as done." (or "Reopened.") comes, and "Save note" saves the note written.
5. Leaving "Edit item" with a change not saved first asks "Discard changes?": "Keep editing" keeps it and "Discard
   changes" leaves without it, and the item, opened again to edit it, shows as saved. A change already being saved is
   not discarded.
In: the item as it is saved.
Out: the changed item; Demo announces the change (`demo.item.updated`). Saving without changing
anything notifies nobody.
If it fails: the same rejections per field as when creating. If the item no longer exists (someone
else deleted it): "This item no longer exists."
Involved: none

### DEMO-F03 Delete an item
<!-- from WORKBOOK.md sha256:c94047bf1122 -->
Status: done
Actor: administrator, manager
Screen: Item page
Steps:
1. On the item page, tap "Delete": "Delete this item and its lines?" is shown.
2. Tap "Delete" to confirm ("Cancel" deletes nothing). You are back on the list as you left it, with
   its search, and the item is no longer there, nor its lines, without your item page ever saying that it no
   longer exists.
In: the chosen item.
Out: the item and its lines, deleted; Demo announces it (`demo.item.deleted`). The other tablets that
have its page open see "This item no longer exists.", without the item or its buttons.
If it fails: "This item no longer exists." if someone else deleted it first.
Involved: none

### DEMO-F04 Add a line instantly (optimistic and idempotent)
<!-- from WORKBOOK.md sha256:cfe594159209 -->
Status: done
Actor: administrator, manager
Screen: Item page
Steps:
1. On the page of an open item, type the text and the quantity and tap "Add line".
2. The line appears **right away**, at the end, before the server answers.
3. When it answers, the provisional line is swapped for the saved one without anyone noticing.
In: the item, its status and its lines.
Out: the line, at the end (the position after the last one), and the item as just changed; Demo
announces it (`demo.item.line_added`). Repeating is safe: each line carries an identifier set by the
tablet, and if the same line arrives twice (a retry because of poor coverage), the second one returns
the item page as it is, **without duplicating the line or notifying again**; with the same
identifier, the first line saved wins, and a retry of a line that already went in is accepted even if
the item was closed afterwards.
If it fails: if the item is "Done", the provisional line **is undone** and "This item is closed: open
it to add lines." is shown. Without text, "Add line" cannot be tapped, and the text does not go past
200 characters; a quantity that is not greater than zero (up to 3 decimals) is shown under its field.
If the item no longer exists: "This item no longer exists."
Involved: none

### DEMO-F05 See the change on another tablet in under a second
<!-- from WORKBOOK.md sha256:31b97546bd3d -->
Status: done
Actor: anyone with permission to view
Screen: Demo, Item page
Steps:
1. Open the list (or the same item page) on two tablets of the same business.
2. On one, create, change, delete or add a line.
3. The other shows it in under a second, without reloading.
In: the notices of Demo of that business.
Out: the list, the item page and the figures up to date. Each screen receives the whole result,
never the bare notice.
If it fails: without a connection, what is on screen stays with "Reconnecting…"; when it comes back,
the whole results arrive. What is done in `a` does not notify the screens of `b` (nor the other way
round).
Involved: none

### DEMO-F06 Try it without permission
<!-- from WORKBOOK.md sha256:bba3659679c8 -->
Status: done
Actor: employee
Screen: Demo, Item page
Steps:
1. An employee opens **Demo**: they see the list and the item page, without "New item", "Edit",
   "Mark done", "Delete", "Save note", "Add line" or figures; the note is read-only.
2. If they open the create or edit form by hand, they see "You do not have permission"; if they try
   through the API or the assistant, it is rejected.
3. A line, though, they can add with a manager's approval (through the assistant or the API): instead
   of the rejection, "An approval is needed" shows with what is approved and its figures, "Add a line:
   {qty} × {text}" (the quantity and the text of that very line), and with the manager's PIN or badge
   the line is added once.
In: their role in that business.
Out: nothing changes, except the line a manager approves (it stays in **Employees › Approvals**).
If it fails: "You do not have permission". Without a session, it takes them to the sign-in. If their
permission is removed with the screen open, at the next refresh the item page stops showing the item
and says "You do not have permission".
Involved: none

## Services: what goes in and what comes out
<!-- from WORKBOOK.md sha256:cdb919d608d8 -->

Everything can be requested through the screens, the assistant and the API, with the same
rules and the same permissions. Before changing or deleting an item or adding a line to it, the assistant asks for
confirmation with its card (BASE-F97), which names the item as the screens name it, never by its id: by its name
("Item: Mesa 4"), and the status by its word ("Open", "Done"). What the person asking cannot see is left out.
The assistant reaches each of them by what the person says ("¿cuántos elementos abiertos hay en Demo?", "borra Ensayo
2") and, when they name an item as "the item …", it also offers the list it finds it by its name with.
The detail and the actions on an item (changing it, deleting it, adding a line to it) take it by its id or by its
name, as the person says it: the same name, ignoring case, before one that contains it ("borra otoño" finds "Ensayo de
otoño" when it is the only one that has it), and the card shows the item that will be touched, by its whole name. When
what was said fits several items, no card comes up: the assistant hears "There are several items called "Ensayo":
Ensayo 1, Ensayo 2. Say which one." and asks which; when it fits none, "No item is called "Ensayo"". The yes holds only
for the item the card showed (BASE-F97): if before confirming someone creates one that fits what was said better
("Mesa" when the card said "Mesa 4") or the item is renamed, nothing is touched and the new card shows; if it was
deleted, the assistant says so. If the item comes by its id beside another one's name, the card neither reads nor
shows that name, which the action does not use: it says only the item of the id (hub#1272).

### What it offers: queries (they read and change nothing; all of them can be followed live)
<!-- from WORKBOOK.md sha256:e68829e79bf7 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The items, with search by name, a status filter, sorting and pages (up to 100 per page) | view | F01–F06 | `demo.item.list` |
| An item's page with its lines | view | F02–F06 | `demo.item.detail` |
| The figures: total, open, done and lines | manage | F05 | `demo.item.stats` |
| How many items are still open (the bell's counter) | view | F05 | `demo.item.open_count` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:91a4b9caba25 -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Creates an item | manage | F01 | `demo.item.create` |
| Changes an item (only what is sent) | manage | F02 | `demo.item.update` |
| Deletes an item and its lines | manage | F03 | `demo.item.delete` |
| Adds a line; repeating with the same identifier does not duplicate it | manage | F04, F06 | `demo.item.add_line` |

### What it announces
<!-- from WORKBOOK.md sha256:73c68c5f7051 -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| New item | Create | Which one (`id`) | `demo.item.created` |
| Item changed | Edit with some change | Which one (`id`) | `demo.item.updated` |
| Item deleted | Delete | Which one (`id`) | `demo.item.deleted` |
| Line added | Add a new line (not on a repeat) | The item (`id`) and the line (`line_id`) | `demo.item.line_added` |

What each notice refreshes: the list and the figures, with all four; the item page, with "changed",
"deleted" and "line added".

### What it reacts to and what it needs from other apps
<!-- from WORKBOOK.md sha256:e01e7dd73045 -->
Nothing: Demo depends on no app.

### Who can do what
<!-- from WORKBOOK.md sha256:37c1bbad638a -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| View items | yes | yes | yes | yes | `demo.view` |
| Manage items and see the figures | yes | yes | yes | no | `demo.manage` |

The owner and the administrator always have every permission of every app; the manager and the
employee, those each app declares. The platform roles (the ERPlora team) have no role in any
business.
