---
type: overview
title: The Plugin Overview
description: The general overview for what this plugin is about along with the when and how you might use it.
tags: [hud-input, overview]
version: "1.4.0"
---

# Overview

This plugin is an extension of the [`J-HUD`](../../core/overview.md) system.

This is the Input Frame, which displays the various action keys and their corresponding cooldown and cost data points
for the leader of the party.

This plugin requires JABS. This plugin requires the [base HUD](../../core/overview.md). See
[plugin parameters](parameters/cooldown-overlay-icon-index.md) for configuration options.

## Details

This includes the following data points for the currently selected leader:

- mainhand, offhand, tool, and dodge/sprint action keys.
- while holding the skill trigger, skill keys show instead.
- ability costs for all keys, or item count remaining for tool.

## Stepping aside

The frame steps aside while a message is on screen or an event is running, so its keys never sit on top of the text. An
event that runs Show HUD or Hide HUD itself has taken the HUD over, though, and until it ends the frame follows those
commands instead. That is how a scene brings the keys back to point at one while somebody talks about it. See
[Show HUD](../../core/commands/show-hud.md) for which events can take the HUD over.

## Note about notetags

This plugin has no notetags of its own- it purely reads live JABS skill slot/cooldown/cost data for display.