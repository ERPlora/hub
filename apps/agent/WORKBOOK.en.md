## What it is for and who it is for
<!-- from WORKBOOK.md sha256:624b5bbb4c37 -->

The agent works for the business when nobody is there: it answers customers on WhatsApp, books their appointments and
tables and does the steps of the automations that need to think. The owner decides which apps it works in, and what it
does is recorded in its name.

### In detail
<!-- from WORKBOOK.md sha256:968747c786c1 -->

- **It is not the assistant.** The assistant helps the person who has the app open; the agent works alone. Each has its
  own quota in the plan and neither spends the other's.
- **There is one agent per business.** It is assigned to an app or removed from it, and nothing else: where it is
  assigned it can do everything but what the platform forbids it.
- **It works in the apps that give it work**, today WhatsApp inbox and Automations. It books appointments and tables from
  them: there is no need to assign it to Appointments or Reservations.
- **There are things it never does**: charge, refund, void sales or invoices, issue invoices, send anything to the tax
  agency, touch keys or permissions, see health data or take a copy of the business. The list is the same for every
  business and says the reason of each one.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:bffceea2f64d -->

- The **owner** and the **administrator** see where the agent works, assign it to an app and remove it.
- The **manager** and the **employee** do not decide it.

## Before you start
<!-- from WORKBOOK.md sha256:c9928732e9fc -->

1. You need a plan that includes the agent: the paid ones bring it with a number of replies a month; the free one does
   not.
2. Have the Agent and the app it is going to work in turned on in Apps.

## Screens
<!-- from WORKBOOK.md sha256:7c7582f8acc8 -->

### Agent
<!-- from WORKBOOK.md sha256:1e159c47932a -->
Here you say which apps the agent works in, see how many replies a month your plan includes and read what it never does.

#### Detail
<!-- from WORKBOOK.md sha256:4eb31f714a3e -->
From "Agent" in the side menu, under "Employees", or from its icon in "My apps". Three parts:

- **Where it works**: a row for each app that gives it work, with its icon, its name, what it does there and a switch,
  saved as you touch it. An app the business does not have turned on says "App not turned on" and its switch cannot be
  touched.
- **Replies a month**: the ones the plan includes. It does not say how many were used. ERPlora's own business has no plan
  and does not see it.
- **What it never does**: four groups with a padlock on each thing and its reason. It is to read: there is nothing to
  touch.

Without the agent in the plan, in place of the three parts: "Your plan does not include the agent", what it does and, for
the owner in the browser, **See plans**, which opens the plans on erplora.com. In a demo: "Demos do not have the agent",
without plans.

## States of each screen
<!-- from WORKBOOK.md sha256:78f4359b472d -->

| Part | Loading | Empty | Error | No permission / app off |
|---|---|---|---|---|
| Agent | "Loading the agent…" | — | — | "No access" (BASE-F118) / "This app is not available in this business" (BASE-F26) |
| Where it works | the shape of the rows | "No app gives the agent work yet." | "The apps could not be loaded." with **Retry**; if a change is not saved, "The change could not be saved." with its reason, and the switch goes back to how it was | whoever may see it and not assign it sees the switches without being able to touch them |
| Replies a month | the screen's | it is not shown | the card's notice, with **Retry** | — |
| What it never does | the shape of the list | "Nothing is on this list." | "This list could not be loaded." with **Retry** | — |

Without a connection, "Reconnecting…" at the top, and what is already there stays.

## Flows
<!-- from WORKBOOK.md sha256:f0bb487ed60b -->

| ID | Flow | Status |
|---|---|---|
| AGENT-F01 | Assign the agent to an app | done |
| AGENT-F02 | Remove the agent from an app | done |
| AGENT-F03 | Know where it works and how many replies the plan includes | done |
| AGENT-F04 | Know what it never does and why | done |
| AGENT-F05 | Act in the name of an app | partial |

