---
type: plugin-parameter
title: Buy Class Skills Plugin Parameter
description: When ON, classes sell their skills for the AP earned while wearing them, instead of teaching each one as AP fills it.
tags: [class-apt, parameter]
param:
  key: buy-class-skills
  parent: parentConfig
  type: boolean
  text: Buy Class Skills
  desc: When ON, classes sell their skills for the AP earned while wearing them, instead of teaching each one as AP fills it.
  on: Buy
  off: Earn
  default: false
---

# Parameter: `buy-class-skills`

When ON, classes sell their skills for the AP earned while wearing them, instead of teaching each one as AP fills it.

## Earning, the default

With this OFF, a class teaches the way every other aptitude source does. Every skill it teaches fills from all the AP
the actor earns while wearing it, and each is learned the moment its own requirement is met.

## Buying

With this ON, a class banks the AP the actor earns while wearing it instead, and the actor spends it on whichever of
the class's skills they choose:

- The number in a class's [`<aptitude>`](../../../../apt/core/notetags/teachable.md) tag is that skill's price.
- The class list shows every class's banked AP beside its name, padded to six digits the way SDP points are.
- The class scene sells a class's skills under Skill and Cost columns, in the order its tags are written. A skill
  the class can't afford yet fades, and the class's name is marked MASTERED once everything it teaches is learned.
- Pressing right on the class list moves into the highlighted class's skills. Confirming a skill asks whether to buy
  it, and pressing left or cancelling moves back to the list.
- Skills can be bought whenever the class scene is open, from the menu as well as from wherever classes are changed.
- A class stops banking AP once it has nothing left to sell.

Only classes are bought from. Gear, states and the actor's own aptitudes keep teaching as AP is earned, since a
class is the only source with a screen to shop from.

A bought skill is learned exactly the way an earned one is, so a class is mastered once every skill it teaches is
learned, however it was paid for.
