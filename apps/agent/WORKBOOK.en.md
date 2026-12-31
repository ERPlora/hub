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
<!-- from WORKBOOK.md sha256:20547140c7fe -->

1. You need a plan that includes the agent: the paid ones bring it with a number of replies a month; the free one does
   not.
2. Have the app it is going to work in turned on.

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
<!-- from WORKBOOK.md sha256:4bf41189272a -->
Status: done
Actor: owner, administrator
Screen: none (it is done through the API)
Steps:
1. Look at the apps it can work in: each one says what the agent does in it and whether it is turned on.
2. Assign it to one that is turned on: from then on it works there.
In: the apps turned on in the business that give the agent work.
Out: the agent is assigned to that app. Repeating it changes nothing.
If it fails: an app that is off says that it is turned off in this business; an app that gives it no work, "The agent has
no work in this app.".
Involved: AGENT-F02, AGENT-F03

### AGENT-F02 Remove the agent from an app
<!-- from WORKBOOK.md sha256:32fcb3feb638 -->
Status: done
Actor: owner, administrator
Screen: none (it is done through the API)
Steps:
1. Look at which apps it works in.
2. Remove it from one, also if that app is off: from then on it does nothing there.
In: the app it is removed from.
Out: the agent is no longer assigned. What it already did is kept. Repeating it changes nothing.
If it fails: an app that gives it no work says "The agent has no work in this app.".
Involved: AGENT-F01, AGENT-F03

### AGENT-F03 Know where it works and how many replies the plan includes
<!-- from WORKBOOK.md sha256:f96cf3e6c905 -->
Status: done
Actor: owner, administrator
Screen: none (it is read through the API)
Steps:
1. Look at the apps it can work in and the ones it is assigned to.
2. Look at whether the plan includes the agent and how many replies it brings a month. If it does not include it, it says
   whether it is because of the plan or because the business is a demo.
In: the apps of the business and its plan, as erplora.com sends it.
Out: nothing changes.
If it fails: whoever is neither the owner nor an administrator does not see it.
Involved: AGENT-F01, AGENT-F02

### AGENT-F04 Know what it never does and why
<!-- from WORKBOOK.md sha256:814192c7521d -->
Status: done
Actor: owner, administrator
Screen: none (it is read through the API)
Steps:
1. Open the list of what the agent never does, in four groups: money, invoices and the tax agency, keys and permissions,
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
<!-- from WORKBOOK.md sha256:750318355418 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The apps it can work in, what it does in each, whether it is turned on and whether the agent is assigned | view | F01, F02, F03 | `agent.assignment.list` |
| What it never does, in groups, with its reason and the operations it covers | view | F04 | `agent.prohibition.list` |
| Whether the business has the agent, how many replies a month its plan includes and, if it has none, why | view | F03 | `agent.plan.get` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:022122a23461 -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Assigns the agent to an app that is turned on and gives it work | assign | F01 | `agent.assignment.assign` |
| Removes the agent from an app | assign | F02 | `agent.assignment.remove` |

### What it notifies
<!-- from WORKBOOK.md sha256:72b803cdac8c -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| Agent assigned | Assigning it to an app it was not in | The app (`app`) | `agent.assignment.assigned` |
| Agent removed | Removing it from an app it was in | The app (`app`) | `agent.assignment.removed` |

### Who can do what
<!-- from WORKBOOK.md sha256:d77e04d6f078 -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| See where the agent works and what it never does | yes | yes | no | no | `agent.view` |
| Assign the agent to an app or remove it | yes | yes | no | no | `agent.manage` |
