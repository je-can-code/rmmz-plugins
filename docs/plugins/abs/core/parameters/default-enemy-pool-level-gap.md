---
type: plugin-parameter
title: Default Enemy Pool Level Gap Plugin Parameter
description: How many levels above the party leader a pooled spot may roll someone other than its own enemy.
tags: [abs, parameter]
param:
  key: defaultEnemyPoolLevelGap
  parent: enemyDefaultConfigs
  type: number
  text: Default Enemy Pool Level Gap
  desc: How many levels above the party leader a pooled spot may roll someone other than its own enemy.
  default: 10
---

# Parameter: `defaultEnemyPoolLevelGap`

How many levels above the party leader a pooled spot may roll someone other than its own enemy.

A rolled enemy looks much like the spot it lands on, so without a gap a spot among level 5s could turn out to be a
level 100 that nobody could tell apart from its neighbours. Every roll measures each candidate against the leader's
level plus this gap, on a fresh map entry and on a respawn alike, and anyone above it sits that roll out. A candidate
exactly at the gap can still roll.

The spot's own enemy is never measured, so it always stands, and an area built far above the party stays exactly as
strong as it was built. A map can set its own gap with the [Enemy Pool Level Gap](../notetags/enemy-events/enemy-pool-level-gap.md)
tag.

Levels come from J-LevelMaster. Without it no enemy has a level to measure, and the gap never applies.