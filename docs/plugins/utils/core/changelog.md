---
type: changelog
title: Changelog
description: The list of all version updates this plugin has gone through and major change points.
tags: [changes, versions]
---

# Changelog

All the versioning and history of changes live here.

## The Actual Changelog

### 1.2.0
  - A playtest launched with startMapId, startX and startY appended to its test option starts every new game on that
    tile, straight past the title. This is what an editor's "Playtest from here" sends.
### 1.1.4
  - Inventory purge is Game_Party.prototype.removeInvalidItemsFromParty (was J.UTILS.GameParty).
### 1.1.3
  - Added helpers to purge invalid inventory after database ID shifts.
### 1.1.2
  - Added debugging for helping diagnose recursive saved things.
### 1.1.1
  - Added debugger for gamepad inputs.
### 1.1.0
  - Implements strongly-typed plugin metadata.
  - Added "pull up devtools upon testplay" functionality.
### 1.0.0
  - Initial release.