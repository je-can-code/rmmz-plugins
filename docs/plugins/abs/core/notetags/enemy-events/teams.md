---
type: notetag
title: Teams
description: The tag assigning a battler to a team or telling it which teams to ignore, and the required config file defining the teams.
tags: [abs, tag, enemy, event, team, config]
---

# Teams

## Description

JABS teams are now fully data-driven.

Team relationships (friendly vs opposing) are defined in an external file:

- `data/config.jabs.json`

This file is REQUIRED. If it is missing or invalid, JABS will error on boot.

The root shape is an object with a `teams` array:

```json
{
  "teams": [
    { "id": 0, "name": "Allies", "opposes": [ 1, 2 ] },
    { "id": 1, "name": "Enemies", "opposes": [ 0, 2 ] },
    { "id": 2, "name": "Neutral", "opposes": [ 0, 1 ] }
  ]
}
```

Default team assignment (unchanged):

- Actors and party battlers are team 0.
- Enemies are team 1 (unless overridden).
- Inanimate battlers are team 2.

Assigning a team id is still done via notes/event comments.

The same file also carries the loot settings; see "Configuring loot" in the [overview](../../overview.md).

## TAG USAGE

- Event comments, on an enemy event.
- Enemies, as a default for that enemy.

## TAG FORMAT

`<teamId:TEAM>`
Where TEAM is the numeric id to assign to the battler.

## TAG EXAMPLES

`<teamId:2>`
This battler is assigned the team id 2.

## Ignoring teams

A battler can also be told to pay a whole team no mind. Its AI leaves anything on those teams alone when
choosing what to fight, or what to treat as a threat, however opposed the teams are, until that very
battler strikes it or the party leader. The strike is remembered for the rest of the striker's life, so
a battler that has provoked this one stays a fair target from then on. Hits still land both ways: only
the choosing changes. Ignored battlers still count wherever foes are only tallied, such as a "foes
nearby" passive.

This is how a party walks past harmless wildlife on a team of its own, like a Nature team that opposes
nobody, without its allies chasing every one of them down.

### TAG USAGE

- Actors, or their class; the class wins when both carry the tag.
- Event comments, on an enemy event.
- Enemies, as a default for that enemy.

### TAG FORMAT

`<ignoreTeams:[TEAMS]>`
Where TEAMS is a comma-separated list of the numeric team ids to ignore.

### TAG EXAMPLES

`<ignoreTeams:[3]>`
Nothing on team 3 is picked as a target, until that very battler has struck this one or the leader.