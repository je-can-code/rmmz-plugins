---
type: plugin-command
title: Hide HUD Plugin Command
description: Hides the HUD on the map. An event that runs it takes the HUD over until it ends, the same as Show HUD.
tags: [hud, command]
command:
  key: hideHud
  text: Hide HUD
  desc: Hides the HUD on the map. Run from an event, the HUD is that event's to show and hide until it ends.
---

# `hideHud`

Hides the HUD on the map.

## Inside an event

An event that runs Hide HUD takes the HUD over until it ends, exactly the way [Show HUD](show-hud.md) does. A scene can
hide the HUD at its start and then bring it back with Show HUD at exactly the line that needs it, and the party and
input frames and the food bar come back with the rest instead of waiting for the scene to finish.