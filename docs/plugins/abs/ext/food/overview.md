---
type: overview
title: The Plugin Overview
description: The general overview for what this plugin is about along with the when and how you might use it.
tags: [abs-food, overview]
version: "2.1.0"
---

# Overview

This plugin adds food group chain states, a dedicated R2 food slot, and an ABS quick-menu Equip Food screen. It depends
on [`J-ABS`](../../core/overview.md) core for the general
[`<applyStateOnExpire>`](../../core/notetags/skills/apply-state-on-expire.md) state-chaining mechanic.

A food chain's phases carry J-ABS's `<immuneToFate>`, so each one lands the next exactly once as it expires, with no fate
weighing in, as [Food Chain States](notetags/food-chain-states.md) describes.

When somebody eats on screen, a story event runs the [Eat Food](commands/eat-food.md) plugin command, which serves the
party leader the same meal the food slot does.