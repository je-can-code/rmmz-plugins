---
type: storage
title: Data Saved
description: The details about what is saved to disk for this plugin.
tags: [class-apt, save, data]
---

# Storage

This plugin adds each class's bank to the `_class` namespace [`J-Classes`](../../core/storage.md) gives the actors, for
classes that sell their skills.

## Parent

- All actors.

## Addition

`_classAp` in the `_class` namespace: the AP each class has banked toward buying its skills, keyed by class id. A class
that has never banked anything has no entry yet, and reads as 0.

## Save Section

`class`, with the rest of `J-Classes`' namespace, when `J-Base-Save` is installed. Without it, the bank saves inline with
each actor in the normal save.
