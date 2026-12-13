---
type: notetag
title: Quest Conditionals
description: The tags gating an event page, or a single Show Choices branch, behind the state of a quest or objective.
tags: [omni-quest, tag, quest, objective, event, page, choice]
---

# Quest Conditionals

## Description

Beyond the JSON-authored quest data itself, this plugin adds tags that gate event pages and "Show Choices" branches
behind quest/objective state, similar in spirit to
[`J-Message`'s leader/switch choice conditionals](../../../../message/core/notetags/choice-conditionals.md).

## NOTE ABOUT THE FOUR ARGUMENT SHAPES

Both tags below accept the array in one of four shapes, and behave accordingly:

`[QUEST_KEY]`
Valid while the quest itself is active (any objective).

`[QUEST_KEY, STATE]`
Valid while the quest itself is in the given STATE.

`[QUEST_KEY, OBJECTIVE_KEY]`
Valid while the objective with that key is active.

`[QUEST_KEY, OBJECTIVE_KEY, STATE]`
Valid while the objective with that key is in the given STATE.

STATE is one of: `inactive`, `active`, `completed`, `failed`, `missed`, in any casing. A state word in the second slot
always means the quest's own state, never an objective, which is why no objective key may be one of the five state
words. A key that only begins with one, like `completed-intro`, is an ordinary objective key.

An objective is named by its `key`, never by its place in the quest's list, so moving objectives around in the quest
data never re-points a tag. A quest key or objective key the quest data does not define stops the game with an error
naming it, rather than quietly reading as false.

## TAG USAGE

- Event comments, on an event page; gates the whole page like a normal page condition.
- Event comments, in a "Show Choices" branch; gates a single choice.

## TAG FORMAT

`<pageQuestCondition:[QUEST_KEY]>`
`<pageQuestCondition:[QUEST_KEY, STATE]>`
`<pageQuestCondition:[QUEST_KEY, OBJECTIVE_KEY]>`
`<pageQuestCondition:[QUEST_KEY, OBJECTIVE_KEY, STATE]>`
Gates an entire event page.

`<choiceQuestCondition:[QUEST_KEY]>`
`<choiceQuestCondition:[QUEST_KEY, STATE]>`
`<choiceQuestCondition:[QUEST_KEY, OBJECTIVE_KEY]>`
`<choiceQuestCondition:[QUEST_KEY, OBJECTIVE_KEY, STATE]>`
Gates a single "Show Choices" branch.

## TAG EXAMPLES

`<pageQuestCondition:[herbalist_delivery]>`
This event page is only active while the "`herbalist_delivery`" quest is active (in any objective state).

`<pageQuestCondition:[herbalist_delivery, completed]>`
This event page is only active once the "`herbalist_delivery`" quest itself is completed.

`<pageQuestCondition:[herbalist_delivery, pick-herbs]>`
This event page is only active while that quest's `pick-herbs` objective is active.

`<choiceQuestCondition:[herbalist_delivery, pick-herbs, completed]>`
This choice is only shown once that quest's `pick-herbs` objective is completed.