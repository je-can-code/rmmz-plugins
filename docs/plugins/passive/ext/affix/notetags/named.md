---
type: notetag
title: Named
description: The tag marking an enemy as a named, one of a kind, which always counts as a mutant.
tags: [passive-affix, tag, enemy, named, mutant]
---

# Named

## Description

Have you ever wanted an enemy to be one of a kind, never just another one of many? Well now you can! By applying this tag
to an enemy, you too can mark it as a named.

A named always counts as a mutant, even when it wears no affix and even when it is inanimate. Any other enemy counts as
a mutant only when it wears an affix, a prefix or a suffix, and is not inanimate where it stands, so grass, trees, ore
and hazards stay out of the hunt even when they wear one. Whether an enemy is inanimate is read from its map event's
page when that says so, and from its database row otherwise.

Anything that asks whether an enemy is a mutant reads this: a J-OMNI-Quests mutant hunt, and
[Mutant Damage](mutant-damage.md).

## TAG USAGE

- Enemies

## TAG FORMAT

`<named>`

## TAG EXAMPLES

`<named>`
This enemy is a named, and counts as a mutant no matter what it wears.
