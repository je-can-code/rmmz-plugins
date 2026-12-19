---
type: dependencies
title: Dependencies
description: The list of dependencies- required and optional- for this plugin.
tags: [plugins, deps]
dependencies:
  - key: J-Base
    version: 4.5.0
    base: true
    orderAfter: true
  - key: J-Classes
    version: 1.0.0
    base: true
    orderAfter: true
  - key: J-Aptitude
    version: 2.2.0
    base: true
    orderAfter: true
  - key: J-Aptitude-Typed
    version: 1.2.2
    base: false
    orderAfter: true
  - key: J-SkillSlots
    version: 1.3.0
    base: false
    orderAfter: true
  - key: J-Log
    version: 3.0.0
    base: false
    orderAfter: true
---

# Dependencies

All the various dependencies along with why they are dependencies live here.

## J-Base

All plugins in this ecosystem require the base plugin.

## J-Classes

Supplies the class scene this adds its learnings window and each class's progress to, through the seams it leaves for
extensions.

## J-Aptitude

Supplies the `<aptitude>` teachings on each class, the progress an actor has made in them, and the source-details window
the learnings are drawn with. Its acquisition-method hook is what lets a class sell its skills instead of teaching them
as AP is earned.

## J-Aptitude-Typed

Adds its typed AP badge to the learnings window this draws; nothing here calls it. Typed AP leaves a class that sells its
skills alone, so the bank only ever holds plain AP.

## J-SkillSlots

Supplies the `<unslottedSkills>` tag whose skills are listed above the learnings as "Always known"; without it that
section is left out.

## J-Log

Announces each class unlocked through `<needsClasses>` in the dia log; without it the class still unlocks, quietly.