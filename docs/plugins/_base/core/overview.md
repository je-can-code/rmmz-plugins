---
type: overview
title: The Plugin Overview
description: The general overview for what this plugin is about along with the when and how you might use it.
tags: [base, overview]
version: "4.7.0"
---

# Overview

This is the base class that is required for basically ALL of `J-*` plugins. Please be sure this is above all other `J-*`
plugins, and keep it up to date!

## Tags

- [Max Item Quantity](notetags/max-item-quantity.md)
- [Custom Max TP](notetags/custom-max-tp.md)
- [State Type Classifier](notetags/state-type-classifier.md)
- [HAR (Healing Rate)](notetags/har-healing-rate.md)

## Dev details

I would encourage you peruse the added functions to the various classes. Many helper functions that probably should've
existed were added, and coding patterns that were used erratically are... less erratic now.

## Dev things added

- many `*-Manager` type classes were added, and existing ones were extended.
- the concept of "long param" was utilized for iterating over parameters.
- "implemented" a class layer for many database objects.
- added various lifecycle hooks to battlers and states.
- rewrites the way items are managed and processed.
- adds a number of functions to retrieve data that was otherwise "private".
- adds an API for retrieving specific regex-based comments from an event.
- adds an API for getting all notes associated with given battlers.
- adds a few reusable sprites for convenience, like faces, icons, and text.
- adds `CharacterFrame` and `Window_Base.drawCharacterStanding`, for drawing a character's front-facing standing frame.
- adds a parent class for subclassing to strongly type plugin metadata.

## Engine fixes

### Show Scrolling Text on tall screens

RPG Maker draws a scrolling message into a bitmap no taller than a fixed budget of 2048 pixels, and cuts the text into
blocks of that budget less the scroll window's height. Its first draw only lands on the bitmap while a block is taller
than the window. In a window 1024 or more pixels tall, which is any UI area 1032 or more pixels tall, every message is
drawn entirely below its bitmap and nothing of it is ever seen.

J-Base grows the budget with the window: to at least twice the window's height and one pixel more, which keeps every
block taller than the window. Wherever the engine's own 2048 already works, it is left exactly as it is, so a shorter
screen scrolls just as it always has. A budget something else has already raised is never lowered.

One ceiling remains, and it is the graphics card's. A long message's bitmap is as tall as the budget, and the card
cannot draw a texture taller than its maximum texture size. So a scrolling message only fails again when the window is
at least half that maximum tall *and* the text itself is taller than that maximum: on a card with a maximum of 8192,
that is a window 4096 or more pixels tall scrolling a single message over 8192 pixels tall, which is 228 lines or more
at the engine's default line height of 36.