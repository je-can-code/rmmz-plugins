---
type: overview
title: The Plugin Overview
description: The general overview for what this plugin is about along with the when and how you might use it.
tags: [class-apt, overview]
version: "1.2.0"
---

# Overview

This plugin connects `J-Classes` to `J-Aptitude`, for games whose classes teach skills through
[`<aptitude>`](../../../apt/core/notetags/teachable.md) tags.

## Integrations

Integrates with others of mine plugins:

- [`J-Base`](../../../_base/core/overview.md); to be honest this is just required for all my plugins.
- [`J-Classes`](../../core/overview.md); the [class scene](../../core/scenes/classes.md) this adds to.
- [`J-Aptitude`](../../../apt/core/overview.md); the learnings this shows.
- [`J-Aptitude-Typed`](../../../apt/ext/typed/overview.md); typed learnings carry their badge here too.
- `J-SkillSlots`; the skills a class keeps known are listed too.
- [`J-Log`](../../../log/core/overview.md); the dia log announces each class unlocked by mastery.

## Details

The class scene gains a window beside the parameters, opening with the highlighted class's icon and name, and showing
every skill it teaches and how far along the actor is with each. Progress is kept per class whether or not it is being
worn, so a class set aside still shows how far along it got. The class's name is marked MASTERED once everything it
teaches is learned.

With `J-SkillSlots` installed, the skills a class lists in `<unslottedSkills>` are shown above them as "Always known":
the skills the class keeps active for as long as it is worn, like the weapon types it can equip.

With [Buy Class Skills](parameters/buy-class-skills.md) on, classes sell their skills instead: each class banks the AP
earned while wearing it, and the window becomes a shop to spend it in.

Each class in the list also shows how many of its skills have been learned, as learned/total, and MASTERED in green once
every one of them has, which a class teaching nothing already has. A "???" class shows neither. Once classes
[buy their skills](parameters/buy-class-skills.md), the list shows each class's banked AP in place of the count.

## Mastery

A class is mastered once every skill it teaches has been learned, from that class or any other. A class that teaches
nothing is mastered from the start, since it has nothing left to learn.

Events can ask with a script call in a conditional branch:

```js
$gameActors.actor(1).isClassMastered(2)
```

This is true once actor 1 has mastered class 2.

An event page can wait for it instead, with a [page condition](notetags/page-class-mastered-condition.md) in a
comment:

```
<pageClassMasteredCondition:[1, 2]>
```

The page appears the moment actor 1 masters class 2, since learning any skill an aptitude teaches makes the map check
its pages again.

A class can unlock on its own once others are mastered, with [`<needsClasses>`](notetags/needs-classes.md) on the
class:

```
<needsClasses:[2, 5]>
```

The class unlocks for an actor the moment they have mastered both class 2 and class 5, checked whenever a skill is
learned. A class set aside through `<unlockableForActors>` only waits on what its own actor has learned. With `J-Log`
installed, the dia log announces each unlock with the actor's face.