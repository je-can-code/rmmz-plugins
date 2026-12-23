---
type: plugin-command
title: Eat Food Plugin Command
description: The party leader eats one of a food from the party's bag, the same meal the food slot serves. Use this when somebody eats on screen.
tags: [abs-food, command]
command:
  key: eat-food
  text: Eat Food
  desc: The party leader eats one of this food from the party's bag, starting its food chain.
  args:
    - key: itemId
      type: item
      text: Food
      desc: The food to eat. It needs a food tag, and one is spent from the party's bag.
      default: 0
---

# `eat-food`

The party leader eats one of a food from the party's bag, the same meal the food slot serves. Use this when somebody
eats on screen.

Everything that makes a meal a meal happens: one is spent from the bag, its effects reach the whole party, and its
[food chain](../notetags/food-chain-states.md) starts on the leader, food bar and all. A plain Change State cannot stand
in for it, because a chain's states only advance when J-ABS applies them, and the food bar only shows a chain that was
started by eating.

What it leaves out is the food slot's own upkeep. No cooldown starts, and the slot is never cleared when the last one is
eaten, because this meal never came from the slot.