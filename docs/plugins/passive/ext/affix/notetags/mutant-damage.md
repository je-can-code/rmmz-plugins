---
type: notetag
title: Mutant Damage
description: The tag making a battler deal more damage to mutants, the named enemies and any enemy wearing an affix.
tags: [passive-affix, tag, damage, mutant, named]
---

# Mutant Damage

## Description

Have you ever wanted a weapon or an accessory that hunts down the strange ones? Well now you can! By applying this tag
to anything a battler's notes are read from, you too can make it deal more damage to mutants. What counts as a mutant
is described under [Named](named.md).

Every source the attacker carries adds together into one bonus, so two `<mutantDamage:50>` sources make +100%. The bonus
wraps the finished hit, so it scales elemental rates, critical, variance and guard alike, and the result is rounded back
to a whole number. Heals are never scaled, and a hit against a regular enemy, or from a battler carrying no bonus, passes
through untouched.

## TAG USAGE

- Actors
- Classes
- Weapons
- Armors
- States
- Skills
- Enemies

## TAG FORMAT

`<mutantDamage:PERCENT>`

Where PERCENT is a whole-number percent added on top of the hit. Negatives and decimals are allowed.

## TAG EXAMPLES

`<mutantDamage:100>`
On an accessory: whoever wears it deals double damage to mutants.

`<mutantDamage:-25>`
On a state: whoever suffers it deals a quarter less damage to mutants.
