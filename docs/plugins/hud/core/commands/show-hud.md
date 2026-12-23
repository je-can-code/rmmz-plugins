---
type: plugin-command
title: Show HUD Plugin Command
description: Shows the HUD on the map. An event that runs it keeps the whole HUD up through its own messages until it ends.
tags: [hud, command]
command:
  key: showHud
  text: Show HUD
  desc: Shows the HUD on the map. Run from an event, the whole HUD stays up through that event's messages until it ends.
---

# `showHud`

Shows the HUD on the map.

## Inside an event

The party and input frames, and the food bar, normally step aside whenever an event is running or a message is on
screen, so an ordinary conversation never has a portrait, a button or a gauge sitting on top of its text. An event that
runs Show HUD or [Hide HUD](hide-hud.md) itself has taken the HUD over, though, and until it ends the HUD is that
event's to show and hide. Run Show HUD partway through a scene and those frames come back and stay up through the rest
of its messages, which is what lets a scene point at a button or a gauge while somebody talks about it.

The hold belongs to whatever the map itself is running: an event the player started, an autorun, or a common event a
skill or item set off, along with any common event it calls. It ends the moment that event does. Whatever runs next,
even an event starting on the very same frame, finds the frames stepping aside again unless it runs Show HUD or Hide
HUD for itself.

A parallel event or a parallel common event never takes the HUD over, because it runs alongside whatever else is
happening on the map. Show HUD from one still shows the HUD, but the frames go on stepping aside for other events and
messages.