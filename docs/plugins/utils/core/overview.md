---
type: overview
title: The Plugin Overview
description: The general overview for what this plugin is about along with the when and how you might use it.
tags: [utils, overview]
version: "1.2.0"
---

# Overview

This plugin provides a small set of system utility functions that may or may not be helpful to all users.

## New functions

- F6 toggles all sound on/off.
- autostart newgame on testplay (when [plugin parameter](parameters/autostart-newgame.md) enabled).
- start a testplay on a chosen tile, which is what an editor's "Playtest from here" asks for (see
  [Playtest from a chosen tile](#playtest-from-a-chosen-tile)).
- pull up devtools window in background upon testplay (always).
- `$gameParty.removeInvalidItemsFromParty()` strips junk bag rows and equipment (missing DB rows, blank names, or names
  starting with `"==="`).

## Playtest from a chosen tile

A playtest normally starts the party wherever System.json says. Launched with a tile appended to its `test` option, it
starts on that tile instead:

```
test&startMapId=476&startX=17&startY=20
```

The three options are named after System.json's own fields, and are read the same way RPG Maker reads `test` itself:
from the query string in a browser, then from the first argument after the game folder under NW.js. A plain playtest
sends `test` alone and starts normally.

- **Playtest only.** A launch without `test` ignores the options entirely.
- **All three, or none.** `startMapId` must be a whole number of 1 or more, and `startX` and `startY` whole numbers of
  0 or more, written plainly. If any is missing or malformed, the game starts normally from System.json's position.
- **New games only.** Every new game in that playtest starts on the tile, facing down, exactly as though System.json
  named it. Loading a save is unaffected.
- **Straight in.** A playtest launched from a tile skips the title and goes straight into the new game, just as
  [Autostart Newgame](parameters/autostart-newgame.md) does, whether or not that parameter is on.
- **No start map needed.** It starts even when System.json names no start map at all, since the tile is a start
  position in its own right.
- **Nothing is written.** System.json itself is never touched; the tile stands in for its start in memory alone, for
  that one run.

## Note about notetags

This plugin has no notetags of its own- everything here is a system-wide utility function or plugin-parameter/testplay
convenience.