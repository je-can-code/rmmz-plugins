---
type: notetag
title: Page Class Mastered Condition
description: The event page comment that holds a page back until an actor has mastered a class.
tags: [class-apt, tag, mastery, event, page]
---

# Page Class Mastered Condition

## Description

Want something in the world to notice that an actor has mastered a class, like a trainer with a next step to offer or
a prop that lights up once there is a reason to look at it? By writing the appropriate tag in a comment on an event
page, you can hold that page back until the class is mastered.

A class is mastered once every skill it teaches has been learned, from that class or any other. A class that teaches
nothing is mastered from the start, so a page naming one is active right away.

Whenever an actor learns a skill an aptitude teaches, earned or bought from a class, the map checks its event pages
again, so the page appears the moment the last skill is learned. Nothing has to watch for it.

Several tags on one page must all be met, and the page's own conditions are checked first. An actor or class the
database lacks stops the game with an error, since the tag is a mistake in the event.

## TAG USAGE

- Event pages, as a comment

## TAG FORMAT

`<pageClassMasteredCondition:[ACTOR_ID, CLASS_ID]>`
Where ACTOR_ID is the actor who has to have mastered the class, and CLASS_ID is the class.

## TAG EXAMPLES

`<pageClassMasteredCondition:[1, 2]>`
This event page is only active once actor 1 has mastered class 2.

`<pageClassMasteredCondition:[1, 2]>`
`<pageClassMasteredCondition:[2, 14]>`
This event page is only active once actor 1 has mastered class 2, and actor 2 has mastered class 14.