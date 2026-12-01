---
type: notetag
title: Named Lure
description: The tag drawing out every named enemy that can show up, by fixing each map's rare and named roll at 100.
tags: [camods, tag, named, rare, lure]
---

# Named Lure

## Description

Have you ever wanted an accessory that calls the named out of hiding? Well now you can! By applying this tag to anything
a battler's notes are read from, you too can make every named that can show up, show up.

Every map rolls a chance for its rare and named enemies as it sets up, into variable 13, and each named's chance page
waits on that roll. While any battle member carries this tag, every map rolls 100 instead of a random 1 to 100, which
clears every threshold a chance page can wait on.

- Only the roll is a sure thing. A named still waits on anything else its event asks for, like a story switch or the
  time of day.
- Only battle members count, so a lure left on someone sitting in reserve draws nothing out.
- The roll happens as a map sets up, so putting one on mid-map takes effect at the next transfer.

## TAG USAGE

- Actors
- Classes
- Weapons
- Armors
- States
- Skills

## TAG FORMAT

`<namedLure>`

## TAG EXAMPLES

`<namedLure>`
On an accessory: while anyone in the active party wears it, every named shows up wherever it can.
