---
type: dependencies
title: Dependencies
description: The list of dependencies- required and optional- for this plugin.
tags: [plugins, deps]
dependencies:
  - key: J-Base
    version: 3.3.0
    base: true
    orderAfter: true
  - key: J-ABS
    version: 4.30.0
    base: true
    orderAfter: true
  - key: J-RegionEffects
    version: 1.2.0
    base: true
    orderAfter: true
---

# Dependencies

All the various dependencies along with why they are dependencies live here.

## J-Base

All plugins in this ecosystem require the base plugin.

## J-ABS

Casts each region skill as a forced map action through its engine, from a dummy enemy battler it builds, and rolls the
chance through its shared fate roll, `JABS_Fate`: a hostile region as harm from the ground, which only the walker's
own fate resists, and a friendly one as the walker's own roll.

## J-RegionEffects

Supplies the `_regions` namespace this plugin keeps its data in, the `J.REGIONS.EXT` namespace it registers under, and
the `canRefreshRegionEffects` gate its map note parsing shares.