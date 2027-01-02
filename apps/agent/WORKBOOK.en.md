## What it is for and who it is for
<!-- from WORKBOOK.md sha256:5ac70716ebc9 -->

The agent works for the business when nobody is there: it answers customers on WhatsApp, books their appointments and
tables, repeats their orders and does the steps of the automations that need to think. The owner decides which apps it works in, and what it
does is recorded in its name.

### In detail
<!-- from WORKBOOK.md sha256:93be1b43d0d3 -->

- **It is not the assistant.** The assistant helps the person who has the app open; the agent works alone, as its summary
  in Apps says. Each has its own quota in the plan and neither spends the other's.
- **There is one agent per business.** With a plan that includes it, it works from the first day in every app that gives
  it work: it is only removed from one or put back. Where it works it can do everything but what the platform forbids it.
- **It works in the apps that give it work**, today WhatsApp inbox and Automations. It books appointments and tables
  from them, and takes orders the same way: there is no need to assign it to Appointments, Reservations or Sales orders.
  Removing it from one does not remove it from the other.
- **It always thinks before it answers**, and the business chooses how much: Normal or Deep, which thinks each reply more
  and spends twice as much. It goes for every app it works in.
- **With a customer it only knows what the business shows and what is that customer's**: never another's nor the figures
  inside.
- **There are things it never does**: charge, refund, void sales or invoices, issue invoices, send anything to the tax
  agency, send emails, touch keys or permissions, see health data or take a copy of the business. The list is the same for every
  business and says the reason of each one.

### Who uses it and what each one does
<!-- from WORKBOOK.md sha256:6298e5728fb1 -->

- The **owner** and the **administrator** see where the agent works, remove it from an app, put it back and choose
  how much it thinks.
- The **manager** and the **employee** do not decide it.

## Before you start
<!-- from WORKBOOK.md sha256:c9928732e9fc -->

1. You need a plan that includes the agent: the paid ones bring it with a number of replies a month; the free one does
   not.
2. Have the Agent and the app it is going to work in turned on in Apps.

## Screens
<!-- from WORKBOOK.md sha256:7c7582f8acc8 -->

### Agent
<!-- from WORKBOOK.md sha256:6f0acda7b6f2 -->
Here you say which apps the agent works in, see how many replies a month your plan includes, choose how much it thinks and read
what it never does.

#### Detail
<!-- from WORKBOOK.md sha256:09c69f07cb85 -->
From "Agent" in the side menu, under "Employees", or from its icon in "My apps". Four parts:

- **Where it works**: a row for each app that gives it work, with its icon, its name, what it does there and a switch,
  saved as you touch it. An app the business does not have turned on says "App not turned on" and its switch cannot be
  touched.
- **Replies this month**: the ones used and the ones there are, "340 / 1,000", as erplora.com counts them. With none left
  it says "All used"; on Deep, with a single one left, "Only a normal one left".
- **How much it thinks**: **Normal** or **Deep**, saved as you touch it, and what it brings: "On Deep it thinks each reply
  more, and each one counts as two.".
- **What it never does**: five groups with a padlock on each thing and its reason. It is to read: there is nothing to
  touch.

Without the agent in the plan, in place of the four parts: "Your plan does not include the agent", what it does and, for
the owner in the browser, **See plans**, which opens the plans on erplora.com. In a demo: "Demos do not have the agent",
without plans.

## States of each screen
<!-- from WORKBOOK.md sha256:ccb01c3518fd -->

| Part | Loading | Empty | Error | No permission / app off |
|---|---|---|---|---|
| Agent | "Loading the agent…" | — | — | "No access" (BASE-F118) / "This app is not available in this business" (BASE-F26) |
| Where it works | the shape of the rows | "No app gives the agent work yet." | "The apps could not be loaded." with **Retry**; if a change is not saved, "The change could not be saved." with its reason, and the switch goes back to how it was | whoever may see it and not assign it sees the switches without being able to touch them |
| Replies this month | the shape of the figure | — | the card's notice, with **Retry** | — |
| How much it thinks | the shape of the buttons | — | "How much it thinks could not be read." with **Retry**; if a change is not saved, "The change could not be saved." with its reason, and it goes back to what it was | whoever may see it and not assign it sees what is chosen without being able to touch it |
| What it never does | the shape of the list | "Nothing is on this list." | "This list could not be loaded." with **Retry** | — |

