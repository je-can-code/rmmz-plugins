---
type: dependencies
title: Dependencies
description: The list of dependencies- required and optional- for this plugin.
tags: [plugins, deps]
dependencies:
  - key: J-Base
    base: true
    orderAfter: true
  - key: J-ABS
    base: true
    orderAfter: true
  - key: J-Elementalistics
    base: false
    orderAfter: true
  - key: J-HUD-TargetFrame
    base: false
    orderAfter: true
---

# Dependencies

All the various dependencies along with why they are dependencies live here.

## J-Base

All plugins in this ecosystem require the base plugin. It also supplies the `getAllNotes` sources and the
`RPGManager` note readers that `<namedLure>` is read through.

## J-ABS

Supplies `JABS_Battler`, which this plugin extends the moment it loads, along with the `JABS_AiManager` that the
elemental allies are found through and the skill slots that learned skills are auto-equipped into.

## J-Elementalistics

Supplies the `getAntiNullElementIds` hook that this plugin fills in with CA's tool elements. It has to load first, or
its own version of the hook would replace this one.

## J-HUD-TargetFrame

Supplies the `getTargetFrameText` that this plugin extends to describe a target by its CA traits when it has no text
of its own. It has to load first, or its own version would replace this one.