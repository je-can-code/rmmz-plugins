---
type: notetag
title: Weather Intensity
description: The tag setting how hard a map's own weather comes down, whatever the sky is doing.
tags: [weather, tag, map, intensity]
---

# Weather Intensity

## Description

Sets how hard a map's own look comes down: light, moderate or heavy, the three stops every look in
`data/config.weather.json` is authored with.

It only means something beside a [`<weather:...>`](map-weather.md) tag. A map that names a look and no strength runs it
at moderate, and a map that leaves its weather to the sky takes the sky's strength along with the sky's look.

The strength holds whatever the sky is doing, and it outranks a [`<climate:...>`](../../ext/time/notetags/climate.md)
on the same map, since naming it is the more specific thing to have said.

## TAG USAGE

- Maps, in the map's note box, beside a `<weather:...>` tag.

## TAG FORMAT

`<weatherIntensity:STRENGTH>`
Where STRENGTH is `light`, `moderate` or `heavy`. Any other word is not this tag at all.

## TAG EXAMPLES

`<weatherIntensity:heavy>`
Beside `<weather:rain>`, a valley that always pours.

`<weatherIntensity:light>`
Beside `<weather:snow>`, a few flakes drifting over a hot spring, morning and night.