---
type: notetag
title: Gap Close Position
description: The tag choosing where, relative to the target, the caster of a gap-closing skill lands.
tags: [abs-tools, tag, skill, gap-close, position]
---

# Gap Close Position

## Description

Put this on the gap-closing skill to control WHERE relative to the target the caster lands.

`infront` and `behind` are relative to the caster, and both land flush against the target's body as it actually
stands. A target with a custom hitbox is measured by the rectangle it describes, standing up from its feet, so a big
target's edge is where its body really ends rather than a radius sized by its longest side.

- `infront` lands on the closest edge between the caster and the target. A caster already touching the target hops
  where it stands, and is never thrown back out to an edge farther away.
- `behind` lands on the far edge, along the line from the caster through the target.

Only the landing has to be somewhere the caster could stand; the trip there still ignores terrain, unless the skill
also carries [`<respectTerrain>`](respect-terrain.md). A landing sunk in a wall, inside another body, or cut off from
the target by a wall slides around the target's edge to the nearest spot that is none of those, and if nowhere around
the target fits, the caster hops where it stands. Either way the caster still lands, so the skills in
[`<thisOnGapCloseEnd>`](on-gap-close-end.md) still fire. `<ignoreTerrain>` does not skip any of this: only knockback
and pulls read it.

`same` lands on the target's own tile, inside its body on purpose, so none of the above applies to it.

## TAG USAGE

- Skills, on the gap-closing skill.

## TAG FORMAT

`<gapClosePosition:POSITION>`
Where POSITION is one of: `infront` (flush against the closest edge between the caster and the target), `behind`
(flush against the target's far edge), or `same` (directly on the target's tile- the default when omitted).

## TAG EXAMPLES

`<gapClosePosition:behind>`
The caster lands flush against the target's far side, or slides around to the nearest open side when that one is
against a wall.
