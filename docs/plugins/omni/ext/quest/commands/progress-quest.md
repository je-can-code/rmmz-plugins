---
type: plugin-command
title: Progress Quest Plugin Command
description: Progresses a given quest by completing the objective of a given key.
tags: [omni-quest, command]
command:
  key: progress-quest
  text: Progress Quest
  desc: Progresses a given quest by completing the objective of a given key.
  args:
    - key: key
      type: string
      desc: The unique key for the quest to progress.
    - key: objectiveKey
      type: string
      text: Objective Key
      desc: The key of the objective to complete, unique within its quest.
---

# `progress-quest`

Progresses a given quest by completing the objective of a given key, wherever that objective sits in the quest's
list. The quest then moves along by itself:

- If another objective is still in progress, the quest stays on that one, and nothing new opens.
- If the quest was still locked, it unlocks, opening the first objective that has not been done yet.
- Otherwise the quest walks on to the first objective that has not been done yet, completing any that are already
  fulfilled on the way, and completes once none is left.

An objective already done (completed, failed or missed) stays as it is, and the command does nothing at all. That
makes completing a step twice harmless, so an event can complete its step without first checking whether it already
has.

Both keys must exist: a quest key or an objective key the quest data does not define stops the game with an error
naming it, rather than doing nothing quietly.

The script equivalent is `QuestManager.progressQuest('QUEST_KEY', 'OBJECTIVE_KEY')`.