Without a connection, "Reconnecting…" at the top, and what is already there stays.

## Flows
<!-- from WORKBOOK.md sha256:c921804ba863 -->

| ID | Flow | Status |
|---|---|---|
| AGENT-F01 | Put the agent back in an app | done |
| AGENT-F02 | Remove the agent from an app | done |
| AGENT-F03 | Know where it works and how many replies are left | done |
| AGENT-F04 | Know what it never does and why | done |
| AGENT-F05 | Act in the name of an app | done |
| AGENT-F06 | Do the task an app gives it | done |
| AGENT-F07 | Choose how much it thinks | done |

### AGENT-F01 Put the agent back in an app
<!-- from WORKBOOK.md sha256:a344d99af5e4 -->
Status: done
Actor: owner, administrator
Screen: Agent · Where it works
Steps:
1. Open "Agent" in the side menu.
2. Look at the apps it can work in: each one says what the agent does in it and whether it is turned on.
3. Turn on the switch of one it was removed from: from then on it works there again.
In: the apps turned on in the business that give the agent work. By default it works in all of them.
Out: the agent is assigned to that app. Repeating it changes nothing.
If it fails: an app that is off says that it is turned off in this business; an app that gives it no work, "The agent has
no work in this app.".
Involved: AGENT-F02, AGENT-F03

### AGENT-F02 Remove the agent from an app
<!-- from WORKBOOK.md sha256:92c1e84c570c -->
Status: done
Actor: owner, administrator
Screen: Agent · Where it works
Steps:
1. Open "Agent" in the side menu and look at which apps it works in.
2. Turn off the switch of one: from then on it neither works nor spends replies there. In an app that is off it does not work either: its
   switch cannot be touched until the app is turned on, and through the API it can still be removed.
In: the app it is removed from.
Out: the agent is no longer assigned. What it already did is kept. Repeating it changes nothing.
If it fails: an app that gives it no work says "The agent has no work in this app.".
Involved: AGENT-F01, AGENT-F03

### AGENT-F03 Know where it works and how many replies are left
<!-- from WORKBOOK.md sha256:788cb7d07d15 -->
Status: done
Actor: owner, administrator
Screen: Agent
Steps:
1. Open "Agent" in the side menu and look at the apps it can work in and the ones it is assigned to.
2. Look at how many replies it used this month and how many there are. If the plan does not include the agent, it says
   whether it is because of the plan or because the business is a demo.
In: the apps of the business, its plan and the replies used, as erplora.com gives them.
Out: nothing changes.
If it fails: whoever is neither the owner nor an administrator does not see it. If erplora.com does not answer, the card
says so with **Retry**, without any figure.
Involved: AGENT-F01, AGENT-F02, AGENT-F07

### AGENT-F04 Know what it never does and why
<!-- from WORKBOOK.md sha256:90e5e10da96e -->
Status: done
Actor: owner, administrator
Screen: Agent · What it never does
Steps:
1. Open "Agent" in the side menu and go down to what it never does, in five groups: money, invoices and the tax agency, keys and permissions,
   emails and protected data.
2. Read the reason of each one.
In: the platform's list, the same for every business.
Out: nothing changes: the business cannot remove or add anything.
If it fails: whoever is neither the owner nor an administrator does not see it.
Involved: AGENT-F05

### AGENT-F05 Act in the name of an app
<!-- from WORKBOOK.md sha256:66a12dfba9f3 -->
Status: done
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
Involved: AGENT-F01, AGENT-F04, AGENT-F06

