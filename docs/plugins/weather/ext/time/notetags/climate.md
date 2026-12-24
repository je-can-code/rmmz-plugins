---
type: notetag
title: Climate
description: The tag letting a map's own look answer the sky through a named table rather than hold steady.
tags: [weather-time, tag, map, climate]
---

# Climate

## Description

A place may answer the sky rather than hold steady.

A map's own look keeps one strength- the one it names, or moderate. `<climate:NAME>` on a map's note box lets that look
answer the sky instead, through a named table. The one this ships for is the Forest of Dreams, which is foggiest when
the sky is CLEAREST - something no amount of tuning the sky itself can express, because it is a statement about
somewhere in particular.

A climate only bends a look the map already authored with [`<weather:...>`](../../../core/notetags/map-weather.md). A
map with no weather of its own simply follows the sky, and a strength the map names with
[`<weatherIntensity:...>`](../../../core/notetags/weather-intensity.md) outranks the climate.

## TAG USAGE

- Maps, in the map's note box.

## TAG FORMAT

`<climate:NAME>`
Where NAME names a table in the `climates` block of `data/config.weather.json`.

## TAG EXAMPLES

`<climate:dreaming>`
This map's own look answers the sky through the `dreaming` table.