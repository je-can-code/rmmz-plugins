---
type: storage
title: Data Saved
description: The details about what is saved to disk for this plugin.
tags: [omni-quest, save, data]
---

# Storage

This plugin will add the `_omni` namespace to the party, to hold the quests and their progress, and the `_quest`
namespace inside the `_omni` namespace of the map, for its runtime tracking.

## Parent

- The party.
- The map, inside its `_omni` namespace.

## Addition

The `_omni` namespace on the party, which this plugin shares with `J-Omnipedia` and the other omnipedia extensions, and
the `_quest` namespace on the map.

## Objective Progress

Each quest saves its objectives' progress, every objective under its `key`. When a save loads, the saved objectives are
joined back to the quest data by key and rebuilt in the data's order: an objective keeps its state and its counts
however the list around it has changed, an objective new to the data arrives inactive, and a saved objective whose key
the data no longer has is dropped.

## Save Section

None of its own. Both live inside [`J-Omnipedia`](../../core/storage.md)'s `_omni` namespace, so they save in that
plugin's `omni` section when `J-Base-Save` is installed. Without it, they save inline with each parent in the normal
save.