---
type: dependencies
title: Dependencies
description: The list of dependencies- required and optional- for this plugin.
tags: [plugins, deps]
dependencies:
  - key: J-Base
    version: 3.6.0
    base: true
    orderAfter: true
  - key: J-ABS
    version: 4.30.0
    base: true
    orderAfter: true
  - key: J-Pixelistics
    version: 1.5.0
    base: true
    orderAfter: true
  - key: J-Base-Save
    version: 1.0.0
    base: false
    orderAfter: true
---

# Dependencies

All the various dependencies along with why they are dependencies live here.

## J-Base

All plugins in this ecosystem require the base plugin.

## J-ABS

Supplies the on-hit hook gap closing and pull-forward run from, the jump, glide and terrain-walking movement they travel
by, and the `<knockbackResist>` and `<ignoreTerrain>` tags a pull honors.

## J-Pixelistics

Measures the bodies a gap close lands against and a pull drags toward: every character's collision footprint, which a
custom hitbox widens into the rectangle it describes, and the solid-wall and body-overlap checks a landing spot has to
pass. Without it, a gap close landing `infront` or `behind`, and every pull, has no bodies to measure.

## J-Base-Save

Routes the `_tools` namespace into its own save section.