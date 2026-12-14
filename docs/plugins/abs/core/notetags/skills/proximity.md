---
type: notetag
title: Proximity
description: The tag defining the maximum tile distance between the battler and the target at which a skill can be used.
tags: [abs, tag, skill, range, targeting, ai]
---

# Proximity

## Description

Defines the maximum tile distance between the battler and the target at which the skill can be used. This tag serves two
purposes:

1. AI GATE: An AI-controlled battler will not attempt this skill unless they are within VAL tiles of their current
   target. A battler that decides on it from farther away walks toward the target first. Once in reach, a battler
   using a line, a wall, or a narrow arc also steps sideways to line up with its target before firing.

   A battler whose steps stop landing gives up on them after half a second, rather than walking in place for as
   long as its target stands still: the target's own body in the way, or a step that something refuses. Still out of
   reach, it drops the skill and decides again. Already in reach and only lining up, it fires from where it
   stands.

2. DIRECT SKILL RANGE: For skills that also carry `<direct>`, proximity defines the search radius for target selection
   at decision time. The engine will only lock onto targets within this distance. All direct skills must have this tag
   -- it is not optional.

## NOTE ABOUT ZERO PROXIMITY

`<proximity:0>` means zero range, not uncapped. A value of 0 will never match any target.

## TAG USAGE

- Skills

## TAG FORMAT

`<proximity:VAL>`
Where VAL is the proximity value (in tiles) for this skill.

## TAG EXAMPLES

`<proximity:5>`
This skill can be used when the target is within 5 tiles.