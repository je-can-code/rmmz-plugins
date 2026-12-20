---
type: notetag
title: Enemy Pool Level Gap
description: The tag setting how far above the party leader a map's pools may roll.
tags: [abs, tag, map, pool]
---

# Enemy Pool Level Gap

## Description

A pooled spot never rolls anyone more than a set number of levels above the party leader in place of its own enemy.
The [Default Enemy Pool Level Gap](../../parameters/default-enemy-pool-level-gap.md) plugin parameter sets that gap
everywhere, and this tag sets it for one map: wider for a place meant to be cruel, narrower for one meant to be kind.
A gap of 0 lets nobody above the leader's own level roll there.

The spot's own enemy is never measured against the gap, so it always stands, whatever its level.

## NOTE ABOUT LEVELS

Levels come from J-LevelMaster. Without it no enemy has a level to measure, and the gap never applies.

## TAG USAGE

- Maps, in the note box.

## TAG FORMAT

`<enemy-pool-level-gap:GAP>`
Where GAP is how many levels above the party leader a rolled enemy may be on this map.

## TAG EXAMPLES

`<enemy-pool-level-gap:25>`
On this map, a pooled spot may roll anyone up to 25 levels above the party leader.