### AGENT-F06 Do the task an app gives it
<!-- from WORKBOOK.md sha256:9a6d4891aba5 -->
Status: done
Actor: system
Screen: none (it is seen in the app that gives it the task)
Steps:
1. An app it is assigned to gives it a task: what it is asked, with which data and what it may use.
2. The agent looks at which operations there are and what each one asks for, looks up what it needs and makes the changes
   (AGENT-F05). What cannot be done is told to it with its reason, and it goes on with the rest.
3. It hands over its answer to the app, apart from what it says to itself while it works, which nobody reads.
In: the task and the conversation so far.
Out: the answer, for the app. Each task spends one reply of the month, or two on Deep, whatever it looks up; if it waits for somebody more
than 15 minutes, or it answers without handing over the answer and has to be asked again, it spends the same again.
If it fails: without the agent in the plan, not assigned to that app or with the month's replies used up, it does not start; on Deep,
nor when a single one is left: it never gives it as a Normal one by itself.
If erplora.com does not answer, it tries three times without repeating anything of the business; if it does not finish in 12
turns, it stops. The app that gave it the task says why: in Automations, in its History (FLOW-F38); on WhatsApp, in the inbox's
settings, and the customer gets an apology, unless there is no agent: then they get nothing (WHATSAPP_INBOX-F20).
Involved: AGENT-F01, AGENT-F05, AGENT-F07, FLOW-F38, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F20

### AGENT-F07 Choose how much it thinks
<!-- from WORKBOOK.md sha256:41879547f38e -->
Status: done
Actor: owner, administrator
Screen: Agent · How much it thinks
Steps:
1. Open "Agent" in the side menu and look at how much it thinks: by default, **Normal**.
2. Touch **Deep**: from the next task on it thinks each reply more in every app it works in, and each one counts as two of
   the month's replies.
3. Touch **Normal** to go back.
In: what the business chooses.
Out: it is saved. Repeating it changes nothing.
If it fails: if it is not saved, it says so with its reason and goes back to what it was. With a single reply left, on Deep
it does not answer, and the card of the replies says "Only a normal one left".
Involved: AGENT-F03, AGENT-F06

## Services: what comes in and what goes out
<!-- from WORKBOOK.md sha256:5862baf14624 -->

### What it offers: queries (they read, they change nothing)
<!-- from WORKBOOK.md sha256:e95171456f43 -->

| What it gives | Who can | Flows | Service |
|---|---|---|---|
| The apps it can work in, what it does in each, whether it is turned on and whether the agent works in it | view | F01, F02, F03 | `agent.assignment.list` |
| What it never does, in groups and with its reason | view | F04 | `agent.prohibition.list` |
| Whether the business has the agent, how many replies a month its plan includes and, if it has none, why | view | F03 | `agent.plan.get` |
| The replies used this month, the ones there are, when they come back and whether another one does not fit | view | F03 | `agent.usage.get` |
| How much it thinks each reply | view | F07 | `agent.settings.get` |

### What it offers: actions (they change data)
<!-- from WORKBOOK.md sha256:042e2037543e -->

| What it does | Who can | Flows | Service |
|---|---|---|---|
| Puts the agent back in an app that is turned on and gives it work | assign | F01 | `agent.assignment.assign` |
| Removes the agent from an app | assign | F02 | `agent.assignment.unassign` |
| Chooses how much it thinks each reply | assign | F07 | `agent.settings.update` |

### What it notifies
<!-- from WORKBOOK.md sha256:5aa70aa92dea -->

| Notice | When | What it carries | Service |
|---|---|---|---|
| Agent assigned | Putting it back in an app it had been removed from | The app (`app`) | `agent.assignment.assigned` |
| Agent removed | Removing it from an app it was in | The app (`app`) | `agent.assignment.unassigned` |
| How much it thinks, changed | Choosing another level | The level (`level`) | `agent.settings.updated` |

### Who can do what
<!-- from WORKBOOK.md sha256:040fb0da047a -->

| Permission | Owner | Administrator | Manager | Employee | Service |
|---|---|---|---|---|---|
| See where the agent works and what it never does | yes | yes | no | no | `agent.view` |
| Assign the agent to an app or remove it, and choose how much it thinks | yes | yes | no | no | `agent.manage` |
