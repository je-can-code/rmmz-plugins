---
type: overview
title: The Plugin Overview
description: The general overview for what this plugin is about along with the when and how you might use it.
tags: [passive-sks, overview]
version: "1.0.0"
---

# Overview

Without this extension, a learned skill contributes its
[`<passive:[...]>`](../../core/notetags/passive-states.md) effect the instant it is known, regardless of whether it is
equipped into an `SKS` slot.

This extension narrows an actor's passive-state-sourced skills down to only those currently equipped via `SKS`,
alongside any skill exempt from slotting. A skill is exempt when it is tagged
[`<unslotted>`](../../../sks/core/notetags/unslotted.md), when its skill type is ineligible for slotting, or when an
[`<unslottedSkills:[...]>`](../../../sks/core/notetags/unslotted-skills.md) tag exempts it for that one actor, such as
one on their class. Exempt skills behave exactly as they do without this extension- always contributing their passive
effect once known. Enemies are unaffected, since `SKS`'s equip state only exists for actors.

## Slot changes take effect immediately

Equipping a skill into a slot, or taking one out, rebuilds the actor's passive states the moment the slots settle: a
skill's passive starts counting as it goes into a slot and stops as it comes out, with nothing else needing to happen
first.

Moving a skill from one slot to another, or swapping it with whatever held the slot, rebuilds once, after the skill
has landed. Its passive never lapses partway through the move, so nothing that depends on that passive, such as a
skill it grants sitting on a combat button, is disturbed by rearranging the slots.