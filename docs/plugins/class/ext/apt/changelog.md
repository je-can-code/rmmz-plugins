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
  - Added the `<needsClasses:[CLASS_IDS]>` class tag: a class unlocks on its own for an actor the moment they have
    mastered every class it names, checked whenever a skill is learned, earned or bought.
  - Added the `<pageClassMasteredCondition:[ACTOR_ID, CLASS_ID]>` page condition: an event page waits until that actor
    has mastered that class, and appears the moment they do.
  - Updated mastery so a class that teaches nothing counts as mastered from the start: it reads MASTERED in the class
    list and the learnings window, and never holds back a class or page waiting on it.
  - With J-Log 3.0.0 or later installed, the dia log announces each class unlocked by mastery with the actor's face.
### 1.1.0
  - Added the Buy Class Skills parameter: classes bank the AP earned while wearing them, and sell their skills for it in
    the class scene.
  - Updated the class list to show each class's banked AP once classes sell their skills, or MASTERED once a class has
    nothing left to sell.
  - Updated the learnings window to open with the class's icon and name, marked MASTERED once everything it teaches is
    learned.
  - Requires J-Base 4.5.0 and J-Aptitude 2.2.0.
### 1.0.0
  - The initial release.