### AGENT-F01 Assign the agent to an app
<!-- from WORKBOOK.md sha256:270b251abe01 -->
Status: done
Actor: owner, administrator
Screen: Agent · Where it works
Steps:
1. Open "Agent" in the side menu.
2. Look at the apps it can work in: each one says what the agent does in it and whether it is turned on.
3. Turn on the switch of one that is turned on: from then on it works there.
In: the apps turned on in the business that give the agent work.
Out: the agent is assigned to that app. Repeating it changes nothing.
If it fails: an app that is off says that it is turned off in this business; an app that gives it no work, "The agent has
no work in this app.".
Involved: AGENT-F02, AGENT-F03

### AGENT-F02 Remove the agent from an app
<!-- from WORKBOOK.md sha256:e2093ac119de -->
Status: done
Actor: owner, administrator
Screen: Agent · Where it works
Steps:
1. Open "Agent" in the side menu and look at which apps it works in.
2. Turn off the switch of one: from then on it does nothing there. In an app that is off it does not work either: its
   switch cannot be touched until the app is turned on, and through the API it can still be removed.
In: the app it is removed from.
Out: the agent is no longer assigned. What it already did is kept. Repeating it changes nothing.
If it fails: an app that gives it no work says "The agent has no work in this app.".
Involved: AGENT-F01, AGENT-F03

### AGENT-F03 Know where it works and how many replies the plan includes
<!-- from WORKBOOK.md sha256:4ccebf28dc6e -->
Status: done
Actor: owner, administrator
Screen: Agent
Steps:
1. Open "Agent" in the side menu and look at the apps it can work in and the ones it is assigned to.
2. Look at whether the plan includes the agent and how many replies it brings a month. If it does not include it, it says
   whether it is because of the plan or because the business is a demo.
In: the apps of the business and its plan, as erplora.com sends it.
Out: nothing changes.
If it fails: whoever is neither the owner nor an administrator does not see it.
Involved: AGENT-F01, AGENT-F02

### AGENT-F04 Know what it never does and why
<!-- from WORKBOOK.md sha256:c5ac114cdb19 -->
Status: done
Actor: owner, administrator
Screen: Agent · What it never does
Steps:
1. Open "Agent" in the side menu and go down to what it never does, in four groups: money, invoices and the tax agency, keys and permissions,
   and protected data.
2. Read the reason of each one.
In: the platform's list, the same for every business.
Out: nothing changes: the business cannot remove or add anything.
If it fails: whoever is neither the owner nor an administrator does not see it.
Involved: AGENT-F05

### AGENT-F05 Act in the name of an app
<!-- from WORKBOOK.md sha256:bfa15252e70e -->
Status: partial — the server already checks what it may do and records it in its name; what decides what to do with each
message is missing
Actor: system
Screen: none (it is seen in the history of what changes)
Steps:
1. An app it is assigned to gives it work.
2. The agent does what a person would do on the screen, with the same checks.
3. What it does is recorded as "ERPlora Agent".
In: the app that gives it work and what it has to do.
Out: the change made, with the agent's name.
If it fails: it refuses, with its reason, if the plan does not include the agent, if it is not assigned to that app, if
the app is off or if it is something it never does.
Involved: AGENT-F01, AGENT-F04

## Services: what comes in and what goes out
<!-- from WORKBOOK.md sha256:5862baf14624 -->

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:b38016eac1c1 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The apps it can work in, what it does in each, whether it is turned on and whether the agent is assigned | view | F01, F02, F03 | `agent.assignment.list` |
| What it never does, in groups and with its reason | view | F04 | `agent.prohibition.list` |
| Whether the business has the agent, how many replies a month its plan includes and, if it has none, why | view | F03 | `agent.plan.get` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:8ddef21bf403 -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Assigns the agent to an app that is turned on and gives it work | assign | F01 | `agent.assignment.assign` |
| Removes the agent from an app | assign | F02 | `agent.assignment.unassign` |

### What it notifies
<!-- from WORKBOOK.md sha256:5bded05f3d18 -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| Agent assigned | Assigning it to an app it was not in | The app (`app`) | `agent.assignment.assigned` |
| Agent removed | Removing it from an app it was in | The app (`app`) | `agent.assignment.unassigned` |

### Who can do what
<!-- from WORKBOOK.md sha256:d77e04d6f078 -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| See where the agent works and what it never does | yes | yes | no | no | `agent.view` |
| Assign the agent to an app or remove it | yes | yes | no | no | `agent.manage` |
