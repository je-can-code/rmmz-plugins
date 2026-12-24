---
type: notetag
title: Map Weather
description: The tag declaring which named weather preset a map is drawn with.
tags: [weather, tag, map, preset]
---

# Map Weather

## Description

Declares a map's weather. The preset names an entry in `data/config.weather.json`.

How hard it comes down is the map's to say as well, with [`<weatherIntensity:...>`](weather-intensity.md) beside it. A
map that names a look and no strength runs it at moderate, and either way the strength never moves with the sky- an
authored place looks the same every time the player arrives.

On a map with [no sky overhead](../overview.md#what-a-map-with-no-tag-does), an authored look still draws- a cave full
of drifting motes is not weatherless- at exactly the strength it would have anywhere else.

## TAG USAGE

- Maps, in the map's note box.

## TAG FORMAT

`<weather:PRESET>`
Where PRESET names an entry in `data/config.weather.json`.

## TAG EXAMPLES

`<weather:rain>`
This place is rainy.

`<weather:motes>`
Faint drifting lights, as in a deep passage.