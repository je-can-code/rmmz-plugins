---
type: notetag
title: Needs Classes
description: The class tag that unlocks a class on its own, once an actor has mastered the classes it names.
tags: [class-apt, tag, mastery, class, unlock]
---

# Needs Classes

## Description

Want a class to open up by itself once an actor has mastered the classes before it, like a fork waiting on its trunk,
or a capstone waiting on everything else? By writing the appropriate tag on the class, it unlocks for an actor the
moment they have mastered every class it names.

A class is mastered once every skill it teaches has been learned, from that class or any other. A class that teaches
nothing is mastered from the start, since it has nothing left to learn.

The check runs whenever an actor learns a skill an aptitude teaches, earned or bought from a class, which is the one
moment mastery can change. Nothing has to watch for it, and a class bought into mastery from the class scene flips from
"???" to its name right there in the list.

The actor whose mastery counts is always the one the class would unlock for. A class set aside through
[`<unlockableForActors>`](../../../core/notetags/unlockable-for-actors.md) only ever waits on what that actor has
learned, and never unlocks for anyone else.

The unlock is recorded the same way the `unlock-classes` command records one, so it lasts for good. With `J-Log`
installed, the dia log announces it with the actor's face, naming the actor and the class. One unlocked from the class
scene is waiting in the log once the player is back on the map.

A save that had already mastered the named classes before the tag was written picks the class up the next time that
actor learns any skill.

Several tags on one class combine, and the class waits on every class any of them names.

## TAG USAGE

- Classes

## TAG FORMAT

`<needsClasses:[CLASS_IDS]>`
Where CLASS_IDS is a comma-separated list of the classes to master first.

## TAG EXAMPLES

`<needsClasses:[2]>`
This class unlocks for an actor once they have mastered class 2.

`<needsClasses:[2, 5]>`
This class unlocks for an actor once they have mastered both class 2 and class 5.

`<needsClasses:[2]>`
`<needsClasses:[5]>`
The same as the example above, written across two tags.