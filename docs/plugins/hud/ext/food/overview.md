---
type: overview
title: The Plugin Overview
description: The general overview for what this plugin is about along with the when and how you might use it.
tags: [hud-food, overview]
version: "1.2.0"
---

# Overview

This plugin adds a food chain HUD frame to the screen. It reads the leader's current food chain plan from `JABS_Engine`
and renders a vertical strip with a state icon, a segmented duration bar colored per phase, and a label list
highlighting the currently active phase.

The frame hides along with the rest of the HUD, so a scene that runs Hide HUD never has a food bar hanging over it, and
it comes back with Show HUD. Like the party and input frames, it also steps aside while a message is on screen or an
event is running, so a message reaching the right edge of the screen is never drawn under the bar. An event that runs
Show HUD or Hide HUD itself has taken the HUD over, though, and until it ends the bar follows those commands instead.
See [Show HUD](../../core/commands/show-hud.md) for which events can take the HUD over.

This plugin does NOT parse food notetags or register the R2 button. Those responsibilities belong to `J-ABS-Food`.