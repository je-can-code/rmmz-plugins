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
- The class list shows every class's banked AP beside its name, padded to six digits the way SDP points are. A class
  with nothing left to sell reads MASTERED there instead.
- The class scene sells a class's skills under Skill and Cost columns, AP's icon beside Cost, in the order its tags
  are written. A skill the class can't afford yet fades, and the class's name is marked MASTERED once everything it
  teaches is learned.
- Pressing right on the class list moves into the highlighted class's skills. Confirming a skill asks whether to buy
  it, and pressing left or cancelling moves back to the list.
- Skills can be bought whenever the class scene is open, from the menu as well as from wherever classes are changed.
  `J-Aptitude`'s own aptitude scene shows a class the same way, prices and all, though it sells nothing itself.
- A class stops banking AP once it has nothing left to sell.

Only classes are bought from. Gear, states and the actor's own aptitudes keep teaching as AP is earned, since a
class is the only source with a screen to shop from.

## Skills a class lends

With `J-SkillSlots` installed, a class can keep skills known for as long as it is worn, through `<unslottedSkills>`,
and the class scene lists them as Always known. A lend has no price of its own and is never for sale by itself: the
skill is simply there while the class is worn, and gone once it is set aside.

A class can sell a skill it lends as well, by teaching it with an `<aptitude>` tag like any other. That tag is a line
item of its own, with its own price, and buying it is what keeps the skill for good. A class that lends the skill to
equip a weapon type can sell it this way, so the actor can keep wielding that weapon type in every other class.

## Mastery

A bought skill is learned exactly the way an earned one is, so a class is mastered once every skill it teaches is
learned, however it was paid for.
