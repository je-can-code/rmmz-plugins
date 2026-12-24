# Notetag Reference

One flat, scannable list of every notetag across every plugin in this repo — what it does, what it
applies to, how it works, and a real example. This is the authoring lookup; each plugin's own
`_annotations.js` (visible in-editor via the RPG Maker plugin manager's help panel) is the
authoritative source this list is generated from and kept in sync with.

Organized by plugin, in the order plugins were audited. Within a plugin, tags are grouped the same
way the plugin's own annotations group them.

**About formula tags (`[FORMULA]` in a tag's format line):** most formula tags across this repo run
through the same evaluator and share the same `a`/`b`/`v` convention — `a` is the battler/context the
formula is being evaluated for, `b` is the relevant base parameter, `v` is `$gameVariables._data`.
**This is not universal** — some plugins bind different letters to different things (`abs/ext/shield`
uses `s` for the shield value; `abs/core`'s slip-effect formulas bind `b` to the *target* battler
rather than the base parameter). Every entry below states its actual bindings explicitly — don't
assume the default without checking.

---

## J-CriticalFactors (`src/plugins/crit/core/`)

### `<thisCritChance:[FORMULA]>`

**Applies to:**
Skills, Items

**When:**
this specific skill/item is executed

**Formula context:**
`a` = this action's subject (the attacker),
`b` = 0 (unused; present for formula consistency),
`v` = `$gameVariables._data`.

**Effect:**
adds FORMULA (a percent) to the critical chance of this action only. Stacks additively with other
crit effects. Has no effect on skills whose damage formula doesn't have "Critical Hits" set to YES.

```
<thisCritChance:[25]>
```
Increases the critical chance of this particular skill by 25%.

**See also:** `<thisCritMultiplier>`, `<thisCritsAlways>`

---

### `<thisCritMultiplier:[FORMULA]>`

**Applies to:**
Skills, Items

**When:**
this specific skill/item lands a critical hit

**Formula context:**
same as `<thisCritChance>` above — `a` = attacker, `b` = 0, `v` = `$gameVariables._data`.

**Effect:**
adds FORMULA (a percent) to the critical damage multiplier for this action only.

```
<thisCritMultiplier:[10 + a.agi]>
```
Increases the critical damage multiplier by 10% plus the battler's agility.

**See also:** `<thisCritChance>`, `<critMultiplier>`/`<critMultiplierBase>`

---

### `<thisCritsAlways>`

**Applies to:**
Skills, Items

**When:**
this specific skill/item is executed

**Effect:**
this action always crits, bypassing the normal crit-chance roll entirely.

```
<thisCritsAlways>
```

**See also:** `<thisCritsAlwaysIfState>`, `<thisCritsAlwaysIfStateType>`

---

### `<critMultiplierBase:NUM>` / `<critMultiplier:NUM>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, States

**When:**
always (contributes to the battler's standing critical damage multiplier)

**Effect:**
NUM is added to the battler's critical damage multiplier — a plain number, not a formula.
`critMultiplierBase` is intended for static sources (actors) since it's the more meaningful hook for
J-NaturalGrowths formulas; `critMultiplier` is intended for everything else. Both behave identically
otherwise and multiple tags across sources sum together.

```
<critMultiplier:50>
```
Increases the outgoing critical damage multiplier by 50% for this battler.

```
<critMultiplier:10>
<critMultiplier:40>
<critMultiplier:150>
```
Three stacked tags increase the outgoing critical damage multiplier by 200% total for this battler.

**See also:** `<cdmBuffPlus>` family (J-NaturalGrowths compat, below), `<critReduction>`

---

### `<critReductionBase:NUM>` / `<critReduction:NUM>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, Enemies, States

**When:**
always (contributes to the battler's standing critical damage reduction — internal parameter name
`ctr`)

**Effect:**
NUM is added to how much a battler's critical damage is reduced when they're hit by one — a plain
number, not a formula. Reduces only the critical bonus portion of the damage, not the base damage the
crit is calculated from. Same base/non-base split rationale as `critMultiplierBase`/`critMultiplier`
above: the base (the plugin's `critReductionBaseDefault`, 0 unless configured, plus every
`critReductionBase` tag) counts against every crit alongside `critReduction`.

```
<critReduction:30>
```
Reduces critical damage against this battler by 30%.

```
<critReduction:10>
<critReduction:30>
<critReduction:80>
```
Three stacked tags total above 100 — this battler takes zero bonus damage from critical hits (they're
treated the same as non-crits for damage purposes, though the hit is still flagged as a "critical hit"
for other effects that key off that).

```
<critReduction:-10>
```
NUM may be negative. This battler's critical damage reduction drops by 10%, so critical hits against it
land harder: a debuff rather than a defense. It stacks with the positive tags like any other amount.

**See also:** `<ctrBuffPlus>` family (J-NaturalGrowths compat, below), `<critMultiplier>`

---

### J-NaturalGrowths compat: `<cdmBuffPlus>` / `<cdmBuffRate>` / `<cdmGrowthPlus>` / `<cdmGrowthRate>` / `<ctrBuffPlus>` / `<ctrBuffRate>` / `<ctrGrowthPlus>` / `<ctrGrowthRate>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, Enemies, States

**When:**
J-NaturalGrowths is also loaded; these follow that plugin's buff/growth pattern

**Formula context:**
real formula support here (unlike the `thisCrit*` tags above) —
`a` = the battler these bonuses are being calculated for,
`b` = the battler's base value for this parameter in percent (`baseCriticalMultiplier()` for `cdm`
tags, 0.5 by default so `b` is 50; `baseCriticalReduction()` for `ctr` tags, 0 by default so `b` is 0),
`v` = `$gameVariables._data`.

**Effect:**
`cdm` (crit damage multiplier) and `ctr` (crit taken rate — the same internal stat the
`critReduction` tags above feed into, just spelled to match J-NaturalGrowths' own naming convention)
each get Buff (temporary, lost when the source is removed) and Growth (permanent, accumulates per
level) variants, each with Plus (flat) and Rate (percent-of-base) forms. Like every J-NaturalGrowths
tag, the amount is written in percent: `Plus` adds that many percent, and `Rate` is a percent of the
base value above. The base crit reduction is 0 by default, so a `ctr` Rate tag adds nothing until
something grants a base through `<critReductionBase>`; grant crit reduction outright with a Plus tag.

**Watch out:** the natural-growth prefix is `ctr`, not `cdr` — there is no `cdr*` tag family. Using
`<cdrBuffPlus:...>` (a plausible-looking guess) silently does nothing, since it doesn't match any
registered regex.

```
<cdmGrowthRate:[5]>
```
Gain 5% of the base crit damage multiplier per level: with the default base of 50%, that is +2.5% per
level.

```
<ctrBuffPlus:[25]>
```
Gain a flat 25% crit taken rate reduction (ctr) while this tag's source is applied; lost if the source
is removed.

```
<cdmGrowthPlus:[a.level * 3]>
```
Gain (level × 3)% crit damage multiplier (cdm) per level.

**See also:** `<critMultiplier>`, `<critReduction>` (the non-Natural-Growths equivalents)

---

### `<thisCritApply:[STATE_ID, CHANCE]>` / `<thisCritSelf:[STATE_ID, CHANCE]>` / `<onCritApply:[STATE_ID, CHANCE]>` / `<onCritSelf:[STATE_ID, CHANCE]>`

**Applies to:**
`thisCrit*` — Skills, Items only.
`onCrit*` — Actors, Classes, Skills, Weapons, Armors, Enemies, States (any note source on the
attacker).

**When:**
`thisCrit*` fires only when the specific tagged skill/item lands a crit; `onCrit*` fires whenever ANY
of the attacker's actions lands a crit. Requires J-ABS; silently ignored outside JABS combat.

**Effect:**
rolls CHANCE% (0–100, independently per tag) to apply STATE_ID. `Apply` variants target the battler
that was crit; `Self` variants target the attacker who landed the crit. Each tag rolls through J-ABS's
state application roll (see `<stateTypeResist>`): CHANCE meets the recipient's State Rate and
`<stateTypeResist>`, then, for a harmful state, the LUK between attacker and recipient, then both battlers' fate, with the
skill that crit as the skill in hand. An `Apply` state is harm when that skill targets the attacker's
opponents, so each curse the target carries is one more chance for it to land, and help otherwise, so
each curse is one more hurdle. A `Self` state meets the attacker's own resistances, with no LUK edge
and its fate counted once. Accumulate Mode and Encore can land a state more than once, and the
recipient's immunities are checked on every landing.

```
<thisCritApply:[5, 30]>
```
When this skill crits, it rolls a 30% chance to apply state 5 to the target.

```
<onCritSelf:[20, 50]>
```
Whenever this battler (carrier of the tag) lands any critical hit, it rolls a 50% chance to apply state
20 to themselves — good fit for a passive mastery state granting a character-wide on-crit self-buff.

**See also:** `<forceCritProcs>` (forces these rolls to succeed), J-ABS's `<stateTypeResist>`, J-ABS's
`<luckyRolls>`

---

### `<forceCritProcs>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, Enemies, States

**When:**
always, once present on any of the attacker's note sources

**Effect:**
on a critical hit, forces every chance roll the hit carries to succeed, as if the attacker had rolled a
guaranteed positive result: the `thisCritApply`/`thisCritSelf`/`onCritApply`/`onCritSelf` rolls above,
the skill's own Add State and Remove State effects on the battler it crit, and J-SkillExtend's on-hit
`<applyState>`, `<thisApplyState>`, `<applyStateWhenAfflicted>`, `<thisApplyStateWhenAfflicted>`, `<onHitSelfState>`,
`<onHitLoseState>`, `<onHitStripState>` and `<onHitRemoveState>` (and `<onCastStripState>`/`<onCastRemoveState>` on
that battler). A hit that does not
crit is never forced. All of it happens without touching the attacker's real
`isVeryLucky()`/`isVeryCursed()` flags anywhere else, and without inflating crit chance itself. A
forced roll lands whatever its chance comes to, including a chance the recipient's State Rate and
`<stateTypeResist>` bring down to 0%; each landing still adds the state the usual way, so the
recipient's immunities are checked on every one. Accumulate Mode and Encore still read the attacker's
real values: in Accumulate Mode a forced roll lands once for every chance it brings (its one chance,
the attacker's lucky rolls, and the target's curses when the state is harm), and Encore repeats every
landing.

```
<forceCritProcs>
```
A mastery capstone state with this tag turns `<onCritApply:[5, 25]>` (25% chance), or a skill's 25% Add
State effect, into an application on every crit against any target not immune to state 5.

**See also:** the `onCrit`/`thisCrit` state-application family above

---

### `<thisCritChanceIfState:[STATE_ID, BONUS_CHANCE]>` / `<critChanceIfState:[STATE_ID, BONUS_CHANCE]>`

**Applies to:**
`thisCritChanceIfState` — Skills, Items only.
`critChanceIfState` — Actors, Classes, Skills, Weapons, Armors, Enemies, States.

**When:**
`thisCrit*` only while that specific skill executes; `critChanceIfState` for any of the attacker's
actions

**Effect:**
adds BONUS_CHANCE (0–100+) to crit chance when the target already has STATE_ID. Multiple tags for
different states stack additively when the target has more than one match.

```
<thisCritChanceIfState:[14, 100]>
```
Guaranteed crit chance against targets afflicted with state 14, for this skill only.

```
<critChanceIfState:[14, 30]>
```
While this note source is active on the attacker, all of their actions gain +30% crit chance against
targets afflicted with state 14 — useful on a passive mastery state that rewards building into a
specific debuff.

**See also:** `<critChanceIfStateType>`, `<critAlwaysIfState>`

---

### `<thisCritChanceIfStateType:[TYPE, BONUS_CHANCE]>` / `<critChanceIfStateType:[TYPE, BONUS_CHANCE]>`

**Applies to:**
same source rules as the state-id variant above

**When:**
same as the state-id variant above

**Effect:**
identical to `critChanceIfState`, but matches by a state's `<type:TYPE>` classifier
(case-insensitive) instead of a specific state id — "any bleed" instead of "specifically state 15."

```
<critChanceIfStateType:[bleed, 50]>
```
While this note source is active, all actions gain +50% crit chance against targets with any state
typed "bleed".

**See also:** `<critChanceIfState>`

---

### `<thisCritsAlwaysIfState:[STATE_ID, ...]>` / `<critAlwaysIfState:[STATE_ID, ...]>`

**Applies to:**
`thisCrit*` — Skills, Items only.
`critAlwaysIfState` — Actors, Classes, Skills, Weapons, Armors, Enemies, States.

**When:**
same split as the chance-bonus variants above

**Effect:**
guarantees a crit (bypassing target crit evasion, same as `<thisCritsAlways>`) when the target has ANY
of the listed state ids. Accepts one or more comma-separated state ids; multiple tags stack via OR.

```
<thisCritsAlwaysIfState:[14, 7]>
```
This skill always crits against targets afflicted with state 14 OR state 7.

**See also:** `<critAlwaysIfStateType>`, `<critChanceIfState>`

---

### `<thisCritsAlwaysIfStateType:TYPE>` / `<critAlwaysIfStateType:TYPE>`

**Applies to:**
same source rules as the state-id guaranteed-crit variant above

**When:**
same as the state-id guaranteed-crit variant above

**Effect:**
identical to `critAlwaysIfState`, but matches by type classifier (case-insensitive) instead of a
specific state id.

```
<critAlwaysIfStateType:bleed>
```
While this note source is active, all actions always crit against targets with any state typed
"bleed".

**See also:** `<critAlwaysIfState>`

---

## J-DropsControl (`src/plugins/drops/core/`)

### `<drops:[TYPE,ID,CHANCE]>`

**Applies to:**
Enemies only

**When:**
enemy is defeated

**Effect:**
adds an additional drop beyond the editor's native 3-drop limit. TYPE is `i`/`item`, `w`/`weapon`, or
`a`/`armor` (short and long forms both work); ID is the database id; CHANCE is a percent (this plugin
also reinterprets the editor's native "Probability" field as a #/100 percent instead of vanilla's
denominator system — that's a required, always-on side effect of installing this plugin, not
optional). Additive with native editor-configured drops. Multiple `<drops>` tags — even duplicates
for the same item — are each rolled independently.

```
<drops:[i,3,10]>
```
10% chance to drop item id 3.

```
<drops:[w,12,65]>
<drops:[w,12,15]>
<drops:[a,5,100]>
```
Three independent rolls: 65% chance at weapon 12, a separate 15% chance at another weapon 12, and a
guaranteed (100%) armor 5.

**See also:** `<dropMultiplier>`, `<dropUpgrade>`, `<dropQuantity>`

---

### `<dropMultiplier:NUM>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, States

**When:**
always (contributes to the party's standing drop-rate multiplier)

**Effect:**
NUM is a flat percent added to drop chance, multiplicatively applied to each drop's own percentage
(not a flat percentage-point add). Every party member's tags sum together into one party-wide rate.
Party Ability "Drop Item Double" doubles the *entire* multiplier once, regardless of how many copies
of that ability are present.

```
<dropMultiplier:50>
```
+50% drop chance. A 40% drop becomes 60% (50% of 40 is 20, added on). A 4% drop becomes 6% (50% of 4
is 2, added on).

```
<dropMultiplier:10>
<dropMultiplier:40>
<dropMultiplier:200>
```
Three stacked tags sum to +250% drop chance. A 40% drop becomes 140%; a 4% drop becomes 14%.

**See also:** `<drops>`, `<dorBuffPlus>` family (below)

---

### `<dropUpgradeId:ID>`

**Applies to:**
Items, Weapons, Armors

**When:**
read once at boot, when the ladders are built

**Effect:**
declares a drop upgrade ladder — a chain of rows in ascending quality that `<dropUpgrade>` walks. The
tag is authored on the **lower** row and names the row directly above it. Only the upward links are
authored; the downgrade direction is derived by inverting them at boot, so the two directions can
never disagree. ID is read against whichever table the tagged row lives in, which is what makes an
armor incapable of promoting into an item.

Three shapes fail at launch rather than at kill time, because a ladder defect discovered mid-battle is
a drop that silently vanishes: an ID that is not a row in that table, two rows that both promote into
the same row (which would fork the downgrade path), and a chain that loops back on itself.

```
<dropUpgradeId:307>
```
Placed on armor 306: promoting armor 306 once yields armor 307.

```
<dropUpgradeId:307>   (on armor 306)
<dropUpgradeId:308>   (on armor 307)
<dropUpgradeId:309>   (on armor 308)
```
A four-rung ladder, 306 → 309. An enemy that drops armor 306 can express the whole rarity tier without
listing a single one of the rungs above it.

**See also:** `<dropUpgrade>`, `<dropQuantity>`

---

### `<dropUpgrade:NUM>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, States, Enemies

**When:**
an enemy is defeated, after the drop rolls resolve and before `<dropQuantity>` is applied

**Effect:**
NUM is how many rungs to walk each dropped item along the ladder that claims it (see
`<dropUpgradeId>` above). Summed across every note source on **both sides of the kill** — the slain
enemy and its killer — so an affix graded onto the target and a harvesting tool carried by the killer
add together rather than competing. Negative values walk the ladder downward. Over-promoting is not an
error: the walk simply stops at the end of the chain. A row on no ladder at all is handed back
unchanged, so panel unlocks and other synthetic loot need no special case.

One authoring gotcha: an enemy's **ordinary applied states are already gone** by the time drops are
made, because death clears them. Affixes survive because they are passive states held in an external
source, not applied ones.

```
<dropUpgrade:2>
```
Drops from this kill are promoted two rungs up their ladder.

```
<dropUpgrade:1>
<dropUpgrade:-3>
```
Two stacked tags sum to -2, walking each drop two rungs *down* its ladder.

**See also:** `<dropUpgradeId>`, `<dropQuantity>`

---

### `<dropQuantity:NUM>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, States, Enemies

**When:**
an enemy is defeated, after `<dropUpgrade>` has finished promoting the haul

**Effect:**
NUM extra copies of each **distinct item** that dropped. Sourced and summed exactly like
`<dropUpgrade>` — both sides of the kill contribute. The bonus lands once per distinct row rather than
once per drop entry: an enemy listing the same item four times has dropped one thing, and the bonus
lands on the thing. Scaling by how the author happened to split their drop rows would make the same
tag mean different amounts on identically-behaving enemies.

Running after promotion is deliberate — two rows that both clamp onto the same top rung are one item
by the time quantity counts them, which is the intended reading: you got one kind of thing, so you get
more of that kind. Negative values remove copies and may remove the last one, which is what gives
negative affixes teeth.

```
<dropQuantity:2>
```
Two extra copies of each distinct item dropped by this kill.

```
<dropQuantity:-1>
```
One fewer copy of each distinct item; a drop that yielded exactly one now yields none at all.

**See also:** `<dropUpgrade>`, `<dropUpgradeId>`

---

### J-NaturalGrowths + SDP compat: `<dorBuffPlus>` / `<dorBuffRate>` / `<dorGrowthPlus>` / `<dorGrowthRate>` / `<gdrBuffPlus>` / `<gdrBuffRate>` / `<gdrGrowthPlus>` / `<gdrGrowthRate>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, States

**When:**
J-NaturalGrowth is also loaded; silently ignored without it

**Formula context:**
`a` = the battler these bonuses are being calculated for,
`b` = the multiplier the parameter's own tags produce, in percent (the summed `<dropMultiplier>` for
`dor` tags, the summed `<goldMultiplier>` for `gdr` tags),
`v` = `$gameVariables._data`.

**Effect:**
natural growth for the two reward multipliers `<dropMultiplier>` and `<goldMultiplier>` feed (keys
`dor` and `gdr`), following J-NaturalGrowths' Buff (temporary, lost when the source is removed) /
Growth (permanent, accumulates per level) × Plus (flat) / Rate (percent-of-base) pattern. Amounts are
percent, exactly like the multiplier tags: `<dorBuffPlus:[15]>` and `<dropMultiplier:15>` both grant
+15% drops.

```
<dorGrowthPlus:[a.level * 0.5]>
```
Permanently gain (level × 0.5)% drop rate per level.

```
<dorBuffPlus:[15]>
```
Gain a flat 15% drop rate while this tag's source is applied; lost if the source is removed.

```
<gdrBuffRate:[50]>
```
Half again as much bonus gold as the battler's `<goldMultiplier>` tags grant, while applied.

**See also:** `<dropMultiplier>`, `<goldMultiplier>`

---

### `<goldMultiplier:NUM>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, States

**When:**
always (contributes to the party's standing gold-rate multiplier)

**Effect:**
NUM is a flat percent added to gold earned from defeating enemies. Does not apply to gold from other
sources (events, scripts, plugin commands). Every party member's tags sum together into one party-wide
rate.

```
<goldMultiplier:50>
```
+50% gold from defeated enemies.

```
<goldMultiplier:65>
<goldMultiplier:10>
<goldMultiplier:100>
```
Three stacked tags sum to +175% gold from defeated enemies.

---

## J-Elementalistics (`src/plugins/elem/core/`)

### `<attackElements:[NUM]>` / `<attackElements:[NUM,NUM,...]>`

**Applies to:**
Skills only

**When:**
skill's elemental calculation is performed

**Effect:**
adds one or more extra attack elements to a skill, on top of whatever element the skill's damage
formula already specifies. If the skill's base element is "Normal Attack," all of the attacker's
weapon elements apply too, in addition to the tag's elements.

```
<attackElements:[1,2,5]>
```
Adds elements 1, 2, and 5 to the skill, in addition to any other attack elements the skill has.

**See also:** `<absorbElements>`, `<strictElements>`

---

### `<absorbElements:[NUM]>` / `<absorbElements:[NUM,NUM,...]>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, Enemies, States

**When:**
target's elemental calculation is performed

**Effect:**
lists elements this battler absorbs (heals from instead of taking damage). If a skill's elements
overlap with any absorbed element, ALL non-absorbed elements on that skill are dropped from
consideration and the rates of only the absorbed elements are multiplied together — absorption takes
priority over both weakness and 0%-rate immunity. Same element defined on multiple sources doesn't
stack extra.

```
<absorbElements:[10,18]>
```
This battler now absorbs elements 10 and 18.

**Worked example:** enemy is weak to fire but absorbs ice; hit with a fire+ice skill — the fire
weakness is ignored entirely and the whole hit is absorbed at ice's rate.

**See also:** `<attackElements>`, `<strictElements>`, `<pierceElement>` (pierce explicitly never
touches absorbed elements)

---

### `<boostElement:[ELEMENT_ID, PERCENT_BOOST]>`

**Applies to:**
Actors, Enemies, Weapons, Armors, Skills, States, Classes

**When:**
caster's elemental calculation is performed, for skills bearing ELEMENT_ID

**Effect:**
multiplies damage of skills bearing ELEMENT_ID by (1 + PERCENT_BOOST/100), on top of absorb/null/
strict rules. PERCENT_BOOST accepts negative numbers for a penalty instead of a boost (e.g. a
curse/debuff state). Multiple elements on one skill multiply their individual boosts together.
Repeatable — one tag per boosted element.

```
<boostElement:[1, 50]>
```
+50% damage on skills bearing element id 1.

```
<boostElement:[1, -30]>
```
-30% damage on skills bearing element id 1 — useful for a curse/debuff state rather than a buff.

**See also:** `<pierceElement>` (a different mechanic — pierce nudges a *resistance* toward neutral;
boost multiplies the *final* rate regardless of resistance/weakness)

---

### `<strictElements:[NUM]>` / `<strictElements:[NUM,NUM,...]>`

**Applies to:**
Actors, Enemies, Weapons, Armors, States, Classes

**When:**
target's elemental calculation is performed

**Effect:**
whitelists the only elements this battler can take damage from. If no `strictElements` tag exists
anywhere on the battler, every element is allowed by default (i.e. this is opt-in). Same element
defined on multiple sources doesn't stack extra. Equivalent in effect to a 0%-rate on every element
except the whitelisted ones, without needing to configure every single element by hand.

```
<strictElements:[3,5,6]>
```
This battler now can only receive damage from skills that include element id 3, 5, or 6.

**See also:** `<absorbElements>`, `<attackElements>`

---

### `<pierceElement:[ELEMENT_ID, PIERCE_PERCENT]>` / `<thisPierceElement:[ELEMENT_ID, PIERCE_PERCENT]>`

**Applies to:**
`pierceElement` — Actors, Enemies, Classes, Skills (passively grants pierce on all casts while known),
Weapons, Armors, States (any note source on the attacker, read via `getAllNotes()`).
`thisPierceElement` — Skills only, and only for that specific skill being cast right now.

**When:**
attacker's elemental calculation is performed against a resisted (not weak, not absorbed) element

**Effect:**
sums all pierce contributions for the element being used and raises the target's effective element
rate toward 1.0 (neutral), hard-capped there — never past it into bonus-damage territory. Applied
*before* the attacker's `<boostElement>` multiplier. Never affects weaknesses (rate ≥ 1.0) or
absorbed elements — pierce has nothing to "pierce through" on either of those. Multiple tags on the
same element sum together across both scopes.

```
<pierceElement:[4, 30]>
```
The attacker pierces 30% of the target's fire (element 4) resistance on all skills. On a passive
mastery state, this is always active while the state is applied.

```
<thisPierceElement:[4, 40]>
```
Combined with `<pierceElement:[4, 30]>` from a state elsewhere on the attacker: 70 total fire pierce
on this skill specifically (40 skill-specific + 30 passive global).

**Worked example:** target has 0% fire rate (immune), attacker has 50 total fire pierce → effective
rate = min(1.0, 0.0 + 0.50) = 0.50, target takes 50% fire damage.

**See also:** `<boostElement>`, `<absorbElements>`

---

### `<slayer:[ELEMENT_ID, PERCENT]>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, States, Enemies — anything reachable from the attacker's
`getAllNotes()`

**When:**
the attacker's damage is finalized, after every other piece of damage math

**Effect:**
multiplies outgoing damage by `(1 + PERCENT/100)` when the **target belongs to the elemental family
named by ELEMENT_ID**. Negative percents work, for a penalty.

This is the one element tag keyed on *what the target is* rather than on what the attack is made of.
The attacker does **not** need to carry ELEMENT_ID as an attack element to benefit — studying undead
makes you better at killing undead regardless of what you are swinging. That is the whole difference
from `<boostElement>`, which only fires when the attack itself bears the element.

**Family membership** is read from the target's own database element rates: a target whose innate
rate for ELEMENT_ID is **above 1.0** belongs to that family. Neutral is exactly 1.0, so any authored
weakness counts and there is no threshold to tune. Runtime states and equipment are ignored — a
battler that is briefly vulnerable to fire is not a fire creature.

**Stacking:** every applicable tag compounds. Two separate `<slayer:[11, 50]>` sources against the
same target give **2.25x**, not 2x — matching how element rates and `<boostElement>` already stack.

**Position in the pipeline:** this wraps the finished damage value, so it scales elemental rates,
critical, variance and guard alike. It is applied last, on top of everything.

```
<slayer:[11, 50]>
```
Deal 50% more damage to anything weak to element 11.

```
<slayer:[11, 50]>
<slayer:[16, 25]>
```
On one source: +50% against element-11 targets and +25% against element-16 targets. A target that is
both takes **1.875x**.

**See also:** `<boostElement>` (keyed on the attack's elements instead), `<pierceElement>`

---

## J-Proficiency (`src/plugins/prof/core/`)

### `<proficiencyBonus:NUM>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, States

**Watch out:** Enemies track their own skill proficiencies same as actors do, but the bonus-gain
wiring this tag feeds into (`Game_Actor.prototype.prof`) was only ever built for actors — the base
`Game_BattlerBase.prototype.prof` getter enemies inherit always returns `0`. A `<proficiencyBonus>`
tag on an enemy or an enemy-applicable source is inert. This is a known, current-behavior gap, not a
documentation choice — it's staying this way for now.

**When:**
battler gains skill proficiency from using a skill

**Effect:**
NUM is a flat bonus (not a percentage) added on top of the base proficiency gain, for every skill use.

```
<proficiencyBonus:3>
```
The attacker now gains +3 bonus proficiency for any skill used.

**See also:** `<proficiencyGivingBlock>`, `<proficiencyGainingBlock>`

---

### `<proficiencyGivingBlock>` / `<proficiencyGainingBlock>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, Enemies, States

**When:**
always, for whichever battler carries the tag

**Effect:**
`proficiencyGivingBlock` prevents this battler from GIVING proficiency to whoever hits it with skills
(commonly placed on enemies or enemy-only states). `proficiencyGainingBlock` prevents this battler
from GAINING proficiency when it uses skills against others (commonly placed on actors or actor-only
states). Either tag works on anything — the source split above is just the common case, not an
enforced rule.

```
<proficiencyGivingBlock>
```
The battler that has this tag will not GIVE proficiency to any opposing battlers that hit this battler
with skills.

```
<proficiencyGainingBlock>
```
The battler that has this tag will not GAIN proficiency from any battlers that this battler uses
skills against.

**See also:** `<proficiencyBonus>`

---

## J-Passive (`src/plugins/passive/core/`)

### `<passive:[STATE_IDS]>` / `<uniquePassive:[STATE_IDS]>`

**Applies to:**
Actors, Classes, Enemies, Skills, Items, Weapons, Armors, States — plus map event comment commands
(for injecting passives onto a specific spawned battler without a duplicate database enemy).

**When:**
depends on the source: skills apply as long as the battler *knows* the skill (not just has it
equipped/slotted); items/weapons/armors apply to the whole party just by being in the party's
possession; actors/classes/enemies/states apply to just that battler while the source is
active/equipped/afflicted/leveled-into.

**Effect:**
applies STATE_IDS (comma-delimited) as passive states — always active regardless of the state's
database duration, cannot be removed by normal means while the source persists. `passive` stacks:
the same state id from two different sources is applied twice (real double-application, distinct
"instances" tracked). `uniquePassive` collapses to one application no matter how many sources tag the
same state id — and a `uniquePassive` tag anywhere always wins over a `passive` tag for the same
state id (unique is resolved and committed first every refresh pass).

```
<passive:[10]>
<passive:[10,11,12]>
```
Two separate sources each carrying one of these tags: state 10 applies twice (once per source), 11
and 12 apply once each.

```
<uniquePassive:[10]>
<passive:[10,11,12]>
```
Same state ids, but the first source uses `uniquePassive`: state 10 now applies only once (unique
wins), 11 and 12 still apply once each.

**See also:** `<equippedPassive>`/`<uniqueEquippedPassive>`, `<hideFromPassiveList>`

---

### `<equippedPassive:[STATE_IDS]>` / `<uniqueEquippedPassive:[STATE_IDS]>`

**Applies to:**
equippable items (weapons, armors) only

**When:**
only while the item is actually equipped — removing the equipment removes the passive immediately,
unlike the always-on `passive`/`uniquePassive` family for non-equip sources

**Effect:**
identical stacking/uniqueness rules to `<passive>`/`<uniquePassive>` above, scoped to equip-while-worn
instead of possess-while-in-inventory.

```
<equippedPassive:[10,11]>
```
While this equipment is equipped, state ids 10 and 11 are applied. Unequipping it removes them.

**See also:** `<passive>`/`<uniquePassive>`

---

### `<hideFromPassiveList>`

**Applies to:**
States only

**When:**
always, for the state carrying the tag

**Effect:**
excludes the state from the player-facing Passives menu list while it still fully contributes its
traits in combat. Intended for implementation-only passive duplicates (e.g. stack amplifiers) that
shouldn't clutter the player's view.

```
<hideFromPassiveList>
```

**See also:** `<passive>`

---

## J-Passive-OTIB (`src/plugins/passive/ext/otib/`)

### `<otib:[STATE_ID]>` / `<otib:[STATE_ID, STATE_ID, ...]>`

**Applies to:**
Items (consumable — needs some occasion other than "Never" to actually be usable)

**When:**
the item is consumed (fires off the vanilla `consumeItem` hook)

**Effect:**
permanently grants the actor who consumed the item all listed STATE_IDs as passive states (fed
through J-Passive's own pipeline, so they're visible in Scene_Passive alongside every other passive
source). One-time only per item id, per actor — consuming a second copy of the same item does
nothing further (`isOtibUnlocked` guards re-granting). Enemies and other non-actor battlers never
participate; consuming an OTIB item on their behalf is a no-op by design. Stat effects live entirely
on the granted State's own Traits — this plugin does not patch param/xparam/sparam directly.

```
<otib:[42, 55]>
```
Consuming this item permanently grants both State 42 and State 55 to the actor who consumed it.

**See also:** `<passive>` (J-Passive core)

---

## J-Passive-Conditional (`src/plugins/passive/ext/conditional/`)

Requires J-ABS. Map battlers re-check gate/count rules on a throttled timer (configurable, default
15 frames); any passive refresh also re-evaluates immediately.

### `<passiveSourceRule:[KIND, PARAM?]>`

**Applies to:**
any database row that can carry a `<passive>` grant (skills, states, equip, class, actor, enemy)

**When:**
every passive-rule reconcile pass for the bearer

**Effect:**
gates EVERY passive this source grants behind KIND's condition — if the condition fails, none of this
source's passives apply. Threshold kinds use `*Above` (>=) / `*Below` (<=): `hp`/`mp`/`tp` are current
resource percent, `mhp`/`mmp`/`mtp` are flat max values, `{registryKey}Above/Below` are flat or
hundred-scale per the parameter registry, `allAllies{key}Above/Below` requires every allied JABS
battler (including self) to pass. Discrete kinds: `alliesNearby`, `enemiesNearby`,
`enemiesTargetingMe`, `hasState`, `negativeStateCount`,
`slotOnCooldown`/`slotOffCooldown`/`allOnCooldown`/`allOffCooldown`,
`sinceLastMoved`/`Hit`/`Attacked`, `movedWithin`/`hitWithin`/`attackedWithin` (frames).
`alliesNearby`/`enemiesNearby` take `[COUNT, RADIUS?]` and pass when at least COUNT are in range
(`>=`); `alliesNearbyBelow`/`enemiesNearbyBelow` take the same slots but pass when UNDER COUNT
(`<`) — use these for "nobody nearby" gates. RADIUS defaults to the plugin's
`default-proximity-tiles` param when omitted. `enemiesTargetingMe`/`enemiesTargetingMeBelow` use
the same `>=`/`<` split but are NOT proximity-scoped — they count opposing battlers that currently
have this battler as their live AI target, regardless of tile distance, so there is no RADIUS slot.

```
<passiveSourceRule:[allOffCooldown]>
<passiveSourceRule:[enemiesNearbyBelow, 1, 1]>
<passiveSourceRule:[enemiesTargetingMe, 1]>
```
The second example gates on "no enemies within 1 tile" (melee range). The third gates on "at
least one enemy currently has me targeted," independent of distance.

**See also:** `<passiveStateRule>`, `<passiveStateCount>`

---

### `<passiveStateRule:[STATE_ID, KIND, PARAM?]>`

**Applies to:**
same as `<passiveSourceRule>`

**When:**
same as `<passiveSourceRule>`

**Effect:**
same KIND vocabulary as `<passiveSourceRule>`, but scoped to gating just ONE state id from this
source instead of every passive the source grants.

```
<passiveStateRule:[12, hpBelow, 25]>
```
State 12 only applies from this source while the bearer's HP is at or below 25%.

**See also:** `<passiveSourceRule>`, `<passiveStateCount>`

---

### `<passiveStateCount:[STATE_ID, KIND, PARAM]>`

**Applies to:**
same as `<passiveSourceRule>`

**When:**
same as `<passiveSourceRule>`

**Effect:**
instead of gating on/off, contributes a variable STACK COUNT to STATE_ID based on KIND: `negativeStateCount`,
`alliesNearby` (excludes self), `enemiesNearby`, `enemiesTargetingMe` (not proximity-scoped — see
`<passiveSourceRule>`), `lessIsMoreHp`/`Mp`/`Tp` (more stacks the lower the resource),
`moreIsMoreHp`/`Mp`/`Tp` (more stacks the higher the resource), or `per-{registryKey}` (integer points
per stack from a parameter registry value).

```
<passiveStateCount:[12, lessIsMoreHp, 25]>
<passiveStateCount:[70, enemiesTargetingMe, 1]>
```
The second example grants state 70 one stack per enemy currently targeting this battler — pair it
with a state carrying a flat `pdr`/`mdr` param-rate trait so each stack chips away at incoming
damage, scaling automatically as enemies engage or disengage.

**See also:** `<passiveSourceRule>`, `<passiveStateRule>`

---

### `<autoApplyState:[STATE_ID, CONDITION, PARAM]>`

**Applies to:**
any database row that can carry a `<passive>` grant

**When:**
depends on CONDITION — see list below. PARAM is always the minimum frames between applies for that
source+state+condition combination, tracked per-bearer.

**Effect:**
applies a REAL JABS combat state (not a passive grant — do not also list the same state id in
`<passive:[...]>` on the same row, they're independent mechanisms) to the rule bearer whenever
CONDITION fires and the cooldown has elapsed. Conditions:
`time` (periodic while on the ABS map, interval = PARAM),
`hpDmg`/`mpDmg`/`tpDmg` (combat loss via `gain*` going negative — not skill MP/TP cost payment),
`anyDmg` (any of HP/MP/TP takes combat damage),
`whenCrit` (this battler is critically hit as the victim — not `onCritApply`),
`whenGlanced` (this battler suffers a glancing blow as the victim — an implicit partial parry that
still lands but for reduced damage; mutually exclusive with `whenCrit` on any single hit),
`negaStateAdded`/`posiStateAdded`/`anyStateAdded` (a `<type:negative>`-tagged / non-negative / any combat
state is added to this battler),
`onHealHp`/`Mp`/`Tp` (this battler's own resource is restored),
`onAllyHeal` (a battler within proximity of this one is healed, any resource),
`onKill` (this battler defeats an enemy),
`onDamageDealt` (this battler lands damage on an opposing battler),
`onWeaponHit` (narrower than `onDamageDealt` — only fires when the damage came from this battler's
Mainhand/Offhand slot, i.e. the basic attack or its combo chain, or from a skill carrying
`<countsAsWeaponHit>`; any other skill does not qualify, so an AoE nuke won't also proc a "swing"
follow-up on the whole map),
`onHealDealt` (this battler's action restores HP, MP or TP on a battler of its own side, itself
included; only a landed action counts, so unlike `onAllyHeal` it never hears natural regeneration,
lifesteal or a heal cascade),
`move` (PARAM = whole tiles moved per apply; requires J-Pixelistics),
`stand` (PARAM = frames standing still on the map before applying),
`enemiesNearby`/`alliesNearby`/`enemiesNearbyBelow`/`alliesNearbyBelow` — 4/5-value proximity
tuples, same shape and semantics as `<autoExecuteSkill>`'s proximity form below.

```
<autoApplyState:[50, time, 900]>
<autoApplyState:[57, onKill, 0]>
<autoApplyState:[BUFF_ID, stand, 120]>
<autoApplyState:[ACCURACY_BUFF_ID, enemiesNearbyBelow, 1, 30, 1]>
```
The last example applies a self-buff every 30 frames while no enemy is within 1 tile (melee range).

**See also:** `<autoApplyStateOnNearby>`, `<removeStateOnMove>` (the "stand" condition's natural pair)

---

### `<autoApplyStateOnNearby:[STATE_ID, KIND, MIN_COUNT, COOLDOWN_FRAMES, TRIGGER_TILES?]>`

**Applies to:**
same as `<autoApplyState>`

**When:**
pulse timer gated by COOLDOWN_FRAMES (tracked on the bearer, and started over by every pulse that
rolls for at least one target, whether or not STATE_ID landed) and a minimum nearby-battler count

**Effect:**
aura-style sibling of `<autoApplyState>` — instead of applying STATE_ID to the rule bearer, redirects
onto every battler currently in proximity. Only four KIND values do anything (every other
`<autoApplyState>` CONDITION has no proximity set to iterate and simply won't fire): `enemiesNearby`
targets nearby enemy JABS battlers, `alliesNearby` targets nearby allies excluding the bearer itself.
MIN_COUNT is the minimum number of battlers in range required for the pulse to fire at all — the
pulse then hits everyone currently in range, not just MIN_COUNT of them. Optional fifth TRIGGER_TILES
overrides the plugin's default proximity radius for this rule's gate only.

Each pulse rolls for STATE_ID on every battler in range at a full 100% chance, through J-ABS's state
application roll (see `<stateTypeResist>`), with the bearer as the roller: each target's State Rate,
`<stateTypeResist>` and, for a harmful STATE_ID, the LUK between bearer and target scale the chance, and
the bearer's lucky and cursed rolls go into every roll. A target's curse weighs on it by STATE_ID's own polarity: a
`<type:negative>` state is harm, so each curse is one more chance for it to land, and any other state
is help, so each curse is one more hurdle. The bearer's Accumulate Mode and Encore can land it on a
target more than once in a single pulse. A target that cannot take STATE_ID at all (immune, or holding
it as a passive) is never rolled for, and every landing checks the target's immunities on its own.

`enemiesNearbyBelow`/`alliesNearbyBelow` invert the gate — the pulse fires while UNDER MIN_COUNT
instead of at or above it — but the target set is the same proximity list the gate counts. A
MIN_COUNT of 1 (the "nothing nearby" case) can therefore gate-pass while resolving zero targets,
in which case the pulse rolls for nobody that tick. MIN_COUNT 2+ still reaches whatever stragglers
remain under the threshold.

```
<autoApplyStateOnNearby:[60, enemiesNearby, 1, 120]>
<autoApplyStateOnNearby:[61, enemiesNearbyBelow, 3, 120]>
```
The first: every 120 frames, if at least 1 enemy is within the default proximity radius, apply state
60 to every nearby enemy. The second: every 120 frames, if fewer than 3 enemies are within range,
apply state 61 to whichever enemies (0–2 of them) are still around.

**See also:** `<autoApplyState>`

---

### `<autoExecuteSkill:[SKILL_ID, CONDITION, PARAM]>`

**Applies to:**
same as `<autoApplyState>`

**When:**
same CONDITION vocabulary as `<autoApplyState>`, plus proximity kinds as a 4- or 5-value tuple:
`<autoExecuteSkill:[SKILL_ID, KIND, COUNT, FRAMES]>` with an optional fifth TRIGGER_TILES overriding
the default proximity radius for this rule's gate only. KIND is `enemiesNearby`/`alliesNearby`
(fires at or above COUNT in range) or `enemiesNearbyBelow`/`alliesNearbyBelow` (fires strictly under
COUNT — e.g. `[SKILL_ID, enemiesNearbyBelow, 1, FRAMES]` casts SKILL_ID only while no enemy is in
range).

**Effect:**
fires SKILL_ID as a real map skill through JABS `forceMapAction` — no MP/TP cost, no skill cooldown.
Victims may parry and retaliate normally. The payload skill owns its own radius, hitbox, and damage
formula. Do not tag the payload skill itself with `<autoExecuteSkill>` (depth-guarded, but still —
don't).

A rule fired by a hit (`onDamageDealt`, `onWeaponHit`) knows the battler that was struck, and a
`<direct>` payload lands on that battler's tile: an enchant's follow-up hits the foe the swing hit,
not whatever stands around the one swinging. A rule fired by a heal (`onHealDealt`) knows the battler
that was mended the same way. A payload with a `<castTime>` keeps that aim through its windup. Every
other payload, and every payload on any other condition, fires from its bearer.

A payload with a `<castTime>` winds up first. It takes its bearer's cast slot, so the map paints its
telegraph and counts the windup down exactly as for any cast, and it fires the moment the windup ends,
still with no cost and no cooldown. A bearer already deciding or casting something keeps it and skips
that firing; a timed or proximity rule tries again on the next frame, while an event-driven one (a hit,
a kill) lets that event pass.

```
<autoExecuteSkill:[1022, enemiesNearby, 1, 60]>
<autoExecuteSkill:[1023, enemiesNearbyBelow, 1, 60, 1]>
<autoExecuteSkill:[1024, whenGlanced, 0]>
<autoExecuteSkill:[1025, onWeaponHit, 0]>
```
The second casts skill 1023 every 60 frames while no enemy is within 1 tile. The third: "retaliate
on a glancing blow" — every time this battler is grazed, no throttle, fires skill 1024 as a real
map action from this battler's own position. There's no auto-aim at whoever landed the glance — the
payload skill's own hitbox/range decides who it reaches, as on every condition but the two hit-driven
ones, so a self-centered radial or facing-cone hitbox is what actually makes this read as a
"retaliation" against the attacker. The fourth is an enchant: every weapon hit fires skill 1025, and
if 1025 is `<direct>`, it lands on the foe that hit struck.

**See also:** `<autoApplyState>`, `<autoInflictState>`, `<countsAsWeaponHit>`

---

### `<countsAsWeaponHit>`

**Applies to:**
Skills

**When:**
each hit the skill lands on an opposing battler

**Effect:**
the skill's hits count as weapon hits, so they fire the caster's `onWeaponHit` rules
(`<autoApplyState>`, `<autoExecuteSkill>`) exactly as a basic attack's hits do, though the skill is
cast from a combat-skill slot rather than the Mainhand or Offhand. Meant for a weapon technique in all
but its slot, a blade flurry or a whip whirl, so whatever a swing sets off (an enchant's follow-up, a
per-swing buff) goes off on its hits too. Never put it on a payload a weapon-hit rule fires: that
follow-up would then count as a weapon hit itself and fire again off every hit it lands.

```
<countsAsWeaponHit>
```
On a whirling blade skill: while its caster's enchant carries
`<autoExecuteSkill:[267, onWeaponHit, 0]>`, every enemy each whirl hits also takes skill 267.

**See also:** `<autoExecuteSkill>`, `<autoApplyState>`

---

### `<autoInflictState:[STATE_ID, CONDITION, COOLDOWN_FRAMES]>`

**Applies to:**
same as `<autoApplyState>`

**When:**
`negaStateInflicted`/`posiStateInflicted`/`anyStateInflicted` (this battler inflicts a
negative-tagged / non-negative / any state onto someone else), `onKnockback` (one of this battler's
hits actually moves an enemy, knocked back or pulled in by `<pullForward>`; a hit that leaves it where
it stood, a hop in place included, fires nothing). COOLDOWN_FRAMES is the minimum frames between
rolls for this rule, started over every time STATE_ID is rolled for, whether or not it landed; 0 means
every time.

**Effect:**
unlike `<autoApplyState>` (targets the rule bearer) and `<autoApplyStateOnNearby>` (targets
proximity), this fires from an event involving an EXTERNAL battler — the rule bearer doing something
to someone else — and applies STATE_ID onto that same someone else. The bearer's own state-tracking
still credits the bearer as the inflictor of STATE_ID, matching who actually did it. Depth-guarded in
case STATE_ID is itself negative-tagged and would otherwise re-trigger this same rule on its own
application; the guard covers every landing of one roll, and a firing it refuses is never rolled for.

STATE_ID is rolled for at a full 100% chance, through J-ABS's state application roll (see
`<stateTypeResist>`), with the bearer as the roller: the target's State Rate, `<stateTypeResist>` and
for a harmful STATE_ID the LUK between bearer and target scale the chance, and the bearer's lucky and
cursed rolls go into the roll. The target's curse weighs on it by STATE_ID's own polarity, whatever set the rule off: a
`<type:negative>` STATE_ID is harm, so each curse is one more chance for it to land, and any other is
help, so each curse is one more hurdle. The bearer's Accumulate Mode and Encore can land it more than
once. A target that cannot take STATE_ID at all (immune, or holding it as a passive) is never rolled
for, and every landing checks the target's immunities on its own.

```
<autoInflictState:[70, negaStateInflicted, 0]>
```

**See also:** `<autoApplyState>`, `<autoExecuteSkill>`

---

### `<autoModifyCooldowns:[AMOUNT, CONDITION, THROTTLE_FRAMES, UNIT, RANGE?, TARGET_KEY?]>`

**Applies to:**
same as `<autoApplyState>`

**When:**
same condition framework as the rest of this family, but only a subset of conditions are currently
wired for this tag: `onKill` and `negaStateInflicted`/`posiStateInflicted`/`anyStateInflicted` (this
battler inflicts a negative-tagged / non-negative / any state onto someone else- the effect lands
back on the inflictor, not on the afflicted target). Other conditions (`whenCrit`, `onDamageDealt`,
`stand`, proximity kinds, etc.) parse correctly and pass validation, but will not fire because their
pump call sites haven't been wired for this manager specifically. THROTTLE_FRAMES is the usual
minimum-frames-between-dispatches gate.

**Effect:**
unlike every other tag in this family, this doesn't apply a state or fire a skill — it directly
mutates one or more of the bearer's own active skill-slot cooldowns in place. AMOUNT is signed:
negative reduces, positive increases. Only slots that are both equipped and currently mid-cooldown
(frames > 0) are touched; a slot that's already ready has nothing to modify.

UNIT (required): `percent` (AMOUNT is a percentage of each targeted cooldown's own full/total
duration, not whatever happens to remain right now — so a proc always refunds a consistent,
predictable chunk regardless of timing) or `flat` (AMOUNT is a literal frame count, applied
regardless of that skill's own length; 60 frames = 1 second at the default 60fps).

RANGE (optional, defaults to `all`): `single` (exactly one named slot; requires TARGET_KEY),
`combat` (the four combat-skill slots only), `all` (mainhand, offhand, tool, dodge, and all four
combat skills — deliberately excludes GCD/usable-item slots).

TARGET_KEY (required only when RANGE is `single`): an author-facing slot name — `mainhand`,
`offhand`, `tool`, `dodge`, or `skill1`-`skill4` (`combatskill1`-`4` also accepted); raw
`JABS_Button` keys pass through unchanged.

```
<autoModifyCooldowns:[-10, onKill, 0, percent, all]>
<autoModifyCooldowns:[-60, onKill, 0, flat, all]>
<autoModifyCooldowns:[-15, onKill, 0, percent, combat]>
<autoModifyCooldowns:[-25, onKill, 0, percent, single, mainhand]>
```
The first: on every kill, no throttle, -10% of full duration off every active mainhand/offhand/
tool/dodge/combat-skill cooldown. The second: same trigger/range, flat 60-frame (1 second) refund
regardless of each skill's own total duration. The third: restricted to the four combat-skill slots
only. The fourth: restricted to the mainhand slot only.

```
<autoModifyCooldowns:[-60, negaStateInflicted, 0, flat, all]>
```
Every time this battler lands a `<type:negative>`-tagged state on an opponent (via any means- a
skill, `<autoInflictState>`, etc.), no throttle: refund a flat 60 frames (1 second) off every active
mainhand/offhand/tool/dodge/combat-skill cooldown, on the inflictor.

**See also:** `<autoApplyState>`, `<autoInflictState>`

---

### `<removeOnSkillExecution:[STYPE_ID, CHANCE]>`

**Applies to:**
States only — tag lives on the state that may be removed, not on skills/equip

**When:**
this battler pays for a map skill it is executing: a decided cast, a dodge, or a channel's vessel.
A forced payload (an auto-executed skill, a retaliation, a channel's tick) never pays, so never
reaches it

**Effect:**
rolls CHANCE (1–100) once for the state, however many stacks it has. STYPE_ID 0 matches any skill
type. On success, peels a stack via `decrementStateStacks` (respects `loseAllStacksAtOnce` on this
state row). Fires once the skill's cost is paid, so a state it strips still shapes that cost (a
"next cast is free" buff really is free), and before damage resolves.

```
<removeOnSkillExecution:[7, 100]>
```
Guaranteed stack peel whenever this battler executes any skill of type 7.

**See also:** `<removeOnSkillResolution>` (fires later, at action expiry, not execution),
`<toggleStateOnSkillExecution>`

---

### `<toggleStateOnSkillExecution:[STATE_ID, STYPE_ID]>`

**Applies to:**
States only — usually a passive state, the rule's holder, naming the state it arms and spends

**When:**
this battler pays for a hardcast of type STYPE_ID that it is executing: any skill of that type that
costs MP, however long or short its cast. STYPE_ID 0 matches any skill type. A skill that costs no
MP, and a skill of another type, leave the named state alone

**Effect:**
arms STATE_ID when the battler lacks it, and spends it (removes it outright) when the battler
carries it, so those casts alternate: a plain cast, then one the armed state shapes, then a plain
one again. It runs once the cost is paid, so the spending cast's cast time was read with the state
on, and its cost was just paid with the state on, before the state goes. The spending cast never
arms it again. An armed state lapses on its own `<stateDuration>` if no cast spends it.

```
<toggleStateOnSkillExecution:[143, 4]>
```
A Red Mage's Dualcast, when state 143 carries `<castSpeedRate:[-300]>` and an MP-cost-rate of 0:
a Magecraft spell that costs MP arms 143, the next one is instant and free and spends it, and the
one after that arms it again. A cheap mover arms it, so the big nuke after it fires free.

**See also:** `<removeOnSkillExecution>`, `<onCastSelfState>`

---

### `<removeOnSkillResolution:[STYPE_ID, CHANCE]>`

**Applies to:**
States only — tag lives on the state that may be removed, not on skills/equip

**When:**
the action fired by this battler fully expires — after its last hit lands, or after it travels its
full duration without contacting any target

**Effect:**
same roll/peel mechanics as `<removeOnSkillExecution>`, but the timing difference matters: because
removal happens at expiry (after damage is already resolved), state traits such as ATK bonuses are
still present during the damage calculation for that cast — `<removeOnSkillExecution>` would have
already stripped them before damage.

```
<removeOnSkillResolution:[0, 25]>
```
25% chance to peel a stack when any fired action from this battler fully expires.

**See also:** `<removeOnSkillExecution>`

---

### `<removeStateOnMove:[STATE_ID]>`

**Applies to:**
States only — tag lives on the state doing the peeling

**When:**
the instant the bearer moves on the map

**Effect:**
unconditionally peels one stack from STATE_ID (or all stacks at once, if that state row has
`loseAllStacksAtOnce` set) — no chance roll, no stype filter, fires every single time the bearer
moves. Typically pairs with an `<autoApplyState>` `stand` rule for the same state id on the same
row: standing still builds the stack, moving strips it instantly, and the stand cooldown resets to a
full interval the moment you move again so the buildup can't restart immediately either.

```
<autoApplyState:[80, stand, 60]>
<removeStateOnMove:[80]>
```
On this same state row: standing still for 60 frames applies a stack of state 80. Taking even a
single step immediately strips it and resets the stand timer.

**See also:** `<autoApplyState>` (the `stand` condition)

---

## J-Passive-Affix (`src/plugins/passive/ext/affix/`)

Requires J-ABS. Policy layer: if a spawn event explicitly lists affix state ids via `<passive:[...]>`,
those win outright and no random rolling occurs for that spawn. Otherwise prefix/suffix are rolled
independently by chance + weighted pool.

### `<enemy-prefix>` / `<enemy-suffix>`

**Applies to:**
States only

**When:**
affix pool construction, at random-roll time for a spawned enemy

**Effect:**
marks this state as eligible to be selected as a random prefix (`enemy-prefix`) or suffix
(`enemy-suffix`) affix. A state needs one of these tags to be in the roll pool at all.

```
<enemy-prefix>
```

**See also:** `<affix-weight>`, `<tier-color-hex>`

---

### `<affix-weight:N>`

**Applies to:**
States (the prefix/suffix pool states)

**When:**
weighted random selection among pool members

**Effect:**
N is a positive integer weight — higher means more likely to be picked relative to other pool
members. Unweighted/untagged pool members presumably default to a weight of 1.

```
<affix-weight:10>
```
Ten times as likely as an affix with weight 1.

**See also:** `<enemy-prefix>`/`<enemy-suffix>`

---

### `<tier-color-hex:#RRGGBB>`

**Applies to:**
States (typically prefix-pool states)

**When:**
presentation only — map nameplate stripe, optionally HUD name row

**Effect:**
tints the map nameplate stripe (and optionally the HUD) when this prefix state is the selected tier
prefix on a spawned enemy. No tag means no stripe tint at all — this is opt-in presentation, not a
mechanical effect.

```
<tier-color-hex:#FF0000>
```

**See also:** `<enemy-prefix>`, `<affix-tier>`

---

### `<affix-tier:NUM>`

**Applies to:**
States (prefix-pool states)

**When:**
presentation only — map nameplate stripe, read off the first enemy-prefix passive state on the
battler, the same state the stripe color resolver finds

**Effect:**
sets how many pips the nameplate stripe is subdivided into, expressing the affix's rank at a glance.
NUM is 1 or greater. **No tag means 0**, which is not "no stripe" but "no subdivision" — a single
solid stripe, still tinted by `<tier-color-hex>` if present.

Purely cosmetic. Nothing mechanical reads this, so an enemy's actual strength comes from the passives
themselves rather than from the number here — they are only kept in step by the author.

```
<affix-tier:3>
```
Enemies rolling this prefix draw a three-pip stripe on their nameplate.

**See also:** `<tier-color-hex>` (what color that stripe is), `<enemy-prefix>`

---

### `<no-rng-passives>` / `<no-rng-passive-prefixes>` / `<no-rng-passive-suffixes>`

**Applies to:**
Enemies

**When:**
affix roll gate, before either slot rolls

**Effect:**
`no-rng-passives` blocks both prefix and suffix rolling entirely for this enemy. The two split
variants block just their one slot, leaving the other free to roll normally.

```
<no-rng-passive-prefixes>
```
Prevents rolling prefixes for this enemy, but suffixes may still roll.

**See also:** `<passive-affix-prefix-chance>`/`<passive-affix-suffix-chance>`

---

### `<named>`

**Applies to:**
Enemies

**When:**
whenever something asks whether an enemy is a mutant, such as a quest's mutant hunt

**Effect:**
Marks the enemy as a named: one of a kind, never just a regular enemy. A named always counts as a mutant, even
when it wears no affix and even when it is inanimate. Any other enemy counts as a mutant only when it wears an
affix, a prefix or a suffix, and is not inanimate, so grass, ore and hazards stay out of the hunt.

```
<named>
```
This enemy is a named, and counts as a mutant no matter what it wears.

**See also:** `<enemy-prefix>`/`<enemy-suffix>`, `<mutantDamage>`, `<namedLure>` (J-CAMods)

---

### `<mutantDamage:PERCENT>`

**Applies to:**
Actors, Classes, Weapons, Armors, States, Skills, Enemies: anything a battler's notes are read from

**When:**
damage roll, after every other part of the hit has been worked out

**Formula context:**
not a formula. PERCENT is a whole-number percent added on top of the hit; negatives and decimals are allowed.

**Effect:**
The battler deals PERCENT more damage to mutants (see `<named>` for what counts as one). Every source the
attacker carries adds together into one bonus, so two `<mutantDamage:50>` sources make +100%. It wraps the
finished hit, so it scales elemental rates, critical, variance and guard alike, and the result is rounded back
to a whole number. Heals are never scaled, and a hit against a regular enemy, or from a battler carrying no
bonus, passes through untouched.

```
<mutantDamage:100>
```
On an accessory: whoever wears it deals double damage to mutants.

**See also:** `<named>`, `<slayer:[ELEMENT_ID, PERCENT]>` (J-Elementalistics: the same idea keyed on an
elemental family instead)

---

### `<passive-affix-prefix-chance:PERCENT>` / `<passive-affix-suffix-chance:PERCENT>`

**Applies to:**
Enemies, Events (comment commands)

**When:**
affix roll, for the slot the tag names

**Formula context:**
not a formula — PERCENT is 0–100, decimals allowed.

**Effect:**
overrides the percent chance for that slot's roll. Resolution order (traced through
`getResolvedPassiveAffixPrefixChance`): event comment override wins if present, otherwise the enemy
note override, otherwise the plugin's default parameter. Within a single event page, if multiple
chance tags for the same slot are present, the LAST one (by comment iteration order) wins — verified
against the actual resolution code, not just asserted.

```
<passive-affix-prefix-chance:100>
```
Always rolls a prefix (unless blocked by `<no-rng-passive-prefixes>`/`<no-rng-passives>`, or
preempted by an explicit `<passive:[...]>` list).

**See also:** `<no-rng-passives>` family

---

### `<rewardMultiplier:[TYPE, VALUE]>`

**Applies to:**
States (affix states or any other state on the enemy), Enemies

**When:**
enemy is defeated, reward calculation

**Effect:**
TYPE is one of `exp`, `gold`, `sdp`, `ap`, `drops`; VALUE is a decimal multiplier (2.0 = double).
Multiple tags per note are supported, one per reward type. When an enemy has multipliers from both
its own note AND its states, they stack MULTIPLICATIVELY (verified in `getRewardMultiplierByType`:
starts at 1.0, multiplies in the enemy note's value if present, then multiplies in each state's value
in turn) — e.g. 1.5x from note × 2.0x from a prefix state = 3.0x total, not 3.5x. The `drops` type
specifically multiplies the drop CHANCE percentage (verified: folds into `getDropMultiplierBonus`,
which is applied against `drop.denominator` used as a percent), not the number of items rolled.

```
<rewardMultiplier:[gold, 1.5]>
<rewardMultiplier:[drops, 1.25]>
```
These two tags on the same state grant 1.5x gold and 1.25x drop chance when the enemy is defeated.

**See also:** `<dropMultiplier>` (J-DropsControl core — composes additively with itself and the
party's bonuses into one base multiplier; this plugin's `<rewardMultiplier:[drops, ...]>` then
multiplies on top of that whole base, verified in the aliased `getDropMultiplierBonus` override)

---

## J-Aptitude (`src/plugins/apt/core/`)

### `<aptitude:[SKILL_ID, REQUIRED_AP]>`

**Applies to:**
Actors, Classes, Weapons, Armor, States

**When:**
this source is currently active on the actor (equipped/afflicted/currently-applied class) — swapping
gear/class/states changes which sources are actively receiving AP

**Effect:**
this source becomes a "teacher" for SKILL_ID: as AP flows into it, once REQUIRED_AP is reached the
skill is learned. Multiple sources can teach the same skill independently — progress is tracked
per-source, and learning happens the moment ANY one source's requirement is crossed.
With J-Classes-Aptitude's Buy Class Skills on, a class sells SKILL_ID instead: REQUIRED_AP is its price,
paid from the AP the class banked while worn. That holds for a skill the class also lends through
`<unslottedSkills>`, and buying it is what keeps it in every other class.

```
<aptitude:[12,150]>
```
This source enables learning skill id 12 once the owner accumulates 150 AP through it.

**See also:** `<ap>`, `<aptMultiplier>`, `<unslottedSkills>`

---

### `<ap:AMOUNT>`

**Applies to:**
Enemies only

**When:**
enemy is defeated

**Effect:**
grants AMOUNT raw AP to the party (before `<aptMultiplier>` rate scaling), distributed into whichever
sources are currently active per actor. Gated by a level-difference threshold (plugin parameter,
`-1` disables the gate entirely) — if the killing actor is too many levels above the enemy, this is an
all-or-nothing block on the whole gain, not a partial scaling reduction. Also requires J-LevelMaster
loaded with level scaling enabled for the gate to apply at all.

```
<ap:6>
```
This enemy yields 6 AP upon defeat.

**See also:** `<aptitude>`, `<aptMultiplier>`, `<no:ap>`

---

### `<no:ap>`

**Applies to:**
Enemies only

**When:**
enemy is defeated

**Effect:**
refuses the AP the enemy would pay, whatever its `<ap:AMOUNT>` says, while every other reward it carries
is paid as usual. To refuse every reward at once, use J-ABS's `<noRewardPoints>`.

```
<no:ap>
```
Defeating this enemy pays its experience, gold and SDP points as usual, but no AP.

**See also:** `<ap>`, `<noRewardPoints>`

---

### `<aptMultiplier:AMOUNT>` / `<aptMultiplier:-AMOUNT>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, States

**When:**
every AP gain, as a rate applied to the raw amount

**Effect:**
same pattern as J-SDP's `sdpMultiplier` — AMOUNT is a whole-number percent (not a literal multiplier
like 1.3), all matching tags across the actor's active note sources sum together into one rate, then
apply once against the raw AP amount. Also stacks with any SDP panel bonus for the `apr` parameter
key, if J-SDP is loaded. Values can be negative to reduce gain.

```
<aptMultiplier:80>
<aptMultiplier:-30>
```
Combined: +50% AP gain (80 - 30 = 50).

**See also:** `<ap>`, `<sdpMultiplier>` (J-SDP — same pattern, different resource)

---

## J-Aptitude-Typed (`src/plugins/apt/ext/typed/`)

### `<aptitudeTyped:[SKILL_ID, REQUIRED_AP, DOMAIN, ID_OR_NAME]>`

**Applies to:**
Actors, Classes, Weapons, Armor, States

**When:**
same activation rules as core `<aptitude>` — only currently-active sources receive typed AP

**Effect:**
same as `<aptitude>`, but REQUIRED_AP must be earned specifically as DOMAIN/ID_OR_NAME-typed AP, not
plain AP. DOMAIN is one of `element`, `weapontype`, `skilltype`; ID_OR_NAME is that domain's id or
name. Doesn't matter whether the typed AP came from explicit `<apTyped>` tags or implicit inference —
both count identically toward the requirement.

```
<aptitudeTyped:[12, 150, element, fire]>
```
Enables learning skill 12 once the owner gains 150 points of "fire" element AP specifically.

**See also:** `<apTyped>`, `<aptitude>` (J-Aptitude core)

---

### `<apTyped:[AMOUNT, DOMAIN, ID_OR_NAME]>`

**Applies to:**
Enemies only

**When:**
enemy is defeated

**Effect:**
explicit typed AP grant — AMOUNT of DOMAIN/ID_OR_NAME-typed AP, independent of (and in addition to)
any implicit typed AP inferred from how the enemy was fought. Repeatable — multiple tags on one
enemy each grant independently.

**Bug history:** this tag's regex required 4 comma-separated values through a copy-paste from
`<aptitudeTyped>`'s regex, while the code and every documented example used only 3 — meaning the
documented form never matched at all, and the 4-value form that *did* match got destructured
incorrectly (values shifted by one slot, domain/id resolution garbled). Fixed the regex to the
correct 3-value shape; the documented examples below were always accurate, only the regex was wrong.

```
<apTyped:[6, element, fire]>
```
This enemy yields 6 fire-element AP upon defeat.

**See also:** `<aptitudeTyped>`, `<ap>` (J-Aptitude core — untyped equivalent)

---

## J-LevelMaster (`src/plugins/level/core/`)

Config (scaling multipliers, invariance ranges, level balancers, max level settings) lives in
`data/config.level.json`, not plugin parameters — required, boots crash without it. Author via
jmz-data-editor's Level board.

### `<lv:NUM>` / `<lvl:NUM>` / `<level:NUM>`

**Applies to:**
Enemies, States, Events (w/ JABS) — Actors, Classes, Skills, Weapons, Armors, States

**When:**
level computation for the bearer

**Effect:**
NUM can be negative. On an enemy directly: sets base level. On a state/class/skill/weapon/armor:
grants a +/- modifier stacked against the base level. On a JABS map event: overrides whatever level
the spawned enemy's database note would otherwise provide — the event is authoritative, the database
note is just the default. Level `0` is special: a battler at level 0 is treated as a "non-level," and
every scaling multiplier to/from it is forced to 1.0x regardless of the other party's level.

```
<level:4>
```
On an enemy directly, sets base level to 4. On a state applied to an enemy, grants +4 to base level.
On a JABS spawn event, overrides the enemy's level entirely.

**See also:** `<hideLevel>`, `<maxLevelBoost>`

---

### `<hideLevel>`

**Applies to:**
Enemies, Events (w/ JABS) — no effect on States

**When:**
level display, not level calculation

**Effect:**
displays `???` instead of the numeric level in the battler name. Purely cosmetic — doesn't affect any
scaling math.

```
<hideLevel>
```

**See also:** `<level>`

---

### `<learning:[SKILL_ID, LEVEL_LEARNED]>`

**Applies to:**
Enemies only

**When:**
the enemy's skill list is built

**Effect:**
gates SKILL_ID out of the enemy's available actions until the enemy reaches LEVEL_LEARNED. The skill
must still be present in the enemy's actions list in the database — this tag is a level-check guard
on top of that, not a way to grant skills the enemy doesn't otherwise have. Reliant on JABS-specific
skill-list resolution; won't work as-intended outside JABS without a compatible extension.

```
<learning:[210, 10]>
```
Skill 210 becomes available once this enemy is level 10 or higher.

**See also:** `<level>`

---

### `<maxLevelBoost:AMOUNT>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, States

**When:**
computing the actor's max level ceiling (beyond the database's 99 cap)

**Effect:**
AMOUNT (signed) modifies the actor's base "beyond max level" value, clamped at the configured
absolute cap (`trueMaxLevel`). Multiple tags across sources sum together.

```
<maxLevelBoost:+100> (on the actor)
<maxLevelBoost:-25> (on an equipped weapon)
```
Combined: +75 to base max level (100 - 25 = 75), still capped at the config's absolute max.

**See also:** `<mhpGrowthCurve>` family (below — the formulas that actually drive stat values once
you're past 99, this tag only controls how far past 99 you can go)

---

### `<{param}GrowthCurve:[FORMULA]>` (8 base params, `mhp` … `luk`) / `<mtpGrowthCurve:[FORMULA]>`

**Applies to:**
Classes only

**When:**
the 8 base-param tags: only evaluated beyond level 99 (levels 1–99 stay driven by the class's baked
`params[]` array from the database). `mtpGrowthCurve`: evaluated LIVE at every level, since MTP has no
`params[]` array at all — it's a J-Base/J-NaturalGrowth note-tag-only stat.

**Formula context:**
`a.level` only — no `b`, no `v`, unlike most other formula tags in this ecosystem.

**Effect:**
when present, the formula becomes the source of truth for that class/param's base value at the given
level, replacing `Game_Temp.buildBeyondMaxDataForClass`'s slope-extrapolation fallback entirely for
that combination. Untagged class/param pairs still fall through to the extrapolation guess. Primarily
authored via jmz-data-editor's Classes board (whose preview evaluates the identical formula/level
pairing the runtime does), but hand-authoring directly on a class note works too.

A curve is only ever the base. `mtpGrowthCurve` stands in for J-Base's configured base max TP, and
every `<maxTp>` tag, and every natural growth or buff to max TP, still adds on top of it.

J-Classes reads `mtpGrowthCurve` as the class's Max Tech curve, so the class scene measures a Max Tech
multiplier from it at level 99, the same way it measures a base parameter's from the baked curve.

```
<atkGrowthCurve:[20 + (a.level * 3)]>
```
Beyond level 99, this class's ATK follows `20 + (level * 3)` instead of the extrapolation fallback.

```
<mtpGrowthCurve:[a.level * 2]>
```
This class's base max TP is `level * 2`, evaluated live at every level, not just beyond 99. Gear,
states and natural buffs add on top.

**See also:** `<maxLevelBoost>` (controls how far past 99 an actor can go; this controls what stats
look like once they're there)

---

## J-Level-Sync (`src/plugins/level/ext/sync/`)

Requires J-LevelMaster (hooks `getLevel()`). Real `_level`/EXP/save data are never mutated — sync is
purely an overlay on the computed level. A plugin-command session (if active) always wins over a map
note, and only persists/clears explicitly — it survives map transfers.

### `<levelSync:N>`

**Applies to:**
Map notes

**When:**
map setup, if no sync session is currently active (a session ignores map notes entirely)

**Effect:**
activates content sync at level N (N must be > 0) for the duration of the map. Default mode is
cap-only: actors above N get clamped down to N for `getLevel()` purposes; actors already below N are
unaffected. Clears automatically on leaving a map that doesn't have this tag, provided no session is
running.

```
<levelSync:50>
```
Real level 90 fights as 50; real level 30 fights as 30 (unchanged) — cap-only.

**See also:** `<levelSyncUp>`

---

### `<levelSyncUp>`

**Applies to:**
Map notes — paired with `<levelSync:N>` on the same note, has no effect alone

**When:**
same activation window as `<levelSync:N>`

**Effect:**
switches from cap-only to uplevel (exact sync) mode: ALL actors fight at exactly N, including
underleveled ones that cap-only mode would otherwise leave alone.

```
<levelSync:50>
<levelSyncUp>
```
Real level 90 fights as 50; real level 30 also fights as 50 (boosted) — exact sync.

**See also:** `<levelSync>`

---

## J-ABS (`src/plugins/abs/core/`)

JABS: J's Action Battle System — real-time combat on the map. This is the largest plugin in the
repo; tags are grouped the same way `_annotations.js` groups them (enemy setup, skill setup,
combat resolution, states, AI, etc.) rather than alphabetically.

### `<enemyId:ENEMY_ID>`

**Applies to:**
Map events (comment command)

**When:**
the event is set up as a JABS enemy

**Effect:**
associates this event with the database enemy ENEMY_ID. Required for any event that should act as
an enemy — this is one of only two tags (with move speed) that isn't optional.

```
<enemyId:12>
```
This event acts as enemy id 12 from the database.

**See also:** `<sight>`, `<pursuit>`, `<moveSpeed>`, `<enemyIds>`

---

### `<enemyIds:[ENEMY_IDS]>`

**Applies to:**
Map events (comment command), beside `<enemyId>`

**When:**
each time the event is built: on map entry, on load, and on a respawn

**Effect:**
gives this spot a pool of enemies it may turn out to be, rolled by `<enemy-weight>`. Landing on the
spot's own `<enemyId>` leaves the page as authored, with every tag on it applying. Landing on anyone
else swaps in that enemy's whole page from the enemy map: its sprite, its speed and its comments, so
it arrives at its own default level rather than the spot's. The page's conditions stay the spot's, so
a time-gated spot stays time-gated whoever it rolls. List the spot's own id if it should ever roll
itself. Named ids must have an event on the enemy map. Nobody more than the
`defaultEnemyPoolLevelGap` plugin parameter (10 levels unless changed) above the party leader rolls in
place of the spot's own enemy, which always stands, whatever its level.

```
<enemyId:301>
<enemyIds:[301,302,303,304,305]>
```
This spot usually holds enemy 301, and can roll any of the other four.

**See also:** `<enemyId>`, `<enemy-weight>`, `<enemy-weight-override>`, `<enemy-pool-level-gap>`

---

### `<enemy-weight:WEIGHT>`

**Applies to:**
Enemies (database)

**When:**
a pooled spot rolls this enemy

**Effect:**
this enemy's chance in a pool, relative to everyone else in it. An enemy without the tag is never
chosen. The enemy actually placed on a spot ignores this and counts for the
`defaultEnemyPoolHomeWeight` plugin parameter instead, so a spot holding a rare enemy still mostly
holds that enemy.

```
<enemy-weight:8>
```
This enemy carries a weight of 8 in any pool that names it.

**See also:** `<enemyIds>`, `<enemy-weight-override>`

---

### `<enemy-weight-override:[ENEMY_ID, WEIGHT]>`

**Applies to:**
Maps (note box)

**When:**
a pooled spot on this map rolls enemy ENEMY_ID

**Effect:**
replaces that enemy's weight while on this map, the spot's own enemy included. A weight of 0 keeps
the enemy out of this map's rolls. One tag per enemy, one per line.

```
<enemy-weight-override:[302, 30]>
```
On this map, enemy 302 carries a weight of 30 in any pool that names it.

**See also:** `<enemyIds>`, `<enemy-weight>`, `<enemy-pool-level-gap>`

---

### `<enemy-pool-level-gap:GAP>`

**Applies to:**
Maps (note box)

**When:**
a pooled spot on this map rolls

**Effect:**
sets how many levels above the party leader a pooled spot on this map may roll in place of its own
enemy, replacing the `defaultEnemyPoolLevelGap` plugin parameter while on this map. A gap of 0 lets
nobody above the leader's own level roll there. The spot's own enemy is never measured, so it always
stands. Levels come from J-LevelMaster; without it the gap never applies.

```
<enemy-pool-level-gap:25>
```
On this map, a pooled spot may roll anyone up to 25 levels above the party leader.

**See also:** `<enemyIds>`, `<enemy-weight-override>`

---

### `<sight:RADIUS>`

**Applies to:**
Enemy events, Enemies (database default)

**When:**
always (passive perception check)

**Effect:**
RADIUS is the tile distance at which this enemy notices and engages the player. Ignores walls and
obstacles (x-ray vision). Event tag overrides database default.

```
<sight:4>
```
This enemy notices the player within 4 tiles, regardless of walls.

**See also:** `<pursuit>`, `<alertedSightBoost>`, `<visionMultiplier>`

---

### `<pursuit:RADIUS>`

**Applies to:**
Enemy events, Enemies (database default)

**When:**
while actively engaged in combat

**Effect:**
RADIUS is the tile distance this enemy will chase an engaged target — effectively "sight after
aggro." Typically larger than sight so enemies don't trivially disengage from one backward step.

```
<pursuit:8>
```
Once engaged, this enemy chases within 8 tiles before giving up.

**See also:** `<sight>`, `<alertedPursuitBoost>`, `<aiRole:sentinel>` (uses pursuit as home range)

---

### `<prepare:FRAMES>`

**Applies to:**
Enemy events, Enemies (database default)

**When:**
before the enemy's first action

**Effect:**
overrides the "Attack Speed" trait's implied wait timer with an explicit frame count before this
enemy takes its first action.

```
<prepare:60>
```
This enemy waits 60 frames (~1 second) before acting for the first time.

---

### `<alertDuration:DURATION>` / `<alertedSightBoost:RADIUS_BOOST>` / `<alertedPursuitBoost:RADIUS_BOOST>`

**Applies to:**
Enemy events, Enemies (database default)

**When:**
the enemy is struck from outside its sight/pursuit range

**Effect:**
triggers an "alerted" state for DURATION frames, during which sight and pursuit are boosted by the
given amounts so the enemy can navigate toward the attacker's believed location. Without this,
enemies can be cheaply picked off from outside their normal range.

```
<alertDuration:180>
<alertedSightBoost:6>
<alertedPursuitBoost:6>
```
Being struck from outside normal range alerts this enemy for 3 seconds, temporarily adding 6 tiles
to both sight and pursuit.

---

### `<visionMultiplier:VAL>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
always (sums across all active note sources)

**Effect:**
scales this battler's sight and pursuit radii by a percent offset from 100. VAL 50 = +50%, VAL -50
= half. Clamped so the result never drops below zero.

```
<visionMultiplier:50>
```
An enemy with base sight 4 wearing/afflicted-by this sees as if sight were 6.

---

### `<moveSpeed:SPEED>`

**Applies to:**
Enemy events, Enemies (database default)

**When:**
always

**Effect:**
overrides the native RMMZ event page move speed with a decimal value (e.g. 3.7), letting you tune
speed between the integer steps the editor allows. This is the second tag (with enemyId) that
isn't optional for enemy events.

```
<moveSpeed:3.7>
```
This enemy moves at speed 3.7, between the "3" and "4" native options.

---

### `<aiTrait:TRAIT>`

**Applies to:**
Enemy events, Enemies (database default)

**When:**
always (shapes skill selection every decision)

**Effect:**
tunes how this enemy chooses and uses skills. TRAIT is one of: `careful` (drops skills its target
resists, and first strips a positive state off its target when one of its skills aimed at the
opposition can remove it, a skill that purges buffs wholesale through `<purgeStates>` before any other),
`executor` (picks the skill most effective against its target, evenly among skills equally effective;
with J-ABS-Shield, first a skill that bypasses shields or bites into them while its target has a shield
up), `reckless` (never
basic-attacks, spams learned skills), `healer` (prioritizes healing nearby allies), `cleanser`
(removes negative states from allies with skills aimed at its own side), `buffer` (applies positive states to allies before
attacking), `tactical` (prefers skills that apply states, unless it is also an executor, whose
equally effective picks stay even; before anything else it casts a skill that follows up on a state
its target carries, see `<aiFollowUp>`, then a skill that cuts its target's cast when that cast can
be cut), or `berserker` (goes all-out below an HP threshold,
ignoring range/cooldown/efficiency). Multiple traits can stack on one enemy; careful/reckless
amplify the judgment of other traits when combined. `follower`/`leader` are also accepted as
backward-compatible aliases for the AI ROLE tags below.

```
<aiTrait:careful>
<aiTrait:healer>
```
A careful healer: avoids bad elemental matchups and picks the best-fit heal for the situation
rather than just the strongest one.

**See also:** `<aiRole:...>`, `<aiFollowUp>`

---

### `<aiRole:leader|follower|guardian|ward|solo|sentinel>`

**Applies to:**
Enemy events, Enemies (database default)

**When:**
always (governs coordination with teammates, not skill choice)

**Effect:**
defines how a battler coordinates with its team, distinct from AI traits (which govern skill
choice). A battler should only hold one role.
- `leader` — makes skill decisions on behalf of nearby followers using its own AI traits.
- `follower` — restricted to basic attack only until a leader is nearby, at which point the
  leader decides its skills for it.
- `guardian` — passive until a ward-role ally is struck, then engages the attacker. Engagement
  range defaults to the largest nearby ward's pursuit radius, or override with `<guardRange:N>`.
- `ward` — a passive trigger; no behavior of its own, just makes guardians react when it's hit.
- `solo` — ignores all coordination logic entirely.
- `sentinel` — engages within sight, but disengages and returns to its spawn point once the
  target leaves pursuit range of "home."

```
<aiRole: guardian>
<guardRange:6>
```
This guardian ignores fights until a ward is struck, then engages from up to 6 tiles away.

**See also:** `<aiTrait>`, `<guardRange>`

---

### `<guardRange:NUM>`

**Applies to:**
Enemy events, Enemies (database default)

**When:**
a `guardian`-role battler evaluates whether a threatened ward is close enough to answer for

**Effect:**
the maximum distance at which a guardian notices threatened wards and keeps pursuing their attacker,
overriding the normal pursuit radius. NUM is in tiles and may be fractional.

**Omitting it is not "no range."** A guardian with no tag falls back to the largest pursuit radius
among its allied wards — so the wards themselves decide the guardian's reach unless this tag takes
that decision away from them. Tag it when a guardian should cover more ground than its wards can see,
or less.

Meaningless on anything that is not a guardian.

```
<aiRole:guardian>
<guardRange:6>
```
This guardian answers for wards struck up to 6 tiles away, regardless of its wards' own pursuit
radii.

**See also:** `<aiRole>`, `<pursuit>`, `<sight>`

---

### `<teamId:TEAM>`

**Applies to:**
Enemy events, Enemies (database default)

**When:**
always

**Effect:**
assigns this battler to team TEAM, whose friendly/opposing relationships are defined in the
required `data/config.jabs.json` file (not the plugin params). Default assignment without this
tag: actors/party = team 0, enemies = team 1, inanimate battlers = team 2.

```
<teamId:2>
```
This battler is assigned to team 2 (inanimate by default convention).

---

### `<ignoreTeams:[TEAMS]>`

**Applies to:**
Actors, Classes, Enemy events, Enemies (database default)

**When:**
always

**Effect:**
this battler's AI leaves anything on the listed teams alone when choosing a target or a threat, until
that very battler strikes it or the party leader; a strike is remembered for the rest of the striker's
life. Hits still land both ways, and ignored battlers still count wherever foes are only tallied, such
as a "foes nearby" passive. On an actor, a tag on the class wins over the actor's own. An ally ordered
to charge still goes after whatever the leader is fighting.

```
<ignoreTeams:[3]>
```
This battler never picks a fight with anything on team 3, unless that very battler hits it or the leader.

---

### `<jabsConfig:noIdle|canIdle|noHpBar|showHpBar|hideStates|showStates|noName|showName|invincible|notInvincible|inanimate|notInanimate>`

**Applies to:**
Enemy events, Enemies (database default)

**When:**
always

**Effect:**
a family of boolean config-override tags for cosmetic/behavioral defaults: idle wandering
(default: 2-tile radius idle), HP bar visibility, active-state icon strip visibility, name label
visibility, invincibility (skills never connect), and `inanimate` (disables AI, movement,
knockback, and HP bar all at once — for pots, crates, environmental objects that shouldn't
think or move).

```
<jabsConfig:inanimate>
```
This event behaves as a non-thinking, non-moving prop rather than a combatant.

---

### `<respawn:[METHOD, PARAM]>`

**Applies to:**
Enemy events, Enemies (database default), World default (plugin parameter)

**When:**
the battler is defeated (the timer starts on death, immediately)

**Effect:**
schedules when this battler returns to the map after defeat. Until the moment arrives, the event
stays down — through map transitions, saves, and loads — then the battler reappears at its
authored coordinates while the player watches (no re-entry required). Resolution order is
`world default < enemy note < event comment`, so one particular placement can be rarer than its
siblings without touching the enemy. The world default ships as `seconds` / `120`, so an untagged
enemy returns two minutes after it dies; blanking the Default Respawn Method plugin parameter turns
the world default off, and untagged enemies go back to returning on the next map entry. Tagged
battlers are unaffected by that switch- they carry their own declaration either way.

METHOD names how the wait is measured; PARAM feeds that method. Core ships one method, and
J-ABS-Time registers the calendar methods:

| Method | Ships in | PARAM | Returns |
|---|---|---|---|
| `seconds` | J-ABS | positive whole seconds | after PARAM seconds of playtime |
| `game-minutes` | J-ABS-Time | positive whole minutes | after PARAM minutes on the game clock |
| `next-time` | J-ABS-Time | clock time as HMM/HHMM (`830`, `1430`) | the next time the clock reads that |
| `next-time-of-day` | J-ABS-Time | `moontide`/`dawn`/`morning`/`afternoon`/`evening`/`night` | when that time of day next begins |
| `next-day-of-week` | J-ABS-Time | `monday` … `sunday` | midnight on the next such weekday |
| `next-month` | J-ABS-Time | month number 1-12 | the first midnight of that month's next occurrence |
| `next-season` | J-ABS-Time | `spring`/`summer`/`autumn`/`winter` | the first midnight of that season's next occurrence |

**Two of these are durations, and they run on different clocks.** `seconds` counts playtime, which
is dependency-free and pauses exactly when the game does; `game-minutes` counts the J-TIME clock,
which runs at whatever rate that plugin is configured for and freezes whenever the clock is blocked.
A cooldown-flavoured wait wants the first; "the mushrooms need an hour to grow" wants the second.

**The `next-` prefix is the grammar, not decoration.** Every method carrying it names a moment on
the calendar and waits for that moment to come around again, strictly after the battler fell —
dying during the morning schedules tomorrow's morning, not the one already underway, and dying at
dawn schedules the morning a few hours later that same day. Every method *without* the prefix is a
plain duration. So a reader looking at a tag in an event comment can tell which kind of statement
it is without coming here to check, which is the entire reason the prefix exists.

`next-time` is the primitive the rest sit on: `next-time-of-day` resolves its phase name to the
hour that phase begins on and asks the same question. Use `next-time` when the hour you want is not
one of the six the phases start on — the phases tile the day in four-hour blocks from midnight, so
6am has no name but is a perfectly good appointment.

An unknown method (typo, or an uninstalled extension) warns via Diagnostics and tracks nothing.

**A defeat that turns its event into another battler owes no wait.** When the commands a death runs
flip a switch that brings the event to a page carrying a different battler (a crumbling wall's
second stage, a boss's next form), that battler stands up the moment the page turns. The wait
belonged to the battler that fell and leaves with its page; the next stage files its own when it is
defeated in turn. A defeat that turns the event to a page with *no* battler on it (a corpse, an
opened passage) keeps its wait, as it always has.

```
<respawn:[seconds, 90]>
```
This battler returns 90 seconds of playtime after its defeat.

```
<respawn:[next-time-of-day, morning]>
```
This battler returns the next time morning begins after its defeat. Defeated at 7:59am, it is back
a minute later; defeated at 8:01am, it waits nearly a full day.

```
<respawn:[next-time, 600]>
```
This battler returns the next time the clock reads 6am. Defeated at 4am, that is two hours later
the same night; defeated at 7am, it is tomorrow.

**See also:** `<noRespawn>`, `<respawnAnimation>`

---

### `<noRespawn>`

**Applies to:**
Enemy events, Enemies (database default)

**When:**
the battler is defeated

**Effect:**
this battler never returns. The permanence is recorded at death and survives every save from then
on — the world is allowed to be poorer for what the player did to it. Outranks any
`<respawn:[...]>` declaration on the same battler. Use a switch instead when the *event itself*
should become something else afterwards (a corpse, an empty throne); use this tag when a species
should simply be finite with the bookkeeping handled for you. The permanence belongs to the battler
that fell, not to the spot, so a death that turns its event to another battler's page stands that
battler up at once rather than holding it off forever.

```
<noRespawn>
```
Once defeated, this battler is gone for the rest of the playthrough.

**See also:** `<respawn>`, `<respawnAnimation>`

---

### `<respawnAnimation:ANIMATION_ID>`

**Applies to:**
Enemy events, Enemies (database default), World default (plugin parameter)

**When:**
the battler respawns on the map; with **J-Motion-ABS**, also whenever the event's page brings the
battler onto the map or takes it off again (a time window opening or closing, a switch flipping)

**Effect:**
plays animation ANIMATION_ID on the event as the battler returns, so a node shimmers back into
existence rather than blinking. Resolution order is `world default < enemy note < event comment`.
An id of 0 (the shipped default) plays nothing. Under J-Motion-ABS the same animation also opens
the fold an enemy turns into view or out of it with, so one tag governs every way a battler comes
and goes.

```
<respawnAnimation:12>
```
Animation 12 plays on this event as its battler returns.

**See also:** `<respawn>`, `<noRespawn>`

---

### `<noRewardPoints>`

**Applies to:**
Enemies only

**When:**
the enemy is defeated

**Effect:**
refuses every reward point the enemy would pay: experience, gold, and whatever an extension pays through
J-ABS's shared reward gate, which is SDP points from J-SDP and AP from J-Aptitude. Drops are loot rather
than points, so they still fall, which makes this the tag for harvest nodes, crates and anything else
that should yield only what it drops. To refuse a single reward instead, use one of the `<no:X>` tags.

```
<noRewardPoints>
```
Breaking this crate pays no experience, gold, SDP points or AP, but it still drops its loot.

**See also:** `<no:exp>` / `<no:gold>`, `<no:sdp>`, `<no:ap>`

---

### `<no:exp>` / `<no:gold>`

**Applies to:**
Enemies only

**When:**
the enemy is defeated

**Effect:**
refuses one reward while every other reward the enemy carries is paid as usual. With J-Level-Flat,
`<no:exp>` also stops the flat experience it pays by level difference, which never reads the enemy's own
experience. SDP points and AP have their own tags in their own plugins.

| Variant | Refuses |
|---|---|
| `<no:exp>` | experience |
| `<no:gold>` | gold |

```
<no:exp>
```
Defeating this enemy pays its gold, SDP points and AP as usual, but no experience.

**See also:** `<noRewardPoints>`, `<no:sdp>`, `<no:ap>`

---

### `<actionId:EVENT_ID>`

**Applies to:**
Skills, Items

**When:**
the skill is executed on the map

**Effect:**
associates the skill with EVENT_ID on the configured "action map" — the visual/collision
representation of the skill on the field.

```
<actionId:14>
```
Executing this skill spawns event 14 from the action map.

---

### `<duration:FRAMES>` / `<linger:FRAMES>`

**Applies to:**
Skills, Items

**When:**
while the skill's action event is alive on the map

**Effect:**
`duration` is how many frames the action event persists before expiring (minimum 8 frames,
regardless of the tag value). `linger` is how many frames the event spends fading out after
expiry instead of vanishing instantly (collision disabled during linger); default linger is 10
frames if omitted, 0 for instant disappearance.

```
<duration:30>
<linger:15>
```
This action's hitbox is live for 30 frames, then fades out over 15 more.

---

### `<cooldown:VAL>` / `<uniqueCooldown>`

**Applies to:**
Skills, Items

**When:**
after the skill is used

**Effect:**
`cooldown` is the frame count before the skill can be used again. By default, every equipped slot
carrying the same skill id shares that cooldown; `<uniqueCooldown>` makes each slot track its own
cooldown independently even if the skill id matches another slot.

```
<cooldown:120>
<uniqueCooldown>
```
This skill has a 2-second cooldown tracked per-slot, not shared across slots.

---

### `<noGlobalCooldown>` / `<ogcd>` / `<gcd:FRAMES>`

**Applies to:**
Skills, Items

**When:**
the skill triggers or is exempt from the optional battler-wide Global Cooldown (GCD)

**Effect:**
GCD is an optional lockout after using any skill whose skill type is in the plugin's whitelist
(dodge/tool always exempt). `<noGlobalCooldown>`/`<ogcd>` (same meaning) mark a skill as exempt
from stamping or being blocked by GCD. `<gcd:FRAMES>` overrides the default GCD length for this
specific skill when it does trigger GCD.

```
<gcd:90>
```
Using this skill locks out other GCD-participating skills for 90 frames instead of the default.

**See also:** `<cdr>`

---

### `<cdr:[FORMULA]>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
always (battler-wide, summed across all active note sources)

**Formula context:**
`a` = the battler being evaluated, `b` = 0, `v` = `$gameVariables._data`.

**Effect:**
sums to a single percent-point Cooldown Reduction stat that shrinks Global Cooldown length:
`Math.max(0, gcdFrames * (1 - cdr / 100))`. 100+ combined percent-points reduces GCD to 0 frames.

```
<cdr:[a.luk * 0.1]>
```
Grants CDR scaled off the battler's own LUK.

**See also:** `<gcd>`, `<per>`

---

### `<radius:VAL>`

**Applies to:**
Skills, Items

**When:**
always

**Effect:**
sets the tile-measured size of the skill's hitbox. Must be positive. Interpreted differently
depending on the `<hitbox:...>` shape (line length for line, `2 × radius + 1` tiles to a side for
square, etc.).

```
<radius:2>
```
A radius-2 hitbox — exact meaning depends on the hitbox shape in use.

**See also:** `<hitbox>`

---

### `<proximity:VAL>`

**Applies to:**
Skills, Items

**When:**
AI decision-making, and target resolution for `<direct>` skills

**Effect:**
the maximum tile distance a battler-to-target gap can be for this skill to be attempted (AI gate),
and — for `<direct>` skills — the search radius used to lock onto a target. Mandatory on every
`<direct>` skill. `<proximity:0>` matches nothing, it is not "uncapped."

Omitting the tag entirely is the opposite of `<proximity:0>`: it states no requirement, so the skill
is castable from any distance. Note the asymmetry — an explicit `0` is the tightest bound there is
and no caster ever satisfies it, because a battler can never share a tile with its target. An AI
holding a skill bounded that way walks up to its target and never fires it.

An AI battler walking into reach gives up once its steps stop landing for half a second (its
target's own body in the way, a step something refuses): still out of reach, it drops the skill and decides again.
One already in reach and only lining up a line, wall or narrow arc fires from where it stands.

```
<proximity:3>
<direct>
```
This direct skill only locks onto targets within 3 tiles.

**See also:** `<direct>`

---

### `<direct>` / `<directLock>`

**Applies to:**
Skills, Items

**When:**
execution — replaces the flying-projectile spawn behavior

**Effect:**
locks onto the nearest valid target within `<proximity:N>` and spawns the hitbox at the target's
tile instead of firing a projectile. `<direct>` snapshots the target's position at decision time
(gives a dodge window if the target moves during cast); `<directLock>` instead resolves position
at the moment of firing, removing that window. The two are mutually exclusive — `<directLock>`
wins if both are present. Target priority: `<directStateTarget>` match > explicit/last-hit target
> closest opponent > inanimate fallback. Direct skills can still be parried.

```
<proximity:4>
<directLock>
```
This skill always lands exactly where the target currently stands, with no dodge window.

**See also:** `<proximity>`, `<directStateTarget>`

---

### `<directStateTarget:STATE_ID>`

**Applies to:**
Skills, Items (requires `<direct>` and `<proximity:N>` on the same skill)

**When:**
target resolution for a `<direct>` skill

**Effect:**
prioritizes any in-proximity opponent afflicted with STATE_ID above all other targeting
candidates — the mechanism for "mark and follow-up" combo chains. Falls through to normal
priority once the state expires, is cleansed, or the target leaves proximity.

```
<direct>
<proximity:5>
<directStateTarget:12>
```
This skill snaps to whoever is marked with state 12, as long as they're within 5 tiles.

**See also:** `<direct>`

---

### `<projectile:VAL>` / `<formation:line|spray|cross|xburst|nova>`

**Applies to:**
Skills, Items

**When:**
execution (non-direct skills)

**Effect:**
`projectile` sets how many projectiles fire in parallel toward the caster's facing. `formation`
sets the direction pattern: line (straight), spray (W-shaped), cross (4 cardinal), xburst (4
diagonal), nova (all 8). `projectile` counts per spoke of the formation, so spray fires three for
each and nova fires eight for each. No hard cap on projectile count, but keep it reasonable for
performance. Each projectile is its own action, so on-cast payloads such as `<onCastExecuteSkill>`
fire once per projectile.

```
<formation:nova>
```
Fires 1 projectile outward in each of the 8 directions, 8 in all.

```
<projectile:2>
<formation:nova>
```
Fires 2 projectiles in each of the 8 directions, 16 in all.

---

### `<projectileDuration:PERCENT_POINTS>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
always (battler-wide, summed across all active note sources)

**Effect:**
a percent-point offset from the 100 baseline applied against how long ALL of this battler's map
actions persist, i.e. every `<duration:FRAMES>` skill this battler fires. Clamped to never drop
the resulting multiplier below 0.

```
<projectileDuration:50>
```
This battler's map actions last 150% as long as their base `<duration>` value.

---

### `<hitbox:circle|rhombus|arc|square|line|wall|cross>`

**Applies to:**
Skills, Items

**When:**
always

**Effect:**
the collision shape used by the skill's action event, always centered on the action event with
some exceptions. `circle`/`rhombus` grow with radius; `arc` is a forward wedge whose width is set
by `<degrees:VAL>` (default 180°); `square` is `2 × radius + 1` tiles to a side; `line` uses radius
as length (1 tile wide unless `<thickness:VAL>` says otherwise); `wall` is a bar directly ahead,
`2 × radius + 1` tiles across and 1 tile deep unless `<thickness:VAL>` says otherwise; `cross`
combines both axes. A skill with no `<hitbox>` tag collides, draws and pulses as a circle. All
projectiles from one skill share the same hitbox shape.

```
<hitbox:arc>
<degrees:120>
<radius:3>
```
A 120-degree forward wedge reaching 3 tiles.

**See also:** `<radius>`, `<degrees>`

---

### `<degrees:VAL>` / `<thickness:VAL>` / `<innerRadius:VAL>`

**Applies to:**
Skills, Items

**When:**
always (shape-modifier tags)

**Effect:**
`degrees` (1-359) sets the angular width of an `arc` hitbox only (ignored elsewhere), defaulting
to 180, a full forward hemisphere. `thickness` sets the full width of a `line` or of a `cross`'s
arms, or the depth of a `wall`, in tiles (1 when omitted), and affects only those three.
`innerRadius` carves a universal dead zone out of the middle of
any hitbox shape (a donut), measured from the target's center point; keep `radius - innerRadius`
at least 0.5 tiles since targeting precision bottoms out around there.

```
<hitbox:circle>
<radius:4>
<innerRadius:2>
```
A ring-shaped hitbox: hits between 2 and 4 tiles from the origin, nothing closer.

**See also:** `<hitbox>`, `<radius>`

---

### `<castTime:VAL>` / `<castAnimation:VAL>` / `<selfAnimationId:VAL>` / `<onCastAnimationId:VAL>`

**Applies to:**
Skills, Items

**When:**
before/during/at the moment of execution

**Effect:**
`castTime` is frames the battler must wait before the skill fires; `castAnimation` loops on the
caster during that wait. `selfAnimationId` plays on the caster once the skill's hit lands.
`onCastAnimationId` plays exactly once at the moment casting completes and the skill fires
(distinct from the looping cast animation) — good for a "release" flourish after a "charge-up".

```
<castTime:60>
<castAnimation:40>
<onCastAnimationId:41>
```
A 1-second cast that loops animation 40, then plays animation 41 once as the skill fires.

---

### `<channel:[SKILL_ID, TOTAL_DURATION]>` / `<channelTickSpeed:VAL>` / `<onChannelComplete:[SKILL_ID, ...]>`

**Applies to:**
Skills, Items

**When:**
execution — turns this skill into a "vessel" instead of running its own effects

**Effect:**
pays this skill's own cost once, then repeatedly executes SKILL_ID every `channelTickSpeed`
frames (default from plugin param) for TOTAL_DURATION frames total. The first tick fires after
the first interval elapses, not immediately. `onChannelComplete` fires one or more skills for
free, once, only if the channel runs its full duration uninterrupted.

```
<channel:[25, 180]>
<channelTickSpeed:30>
<onChannelComplete:[36]>
```
Fires skill 25 every 30 frames for 180 frames (6 executions total), then fires skill 36 for free
if nothing interrupted the channel.

---

### `<cannotMoveToInterrupt>` / `<interrupt:MAGNIFIER>` / `<thisCannotBeInterrupted>` / `<cannotBeInterrupted>`

**Applies to:**
`cannotMoveToInterrupt` and `thisCannotBeInterrupted`: Skills, Items (the casting/channeling
skill itself). `interrupt`: Skills, Items (an attacking skill). `cannotBeInterrupted`: Actors,
Classes, Enemies, Weapons, Armors, States (battler-wide).

**When:**
during another battler's cast/channel window

**Effect:**
casting/channeling is normally interruptible by self-movement or by getting hit with an
`<interrupt:MAGNIFIER>` skill — either way the in-flight skill never fires and a cooldown penalty
stamps onto its slot (full effective cooldown for self-interrupt, or that cooldown ×
MAGNIFIER/100 for an external interrupt). `cannotMoveToInterrupt` roots the caster in place so
movement can never self-interrupt. `interrupt:MAGNIFIER` is what an attacker needs to interrupt
someone else's cast on hit. `thisCannotBeInterrupted` makes one specific cast immune to external
interrupts. `cannotBeInterrupted` is a battler-wide immunity read from any of the battler's own
note sources, covering whatever it's casting.

```
<interrupt:200>
```
Landing this hit against a casting target doubles the cooldown penalty stamped on their
interrupted skill.

---

### `<pierce:[TIMES, DELAY]>`

**Applies to:**
Skills, Items

**When:**
execution — governs collision resolution

**Effect:**
TIMES is the total connection budget (including the first hit); DELAY is frames to wait between
connections. A skill can register at most one new connection per frame, so `DELAY:0` connects
every frame its hitbox overlaps valid targets. JABS ignores the database "repeats" field entirely
for both pierce and per-connection bonus hits.

```
<pierce:[3, 10]>
```
This skill can connect up to 3 times, with at least 10 frames between each connection.

**See also:** `<bonus-hits>`

---

### `<bonus-hits:VAL>` / `<bonus-hits:[FORMULA]>`

**Applies to:**
Skills, Items

**Formula context:**
`a` = the caster at the moment the action is created, `b` = 0, `v` = `$gameVariables._data`.

**When:**
each pierce-step connection

**Effect:**
adds extra battle-effect applications per target on a connection, stacking with the battler-side
`bonus-hits-*` family below. Accepts either a flat non-negative integer or a bracketed formula.
The combined total across every bonus-hits source is floored once at the very end — formulas
don't need their own `floor()`. If a parry triggers on the first application in a bundle, the
rest of that bundle is skipped for that target; guard runs (and mitigates) every application.

```
<bonus-hits:[a.luk / 10]>
```
Grants extra hit applications per connection scaled off the caster's own LUK.

**See also:** `<pierce>`

---

### `<knockback:VAL>`

**Applies to:**
Skills, Items

**When:**
on hit

**Effect:**
knocks the target back VAL tiles. See `<ignoreTerrain>` for how forced displacement handles
obstacles along the push path, and `<knockbackResist>`/`<proximityKnockback>` for defensive
counters.

**See also:** `<ignoreTerrain>`, `<knockbackResist>`, `<proximityKnockback>`

---

### `<ignoreTerrain>`

**Applies to:**
Skills

**When:**
whenever this skill forces displacement — knockback or pull-forward

**Effect:**
lets the displacement bypass terrain passability entirely, sailing over any tile — pits, gaps,
whatever — instead of stopping at the last passable tile.

**Absent by default**, which preserves knockback's terrain-respecting behavior. Tag it only where
sailing over the map is the intended effect, since it can deposit a battler somewhere the map's own
rules would never have allowed them to walk.

```
<knockback:4>
<ignoreTerrain>
```
Knocks the target back four tiles, across a pit if one is in the way.

**See also:** `<knockback>`, `<knockbackResist>`, `<proximityKnockback>`

---

### `<delay:[DURATION, TOUCHABLE, TRIGGER_RADIUS?]>`

**Applies to:**
Skills, Items

**When:**
execution — the action sits on the map before triggering

**Effect:**
DURATION is frames the action waits on the map before detonating (-1 = never auto-detonates —
must be paired with TOUCHABLE:true or it sits forever). TOUCHABLE (true/false) controls whether
walking into it triggers it early. Optional third value TRIGGER_RADIUS is a tile radius used
ONLY for touch-arming during the delay window — when omitted, touch-triggering falls back to the
action's normal hitbox. This lets a delayed action have a small touch-trigger space independent
of its actual detonation/hitbox size (e.g. a mine that's only steppable-on within 1 tile, but
explodes across a much larger AoE once it goes off).

```
<delay:[300, true]>
<delay:[300, true, 1]>
```
The first sits on the map for ~5 seconds, triggerable early by touch anywhere within the skill's
normal hitbox. The second does the same, but touch-arming only works within 1 tile — the
detonation itself still uses whatever AoE the skill's own hitbox tags define.

---

### `<combo:[COMBO_SKILL_ID, LINK_TIME?, EXPIRE_FRAMES?]>` / `<comboStarter>` / `<freeCombo>` / `<aiSkillExclusion>`

**Applies to:**
Skills, Items

**When:**
after this skill executes (combo), or at AI skill-selection time (starter/exclusion)

**Effect:**
`combo` makes COMBO_SKILL_ID pressable LINK_TIME frames after this skill fires (default 0), with
the window auto-clearing after EXPIRE_FRAMES from the opener's fire time (default 0 = no expiry,
stays open until the slot's base cooldown resets). By default a combo only opens on a landed hit;
`freeCombo` opens it immediately regardless of hit. AI ignores combo-tagged skills unless
`comboStarter` is present; `aiSkillExclusion` removes a skill from AI's random pool entirely
(good for combo-enders that should only be reachable via the chain). The opener's own cooldown
must exceed LINK_TIME or the combo is unreachable.

```
<combo:[5, 8, 60]>
<comboStarter>
```
An AI-usable opener that makes skill 5 pressable after 8 frames, auto-clearing after 60 total.

---

### `<aiFollowUp:[STATE_IDS]>` / `<aiFollowUpOnly>`

**Applies to:**
Skills

**When:**
an enemy AI with the `tactical` trait deciding its next action

**Effect:**
`aiFollowUp` names the states a skill follows up on: while its target carries one of them, a
tactical enemy casts this skill before anything but a combo already under way, ahead of interrupts,
support and ordinary picks. That is how a boss reads a combo off the field: one battler lays a
state, another cashes it in. `aiFollowUpOnly` makes an enemy save the skill for that moment: it
never comes up in an ordinary decision or as an interrupt, so it is never on cooldown when the
moment arrives, though a skill whose `<combo>` names it still chains into it. Unlike
`<aiSkillExclusion>`, a saved skill stays in the AI's pool. A skill saved this way on an enemy
without the tactical trait is cast only through such a combo. Ally AI does not read either tag.

```
<aiFollowUp:[2090]>
<aiFollowUpOnly>
```
This skill is cast only as a follow-up, and first, whenever its caster's target carries state 2090.

**See also:** `<aiTrait>`, `<aiSkillExclusion>`

---

### `<guard:[FLAT, PERCENT]>` / `<parry:VAL>`

**Applies to:**
Skills, Items with the configured "Guard Skill Type"

**When:**
while guarding is held (guard) / in the window right after guard is raised (parry)

**Effect:**
`guard` reduces incoming damage by PERCENT (applied first), then FLAT (both usually negative).
`parry` opens a VAL-frame "just guard" window that fully mitigates one incoming hit — window opens
when guarding starts and counts down; a successful parry stops guarding entirely (re-press to
parry again). Explicit parry (this tag) is distinct from JABS's implicit/passive parry
(attacker-pressure-vs-defender-pressure math that runs when not guarding/casting/dashing).

```
<guard:[-10, -25]>
<parry:12>
```
Guarding cuts 25% off, then 10 flat damage off the remainder; the first 12 frames of guard are a full
parry window.

**See also:** `<unparryable>`, `<per>`, `<ignoreParry>`

---

### `<counterGuard:[SKILL, CHANCE]>` / `<counterParry:[SKILL, CHANCE]>` / `<unparryable>`

**Applies to:**
Skills, Items (counterGuard/counterParry); Skills, Items (unparryable, on the attacking skill)

**When:**
a hit is guarded or parried

**Effect:**
fires SKILL back at CHANCE percent per guarded/parried hit. If both are available on the same
hit, counter-parry takes precedence over counter-guard. `unparryable` turns off implicit (passive)
parry for a skill, so the defender's pressure roll never parries it outright or turns it into a
glancing blow; a timed `<parry>` window still negates it, and a held `<guard>` still reduces it.

```
<counterParry:[7, 100]>
```
Every successfully parried hit fires skill 7 back at the attacker.

**See also:** `<parry>`, `<guard>`

---

### `<per:[FORMULA]>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
always (battler-wide, summed across all active note sources)

**Formula context:**
`a` = the battler being evaluated, `b` = 0, `v` = `$gameVariables._data`.

**Effect:**
sums to a single percent-point Parry Extension Rate stat that widens the `<parry:VAL>` window:
`Math.floor((1 + per / 100) * parryDuration)`.

```
<per:[a.agi * 0.2]>
```
Extends this battler's parry window scaled off their own AGI.

**See also:** `<parry>`, `<cdr>`

---

### `<guardSkillId:SKILL_ID>`

**Applies to:**
Weapons, Armors, Enemies

**When:**
always — read when the battler's guarding capability is resolved

**Effect:**
names the skill that guarding uses, and **granting it is what makes guarding possible at all**. It
lives independently of `<skillId>`/`<offhandSkillId>`: an offhand item with no guard skill declared
grants no guarding capability whatsoever, no matter what attack skill it or the mainhand provides.

Enemies have no equipment to hang a guard skill off of the way actors do, so the same tag on an enemy
is the direct, battler-level equivalent — tag an individual enemy to give it the ability to guard.

```
<guardSkillId:112>
```
Equipping this (or being this enemy) makes skill 112 the guard, and enables guarding.

**See also:** `<guard>`/`<parry>` (what the guard skill then does), `<guardInterval>`

---

### `<guardInterval:FRAMES>`

**Applies to:**
Skills used as a guard skill

**When:**
repeatedly, while the guard button is held

**Effect:**
re-executes the guard skill every FRAMES for as long as the stance is maintained. **This is how a
guard can do something other than reduce damage** — applying a state, paying an upkeep cost,
accumulating a shield. Without the tag a guard skill is evaluated once when the stance is raised and
simply mitigates.

```
<guardInterval:60>
```
While guarding, re-execute this skill once every 60 frames.

**See also:** `<guardSkillId>`, `<guard>`

---

### `<ignoreParry:PCT>` / `<thisIgnoreParry:PCT>`

**Applies to:**
`ignoreParry`: Actors, Classes, Enemies, Weapons, Armors, States. `thisIgnoreParry`: the executing
skill only

**When:**
always, on the **attacker** — `ignoreParry` summed across every one of their note sources,
`thisIgnoreParry` read from the swinging skill's own note

**Effect:**
ignores PCT percent of the defender's guard pressure. The two differ only in scope, and that is the
whole point of having both: `ignoreParry` is battler-wide, so a weapon or accessory carrying it cuts
through part of a guard no matter which skill is swinging, while `thisIgnoreParry` applies while that
one skill is swinging and at no other time.

```
<ignoreParry:25>
```
This battler's attacks always bypass 25% of the defender's guard pressure.

```
<thisIgnoreParry:100>
```
This particular skill ignores all of the defender's guard pressure, so it is never passively parried;
a held guard and a timed parry still work against it, and the battler's other skills are unaffected.

**See also:** `<guard>`/`<parry>`, `<unparryable>`, `<per>`

---

### `<retaliate:[SKILL_ID, CHANCE, TYPE?]>`

**Applies to:**
States, Skills, Items, Actors, Classes, Enemies, Weapons, Armors

**When:**
this battler is struck

**Effect:**
fires SKILL_ID immediately at CHANCE percent chance. Optional TYPE filters what triggers it: a hit
type (`physical`/`magical`/`certain`), or how the hit landed (`glancing` for a glancing blow that
landed, `critical` for a critical hit); omitted = any hit, landed any way. The payload skill's
damage formula gets three extra variables: `d`/`m`/`t` — the HP/MP/TP damage dealt by the
triggering hit (all default 0 outside a retaliation context, so referencing them is always safe).

```
<retaliate:[30, 100, physical]>
```
Payload skill formula `d * 0.3`, tagged `<unparryable>` — classic thorns: reflects 30% of
incoming physical HP damage back at the attacker.

---

### `<onOwnDefeat:[SKILL_ID, CHANCE]>` / `<onTargetDefeat:[SKILL_ID, CHANCE]>` / `<onDefeatedTarget>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States (onOwnDefeat/onTargetDefeat); Skills, Items
(onDefeatedTarget)

**When:**
this battler is defeated (onOwnDefeat) / this battler defeats a target (onTargetDefeat)

**Effect:**
fires SKILL_ID at CHANCE percent. `onOwnDefeat` is a parting shot on self-death (explode-on-death
enemies). `onTargetDefeat` is an execute/kill-flourish skill. `onDefeatedTarget`, placed on the
onTargetDefeat payload skill, spawns its action event at the defeated target's last position
instead of at the caster.

```
<onOwnDefeat:[66, 100]>
```
This enemy always detonates a parting skill when defeated.

---

### `<onEvadeApply:[STATE_ID, CHANCE]>` / `<onEvadeApplySelf:[STATE_ID, CHANCE]>` / `<onEvadeExecute:[SKILL_ID, CHANCE]>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
this battler evades an incoming attack

**Effect:**
`onEvadeApply` inflicts STATE_ID on the attacker who missed (retributive). `onEvadeApplySelf`
inflicts STATE_ID on the evader itself (rewards dodging). `onEvadeExecute` fires SKILL_ID with
the attacker seeded as the target (an AoE/self-scope skill ignores the seed).

Both state tags roll CHANCE through the state application roll (see `<stateTypeResist>`), with the
evader as the roller. An evasion is not a skill the evader uses, so only its battler-wide lucky and
cursed rolls go in. `onEvadeApply` meets the attacker's State Rate, `<stateTypeResist>` and, for a
harmful state, the LUK between evader and attacker; no action aims it, so the state decides how the attacker's curse weighs:
a `<type:negative>` state gets one more chance to land per curse, and any other has to clear each of
them. `onEvadeApplySelf` meets the evader's own State Rate and `<stateTypeResist>`, with no LUK edge
and its fate counted once. Accumulate Mode and Encore can land either more than once, and the
recipient's immunities are checked on every landing.

```
<onEvadeApplySelf:[9, 100]>
```
Successfully evading rolls a 100% chance to grant this battler a self-buff state.

---

### `<luckyRolls:[FORMULA]>` / `<thisLuckyRolls:[FORMULA]>` / `<cursedRolls:[FORMULA]>` / `<thisCursedRolls:[FORMULA]>`

**Applies to:**
`luckyRolls`/`cursedRolls`: Actors, Classes, Enemies, Weapons, Armors, States. `thisLuckyRolls`/
`thisCursedRolls`: Skills, Items.

**When:**
any on-chance roll involving this battler (hit, crit, state application and removal, parry, glance,
procs), and harm from the ground it stands on (region hazards and harmful region states)

**Formula context:**
`a` = the battler being evaluated, `b` = 0, `v` = `$gameVariables._data`.

**Effect:**
most JABS on-chance rolls are a "best of N": the roller succeeds if any of its chances lands, then
has to pass every extra hurdle as well. These tags are a battler's fate. Lucky rolls are good fate:
one more chance on each of this battler's own rolls (landing hits, applying states, crits, procs,
parries). Cursed rolls are bad fate, from every side: one more hurdle on each of this battler's own
rolls; one more chance for harm aimed at it to land (hits, crits, ailments, blessings stripped from
it, and the parries and glances of anyone it swings at); and one more hurdle for help aimed at it
(heals, buffs, cleanses). A battler aiming at itself counts its fate once. An action aimed at its
user's opponents is harm, and anything else it aims is help; when no action aims the roll (an aura or
inflicted payload, a spreading state, a state applied as another expires, a state an evasion applies),
the state decides: one carrying `<type:negative>` is harm, and any other is help. The `this*`
variants are skill-scoped, stacking on top of the battler-wide total while that skill is in use; a
roll made with no skill in hand reads the battler-wide totals alone. Another battler's roll aimed at
this one never reads its luck, but harm from the ground does: a region hazard or harmful region state
has no fate of its own, so each lucky roll its victim carries is one more roll it has to pass, each
curse one more chance for it to land, and it lands at most once a tick.

```
<luckyRolls:[Math.floor(a.luk / 20)]>
<cursedRolls:[2]>
```
The first grants one more chance per 20 points of this battler's own LUK. The second, Court
Disaster's curse, puts two more hurdles on everything its bearer tries, and gives every hit, crit
and ailment aimed at it two more chances to land.

**See also:** `<veryLucky>`, `<encoreRepeats>`, `<accumulate>`

---

### `<veryLucky>` / `<veryCursed>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
any on-chance roll where this battler is the roller, and harm from the ground it stands on

**Effect:**
boolean bypass flags rather than reroll counts — short-circuit the entire roll contest instead
of adding dice. `veryLucky` always succeeds; `veryCursed` always fails. Checked before reroll math
runs; if both are present on the same battler, lucky wins the tie (avoid stacking both). Against harm
from the ground (region hazards, harmful region states), `veryLucky` shakes off anything short of
certain and `veryCursed` takes anything with a chance at all; harm at 100% always lands and at 0%
never does, whatever either flag says.

```
<veryLucky>
```
This battler's on-chance rolls (as the roller) always succeed, no dice involved.

**See also:** `<luckyRolls>`

---

### `<encoreRepeats:[FORMULA]>` / `<accumulate>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
a successful on-chance proc (bonus hits, retaliate, on-evade, on-defeat, etc.) fires

**Formula context:**
`a` = the battler being evaluated, `b` = 0, `v` = `$gameVariables._data`.

**Effect:**
`encoreRepeats` is a battler-wide bonus to how many times a successful proc executes: normally 1,
becomes `1 + encoreRepeats`. `accumulate` changes how the underlying roll contest is scored — by
default it stops at the first success, but with this tag every positive roll in the contest is
counted, and that count feeds proc executions on top of (not instead of) encoreRepeats.

```
<encoreRepeats:[1]>
<accumulate>
```
Every successful proc fires at least twice, and gets extra executions per lucky roll beyond the
first success.

**See also:** `<luckyRolls>`

---

### `<skillHistoryBonus:[TYPE_ID, WINDOW, PCT, COUNT_MODE]>` / `<thisSkillHistoryBonus:[WINDOW, PCT, COUNT_MODE]>`

**Applies to:**
`skillHistoryBonus`: Actors, Classes, Enemies, Weapons, Armors, States. `thisSkillHistoryBonus`:
Skills, Items.

**When:**
every attack by the bearer (skillHistoryBonus) / only when this exact skill executes
(thisSkillHistoryBonus)

**Effect:**
scales damage by `1 + (PCT * COUNT / 100)`, where COUNT is read from a lookback WINDOW (seconds)
of this battler's recent skill execution history per COUNT_MODE: `all` (total matching
executions), `unique` (distinct skill ids), `streak` (consecutive matches from most recent,
stopping at the first non-match), or `distinct_types` (distinct skill type ids — pair with
TYPE_ID 0 for "any type"). `skillHistoryBonus` filters by TYPE_ID (0 = no filter);
`thisSkillHistoryBonus` is implicitly scoped to this skill's own id only.

```
<skillHistoryBonus:[7, 5, 5, streak]>
```
+5% damage per consecutive weapon-type-7 skill execution within the last 5 seconds.

---

### `<castTimeDamageBonus:N>` / `<thisCastTimeDamageBonus:N>`

**Applies to:**
`castTimeDamageBonus`: Actors, Classes, Enemies, Weapons, Armors, States. `thisCastTimeDamageBonus`:
Skills, Items.

**When:**
a skill with a resolved cast time > 0 lands direct HP/MP damage

**Effect:**
`bonusPct = sum(all N-per-second tags) × (resolvedCastFrames / 60)`, then
`finalDamage = round(baseDamage × (1 + bonusPct / 100))`. No cap. Does NOT apply to healing,
recovery, slip DoT ticks, or state-only skills. Faster cast speed (e.g. via J-ABS-Timing) reduces
the resolved cast duration and therefore reduces the bonus. The two tags stack additively.

```
<castTime:180>
<thisCastTimeDamageBonus:20>
```
A 3-second cast on this skill alone grants +60% damage from this tag (before any passive
castTimeDamageBonus also stacks on top).

---

### `<rangeBuff:N>` / `<rangeRate:N>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States (also accepted on a skill directly, but then
affects ALL of the bearer's outgoing actions, not just that skill)

**When:**
always — scales radius, proximity, AND thickness simultaneously for every action the bearer fires

**Effect:**
`rangeBuff` adds N tiles (flat, can be negative) before the rate multiplier. `rangeRate` is the
rate itself, not a delta — each tag contributes `(N - 1.0)` to an additive rate accumulator so
multiple rate tags stack additively rather than compounding: `finalValue = max(0, (base +
buffs) * (1.0 + sum(rate - 1.0)))`. Skipped entirely on any dimension the skill has no tag for
(a skill with no `<proximity>` is unaffected on that axis).

```
<rangeBuff:2>
<rangeRate:1.5>
```
+2 tiles flat, then 1.5x, applied to radius, proximity, and thickness on every outgoing action.

**See also:** `<radiusBuff>`, `<proximityBuff>`, `<thicknessBuff>`

---

### `<radiusBuff:N>` / `<radiusRate:N>` / `<proximityBuff:N>` / `<proximityRate:N>` / `<thicknessBuff:N>` / `<thicknessRate:N>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
always — same stacking math as `<rangeBuff>`/`<rangeRate>` but scoped to a single dimension

**Effect:**
axis-specific counterparts to `<rangeBuff>`/`<rangeRate>`: radius affects AoE splash only,
proximity affects direct-skill targeting reach only, thickness affects LINE/WALL width only. Each
stacks additively on top of any shared `<rangeBuff>`/`<rangeRate>` tags rather than replacing
them.

```
<radiusBuff:2>
<radiusRate:1.5>
```
+2 tiles then 1.5x, but only on AoE splash radius — targeting reach and line/wall width untouched.

**See also:** `<rangeBuff>`, `<rangeRate>`

---

### `<lootMagnetBuff:N>` / `<lootMagnetRate:N>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
always — widens the radius from which the bearer draws loot drops toward themselves

**Effect:**
same stacking math as `<rangeBuff>`/`<rangeRate>`, applied to the loot magnet radius instead of
action geometry: `finalRadius = max(0, (base + buffs) * (1.0 + sum(rate - 1.0)))`, where `base` is
the `loot.magnetRadius` value in `data/config.jabs.json`. Deliberately named "magnet" rather than
"radius" so it cannot be confused with `<radiusBuff>`, which scales AoE splash.

Only the party leader's radius is consulted, since only the player collects loot.

```
<lootMagnetBuff:8>
```
An accessory granting this pulls loot from 8 tiles further out than the configured baseline.

**See also:** `<rangeBuff>`, `<rangeRate>`

---

### `<thisRangeBuff:N>` / `<thisRangeRate:N>` / `<thisRadiusBuff:N>` / `<thisRadiusRate:N>` / `<thisProximityBuff:N>` / `<thisProximityRate:N>` / `<thisThicknessBuff:N>` / `<thisThicknessRate:N>`

**Applies to:**
Skills, Items only (read from this skill/item's own note — never the caster's `getAllNotes()`)

**When:**
always — same axes and stacking math as `<rangeBuff>`/`<rangeRate>` and their per-axis
counterparts, just scoped to a single skill

**Effect:**
self-scoped counterparts to `<rangeBuff>`/`<rangeRate>`/`<radiusBuff>`/`<radiusRate>`/
`<proximityBuff>`/`<proximityRate>`/`<thicknessBuff>`/`<thicknessRate>` — same "shared axis (all
three dimensions) vs per-axis" split, same additive-rate accumulator (`finalRate = 1.0 +
sum(rate - 1.0)` across every applicable tag, caster-wide and this-scoped combined), but read only
from the acting skill's own note instead of every note source on the caster. Stacks additively with
the caster-wide versions rather than replacing them — same "this"-tag pattern as
`<thisCastTimeDamageBonus>`.

```
<proximity:2>
<thisRangeBuff:2>
```
This skill alone reaches 2 extra tiles of targeting proximity (and radius/thickness, if tagged),
on top of whatever `<rangeBuff>` the caster carries from equipment/passives/etc.

**See also:** `<rangeBuff>`, `<rangeRate>`, `<radiusBuff>`, `<proximityBuff>`, `<thicknessBuff>`,
`<thisCastTimeDamageBonus>`

---

### `<perDebuffBuff:N>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
the caster's action resolves against a target

**Effect:**
adds N% bonus damage per `<type:negative>`-tagged state currently active on the target — total is N ×
debuff count, not a flat addition. Multiple tags sum their N first, then multiply by count.
Negative N acts as a penalty against debuffed targets instead. Applied before guard reduction
(guard still mitigates the amplified value, just less completely).

```
<perDebuffBuff:5>
```
+5% damage per negative-tagged state on the target — three debuffs active = +15%.

**See also:** `<bonusDamageIfState>`, `<type:CLASSIFIER>`

---

### `<bonusDamageIfState:[STATE_ID, PCT]>` / `<thisBonusDamageIfState:[STATE_ID, PCT]>`

**Applies to:**
`bonusDamageIfState`: Actors, Classes, Enemies, Weapons, Armors, States. `thisBonusDamageIfState`:
Skills, Items.

**When:**
the caster's action resolves against a target carrying STATE_ID

**Effect:**
adds PCT% bonus damage if the target has this specific state active. Multiple tags for the same
state id stack additively; different state ids each contribute independently. The `this*` variant
is skill-scoped instead of caster-wide, so the bonus doesn't leak across the rest of the kit.

```
<bonusDamageIfState:[13, 25]>
<bonusDamageIfState:[14, 25]>
```
+25% each if the target is paralyzed (13) and/or rooted (14) — up to +50% if both are active.

**See also:** `<perDebuffBuff>`, `<bonusDamageIfStateType>`

---

### `<bonusDamage:PCT>` / `<thisBonusDamage:PCT>`

**Applies to:**
`bonusDamage`: Actors, Classes, Enemies, Weapons, Armors, States. `thisBonusDamage`: Skills, Items.

**When:**
`bonusDamage`: every action the caster performs. `thisBonusDamage`: this specific skill is the
action being resolved.

**Effect:**
an unconditional flat percent damage bonus — no target-state or self-state requirement, just a
straight multiplier. `bonusDamage` reads from the caster's notes (actor, class, equips, states),
so a state authored with this tag boosts every action the caster performs while it's active;
`thisBonusDamage` is scoped to one skill instead. Multiple tags of either kind stack additively.

```
<bonusDamage:15>
<thisBonusDamage:20>
```
The first — authored on a state, say — gives the caster +15% damage on everything while that
state is active. The second makes one specific skill always deal +20% damage, regardless of
target state.

**See also:** `<bonusDamageIfState>`, `<bonusDamageIfSelfState>`

---

### `<bonusDamageIfTargetHpBelow:[THRESHOLD_PCT, PCT_PER_POINT]>` / `<thisBonusDamageIfTargetHpBelow:[THRESHOLD_PCT, PCT_PER_POINT]>`

**Applies to:**
`bonusDamageIfTargetHpBelow`: Actors, Classes, Enemies, Weapons, Armors, States.
`thisBonusDamageIfTargetHpBelow`: Skills, Items.

**When:**
the caster's action resolves against a target whose current HP is at or under THRESHOLD_PCT
(rounded whole-number percent of max HP)

**Effect:**
an execute-style bonus that scales continuously, not a flat one-time bonus. The gate opens once
the target's HP% is at or under THRESHOLD_PCT; once open, the bonus is PCT_PER_POINT × how many
percentage points under THRESHOLD_PCT the target currently is. `thisBonusDamageIfTargetHpBelow`
is skill-scoped instead of caster-wide. Multiple tags of either kind stack additively — including
multiple thresholds on the same source, e.g. a gentler ramp below 50% and a steeper one below 25%.

```
<bonusDamageIfTargetHpBelow:[50, 2]>
```
| Target HP | Bonus |
|---|---|
| 51% | 0% (gate not open) |
| 50% | 0% (just crossed) |
| 30% | +40% |
| 10% | +80% |

**See also:** `<bonusDamage>`, `<bonusDamageIfState>`

---

### `<bonusDamageIfStateType:[TYPE, PCT]>` / `<bonusDamagePerStateType:[TYPE, PCT]>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
the caster's action resolves against a target carrying a state with a matching `<type:TYPE>`
classifier

**Effect:**
`bonusDamageIfStateType` is a presence check — PCT applies once if the target has ANY state
carrying TYPE, regardless of how many. `bonusDamagePerStateType` instead multiplies PCT by the
count of distinct matching states. Both match TYPE case-insensitively; multiple tags for
different TYPEs contribute independently.

```
<bonusDamagePerStateType:[poison, 10]>
```
+10% per distinct poison-typed state on the target — two active poison states = +20%.

**See also:** `<stateTypeResist>`, `<stateTypeImmune>`

---

### `<pierceDamageRateIfStateType:TYPE>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States, Skills (any of the battler's own note sources; a
skill counts while the battler knows it, on every hit)

**When:**
the caster's physical or magical hit lands on a target already carrying a state with a matching
`<type:TYPE>` classifier

**Effect:**
the target takes the hit as though it resisted none of it: its PDR (against a physical hit) or MDR
(against a magical one) counts as no lower than 100%. A rate below that, resistance or outright
immunity, rises to 100%. A rate already at or above 100% is a vulnerability and stands, the same way
`<pierceElement>` never touches a weakness, and a certain hit meets neither rate to begin with.
Heals are never pierced. TYPE matches case-insensitively and, like `<bonusDamageIfStateType>`, this is
a presence check: one matching state is enough, and several tags naming different types pierce on any
one of them. It reaches every path a hit's damage takes, J-ABS-Formula packets included, but not
`<noDamage>`, which is immunity rather than a damage rate. So an invulnerability window built from 0%
rates opens to a pierced hit, while one built from `<noDamage>` stays shut.

A hit's damage is rolled before its effects land, so the hit that inflicts the state isn't pierced by
it. A J-ABS-Formula on-hit packet riding that same hit is, when the state comes from an Add State
effect, since those packets fire after the hit's effects.

```
<pierceDamageRateIfStateType:cc>
```
On a passive state: while a target carries any `cc`-typed state, this battler's hits ignore its PDR and
MDR resistance. A crab at 60% PDR takes full physical damage while it's crowd-controlled, and a
softened foe at 125% still takes 125%.

**See also:** `<bonusDamageIfStateType>`, `<pierceElement>`, `<noDamage>`

---

### `<bonusDamageIfSelfState:[STATE_ID, PCT]>` / `<thisBonusDamageIfSelfState:[STATE_ID, PCT]>`

**Applies to:**
`bonusDamageIfSelfState`: Actors, Classes, Enemies, Weapons, Armors, States.
`thisBonusDamageIfSelfState`: Skills, Items.

**When:**
the caster's action resolves while the caster itself carries STATE_ID

**Effect:**
sibling to `<bonusDamageIfState>` but checks the caster's own active states instead of the
target's — "empowered while buffed" kits. The `this*` variant is skill-scoped, layering on top of
the caster-wide tag rather than replacing it.

```
<thisBonusDamageIfSelfState:[22, 40]>
```
This skill deals +40% damage only while the caster carries state 22 (e.g. a "Shadow Form" buff).

---

### `<bonusDamagePerStateStack:[STATE_ID, PCT]>` / `<thisBonusDamagePerStateStack:[STATE_ID, PCT]>`

**Applies to:**
`bonusDamagePerStateStack`: Actors, Classes, Enemies, Weapons, Armors, States.
`thisBonusDamagePerStateStack`: Skills, Items.

**When:**
the caster's action resolves against a target currently tracked as afflicted by STATE_ID

**Effect:**
adds PCT% bonus damage per current stack of that exact state on the target — stack depth, not
distinct-state count. Contributes nothing if the target isn't currently tracked as afflicted by
STATE_ID. The `this*` variant is skill-scoped — it reads only from the executing skill's own
note, layering on top of the caster-wide tag rather than replacing it.

```
<bonusDamagePerStateStack:[8, 8]>
```
+8% per stack of state 8 (e.g. Bleed) — 3 stacks = +24% bonus damage on this hit.

```
<thisBonusDamagePerStateStack:[8, 15]>
```
A finisher that punishes stacked Bleed harder than the caster's baseline kit does: +15% per
stack, but only on this skill.

**See also:** `<bonusDamagePerStateType>`, `<stackMax>`

---

### `<bonusDamageForMyStateCount:PCT>` / `<thisBonusDamageForMyStateCount:PCT>`

**Applies to:**
`bonusDamageForMyStateCount`: Actors, Classes, Enemies, Weapons, Armors, States.
`thisBonusDamageForMyStateCount`: Skills, Items.

**When:**
the caster's action resolves against a target carrying states this exact caster applied

**Effect:**
adds PCT% bonus damage per distinct state on the target that this caster (specifically) is the
source of — always live regardless of which skill is executing. The `this*` variant reads only
from the executing skill's own note, stacking on top of the caster-wide tag.

```
<thisBonusDamageForMyStateCount:15>
```
+15% per distinct state this caster personally applied to the target — 3 such states = +45%.

---

### `<vulnerabilityPerAuthoredStateStack:PCT>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States.

**When:**
any attacker's action resolves against a target carrying stacks of a state that this tag's
holder (not the current attacker) originally applied.

**Effect:**
adds PCT% bonus damage per current stack of every tracked state on the target whose source is
this tag's holder — collected by whoever is dealing damage right now, regardless of who that is.
Unlike every other `bonusDamage*` tag in this family, this one is not read from the current
attacker's notes; it is read from each tracked state's own source battler. This lets one
battler's applied debuffs become a standing vulnerability the whole party can exploit, even if
that battler isn't the one currently attacking.

```
<vulnerabilityPerAuthoredStateStack:10>
```
+10% damage from anyone, per stack of any state this battler has applied to the target. 3 stacks
of a Bleed this battler applied = +30% bonus damage on any ally's hit.

**See also:** `<bonusDamagePerStateStack>`, `<bonusDamageForMyStateCount>`

---

### `<applyStateOnExpire:[STATE_ID, CHANCE]>`

**Applies to:**
States

**When:**
the state expires naturally (frame-counter reaches zero) — NOT forced removal (dispel, script
call, KO, food-chain strip)

**Effect:**
applies STATE_ID to the same battler at CHANCE percent, inheriting the same source battler as the
expiring state, and the skill that applied it. This distinction (natural vs. forced) is intentional —
removing a chain state early does not cascade the chain forward. Only the first tag per state is read.

The source rolls CHANCE against the afflicted battler through the state application roll (see
`<stateTypeResist>`): the afflicted battler's State Rate, `<stateTypeResist>` and, for a harmful state,
the LUK between them weigh on the chance, and the source brings its lucky and cursed rolls, joined by the skill's own when a
skill applied the expiring state. No action aims the follow-up, so STATE_ID decides how the afflicted
battler's curse weighs: a `<type:negative>` follow-up gets one more chance to land per curse, and any
other has to clear each of them. A state the afflicted battler applied to itself rolls its follow-up
against its own resistances, with no LUK edge and its fate counted once. Accumulate Mode and Encore can
land the follow-up more than once, and the afflicted battler's immunities are checked on every landing.
The tag is read off the expiring state as the afflicted battler sees it, so a J-Extend extension state
layered onto it can change the follow-up it names.

A STATE_ID carrying `<immuneToFate>` rolls once and plainly: CHANCE still meets the afflicted battler's
State Rate, `<stateTypeResist>` and, for harm, LUK, but no lucky or cursed rolls, `<veryLucky>`,
`<veryCursed>`, Accumulate Mode or Encore weigh on it, so it lands once at most. Food chains tag their
phases this way.

```
<applyStateOnExpire:[15, 50]>
```
A "Burning" state that naturally expiring has a 50% chance to leave behind state 15 (e.g.
"Scorched").

---

### `<purgeStates:[TYPE, ALLOW_DEATH, COUNT]>` / `<noLogs>`

**Applies to:**
`purgeStates`: Skills, Items. `noLogs`: States.

**When:**
a `<purgeStates>` skill lands a hit (parried/evaded hits do not trigger it)

**Effect:**
strips COUNT states from the target, highest priority first. TYPE filters by polarity: `negative`
(default, only `<type:negative>`-tagged states), `positive` (states not tagged `<type:negative>`), or `all`.
ALLOW_DEATH (default false) controls whether the death state (id 1) is eligible. All three
parameters are optional with sensible defaults. `<noLogs>`, placed on a state, suppresses that
specific state's removal from being written to the text log when purged.

```
<purgeStates:[all, false, 3]>
```
A cleanse burst: strips up to 3 states of any polarity (never death) from the target.

---

### `<spread:[CHANCE, RANGE]>` / `<viral>` / `<spreadTick:FRAMES>` / `<spreadPerTick:N>` / `<spreadPreferUnafflicted>` / `<spreadSkipAfflicted>`

**Applies to:**
States

**When:**
on a spread pulse cadence, independent of slip/regen ticks

**Effect:**
tracked states can spread to nearby battlers (buffs and debuffs both qualify). CHANCE is rolled
independently per candidate each pulse; RANGE is tile distance. Spread uses the original source
battler from when the state was first applied, and the skill it applied the state with. `viral`
widens candidates to all battlers in range instead of just same-side allies. `spreadTick` sets frames
between pulses (default from plugin param, usually 30). `spreadPerTick` caps the battlers a pulse
lands on: a battler counts once however many times the state lands on it, and one it misses does not
count. `spreadPreferUnafflicted` tries unafflicted battlers first (closest-first);
`spreadSkipAfflicted` never re-spreads to a battler that already has the state.

The original source rolls CHANCE against each candidate through the state application roll (see
`<stateTypeResist>`): the candidate's State Rate, `<stateTypeResist>` and, for a harmful state, the LUK
between them weigh on the chance, and the source brings its lucky and cursed rolls, joined by the skill's own when a skill
applied the state. No action aims a spread, so the state decides how the candidate's curse weighs: a
`<type:negative>` state gets one more chance to land per curse, and any other has to clear each of
them. Accumulate Mode and Encore can land the state on one candidate more than once. A battler the
state cannot be added to, such as one immune to it, is never a candidate.

```
<spread:[25, 3]>
<spreadTick:60>
<spreadSkipAfflicted>
```
A contagion state: 25% chance per nearby battler within 3 tiles every second, never re-infecting
someone who already has it.

---

### `<skillId:SKILL_ID>` / `<offhandSkillId:SKILL_ID>` / `<offhandEligible>`

**Applies to:**
Weapons, Armors (skillId, offhandSkillId); Skills (offhandEligible)

**When:**
equip-slot resolution / offhand assignment

**Effect:**
`skillId` designates what skill an equipped item grants to its slot. `offhandSkillId`, placed on
a mainhand weapon, overrides what the offhand slot resolves to for two-handed-but-still-active
weapons (also bypasses RMMZ's "Seal Equip: Offhand" trait, unlike a bare seal). Offhand
resolution precedence: native offhand seal (unless overridden) > player pin > mainhand's
offhandSkillId > offhand item's own skillId > nothing. `offhandEligible`, placed on a skill, opts
it into the player-assignable offhand pin list regardless of skill type — generic learned weapon
skills are NOT eligible by default.

```
<skillId:14>
<offhandSkillId:15>
```
This weapon grants skill 14 to mainhand, and overrides the offhand to skill 15 (e.g. a spear that
keeps a thrust action even while two-handed).

**See also:** `<skillTransform>`

---

### `<knockbackResist:VAL>` / `<proximityKnockback:[RADIUS, PCT]>` / `<knockbackAmp:PCT>` / `<thisKnockbackAmp:PCT>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States (knockbackResist, proximityKnockback, knockbackAmp);
Skills, Items (thisKnockbackAmp)

**When:**
receiving knockback (resist) / dealing knockback (the other three)

**Effect:**
`knockbackResist` cancels VAL percent of any incoming knockback, summed across everything the
battler carries; a total of 100 or more makes the battler immune, so it does not even hop in place,
and a J-ABS-Tools `<pullForward>` pull answers to the same resistance. The other three all amplify
outgoing knockback and sum into one combined percent before being applied as a single multiplier:
`proximityKnockback` scales by PCT percent per opposing battler found within RADIUS tiles,
evaluated fresh against the live battlefield each hit (allies within RADIUS don't count);
`knockbackAmp` is an unconditional flat PCT, no proximity requirement, read from any of the
caster's note sources; `thisKnockbackAmp` is the skill-scoped sibling of `knockbackAmp`, read
from the executing skill's own note only. Multiple tags of any of these three (different
sources/radii) all sum independently.

```
<proximityKnockback:[4, 25]>
<knockbackAmp:50>
<thisKnockbackAmp:20>
```
+25% outgoing knockback per opposing battler within 4 tiles of this caster, plus an unconditional
+50% from the caster-wide tag, plus +20% more whenever this specific skill lands — all three sum
into one multiplier for that hit.

**See also:** `<knockback>`, `<ignoreTerrain>`

---

### `<bonus-hits-global:VAL>` / `<bonus-hits-basic:VAL>` / `<bonus-hits-skill:VAL>` (+ formula variants)

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**Formula context (bracketed variant):**
`a` = the battler carrying the tag, `b` = 0, `v` = `$gameVariables._data`.

**When:**
every pierce-step connection, stacking with `<bonus-hits:VAL>` on the executing skill

**Effect:**
battler-wide counterparts to the skill-note `<bonus-hits>` tag: `global` applies to every JABS
action; `basic` applies only to basic attacks (mainhand/offhand for actors, the enemy's
designated basic attack); `skill` applies only to non-basic skills. All three accept a flat
integer or a bracketed formula, same floor-once-at-the-end behavior as the skill-note variant.

```
<bonus-hits-basic:[a.luk / 10]>
```
Basic attacks only get extra hit applications per connection scaled off this battler's own LUK.

**See also:** `<bonus-hits>`, `<pierce>`

---

### `<hideFromJabsMenu>`

**Applies to:**
Skills, Items

**When:**
the JABS quick menu's dodge/combat/tool assignment lists are built

**Effect:**
excludes this skill/item from the slot-assignment menu it would otherwise appear in. Still
appears normally in the main menu; only the JABS quick-menu assignment list is affected.

```
<hideFromJabsMenu>
```
This skill can't be assigned via the quick menu, but is unaffected everywhere else.

---

### `<jabsTool>`

**Applies to:**
Items

**When:**
the JABS quick menu's tool vs. usable-item lists are built

**Effect:**
marks an item as belonging in the tool slot (hookshots, bombs) rather than the usable-item slot.
Without this tag an item is a consumable by default. The tag alone isn't sufficient — Item Type
must also be "Regular Item" and Occasion must be "Always" for the item to populate either menu at
all; `<jabsTool>` only decides which of the two qualifying menus it lands in.

```
<jabsTool>
```
This item shows up in the tool-slot assignment list instead of the usable-item list.

---

### `<moveType:forward|backward|directional>` / `<dodge:DISTANCE>` / `<dodgeSpeed:MODIFIER>`

**Applies to:**
Skills (the dodge-slot skill type, defined in plugin params)

**When:**
the dodge skill executes

**Effect:**
`moveType` sets dodge direction: `forward` (facing), `backward` (opposite facing), or
`directional` (whatever direction is currently pressed). A `backward` dodge also holds facing for
its duration, so the battler retreats while still looking at whatever it is backing away from
instead of spinning around to face its own escape route. `dodge` is the forced-move distance in
tiles, and it means the same distance under tile-locked and pixel movement alike. `dodgeSpeed` adds
to (or, if negative, subtracts from) the player's current move speed during the dodge (decimal
allowed); move speed is exponential, so `+1` doubles travel per frame and `+2` quadruples it. The
dodge skill still runs through the full JABS action pipeline — it can deal damage, apply states,
fire projectiles, etc., not just move.

```
<moveType:directional>
<dodge:2>
<dodgeSpeed:1.5>
```
A directional dash 2 tiles in whatever direction is held, at +1.5 move speed.

**See also:** `<invincibleDodge>`, `<iframes>`

---

### `<invincibleDodge>` / `<iframes:[START_FRAME, END_FRAME]>`

**Applies to:**
Skills (the dodge-slot skill type)

**When:**
during the dodge's execution window

**Effect:**
`invincibleDodge` makes the player fully invincible for the entire dodge duration.
`iframes` instead grants partial invincibility only between START_FRAME and END_FRAME of the
dodge (a window that extends past the dodge's own duration is simply clipped to the overlap).

```
<iframes:[4, 12]>
```
The player is invincible only from frame 4 through frame 12 of this dodge — not the whole thing.

---

### `<autoAssignSkills>` / `<autoUpgradeSkills>` / `<noAutoAssignType:[TYPE_IDS...]>` / `<noAutoAssign>` / `<upgradeOverSkill:NUM>` / `<onlyUpgrade>` / `<noUpgrade>`

**Applies to:**
`autoAssignSkills`/`autoUpgradeSkills`: Actors, Classes. The rest: Skills.

**When:**
a skill is learned

**Effect:**
governs whether newly learned skills auto-populate the four combat slots (never
mainhand/offhand/dodge/tool). `autoAssignSkills` opts an actor/class into the feature entirely;
without it nothing below applies. Full gate for a given skill: actor/class has
`autoAssignSkills`, the actor doesn't already have the skill equipped, there's an empty combat
slot, the skill isn't `<noAutoAssign>`'d, isn't `<onlyUpgrade>`-restricted, and its skill type
isn't in a `<noAutoAssignType:[...]>` blacklist. `autoUpgradeSkills` (actor/class) additionally
allows auto-learned skills to replace already-equipped ones. `<upgradeOverSkill:NUM>` makes this
newly learned skill replace skill NUM in its slot if equipped (auto-assigns normally if NUM
isn't equipped, unless blocked). `<onlyUpgrade>` prevents a skill from being freely auto-assigned
— it can only arrive via someone else's `upgradeOverSkill`. `<noUpgrade>` prevents a skill from
ever being replaced by another skill's upgrade tag.

```
<upgradeOverSkill:12>
<onlyUpgrade>
```
Learning this skill silently replaces skill 12 in its slot if equipped; otherwise this skill
never auto-assigns on its own.

---

### `<aggro:VAL>` / `<aggroMultiplier:VAL>`

**Applies to:**
Skills, Items

**When:**
the skill lands

**Effect:**
`aggro` adds VAL flat aggro (or removes it if negative) as one step in JABS's aggro calculation
chain (base → HP/MP/TP damage → HP drain → parry → bonus aggro → bonus rate → attacker-state
multipliers → target-state multipliers → attacker TGR → player-unique multiplier).
`aggroMultiplier` (default 1.0) multiplies the whole chain's result for this skill.

```
<aggro:50>
<aggroMultiplier:2.0>
```
This skill adds 50 flat aggro, then doubles the entire calculated total.

**See also:** `<aggroPercent>`, `<notMyAggro>`, `<notMyAggroPercent>`

---

### `<aggroPercent:VAL>`

**Applies to:**
Skills, Items

**When:**
the skill executes (fires regardless of hit/miss/parry, same as the rest of JABS's aggro effects)

**Effect:**
scales the caster's own aggro entry on the target by its *entire current total*, not just this
hit's contribution — `entry *= (1 + VAL/100)`, applied after the normal `<aggro>`/`<aggroMultiplier>`
chain has already updated that entry for this hit. Contrast with `<aggroMultiplier>`, which only
scales the newly-computed delta for this one hit before it's added; `<aggroPercent>` scales
everything the caster has already accumulated on this target across prior hits too.

```
<aggroPercent:100>
```
If the caster already has 1000 standing aggro on the target, landing this skill doubles it to
2000 (after also adding whatever this hit's own `<aggro>`/`<aggroMultiplier>` chain contributed).

**See also:** `<aggro>`, `<aggroMultiplier>`

---

### `<notMyAggro:VAL>` / `<notMyAggroPercent:VAL>`

**Applies to:**
Skills, Items

**When:**
the skill executes (fires regardless of hit/miss/parry, same as the rest of JABS's aggro effects)

**Effect:**
unlike `<aggro>`/`<aggroMultiplier>` (which adjust the caster's own single aggro entry on the
target), these redirect OTHER battlers' *existing* aggro entries on the same target — every
battler that also has standing aggro on the target, sharing the caster's team, excluding the
caster's own entry. `notMyAggro` adds VAL flat to each of those entries independently (can be
negative). `notMyAggroPercent` scales each of those entries independently as `entry *= (1 +
VAL/100)` — negative VAL shrinks, positive VAL grows. Flat applies before percent, per entry.
Aggro locks on individual entries are still respected (a locked entry is skipped for that entry
only).

```
<notMyAggro:-50>
<notMyAggroPercent:-25>
```
On landing, every ally's standing aggro on this target drops by 50 flat, then by another 25% of
whatever remains — a taunt: threat is pulled toward the caster and away from everyone else on
their team who's also fighting this target.

**See also:** `<aggro>`, `<aggroMultiplier>`

---

### `<aggroLock>` / `<aggroOutAmp:VAL>` / `<aggroInAmp:VAL>`

**Applies to:**
States

**When:**
the state is active on a battler

**Effect:**
`aggroLock` freezes this battler's own aggro value while active — they can still affect others'
aggro, but theirs can't change. `aggroOutAmp` multiplies all aggro this battler generates while
the state is active; `aggroInAmp` multiplies all aggro this battler receives while active.

```
<aggroOutAmp:2.0>
```
While this state is active, everything this battler does generates double aggro.

---

### `<useOnPickup>` / `<expires:DURATION>`

**Applies to:**
Items (droppable loot)

**When:**
the item is dropped on the map / picked up

**Effect:**
`useOnPickup` immediately performs the item's effect on the picker-upper the instant it's
collected (the Zelda "heart drop" pattern) rather than adding it to inventory. `expires`
overrides the default loot duration in frames before it despawns. All loot is erased on map
transfer regardless of this tag (intentional).

```
<useOnPickup>
<expires:1800>
```
A heart-drop-style item that's used the instant it's picked up, and despawns after 30 seconds if
left uncollected.

---

### `<rooted>` / `<disabled>` / `<muted>` / `<paralyzed>`

**Applies to:**
States

**When:**
the state is active on a battler

**Effect:**
`rooted` locks movement (including dodge skills for actors). `disabled` locks
basic attacks (mainhand/offhand for actors, the basic-attack trait skill for enemies). `muted`
locks combat skills (the four combat slots for actors, anything non-basic for enemies).
`paralyzed` is rooted + disabled + muted combined. A passive state carrying any of them locks its
bearer the same as an applied one, which is how a turret or vent is pinned for good. A rooted AI
battler attacks from where it stands once its target is within the chosen skill's proximity, and
waits while it isn't; it does not wander while idle. A paralyzed one never acts on its own, so it is
the state for holding a boss still while its fight's script acts for it. A paralyzing state landing
cancels whatever its bearer had lined up, with no cooldown spent, so a script holds a boss before
forcing a cast, never mid-windup. A muting state landing cancels a lined-up skill that winds up with a
cast time, and a disabling one a lined-up basic attack that does; an action with no cast time still
goes off.

```
<type:negative>
<paralyzed>
```
A fully incapacitating debuff that AI healers will prioritize removing (see `<type:CLASSIFIER>`
below for how "negative" polarity is classified).

**See also:** `<perDebuffBuff>`, `<purgeStates>`, `<type:CLASSIFIER>`

---

### `<immuneToAll>` / `<immuneToStates>` / `<immuneToNegatives>` / `<stateTypeImmune:TYPE>` / `<stateTypeResist:[TYPE, PCT]>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States (read from the TARGET's own notes, not the
state being applied)

**When:**
a state application is attempted against this battler

**Effect:**
checked in priority order in `Game_Battler#isStateAddable`, each blocking the state outright every
time it would land, however its chance roll went: `immuneToAll` blocks everything including death;
`immuneToStates` blocks everything except death; `immuneToNegatives` blocks any
`<type:negative>`-tagged state; `stateTypeImmune:TYPE` blocks any state carrying a matching
`<type:TYPE>`. `stateTypeResist` is different — it doesn't block outright, it adjusts the chance a
matching-type state lands, folded into the same application roll as the native per-id State Rate
trait: `rate = 1 - (PCT / 100)`, clamped at 0. PCT reads as "percent resisted," not "percent
susceptible" — positive PCT shrinks the application chance (more resistant), negative PCT grows it
(less resistant/more susceptible). This is the opposite sign convention from the native RMMZ
state-rate trait, where a higher raw value means MORE susceptible directly — easy to trip over, so
the two examples below spell out both directions. Multiple resist tags for the same TYPE stack
additively.

Every chance a state has to land rolls the same way, whatever carries it: a skill's own Add State
effect, the attack states a normal attack carries, an on-hit, on-cast or on-crit tag, an evasion, an
aura or inflicted payload, a spreading state, a state applied as another expires, or a region. The
chance is the authored percent × the target's State Rate for the state × its `stateTypeResist` rate
(one rate, summed over every type the state carries), and, for a state carrying `<type:negative>`, × the
LUK rate between the battler applying it and the target, `1 + (applier LUK - target LUK) × 0.001`, never
below 0. Luck only weighs on harm: no LUK gap touches a state without `<type:negative>`. A battler
applying a state to itself holds no LUK edge, so that rate is exactly 1, but its own State Rate and
`stateTypeResist` still weigh in. The attack states a normal attack carries also answer to the attacker's own rate for each of
them first. The result is rounded to a whole percent and rolled with both battlers' fate (see
`<luckyRolls>`); Accumulate Mode and Encore can land it more than once, and the immunities above are
checked on every landing. A Certain Hit skill cannot miss, and the states it carries take this same
roll.

```
<stateTypeResist:[cc, 50]>
```
More resistant: halves the application chance of any state carrying the "cc" (crowd-control)
type classifier (`1 - 50/100 = 0.5`).

```
<stateTypeResist:[negative, -50]>
```
Less resistant: increases the application chance of any `<type:negative>`-tagged state by 50%
(`1 - (-50)/100 = 1.5`) — this battler is easier to afflict with ailments, not harder.

---

### `<immuneToFate>`

**Applies to:**
States

**When:**
any roll to apply this state, or to take it off a battler

**Effect:**
sets the state apart from fate. Every roll for it is one plain roll: its chance still meets the
recipient's State Rate, `<stateTypeResist>` and, for a `<type:negative>` state, the LUK between the two
battlers, and the recipient's immunities still stand. But no lucky or cursed rolls on either side, no
curse on the recipient, no `<veryLucky>` or `<veryCursed>`, no `<forceCritProcs>`, and no Accumulate
Mode or Encore weigh on it, so it lands once at most. A Remove State effect or a strip, remove or lose
tag aimed at it rolls its chance once and plainly too. The tag is read off the state as its recipient
sees it: unlike `<immuneToAll>` and its siblings above, it belongs on the state itself, never on a
battler.

```
<immuneToFate>
```
A food chain's phase: it lands the next phase exactly once as it expires, whatever fate the bearer or
its source carries.

**See also:** `<luckyRolls>`, `<accumulate>`, `<encoreRepeats>`, `<applyStateOnExpire>`

---

### `<noDamage>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States, Skills (any of the battler's own note sources; a
skill counts while the battler knows it)

**When:**
anything would harm this battler's HP or MP

**Effect:**
the battler takes no damage, whatever its type and wherever it comes from. That covers hits and drains
on HP or MP, J-ABS-Formula packets, damage over time, natural regeneration run below zero, damage floors,
and Recover HP/MP effects written below zero. A hit is held back as its final number, after every
multiplier, so it reaches shields and drains as 0. A shield loses nothing, a drain takes nothing, and no
on-damage reaction fires. A held-back damage-over-time tick doesn't land, doesn't pop up, and isn't
recorded as the last thing that hit the battler. Healing still lands. The tag doesn't stop states from
applying: a poison still goes on, it just ticks for nothing. Things that aren't damage still go through:
skill costs, TP loss, event commands that set HP or MP, and the death state, which `<immuneToAll>` blocks.

```
<noDamage>
```
On a state: while it's applied, the battler can be healed but never hurt.

**See also:** `<immuneToAll>`, `<noSelfKill>` / `<noTargetKill>`

---

### `<noSelfKill>` / `<thisNoSelfKill>` / `<noTargetKill>` / `<thisNoTargetKill>`

**Applies to:**
`noSelfKill`/`noTargetKill`: Actors, Classes, Enemies, Weapons, Armors, States, Skills (the CASTER's own
note sources; a skill counts while the battler knows it). `thisNoSelfKill`/`thisNoTargetKill`: Skills
(only while that skill is the one being cast)

**When:**
a skill cast by the tagged battler would take HP to 0

**Effect:**
the blow stops one HP short of killing. The self floor covers the caster hitting itself. The target floor
covers the caster hitting an opponent, decided by team, like a False Swipe. An ally caught by friendly
fire is covered by neither and can still die. The floor holds a skill's damage and its J-ABS-Formula
packets. It applies after every multiplier and after shields have absorbed their share. A target already
at 1 HP takes nothing, and one at a fraction above 1 keeps that fraction. Damage over time, skill costs,
a Recover HP effect written below zero, and the death state are not held back.

| Variant | Read from | Spares |
|---|---|---|
| `<noSelfKill>` | the caster's notes | the caster, from everything it casts |
| `<thisNoSelfKill>` | the skill's own note | the caster, from this skill |
| `<noTargetKill>` | the caster's notes | opponents, from everything it casts |
| `<thisNoTargetKill>` | the skill's own note | opponents, from this skill |

```
<noSelfKill>
```
On an enemy whose pulse hits itself as well as the party: the pulse can bring it down to 1 HP, but the
last blow has to come from someone else.

```
<thisNoTargetKill>
```
On a skill: it can leave an opponent at 1 HP but never kills it.

**See also:** `<noDamage>`, `<immuneToAll>`

---

### `<skillTransform:[BASE, OVERRIDE]>`

**Applies to:**
Actors, Enemies, Classes, Weapons, Armors, States

**When:**
any equipped slot (combat, dodge, offhand — not tool) whose base skill id matches BASE

**Effect:**
transforms BASE into OVERRIDE at runtime for execution and display, without mutating the slot's
stored id. The battler doesn't need to have formally learned OVERRIDE — the tag itself is
implicit permission; only BASE needs the normal hasSkill check. Precedence when multiple sources
define a transform for the same BASE (first match wins): active states (highest priority first)
> equipped items (actors only) > current class (actors only) > actor/enemy database row.

```
<skillTransform:[151, 152]>
```
While this note is active anywhere, any slot whose base skill is 151 executes and displays as
152 instead.

**See also:** `<skillId>`, `<offhandSkillId>`, `<slotTransform>`

---

### `<slotTransform:[SLOT_KEY, SKILL_ID]>`

**Applies to:**
Actors, Enemies, Classes, Weapons, Armors, States

**When:**
the named slot is pressed, resolved, or displayed

**Effect:**
redirects an entire slot to SKILL_ID regardless of what is equipped in it. Where
`<skillTransform>` keys on the skill currently occupying a slot, this keys on the slot itself,
which is the only way to reach a slot holding an **item** id (Tool, UsableItem) or holding
**nothing at all** — a skill transform has no base id to match in either case. The slot's stored
contents are never mutated, and the redirect ends the instant the note source does. The tag is its
own permission grant, so the battler need not have learned SKILL_ID. It also outranks a skill
transform on the same slot: naming the slot explicitly is the more specific statement. Precedence
between competing slot transforms (first match wins): active states (highest priority first) >
equipped items (actors only) > current class (actors only) > actor/enemy database row. SLOT_KEY is
a `JABS_Button` value (`Main`, `Offhand`, `Tool`, `Dodge`, `UsableItem`, `CombatSkill1`-`4`) and is
matched case-insensitively.

```
<slotTransform:[UsableItem, 512]>
```
While this note is active, the R2 usable-item button executes skill 512 instead of consuming
whatever item is sitting in the slot.

**See also:** `<skillTransform>`, `<endFoodChain>`

---

### `<hpFlat:VAL>` / `<mpFlat:VAL>` / `<tpFlat:VAL>` / `<hpPercent:VAL>` / `<mpPercent:VAL>` / `<tpPercent:VAL>`

**Applies to:**
States

**When:**
while the state is active, on the state's tick interval

**Effect:**
slip damage-over-time/regen. VAL is applied in full on every tick — there is no per-tick division.
`flat` is a flat amount; `percent` eats/restores a percent of the battler's max value, both applied
in full each tick. Positive VAL = gain (regen/meditation); negative VAL = loss (poison/exhaustion).
Because the full VAL lands every tick, speeding up the tick interval (see `<tickSpeedPercent>`
below) is what makes a slip effect deal more total damage/healing over time — there is no
rescaling to compensate. VAL describes one stack: a state holding several stacks lands VAL once
per stack on every tick.

```
<hpFlat:-100>
<mpPercent:50>
```
Loses 100 HP and 50% max MP on every tick this state is active.

```
<hpFlat:50>
```
At seven stacks, heals 350 HP on every tick.

**See also:** `<hpFormula>`, `<thisTickSpeed>`, `<tickSpeedPercent>`, `<dotAmpRate>`

---

### `<hpFormula:[FORMULA]>` / `<mpFormula:[FORMULA]>` / `<tpFormula:[FORMULA]>`

**Applies to:**
States

**Formula context:**
`a` = the battler who applied the state (the source), `b` = the battler afflicted by the state
(the one ticking — same battler as `a` if self-inflicted), `v` = `$gameVariables._data`, `s` =
the state object itself.

**When:**
while the state is active, on the state's tick interval

**Effect:**
formula-based slip damage/regen, applied in full every tick and once per stack, same as
FLAT/PERCENT above: the formula is worked out once per tick and multiplied by the stack count, so it
never counts stacks itself. **Sign is inverted from FLAT/PERCENT**: write this like a normal damage
formula (positive = harm) — the engine negates the result internally, so a positive formula becomes
a loss and a negative formula becomes a gain.

```
<tpFormula:[-(a.atk * 2)]>
```
Gains TP equal to 200% of the source's ATK on every tick (negative formula result = gain).

```
<hpFormula:[(a.mat * 3)]>
```
Loses HP equal to 300% of the source's MAT on every tick (positive formula result = harm).

**See also:** `<hpFlat>`, `<stateDurationFormula>`

---

### `<tickSpeedFlat:VAL>` / `<tickSpeedPercent:VAL>` / `<tickSpeedTypePercent:[TYPE, VAL]>` / `<thisTickSpeed:FRAMES>`

**Applies to:**
`tickSpeedFlat`/`tickSpeedPercent`/`tickSpeedTypePercent`: Actors, Classes, Enemies, Weapons,
Armors, States. `thisTickSpeed`: States.

**When:**
always (battler-wide, summed across all active note sources) — modifies the interval between
slip/regen ticks

**Effect:**
`tickSpeedFlat` adds/subtracts frames from the base tick interval directly (positive = slower
ticks). `tickSpeedPercent` divides the interval instead: `interval / (1 + VAL/100)` (positive =
faster ticks — **opposite sign convention from flat**). `tickSpeedTypePercent` is the same
percent math but scoped to sources carrying a matching `<type:TYPE>` classifier. Flat applies
first, then the combined percent divides the result; floored at a small per-plugin minimum (never
below 1 frame). `thisTickSpeed`, placed directly on a state, overrides that state's own base tick
interval entirely, independent of the plugin default — flat/percent modifiers still layer on top.

```
<tickSpeedPercent:100>
```
Doubles this battler's slip/regen tick frequency (ticks twice as often).

**See also:** `<hpFormula>`, `<stateTypeResist>`

---

### `<dotAmpRate:VAL>` / `<hotAmpRate:VAL>` / `<thisDotAmpRate:VAL>` / `<thisHotAmpRate:VAL>`

**Applies to:**
`dotAmpRate`/`hotAmpRate`: Actors, Classes, Enemies, Weapons, Armors, States.
`thisDotAmpRate`/`thisHotAmpRate`: Skills.

**When:**
every slip tick this battler applies to anyone (including themselves)

**Effect:**
amplifies the per-tick VAL of a slip effect. Always sourced from the battler who **applied** the
slip effect, not the battler suffering/receiving it — a `<dotAmpRate>` on the poisoner makes their
poison hit harder, it does nothing for the poisoner's own resistance to poison. `dotAmpRate`/
`hotAmpRate` are battler-wide, summed from every note source on the applier. `thisDotAmpRate`/
`thisHotAmpRate` are skill-scoped, read from the skill that was executing when the state was
applied (states applied with no skill in scope — ambient/self-inflicted effects — never consult
these) and stack additively on top of the battler-wide rate. VAL is a percent: 100 = double tick
amount, -50 = half. Healing-over-time still applies the afflicted battler's own REC trait first,
same as always; these tags layer on top of that.

```
<dotAmpRate:100>
```
(Ring of Melting) Doubles the tick damage of every DoT this battler's wearer applies to anyone.

```
<thisDotAmpRate:50>
```
(on a specific poison skill) Adds another 50% on top of the battler-wide rate, but only for
poison applied by this exact skill.

**See also:** `<hpFlat>`, `<hpFormula>`

---

### `<stateDuration:FRAMES>` / `<stateDurationSec:SECONDS>` / `<indefiniteState>`

**Applies to:**
States

**When:**
always (map-timer configuration, not RMMZ's native "Remove by Walking")

**Effect:**
sets how long the state persists on the map. `stateDuration` is frames; `stateDurationSec` is
seconds (× 60 = frames). `indefiniteState` makes it never expire on the map. J-ABS ignores RMMZ's
native stepsToRemove field entirely (which also caps at 9999 in the editor UI, ~2.8 min) — use
these tags instead. Food chain HUD segments read the same duration getter.

```
<stateDurationSec:30>
```
This state lasts 30 seconds on the map.

**See also:** `<stateDurationFlat>`, `<stateDurationFormula>`

---

### `<stateDurationFlat:VAL>` / `<stateDurationPerc:VAL>` / `<stateDurationFormula:[FORMULA]>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States (whoever is APPLYING the state — outgoing only,
does not shorten/extend incoming states on this battler)

**Formula context (stateDurationFormula):**
`a` = the assailant applying the state (whose notes are being summed), `b` = the base duration in
frames before any boosts, `v` = `$gameVariables._data`.

**When:**
a state is applied by this battler to any target

**Effect:**
extends (or shortens, with negative values) the outgoing duration of every state this battler
applies. `Flat` adds frames directly; `Perc` adds a percent of base duration; `Formula` computes
bonus frames from an expression. Multiple tags across all applicable sources sum together.

```
<stateDurationFormula:[a.luk * 2]>
```
Every state this battler applies gets bonus frames scaled off their own LUK.

**See also:** `<stateDuration>`

---

### `<thisStateDurationFlat:VAL>` / `<thisStateDurationPerc:VAL>` / `<thisStateDurationFormula:[FORMULA]>`

**Applies to:**
States only (read from a single state's own note — never the caster directly)

**Formula context (thisStateDurationFormula):**
`b` = the base duration in frames before any boosts. No battler context (`a`) is available, since
this boost is state-scoped rather than caster-scoped.

**When:**
this state's own outgoing map-timer duration is resolved (`jabsStateHasMapTimer` true)

**Effect:**
a state-scoped counterpart to `<stateDurationFlat/Perc/Formula>` — those apply to *every* state a
battler applies (summed from every note source on the caster), which is too broad when you only
want to boost states sharing a classifier. `thisStateDurationFlat/Perc/Formula` are read only from
the state's own note, but that note can be someone else's: when another active state carries
`<extend:[STATE_ID]>` or `<extendType:TYPE>` targeting this state, J-Extend merges the
overlay's note into this state's resolved note before this boost is read, so one passive state
(e.g. an equipment-granted passive) can extend the duration of one specific state, or of every
state sharing a `<type:TYPE>` classifier, without editing the target state(s) directly. This is the
same "this"-scoped riding-along pattern as `<thisStackMaxBoost>`, applied to duration instead of
stack cap.

```
<extendType:low-effort>
<thisStateDurationPerc:100>
```
Placed on a passive state (e.g. granted by J-Passive's equipment-granted-state tags). While this
passive is active, every currently active state carrying `<type:low-effort>` has its outgoing map
duration doubled — other states this battler applies (or that don't carry the `low-effort`
classifier) are untouched.

**See also:** `<stateDurationFlat>`, `<extendType>`, `<thisStackMaxBoost>`

---

### `<stackType:refresh|extend|stack>` / `<stateRefreshDiminish:VAL>` / `<stateRefreshReset:VAL>` / `<stackExtendAmount:VAL>` / `<stackExtendMax:VAL>` / `<stackMax:VAL>` / `<applyStacks:VAL>` / `<loseAllStacksAtOnce>`

**Applies to:**
States

**When:**
this specific state is reapplied while already active

**Effect:**
overrides the plugin-wide default reapply strategy per-state. `stackType` picks the strategy.
`stateRefreshDiminish`/`stateRefreshReset` tune the "refresh" strategy's diminishing-returns
timer. `stackExtendAmount`/`stackExtendMax` tune the "extend" strategy's per-application frame
gain and cap. `stackMax` caps stack count for the "stack" strategy; `applyStacks` sets how many
stacks land per hit (default 1); `loseAllStacksAtOnce` makes expiry drop every stack at once
instead of one-at-a-time-with-refresh.

```
<stackType:stack>
<stackMax:5>
<applyStacks:1>
```
This state stacks up to 5 times, gaining 1 stack per application.

**See also:** `<stackOnExpire>`, `<stacksConvertToState>`

---

### `<stackOnExpire>`

**Applies to:**
States

**When:**
this state's duration timer reaches zero (natural expiry only)

**Effect:**
inverts normal expiration entirely: instead of losing a stack (or all stacks, with
`<loseAllStacksAtOnce>`) when duration runs out, the state GAINS a stack and re-arms its own
duration, with no external reapplication needed. This makes the state self-perpetuating — once
applied, it keeps ticking up stacks on its own timer indefinitely, until something else removes
it outright (dispel, script call, death). Takes precedence over `<loseAllStacksAtOnce>`, since
stacks are never lost through this path at all. Presence-only tag, no parameters.

```
<stackType:stack>
<stackMax:10>
<stateDurationSec:5>
<stackOnExpire>
```
A "Festering Wound" that gains a stack every 5 seconds on its own once applied, capping at 10 —
no need to keep re-hitting the target to keep it climbing.

**See also:** `<stackType>`, `<stacksConvertToState>` (a natural pairing — let `stackOnExpire`
climb toward a `<stacksConvertToState>` threshold on its own)

---

### `<stackMaxBoost:VAL>` / `<thisStackMaxBoost:VAL>`

**Applies to:**
`stackMaxBoost`: any note source on the battler applying the stack (actor, class, equips, states).
`thisStackMaxBoost`: States only.

**When:**
a state using the "stack" reapplication strategy gains a stack

**Effect:**
both add to a state's stack cap on top of its own `<stackMax:VAL>`. `stackMaxBoost` is a blanket
bonus summed across every note source on the caster, applying to every state that caster stacks
regardless of which one it is. `thisStackMaxBoost` is read from a single state's own note only —
on its own it's redundant with just raising `<stackMax:VAL>` directly, but it's designed to ride
along on a J-Extend overlay: when another active state carries `<extend:[STATE_ID]>` or
`<extendType:TYPE>` targeting this state, J-Extend merges the overlay's note into this
state's resolved note before this tag is read, so one overlay state (e.g. an equipment-granted
passive) can raise the cap of one specific state, or of every state sharing a `<type:TYPE>`
classifier, without editing the target state(s) directly.

```
<stackMaxBoost:5>
```
Placed directly on a "Bracelet of Stacking" armor's note: every stackable state this wearer
applies gets +5 to its cap, period. `stackMaxBoost` is read from any note source, equips included.

```
<thisStackMaxBoost:3>
<extendType:poison>
```
Placed on a passive state granted by a "Ring of Bountiful Poison" (e.g. via J-Passive's
equipment-granted-state tags). `extend`/`extendType` are only picked up from currently
*active states* (including passive-injected ones) — never read directly off an equip's own note —
so `thisStackMaxBoost` must live on the granted state, not the ring's note itself. While the
wearer has this passive state active, every state carrying `<type:poison>` that they apply gets
+3 to its cap.

**See also:** `<stackMax>`, `<extend>`, `<extendType>`

---

### `<stacksConvertToState:[NEW_STATE_ID, STACKS_REQUIRED]>` / `<removeOnConvert>` / `<convertUsesCaster>`

**Applies to:**
States

**When:**
this state's stack count reaches STACKS_REQUIRED (checked on every application, `>=` so
overshoot is safe)

**Effect:**
applies NEW_STATE_ID to the battler as a fresh application (starting at 1 stack regardless of the
source count) once the threshold is hit; only the first `stacksConvertToState` tag is read. If
the converted state is already active, it's re-applied per its own reapplication type. Without
`removeOnConvert` the source state stays active alongside the new one (intentional for escalation
patterns — e.g. base poison persists while lethal dose also applies); with it, the source state is
fully removed on conversion. By default conversion data is read from the TARGET's perceived
version of the state; `convertUsesCaster` (placed on the base state) reads it from the CASTER's
perceived version instead — required when the conversion tag is added via a caster-side extension
passive the target otherwise wouldn't see.

```
<stacksConvertToState:[9, 20]>
<removeOnConvert>
```
At 20 stacks, this state is replaced entirely by state 9.

**See also:** `<stackMax>`, `<applyStacks>`, `<stackOnExpire>`

---

### `<noSwitch>`

**Applies to:**
Actors

**When:**
always

**Effect:**
prevents the player from switching to this actor as party leader via the JABS party-rotate
command. Use for permanent support members or story actors that should never be
player-controlled.

---

### `<visOffset:[X, Y]>` / directional `<visOffset(U|D|L|R|UR|UL|DR|DL):[X, Y]>`

**Applies to:**
Skills, Items

**When:**
always — purely cosmetic, no effect on hitboxes or physics

**Effect:**
shifts the action sprite by a fixed pixel offset from the action event's center. X positive =
right, Y positive = down. Directional variants apply a different offset depending on the action's
travel direction and take precedence over the plain `<visOffset>` when a direction-specific tag
matches.

```
<visOffset:[0, -8]>
```
Shifts this skill's sprite 8 pixels up from center, for every direction that has no more specific
directional override.

---

### `<visAnchor:[AX, AY]>` / `<visRotate>` / `<visScale:[SX, SY]>` / `<visZ:VAL>` / `<visDebug>`

**Applies to:**
Skills, Items

**When:**
always — cosmetic sprite properties, no effect on hitboxes/physics

**Effect:**
`visAnchor` overrides the sprite's anchor point (0.0-1.0 per axis, [0.5,0.5] = center).
`visRotate` makes the sprite rotate to face its travel direction (arrows, beams). `visScale`
overrides sprite stretch (1.0 = normal). `visZ` overrides render order (higher = on top).
`visDebug` renders a center-point gizmo for diagnosing offset/anchor issues during development —
remove before shipping.

```
<visRotate>
<visAnchor:[0.5, 0.9]>
```
A projectile sprite that rotates to face its travel direction, anchored near its base rather than
center.

**See also:** `<visOffset>`

---

### `<noCastPreview>` / `<castPreviewWarnAt:FRAMES>` / `<noCastPreviews>`

**Applies to:**
`noCastPreview`/`castPreviewWarnAt`: Skills, Items. `noCastPreviews`: Actors, Enemies (event
comment or database).

**When:**
while a battler is casting a skill and the hitbox preview overlay is enabled

**Effect:**
`noCastPreview` disables the hitbox preview for this one skill's cast. `castPreviewWarnAt` delays
the preview until only the last FRAMES of the cast remain, for a "flash warning" telegraph
instead of full-cast visibility. `noCastPreviews` disables previews for every skill a given
battler executes — good for bosses whose telegraphs should come from animation/sound instead of a
hitbox overlay.

```
<castTime:120>
<castPreviewWarnAt:20>
```
The hitbox preview only appears for the final 20 frames of this 2-second cast — most of the cast
gives no visual warning.

---

## J-ABS-AllyAI (`src/plugins/abs/ext/allyai/`)

Grants party followers AI so they fight alongside the player. Requires J-ABS and followers
enabled.

### `<defaultAi:PRESET>`

**Applies to:**
Actors, Classes

**When:**
game start / actor initialization

**Effect:**
sets this ally's default AI preset, snapping all three behavior axes (risk, support, spacing) to
a coherent archetype. PRESET is one of: `berserker`, `guardian`, `vanguard`, `war-priest`,
`skirmisher`, `generalist` (default if untagged), `cleric`, `artillery`, `wizard`, `medic`. Class
tags take priority over actor tags when both are present.

```
<defaultAi:medic>
```
This ally defaults to Medic (careful risk / support-focused / backline spacing).

---

## J-ABS-Charge (`src/plugins/abs/ext/charge/`)

Lets skills be "charged" by holding the input for their slot, releasing a different skill at
each charge tier reached — a JABS take on Zelda's charge-swing. Requires J-ABS. Only chargeable
in mainhand/offhand/combat-skill 1-4 slots; dodge and tool slots can never charge, and tools/guard
skills are never valid even if tagged.

### `<chargeTier:[TIER, DURATION, RELEASED_SKILL, CHARGE_ANIM?, DONE_ANIM?]>`

**Applies to:**
Skills

**When:**
the input for this skill's slot is held down

**Effect:**
defines one charge tier. TIER is this tier's number; DURATION is frames the input must be held to
reach it; RELEASED_SKILL is the skill executed if released once this tier is reached (0 = no
skill). CHARGE_ANIM (optional) loops while charging this tier; DONE_ANIM (optional) plays once
this tier completes — both fall back to plugin-param defaults if omitted. Multiple tags on one
skill define multiple tiers; gaps between explicitly defined tiers are auto-generated at 30
frames each with no releasable skill (falling through to the nearest lower tier's skill on
release).

```
<chargeTier:[1,60,125]>
<chargeTier:[2,300,0]>
<chargeTier:[7,150,90]>
```
7 charge tiers (3-6 auto-generated at 30 frames each). Releasing after tier 1 (60 frames) fires
skill 125; releasing between tiers 2-6 also fires skill 125 (tier 2 sets 0); releasing at tier 7
(after ~10.5 seconds total) fires skill 90 instead.

---

## J-ABS-DangerIndicator (`src/plugins/abs/ext/danger/`)

Displays a level-difference danger icon beside enemy HP gauges on the map. Requires J-ABS,
otherwise plug-n-play.

### `<noDangerIndicator>` / `<showDangerIndicator>`

**Applies to:**
Enemies (database note); Enemy events (comment, overrides the database default for that event)

**When:**
always

**Effect:**
overrides the plugin-parameter default ("Show Indicator by Default") on a per-enemy basis.
`noDangerIndicator` suppresses the indicator; `showDangerIndicator` forces it to show. An
event-level tag overrides whatever the database note or plugin default would otherwise decide.

```
<noDangerIndicator>
```
This enemy never shows a danger indicator, even if the plugin default has it enabled globally.

---

## J-ABS-Food (`src/plugins/abs/ext/food/`)

Adds food group chain states, a dedicated R2 food slot, and a JABS quick-menu Equip Food screen.
Chain progression itself is authored via J-ABS core's `<applyStateOnExpire>`, not a tag from this
plugin. A chain's phases carry J-ABS's `<immuneToFate>`, so each lands the next exactly once (see `<foodChain>`).

### `<food:TYPE>`

**Applies to:**
Items

**When:**
always

**Effect:**
designates this item as a food item belonging to chain group TYPE (lowercase, e.g. `protein`,
`vegetable`, `fruit`). Food items route to the dedicated R2 food slot and are excluded from the
tool slot.

```
<food:protein>
```
This item is a Protein-group food, equippable in the R2 food slot.

---

### `<foodChain:TYPE>`

**Applies to:**
States

**When:**
always

**Effect:**
marks this state as belonging to food chain group TYPE — every phase state in one arc shares the
same TYPE. The actual progression (which phase expires into which) is authored via J-ABS core's
`<applyStateOnExpire>`, not this tag; this tag identifies group membership for the HUD/logic that
needs to know "is this a food-chain state, and which arc."

Give each phase J-ABS's `<immuneToFate>` too, so it lands the next phase its `<applyStateOnExpire>` names
exactly once as it expires: no lucky or cursed rolls, `<veryLucky>`, `<veryCursed>`, Accumulate Mode or
Encore weigh on it, while its CHANCE and the bearer's State Rate and `<stateTypeResist>` still apply.

```
<foodChain:protein>
<immuneToFate>
<applyStateOnExpire:[90, 100]>
```
"Well Fed (Protein)" — part of the protein arc, expires into state 90 ("Pumped") with no roll.

**See also:** `<applyStateOnExpire>`, `<foodGroupColor>`

---

### `<foodGroupColor:#RRGGBB>`

**Applies to:**
States

**When:**
always

**Effect:**
sets the hex color used for this phase state's segment in the food chain HUD bar. A phase state
with no color tag renders as neutral grey instead.

```
<foodGroupColor:#44cc44>
```
This phase's segment renders in a green shade in the food chain bar.

---

### `<endFoodChain>`

**Applies to:**
Skills

**When:**
the skill executes as a map action

**Effect:**
ends the caster's active food chain outright — no tail phase, no consolation state, the arc is
simply over. This is what makes a metabolize skill cost the meal that fuelled it. Omitting the
tag is a deliberate authoring choice rather than an oversight: a skill that burns fuel without
spending the arc is an endurance move, bounded by the chain's own duration instead of by a single
use. Nothing warns about its absence. The tag is read off the executed skill rather than tracked
through the dispatcher, so an enemy attack can carry it too and take the player's meal away.
Suppressed entirely by `<foodChainImpervious>` on the caster.

```
<endFoodChain>
```
Executing this skill ends whatever food arc the caster was in.

**See also:** `<foodChainImpervious>`, `<slotTransform>`

---

### `<foodChainImpervious>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States (any note-bearing source via `getAllNotes()`)

**When:**
a skill tagged `<endFoodChain>` executes on the bearer

**Effect:**
the bearer's food chains never end from a chain-ending skill. They still execute the skill and
still receive everything it does; they simply keep the arc they were in. This is the capstone form
of food mastery — the meal stops being ammunition and becomes a standing condition.

```
<foodChainImpervious>
```
This actor/passive metabolizes without ever spending the meal.

**See also:** `<endFoodChain>`

---

## J-ABS-Formula (`src/plugins/abs/ext/formula/`)

Lets a single skill fire additional "packets" — inline formulas or child-skill executions —
timed to on-use or on-hit, targeting a chosen recipient group. Skills only; items are not parsed.

### `<onApplyFormula:[TRIGGER, AFFECT, RESOURCE, FORMULA]>`

**Applies to:**
Skills

**When:**
TRIGGER `hit`: after the parent skill successfully hits a target. TRIGGER `use`: immediately
when the parent skill is used, even on a miss.

**Formula context:**
`a` = source (the user/subject), `b` = recipient (the current entity being affected), `v` =
`$gameVariables._data`, `i` = the parent RPG_Skill.

**Effect:**
applies an inline formula result to the RESOURCE (hp/mp/tp) of every battler in the AFFECT
recipient group (`self`/`target` [falls back to self]/`allies`/`enemies`/`all`, animate+alive
only). **Sign is inverted from a normal damage formula**: positive result = loss/damage, negative
result = gain/heal, zero = no effect. Damage-path results get element rate, on-hit crit mirroring,
phys/mag rate, guard, variance, and JABS guard/parry reductions applied automatically;
heal-path results get element rate, phys/mag rate, variance, REC (recipient), and HAR (caster).
Multiple packets of the same timing apply in note order. FORMULA may not contain a comma — the
tuple is parsed by splitting on commas — so multi-argument function calls like `Math.max(a, b)`
don't work inline; keep formulas to operators only (`+ - * / ( )` and whitespace).

```
<onApplyFormula:[hit, target, hp, a.atk * 2 - b.def]>
```
On hit, deals HP damage to the target equal to the user's ATK×2 minus the target's DEF.

```
<onApplyFormula:[hit, allies, hp, -(a.mhp * 0.10)]>
```
On hit, heals all allies for 10% of the user's max HP (negative result = heal).

**See also:** `<onApplySkill>`

---

### `<onApplySkill:[TRIGGER, AFFECT, SKILL_ID]>`

**Applies to:**
Skills

**When:**
same trigger timing as the by-formula variant above

**Effect:**
executes SKILL_ID as a child JABS action against every battler in the AFFECT recipient group.
Child execution consumes no cost, applies no cooldown, runs no common events, and does not
cascade further formula/skill packets (one level of nesting only). Animations/effects/collisions/
logs/threat all apply normally; on-hit child packets can mirror the parent's crit state. For
target/allies/enemies/all, position bias uses the recipient's current location — useful for
ground-targeted child skills.

```
<onApplySkill:[use, self, 77]>
```
On use, immediately fires skill 77 (e.g. an aura effect) centered on the caster, for free.

**See also:** `<onApplyFormula>`

---

## J-ABS-Hitstop (`src/plugins/abs/ext/hitstop/`)

Adds a brief freeze-frame pause ("hitstop") to the attacker, target, and delivering action event
the instant a hit connects — a classic impact-frame trick for making hits feel heavier without
touching damage numbers. All base tuning is hardcoded in the plugin (no editable plugin
parameters); these three tags are the only per-skill/per-battler adjustment surface.

### `<hitstop:FRAMES>` / `<noHitstop>`

**Applies to:**
Skills

**When:**
this skill's hits connect

**Effect:**
`hitstop` sets the base freeze-frame duration for this skill's hits, before crit/guard/
target-scale adjustments (falls back to the plugin's hardcoded default when omitted).
`noHitstop` fully disables hitstop for this skill regardless of the default or any `<hitstop>`
tag present. A parried hit always resolves to zero hitstop regardless of either tag.

```
<hitstop:8>
```
This skill's hits apply 8 base frames of freeze before crit/guard adjustments.

**See also:** `<hitstopScale>`

---

### `<hitstopScale:P%>`

**Applies to:**
Actors, Enemies

**When:**
this battler is the one being hit

**Effect:**
scales the resolved hitstop duration by P percent when this battler is on the receiving end —
read from the TARGET's own database data, not the attacking skill. Defaults to 100% (no scaling)
if untagged.

```
<hitstopScale:0%>
```
This battler never experiences hitstop when hit, regardless of the attacking skill's tags.

**See also:** `<hitstop>`

---

## J-ABS-Juice (`src/plugins/abs/ext/juice/`)

Procedural map-battler motion "juice" for JABS: target hit-reaction squish, caster strike/dodge/
heal pulses, casting shimmer, and optional IconSet weapon-swing overlays. Has no plugin
parameters — all base tuning lives in a required `juice` block in `data/config.jabs.json` (the
plugin throws at startup if it's missing or malformed). These skill tags are the per-skill
adjustment surface on top of that base config.

### `<jabsJuiceIcon:N>`

**Applies to:**
Skills

**When:**
this skill executes with a weapon-swing overlay motion

**Effect:**
forces the IconSet overlay to icon index N. Without this tag, the icon is inferred from the
actor's equipped gear (dual-wield offhand → weapon slot 2; single offhand → matching armor icon).

---

### `<noJuice>` / `<juiceMotion:NAME>`

**Applies to:**
Skills

**When:**
this skill executes

**Effect:**
`noJuice` suppresses all juice motion on the caster (equivalent to `<juiceMotion:none>`). NAME
selects a preset motion: weapon overlay (`arc`, `arc-reverse`, `arc-oscillate`, `bash`, `present`,
`recoil`, `spin`, `spin-reverse`, `stab-forward`), caster-body (`squish`, `pulse`, `flip`,
`flip-reverse`), or `none` to suppress. Legacy aliases: `swing-top-down`→arc,
`swing-bottom-up`→arc-reverse, `spin-360`/`spin-720`→spin, `spin-360-reverse`→spin-reverse.
`present` lifts the icon on screen for a "brandish" pose. On healing skills, omitting this tag
keeps caster-only support squish; any `juiceMotion` tag opts into full strike juice instead.

```
<juiceMotion:arc-oscillate>
<juiceSpan:150>
<juiceRepeatCount:3>
```
A 150-degree arc that sweeps back and forth 3 times, alternating direction each sweep.

**See also:** `<juiceSpan>`, `<juiceRepeatCount>`, `<juiceDuration>`

---

### `<juiceSpan:N>` / `<juiceRepeatCount:N>` / `<juiceDuration:N>`

**Applies to:**
Skills

**When:**
this skill executes with an arc/arc-reverse/arc-oscillate motion (span), any motion (repeat
count/duration)

**Effect:**
`juiceSpan` sets arc width in degrees for arc-family motions (default 120, typical 30-300).
`juiceRepeatCount` sets how many times the motion repeats within the juice duration (default 1):
full rotations for spin/spin-reverse, alternating sweeps for arc-oscillate, full replays for
everything else. `juiceDuration` overrides the swing animation length in frames (default:
`weaponSwingFrames * 2` from config).

---

### `<castMotion:NAME>` / `<castMotionPeriod:N>` / `<castMotionIntensity:PERCENT>`

**Applies to:**
Skills

**When:**
every frame of this skill's cast, from the button press until the cast completes

**Effect:**
selects the caster's body motion for the *whole cast*, as opposed to `<juiceMotion>` which plays
once at execution. The only NAME today is `squish`: a fixed-period squat (width swelling as height
compresses) that runs for the length of the cast and reads as effort being spent rather than energy
gathering. `castMotionPeriod` is frames per squat (default 8, about seven and a half a second);
smaller is faster. `castMotionIntensity` is the peak deformation as a percent of true size (at the
bottom of a 45 squat the sprite is 45% wider and correspondingly shorter); when omitted the
`unarmedStrikeSquishIntensity` juice config value is used, which is tuned for a poke rather than a
workout. Both knobs are only read when `castMotion` is set. Omit all three and the cast shows the
default accelerating charge pulse.

```
<castMotion:squish>
<castMotionPeriod:6>
<castMotionIntensity:45>
```
The caster squats ten times a second, nearly half again as wide at the bottom of each one, for as
long as this skill is being cast.

**See also:** `<juiceMotion>`, `<castTime>`

---

### `<juiceStabTipDegrees:N>` / `<juiceProfileGun>`

**Applies to:**
Skills

**When:**
this skill executes with a stab/bash/recoil motion (juiceStabTipDegrees), or any weapon overlay
motion (juiceProfileGun)

**Effect:**
`juiceStabTipDegrees` sets the bore/tip bearing in degrees from Pixi's +x axis at rotation 0
(stab defaults to sword diagonal; bash/recoil default toward -x). `juiceProfileGun` switches a
side-profile firearm icon to mirror east/west instead of the usual ~180° rotation, keeping the
grip from reading upside-down.

---

### `<jabsJuiceWeaponStyle:key>`

**Applies to:**
Skills

**When:**
this skill executes with a weapon overlay motion

**Effect:**
selects a tilt/swing multiplier row (`key`) from the `profiles` map in `config.jabs.json`'s
`juice` block. The key must already exist in that map. Without this tag, the key is inferred
from the swing icon: weapon rows use the string weapon type id (e.g. wtypeId 1 → `"1"`); armor
rows use `"a" + armorTypeId` (e.g. atypeId 4 → `"a4"`) so armor buckets never collide with weapon
type ids. A `default` row is mandatory in the config as the fallback.

```
<jabsJuiceWeaponStyle:heavy>
```
This skill's swing uses the `heavy` tilt/swing multiplier row instead of the inferred one.

### `<motion:[squish]>` / `<motion:[tilt]>` / `<motion:[flip]>` / `<motion:[charge]>`

**Applies to:**
Anything that can declare a motion — event pages, states, passive states, plugin commands

**When:**
for as long as the declaration exists

**Effect:**
the four shapes a battler makes in combat, registered as ordinary J-Motion types so that anything
able to declare a motion can ask for one. Combat itself never uses these tags — it declares the same
four motions directly, with parameters resolved from skill notetags and `data/config.jabs.json` — so
these exist for the cases combat does not reach: a cutscene, an ambient event, a state.

| Type | Parameters | Does |
|---|---|---|
| `squish` | INTENSITY, DURATION, REPEATS | flattens and widens, the shape of an impact |
| `tilt` | PEAK, DURATION | leans over and comes back, the shape of a swing |
| `flip` | TURNS, DURATION, DIRECTION | turns end over end; DIRECTION is `cw` or `ccw` |
| `charge` | AMPLITUDE | swells and glows, accelerating, until it is withdrawn |

Unlike J-Motion's ambient types these claim the channels they use, so a reaction reads exactly as
tuned rather than compounding with whatever the character was already doing. All four begin and end
at rest, so any of them can be withdrawn on any frame without the sprite snapping.

`charge` is the only one with no duration — it builds for as long as it is declared, which is what
lets a cast of any length end cleanly.

```
<motion:[squish, 0.3, 10]>
```
This event flattens by 30% over ten frames whenever the page is active.

```
<motion:[flip, 2, 48, ccw]>
```
This event turns over backwards twice across roughly eight tenths of a second.

**See also:** `<juiceMotion:NAME>`, `<motion:[TYPE]>`

---

## J-ABS-Poses (`src/plugins/abs/ext/poses/`)

Enables "action poses" — swapping a battler's character sprite file/index for a duration when
they take an action, cycling through its stepping animation to fake a pseudo-animated pose.

### `<poseSuffix:[SUFFIX, INDEX, DURATION]>`

**Applies to:**
Skills, Items

**When:**
this skill/item is executed

**Effect:**
swaps the caster's character sprite to `<originalFilename><SUFFIX>` at character-sheet INDEX for
DURATION frames, then reverts. Not a highly tested feature — may not work as intended in all
cases (per the plugin's own warning).

```
<poseSuffix:[-spell,0,25]>
```
A player using "Actor1" swaps to "Actor1-spell" (0th/upper-left cell) for 25 frames (~half a
second) while this skill executes.

---

## J-ABS-Shield (`src/plugins/abs/ext/shield/`)

State-based HP shields for JABS. States own the shield; when a shield breaks (reduced to 0) its
state is removed, and when the owning state expires the shield goes with it. Stacked shield
states are consumed stack-by-stack until damage is absorbed (unless `<shieldProtect>` is also
present, which caps consumption to one stack per hit). Slip damage (DoT) is NOT currently
mitigated by shields — it bypasses them entirely.

### `<shield:[FORMULA]>`

**Applies to:**
States

**Formula context:**
`a` = the battler applying the shield state, `b` = the battler receiving it, `s` = the
`RPG_State` object of the shield state itself.

**When:**
the state is applied or refreshes

**Effect:**
calculates the shield's absorb amount. Recalculated on every application/refresh — the current
shield amount carries over and adds to the new base amount, while the cap is simply replaced.
After evaluation, the result is multiplied by the applier's `sar` and the receiver's `ser`
factors (see below).

```
<shield:[(a.mat * 3) + s.stepsToRemove]>
```
A shield sized at triple the caster's MAT plus the state's own "steps to remove" database field.

**See also:** `<shieldCap>`, `<sar>`, `<ser>`

---

### `<shieldCap:[FORMULA]>`

**Applies to:**
States

**Formula context:**
same as `<shield>` — `a` = applier, `b` = receiver, `s` = the RPG_State object.

**When:**
the state is applied or refreshes

**Effect:**
sets the maximum the shield can hold. If omitted, the cap defaults to the initial shield amount
— add this tag to let a reapplied state top the shield back up past its original size.

```
<shieldCap:[(a.mat * 3) + s.stepsToRemove]>
```
The shield can be topped up to (caster's MAT × 3) + the state's stepsToRemove value.

**See also:** `<shield>`

---

### `<sar:PERCENT_POINTS>` / `<ser:PERCENT_POINTS>`

**Applies to:**
Actors, Classes, Enemies, Weapons, Armors, States

**When:**
always (summed across all active note sources, also contributed to by SDP panel investment)

**Effect:**
`sar` (Shield Amplification Rate) scales shields THIS battler grants when applying a shield state
to anyone, including themselves. `ser` (Shield Effectiveness Rate) scales shields THIS battler
receives, regardless of who applied them. Both are percent-point sums converted to a multiplier
against a 100 baseline (100 = 1.0x, neutral).

```
<sar:25>
```
Shields this battler applies to others (or themselves) come out 25% larger.

**See also:** `<shield>`

---

### `<shieldPriority:PRIORITY>`

**Applies to:**
States

**When:**
multiple shield states are active simultaneously

**Effect:**
higher PRIORITY shields are consumed first. Ties are broken by application timestamp (earlier
wins).

```
<shieldPriority:10>
```
This shield state is consumed before any shield state with a lower priority value.

---

### `<shieldProtect>`

**Applies to:**
States

**When:**
this shield breaks from a hit larger than its remaining points

**Effect:**
nullifies the overflow damage that would otherwise carry through to HP once the shield breaks,
instead of letting it pass through. Without this tag, a 150-damage hit against a 100-point shield
leaves 50 overflow damage to HP; with it, that 50 is nullified entirely.

```
<shieldProtect>
```
This shield fully absorbs its capacity and negates any overflow beyond it.

---

### `<shieldType:[TYPES...]>`

**Applies to:**
States

**When:**
damage of a matching element type is incoming

**Effect:**
restricts this shield to only absorb damage carrying one of the listed element ids. Without this
tag a shield absorbs any damage type by default (implicitly).

```
<shieldType:[1,2,3]>
```
This shield only absorbs damage of elements 1, 2, or 3 — damage of any other element passes
straight through to HP.

**See also:** `<shieldBypass>`

---

### `<shieldBypass>` / `<shieldBypass:[TYPES...]>`

**Applies to:**
Skills

**When:**
this skill deals damage to a shielded target

**Effect:**
bare `<shieldBypass>` ignores all shields entirely, no exceptions. `<shieldBypass:[TYPES...]>`
only bypasses shields whose `<shieldType>` intersects with the listed element ids — a shield with
no matching type is unaffected and still absorbs normally.

```
<shieldBypass>
```
This skill's damage always lands directly on HP, ignoring any shields on the target.

**See also:** `<shieldType>`

---

### `<shieldDamage:[FORMULA]>`

**Applies to:**
Skills

**Formula context:**
`a` = the attacker executing the skill, `b` = the target with the shield, `o` = the pre-shielded
(original) damage amount.

**When:**
this skill deals damage to a shielded target

**Effect:**
adds bonus damage specifically against the shield, on top of the skill's normal damage — good for
"shield breaker" skills. Multiple tags on one skill sum together.

```
<shieldDamage:[o * 3]>
```
This skill deals an additional 3x its own original damage as bonus shield-only damage.

```
<shieldDamage:[b.currentShieldValue() / 2]>
```
This skill deals bonus shield damage equal to half the target's current shield value.

---

### `<shieldBreak:[SKILL_IDS...]>`

**Applies to:**
Actors, Classes, Weapons, Armors, Enemies, States (passive states included)

**Formula context (for the payload skill's own damage formula):**
`s` = the broken shield's original cap value, carried on the payload skill's own action until its
hit lands, however many frames after the break that is (0 for any action a shield break did not
fire).

**When:**
a shield on this battler breaks (reduced to 0)

**Effect:**
fires every listed skill id when any shield breaks. Every applicable source the battler carries
contributes its own list (its actor or enemy row, an actor's class and equipment, and every state,
passives included), and nothing is de-duplicated: a skill id named by two sources fires twice, so
two rings carrying the same tag mean two blasts. The payload skill's own damage formula can
reference `s` directly (e.g. `s * 0.30`) to deal damage scaled off the broken shield's cap.

```
<shieldBreak:[12]>
```
Payload skill 12's formula written as `s * 0.5` deals damage equal to 50% of this shield's cap
the moment it breaks.

---

## J-ABS-MoveSpeed (`src/plugins/abs/ext/speed/`)

Enables percent-based move speed modifiers for battlers on the map.

### `<speedBoost:NUM>`

**Applies to:**
Actors, Classes, Skills (learned skills only — read from the battler's note-source pool, not
whichever skill is currently executing), Weapons, Armors, Enemies, States

**When:**
always (summed across all active note sources)

**Effect:**
NUM is a signed percent modifier against base move speed. Multiple tags across multiple sources
stack additively. No upper limit; clamped at an arbitrary -90% lower limit.

```
<speedBoost:40>
```
This battler's movement speed is increased by ~40%.

---

## J-ABS-StarBattles (`src/plugins/abs/ext/star/`)

Converts standard RMMZ random encounters into on-the-map, real-time JABS field battles: instead
of transitioning to a turn-based battle scene, the player teleports to a dedicated battle map
where enemies are generated and fought live, then returns to their original map/position when
the battle concludes.

### `<battleMap:MAP_ID>`

**Applies to:**
Maps (the map's own note field, not an event comment)

**When:**
a random encounter triggers while the player is on this map

**Effect:**
transfers the player to MAP_ID as the star battlefield instead of the plugin-wide default battle
map (id 110). Read via RPG Maker's native `$dataMap.meta` parsing.

```
<battleMap:112>
```
Encounters on this map transfer the player to map 112 instead of the default.

---

## J-ABS-Targeting (`src/plugins/abs/ext/targeting/`)

Adds a cursor-driven tactical target-selection mode to JABS. Flagged skills pause combat (the
same soft-pause the JABS quick menu uses) and let the player aim a reticle at allies or enemies
before the action fires.

### `<targeted>`

**Applies to:**
Skills

**When:**
this skill is selected for execution

**Effect:**
marks the skill as requiring the tactical targeting UX instead of firing immediately — combat
pauses and a reticle appears for the player to aim before the skill executes.

```
<targeted>
```
This skill pauses combat and prompts for a target before executing.

---

## J-ABS-Time (`src/plugins/abs/ext/time/`)

Teaches the JABS respawn system to speak in appointments rather than durations. Registers the
calendar respawn methods — `game-minutes`, `next-time`, `next-time-of-day`, `next-day-of-week`,
`next-month`, `next-season` — against
core's `<respawn:[METHOD, PARAM]>` tag, resolving each to the start of the named moment's next
occurrence on the J-TIME calendar. Requires J-ABS and J-TIME. Defines no tags of its own; the
full method table lives with the `<respawn>` entry in the J-ABS section above.

---

## J-ABS-Timing (`src/plugins/abs/ext/timing/`)

Enables battler-wide modifiers against JABS cast time and cooldown, computed identically for both
(base → flat → rate) and cached, refreshed on state add/remove and (for actors) equip/level
changes.

**Combination order (same for both cooldown and cast speed):** base is summed first (defaults to
the plugin's configured base parameter if no tags found or they sum to zero); flat is summed
second (a direct frame offset); rate is summed third (a percent factor multiplier against the
action's original cast/cooldown time). Final value = `(originalTime * rateFactor) + flatSum`,
rounded and clamped to a configurable minimum (default 0 frames for both).

### `<baseFastCooldown:[FORMULA]>` / `<fastCooldownFlat:[FORMULA]>` / `<fastCooldownRate:[FORMULA]>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, Enemies, States

**Formula context:**
`a` = the battler itself, `b` = the base parameter (defaults to the plugin's "Base Fast Cooldown"
param unless otherwise calculated).

**When:**
always (summed across all active note sources, cached and refreshed on state/equip/level
changes)

**Effect:**
modifies JABS action cooldown. **Negative formula result = faster (shorter) cooldown; positive =
slower.** Minimum cooldown floor is 0 frames.

```
<fastCooldownFlat:[(a.level * -2)]>
```
All cooldowns are reduced by 2 frames per level.

**See also:** `<baseCastTime>`, `<castTimeFlat>`, `<castSpeedRate>`

---

### `<baseCastTime:[FORMULA]>` / `<castTimeFlat:[FORMULA]>` / `<castSpeedRate:[FORMULA]>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, Enemies, States

**Formula context:**
`a` = the battler itself, `b` = the base parameter (defaults to the plugin's "Base Cast Speed"
param unless otherwise calculated).

**When:**
always (summed across all active note sources, cached and refreshed on state/equip/level
changes)

**Effect:**
modifies JABS action cast time. **Negative formula result = faster (shorter) cast; positive =
slower.** Minimum cast time floor is 0 frames. Same base→flat→rate combination order as fast
cooldown above.

```
<castTimeFlat:[(a.level * 2) * -1]>
```
All cast times are reduced by 2 frames per level.

**See also:** `<baseFastCooldown>`, `<fastCooldownFlat>`, `<fastCooldownRate>`

---

## J-ABS-Tools (`src/plugins/abs/ext/tools/`)

Adds tool-like functionality to skills: keyed gap-closing ("hookshot"), pull-forward (the
inverse), and a plugin-parameter-only grab-and-throw toggle (no notetags of its own).

### `<gapClose:key>` / `<gapCloseTarget:key>` / `<gapCloseAny>` / `<blockGapClose>`

**Applies to:**
`gapClose`/`gapCloseAny`: Skills. `gapCloseTarget`/`blockGapClose`: primarily Events, Enemies;
secondarily Actors, Classes, Skills, Weapons, Armors, States.

**When:**
a gap-closing skill lands a hit

**Effect:**
`gapClose:key` marks a skill as gap-closing; the caster warps to the target only if the target
carries a matching `gapCloseTarget:key`. Keys namespace independent gap-close mechanics so they
never cross-trigger. `gapCloseAny` skips key-matching entirely — gap closes to whatever single
target the hitbox connects with, no pre-tagging required (melee gap-closers). `blockGapClose`
makes a battler immune to ALL gap closing, including `gapCloseAny` — the only way to opt out of
an "any" gapcloser.

```
<gapClose:hookshot>
```
On skill 25; paired with `<gapCloseTarget:hookshot>` on a grapple-anchor event, using skill 25
against it pulls the player to it.

**See also:** `<gapCloseMode>`, `<gapClosePosition>`, `<respectTerrain>`

---

### `<gapCloseMode:blink|jump|travel>` / `<gapClosePosition:infront|behind|same>` / `<respectTerrain>`

**Applies to:**
Skills (the gap-closing skill)

**When:**
a gap close resolves

**Effect:**
`gapCloseMode` controls HOW the caster travels: `blink` (instant), `jump` (arcing hop, default),
or `travel` (a flat glide along the ground, a jump without the arc). `gapClosePosition` controls WHERE the
caster lands relative to the target: `infront` (flush against the closest edge between the caster and
the target, so a caster already touching it hops in place), `behind` (flush against the far edge, along
the line through the target), or `same` (directly on the target's tile, default). Both edges are the
target's real body, a custom hitbox's rectangle included. A landing sunk in a wall, inside another body,
or cut off from the target by a wall slides around the target to the nearest spot that fits, or hops in
place when none does. `respectTerrain` cancels the gap close entirely if the caster can't legally reach
the computed destination — without it, the trip crosses terrain freely like all modes normally do, and only
the landing is checked.

```
<gapCloseMode:travel>
<gapClosePosition:infront>
<respectTerrain>
```
The caster glides along the ground to land in front of the target, and the gap close is cancelled
outright if no walkable path reaches that spot.

---

### `<thisOnGapCloseEnd:[SKILL_IDS...]>` / `<onGapCloseEnd:[SKILL_IDS...]>`

**Applies to:**
`thisOnGapCloseEnd`: Skills (the gap-closing skill itself). `onGapCloseEnd`: Actors, Classes,
Weapons, Armors, States.

**When:**
the caster arrives at the gap-close destination

**Effect:**
fires the listed skill ids for free the instant the caster lands. `thisOnGapCloseEnd` is scoped
to the specific gap-closing skill; `onGapCloseEnd` fires on every gap close this battler performs
regardless of which skill triggered it. IDs from both are merged and de-duplicated before firing.

```
<thisOnGapCloseEnd:[40]>
```
A follow-up strike (skill 40) fires immediately once this hookshot connects.

---

### `<pullForward:MAGNITUDE>`

**Applies to:**
Skills

**When:**
this skill lands a hit

**Effect:**
pulls the target MAGNITUDE tiles toward the caster — the inverse of gap close. NOT key-gated;
behaves like reverse knockback, so any target without enough `<knockbackResist>` to fully negate
it gets pulled. The pull stops flush against the caster's real body, so a big caster with a custom
hitbox pulls all the way in to where its body actually ends. If a skill also carries a gap-close tag,
the target is pulled first, then the caster gap-closes to wherever the target ends up, so the two
meet partway.

```
<pullForward:3>
```
On hit, pulls the target 3 tiles toward the caster (before knockbackResist reduction).

**See also:** `<gapClose>`, `<knockbackResist>`

---

## J-Base (`src/plugins/_base/`)

The foundation plugin required by every other J-plugin in this repo. Adds shared managers,
lifecycle hooks, database wrapper classes, and a handful of its own notetags.

### `<max:VALUE>`

**Applies to:**
Items, Weapons, Armors

**When:**
always

**Effect:**
sets the maximum holdable quantity of this database entry, overriding the default (999).

```
<max:15>
```
The maximum amount of this item the party can hold is 15.

---

### `<maxTp:VALUE>`

**Applies to:**
Actors, Classes, Weapons, Armors, Enemies, States

**When:**
always (summed across all active note sources)

**Effect:**
adds VALUE to this battler's max TP, on top of the plugin-param base TP (default 0 for actors,
100 for enemies). Additive across all matching sources; VALUE can be negative for "cursed"
equipment/states that reduce max TP.

```
<maxTp:25>    (on state)
<maxTp:100>   (on weapon)
```
Both active together add +125 max TP on top of the base.

---

### `<this(mhp|mmp|mtp|atk|def|mat|mdf|agi|luk|hit|eva|cri|cev|mev|mrf|cnt|hrg|mrg|trg|tgr|grd|rec|pha|mcr|tcr|pdr|mdr|fdr|exr):AMOUNT>`

**Applies to:**
Weapons, Armors

**When:**
always — read off the equip itself, summed across every matching tag in its own note

**Effect:**
declares a flat amount of one parameter that **this equip itself carries**, rather than one it grants
its wearer. RMMZ gives equipment a `params` array for the eight base parameters and nothing at all for
the twenty ex- and sp-parameters, which can only ever arrive as traits — and a trait has no amount of
its own, it multiplies whatever the *battler* already has. There is no editor field for "this shield is
worth 25 points of parry"; this family is that missing field, the same way `<maxTp>` is the missing
field for a resource RMMZ never modelled.

That is what lets a percentage scale the **item** instead of its wearer: a `+25% ATK` on a sword can
multiply the sword's own contribution, which keeps a legendary blade permanently worth more than a
plussed-up Iron Sword.

All twenty-nine are declared, including the eight the editor already covers via `params` — a refinement
merge can produce any of them, so a `<thisAtk:>` arriving on a merged output needs somewhere to land
rather than a special case. **Where a row declares both, the two sum.** AMOUNT may be negative.

**Amounts are in display units** — the same numbers the editor and the UI show, not the internal rates.
`<thisGrd:25>` is twenty-five points of parry, matching the convention `<sar:25>` already uses.

PARAM is one of the shorthands below:

- **Base params:** `mhp`, `mmp`, `atk`, `def`, `mat`, `mdf`, `agi`, `luk`
- **Ex params:** `hit`, `eva`, `cri`, `cev`, `mev`, `mrf`, `cnt`, `hrg`, `mrg`, `trg`
- **Sp params:** `tgr`, `grd`, `rec`, `pha`, `mcr`, `tcr`, `pdr`, `mdr`, `fdr`, `exr`
- **Custom param:** `mtp` (max tech) — belongs beside max life and max magi, and is only absent from
  the base eight because RMMZ fixed tech at a flat hundred for every battler rather than modelling it

```
<thisAtk:15>
```
This equip contributes 15 points of ATK of its own.

```
<thisGrd:25>
```
This equip is worth 25 points of parry — an amount the editor has no field for, since GRD is a trait.

**See also:** `<maxTp:VALUE>`, which grants its **bearer** extra max tech wherever it is declared —
distinct from `<thisMtp:AMOUNT>`, which is an amount the row itself is worth so a percentage can scale
it. A row may carry both, and they mean different things.

---

### `<type:CLASSIFIER>`

**Applies to:**
States

**When:**
always

**Effect:**
classifies a state under a named category (e.g. `poison`, `bleed`) so other plugins/tags can
react to "any state of this category" instead of a hardcoded state id. A state may carry multiple
`<type:CLASSIFIER>` tags and belongs to every classifier listed. Consumers compare classifier
strings case-insensitively (e.g. J-ABS's type-based damage bonus tags).

`negative` is a reserved classifier name: J-ABS's `RPG_State#isNegativeType` checks for it
specifically to drive AI cleanse targeting, `<immuneToNegatives>`, `<perDebuffBuff>`,
`<purgeStates>` polarity filtering, the `negaStateAdded`/`posiStateAdded`/`negaStateInflicted`/
`posiStateInflicted` conditional-passive triggers, and which side of a state's application roll its
target's curse weighs on when no action aims the roll (an aura, a spread, an expiry chain, an
evasion's state). Tag every ailment state with `<type:negative>` (alongside whatever other
classifiers it already carries) to participate in all of those systems.

```
<type:poison>
<type:bleed>
```
This state is classified as both "poison" and "bleed".

```
<type:negative>
<type:poison>
```
This state is classified as both "negative" (ailment polarity) and "poison".

**See also:** J-ABS's `<stateTypeResist>`, `<stateTypeImmune>`, `<bonusDamagePerStateType>`

---

### `<har:VALUE>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, Enemies, States

**When:**
always (summed across all active note sources)

**Effect:**
HAR (Healing Rate) — the sender-side counterpart to REC. VALUE is a percent bonus/penalty to
outgoing healing potency this battler deals out (not healing received). Applies everywhere REC
already applies on the giving side: Damage-tab "HP/MP Recover" skills, Effects-tab "Recover
HP/MP" entries, and J-ABS-Formula's custom heal pipeline if installed.

```
<har:25>    (on actor)
```
This battler's outgoing healing is 125% effective.

```
<har:-50>   (on state)
```
While afflicted, this battler's outgoing healing is only 50% effective.

---

## J-CAMods (`src/plugins/__ca-mods/core/`)

Chef Adventure-exclusive code modifications against core scripts and other J-plugins. Not a
publicly supported plugin — unversioned, can change without notice.

### `<namedLure>`

**Applies to:**
Actors, Classes, Weapons, Armors, States, Skills: anything a battler's notes are read from

**When:**
map setup, when each map rolls its chance for the rare and named enemies (variable 13)

**Effect:**
While any battle member carries it, every map rolls 100 instead of a random 1 to 100, which clears every threshold a
named's chance page waits on, so every named that can show up does. Only the roll is a sure thing: a named still waits
on anything else its event asks for, like a story switch or the time of day. Only battle members count, so a lure left
on someone sitting in reserve draws nothing out. The roll happens as a map sets up, so putting one on mid-map takes
effect at the next transfer.

```
<namedLure>
```
On an accessory: while anyone in the active party wears it, every named shows up wherever it can.

**See also:** `<named>` (J-Passive-Affix)

---

## J-Escribe (`src/plugins/escribe/core/`)

Enables "describing" a map event with floating text and/or an icon, optionally only visible
within a proximity distance.

### `<text:EVENT_TEXT>` / `<icon:ICON_INDEX>`

**Applies to:**
Events (comment)

**When:**
always (subject to proximity gating if present)

**Effect:**
`text` shows EVENT_TEXT floating above the event; `icon` shows the icon at ICON_INDEX. Either or
both can be present on the same event.

**`text` may appear as many times as you like, and each one becomes its own line**, in the order
written, reading top to bottom. RMMZ already stores a comment box as one command per line, so
typing several tags into one box is the natural shape rather than a workaround. All the lines of a
block share the single `proximityText` range, because they are one block of text rather than
several independent labels. An `icon` rides above the whole block, so adding a line pushes the icon
up with it instead of burying it mid-paragraph.

```
<text:A rusty old chest.>
<icon:208>
```
This event shows both descriptive text and an icon above it.

```
<text:Here lies Viktor.>
<text:He asked for a bigger sword.>
<text:He received one.>
```
This event shows three lines above it, the first line highest.

---

### `<proximityText:DISTANCE>` / `<proximityIcon:DISTANCE>`

**Applies to:**
Events (comment)

**When:**
gates visibility of `<text>`/`<icon>` respectively

**Effect:**
DISTANCE is the tile radius the player must be within for the text/icon to become visible.
DISTANCE is required — there is no bare `<proximityText>`/`<proximityIcon>` form; to require the
player stand directly on the event, use `<proximityText:0>` explicitly. Without either proximity
tag, the paired text/icon is always visible whenever the event itself is visible on the map.

```
<text:A hidden switch.>
<proximityText:2>
```
This event's text only becomes visible once the player is within 2 tiles.

**See also:** `<text>`, `<icon>`

---

## J-SkillExtend (`src/plugins/extend/core/`)

Lets skills gain additional effects as a battler learns more skills, by having one skill "extend"
another as an override/augment applied before execution. Also adds a family of on-cast/on-hit
self-state and target-state reaction effects.

### `<extend:[NUM]>` / `<extend:[NUM,NUM,...]>`

**Applies to:**
Skills, States

**When:**
resolved whenever the base skill/state is looked up (recursively, so chains resolve fully)

**Effect:**
marks this skill/state as an extension of the listed skill/state ids. When the battler knows (or
is affected by) both the base and the extension, the extension's data overlays the base's before
execution: replaces crit flag, element id, variance, formula (if non-empty), scope, MP/TP cost,
hit type (unless "certain"), and both message lines; adds repeats (+1 offset), speed, TP gain, and
success (if not 100); merges effects and meta; appends notes (extension wins on duplicate keys).
Occasion is never changeable. The extend tag itself is stripped from the merged note to prevent
recursive re-triggering during this execution only.

```
<extend:[40]>
```
This skill/state acts as an extension to skill/state 40.

**See also:** `<extendType>`

---

### `<extendType:CLASSIFIER>`

**Applies to:**
Skills, States

**When:**
resolved whenever a matching-type skill/state is looked up

**Effect:**
an alternative to id-based `<extend>` — extends EVERY candidate carrying a matching J-Base
`<type:CLASSIFIER>` tag, without listing each target id individually. The candidate pool differs
by type: for states, every currently *active* state on the battler (including passive-injected
ones); for skills, every skill the caster has *learned* (same candidate pool id-based `<extend>`
already used for skills — a skill overlay never applies unless the caster actually knows it). When
a candidate pool has both type-based and id-based candidates for the same base skill/state,
type-based overlays apply first (ascending id order), then id-based overlays apply second and win
any conflict.

```
<extendType:poison>
```
This state extends every active state carrying `<type:poison>`, regardless of specific id.

```
<extendType:low-effort>
```
This skill extends every skill the caster knows carrying `<type:low-effort>`, regardless of
specific id.

**See also:** `<extend>`, J-Base's `<type>`

---

### `<onCastSelfState:[STATE_ID, CHANCE]>` / `<onHitSelfState:[STATE_ID, CHANCE]>`

**Applies to:**
Skills, States

**When:**
`onCast`: the skill executes (press-time, no hit required). `onHit`: the skill successfully hits
a target (misses/evades/parries never trigger it; multiple projectiles/repeats/JABS hits each
trigger it independently).

**Effect:**
CHANCE percent chance to apply STATE_ID to the caster. CHANCE rolls through J-ABS's state
application roll (see J-ABS's `<stateTypeResist>`) with the caster as both the battler applying the
state and the one receiving it: it meets the caster's own State Rate and `<stateTypeResist>`, the
caster holds no LUK edge over itself, and its fate counts once. Accumulate Mode and Encore can land
it more than once, and the caster's immunities are checked on every landing. Both `onCast` and
`onHit` variants read from `reactiveStateSources()` — the executing skill's own note PLUS every state
currently active on the caster — so this tag is not skill-scoped. Placed on a passive state instead
of a skill, it rolls on every skill that battler casts (or every skill that lands, for the `onHit`
variant), regardless of which skill it is.

```
<onHitSelfState:[19,100]>
```
Rolls a 100% chance to apply state 19 to the caster the moment this skill lands a hit.

```
<onCastSelfState:[42,20]>
```
Placed on a passive state's note instead: 20% chance to apply state 42 to the caster on every
skill they cast, for as long as the passive state is active. This is the pattern for "cast a
spell, chance to grant a buff" mechanics — author the tag on the passive state, not on individual
skills. It reapplies on every cast, the one that would consume the buff included, so a Red-Mage-
style dualcast (a buff each cast either grants or spends) is `<toggleStateOnSkillExecution>`'s job.

**See also:** `<onCastSelfStateIfAfflicted>`, `<applyState>`

---

### `<onCastSelfStateIfAfflicted:[STATE_TO_APPLY, CHANCE, STATE_REQUIREMENT]>`

**Applies to:**
Skills, States

**When:**
the skill executes (press-time, no hit required). Like `<onCastSelfState>`, this reads from
`reactiveStateSources()`, so it also works when placed on a passive state's note, not just a skill's.

**Effect:**
conditional variant of `<onCastSelfState>` — only rolls CHANCE to apply STATE_TO_APPLY to the
caster if the caster currently has STATE_REQUIREMENT active, and rolls it the same way, against the
caster's own resistances. If the requirement state is absent, this tag does nothing at all — not
even a failed roll.

```
<onCastSelfStateIfAfflicted:[42,100,19]>
```
On cast, if the caster has state 19 active, rolls a 100% chance to apply state 42 to themself. No
effect if state 19 is absent.

**See also:** `<onCastSelfState>`

---

### `<onCastLoseState:[STATE_ID, CHANCE]>` / `<onHitLoseState:[STATE_ID, CHANCE]>`

**Applies to:**
Skills, States

**When:**
same timing as the SelfState pair above; also reads from `reactiveStateSources()`, so it works on
a passive state's note as well as a skill's

**Effect:**
CHANCE percent chance the caster loses one stack of STATE_ID from themself. A removal meets no
resistances: CHANCE rolls with the caster's own fate, counted once (see J-ABS's `<luckyRolls>`).

```
<onCastLoseState:[6,100]>
```
Always strips one stack of state 6 from the caster when the skill is executed.

---

### `<onCastStripState:[STATE_ID, CHANCE]>` / `<onHitStripState:[STATE_ID, CHANCE]>`

**Applies to:**
Skills, States

**When:**
same timing as the SelfState pair above, but against the TARGET; also reads from
`reactiveStateSources()`, so it works on a passive state's note as well as a skill's

**Effect:**
CHANCE percent chance the target loses one stack of STATE_ID. A removal meets no resistances: CHANCE
rolls with the caster's fate against the target (see J-ABS's `<luckyRolls>`). From a skill aimed at
the caster's opponents it is harm, so each curse the target carries is one more chance for it to
land; from any other skill it is help, so each curse is one more hurdle.

```
<onHitStripState:[9,40]>
```
40% chance to strip one stack of state 9 from the target on a successful hit.

---

### `<onCastRemoveState:[STATE_ID, CHANCE]>` / `<onHitRemoveState:[STATE_ID, CHANCE]>`

**Applies to:**
Skills, States

**When:**
same timing as the SelfState pair above, but against the TARGET; also reads from
`reactiveStateSources()`, so it works on a passive state's note as well as a skill's

**Effect:**
CHANCE percent chance to fully remove STATE_ID from the target (all stacks at once, not just one). It
rolls the way `<onCastStripState>` does: no resistances, and the caster's fate against the target, as
harm from a skill aimed at the caster's opponents and as help from any other.

```
<onCastRemoveState:[10,100]>
```
Always fully removes state 10 from the target when the skill is executed.

---

### `<onCastExecuteSkill:[SKILL_ID, CHANCE]>`

**Applies to:**
Skills only — tag lives on the casting skill, not the payload. Unlike the rest of the onCast/onHit
family above, this one does NOT read `reactiveStateSources()` — only the executing skill's own
note is scanned, so placing it on a passive state's note has no effect.

**When:**
this skill is cast — fires once at press-time, same timing as `<onCastSelfState>`, not per target hit

**Effect:**
rolls CHANCE (0–100); on success, force-executes SKILL_ID through JABS `forceMapAction` — no MP/TP
cost, no cooldown consumed on the payload skill. The payload owns its own hitbox, targeting, and
formula, entirely independent of the triggering skill's target. Skill-scoped and repeatable: stack
as many `<onCastExecuteSkill>` tags on one skill as you want — each is collected and rolled
independently, so a single cast can chain into several follow-up skills at once. A forced payload's
own `<onCastExecuteSkill>` tag is allowed to chain one further hop before being depth-guarded off,
so authoring a cyclic pair by accident can't loop forever.

CHANCE rolls once per tag with the caster's own fate alone (see J-ABS's `<luckyRolls>`): its lucky
and cursed rolls, joined by the cast skill's own `<thisLuckyRolls>` and `<thisCursedRolls>`, weigh on
any CHANCE under 100, and no resistance or other battler's fate does. `<veryLucky>` executes the
payload every time, even at 0; `<veryCursed>` never does, even at 100. A payload whose roll lands
executes once — Accumulate Mode and Encore never repeat it.

```
<onCastExecuteSkill:[1026,100]>
<onCastExecuteSkill:[1027,50]>
```
Magic-knight style: casting this skill fires skill 1026 at 100% (only a `<veryCursed>` caster
misses it), and separately rolls a 50% chance to also fire skill 1027.

**See also:** `<autoExecuteSkill>` (condition-driven, not skill-scoped), `<onCastSelfState>`

---

### `<onCastExecuteSkillIfAfflicted:[SKILL_ID, CHANCE, STATE_REQUIREMENT]>`

**Applies to:**
Skills only — same skill-scoped rule as its unconditional sibling above; only the executing skill's
own note is read.

**When:**
this skill is cast, gated on the **caster** carrying STATE_REQUIREMENT at that moment

**Effect:**
the `<onCastSelfStateIfAfflicted>` gate pattern applied to `<onCastExecuteSkill>`. Tags whose required
state is not currently active on the caster are dropped **before** anything is rolled — so a
non-qualifying payload never rolls and never executes. Whatever survives the gate goes through the
same force-execute path as the unconditional form: roll CHANCE (0–100) with the caster's own fate,
exactly as `<onCastExecuteSkill>` rolls it, then `forceMapAction` once with no MP/TP cost and no
cooldown on the payload.

Stackable like its sibling, and that is the point of it: several tags with different state
requirements let one skill fire a different payload depending on which state the caster happens to be
carrying, with no branching authored anywhere else.

```
<onCastExecuteSkillIfAfflicted:[267, 100, 134]>
<onCastExecuteSkillIfAfflicted:[268, 100, 135]>
```
Casting this skill fires skill 267 while the caster is afflicted with state 134, or skill 268 while
afflicted with state 135 — and neither if it carries neither.

**See also:** `<onCastExecuteSkill>` (ungated), `<onCastSelfStateIfAfflicted>` (same gate, self-state
payload)

---

### `<applyState:[STATE_ID, CHANCE, DURATION?, STACKS?]>` / `<thisApplyState:[STATE_ID, CHANCE, DURATION?, STACKS?]>`

**Applies to:**
`applyState`: Actors, Classes, Enemies, Weapons, Armors, States, Skills (the caster's own note sources; a skill
counts while the battler knows it). `thisApplyState`: Skills (only while that skill is the one landing the hit)

**When:**
the caster lands a hit

**Effect:**
applies STATE_ID to the target at CHANCE percent, with a custom DURATION (frames) and/or STACKS overriding the
state's own defaults for this application only. Both DURATION and STACKS are optional. DURATION carries two
sentinels: omitted or `0` means no override — defer entirely to the state's own tags (including
`<indefiniteState>`); `-1` forces this application indefinite regardless of the state's own tags. Any other
DURATION value forces that exact finite duration, which wins over the state's own tags EVEN IF it carries
`<indefiniteState>` — an explicit DURATION is always authoritative. Omitting STACKS falls back to the state's own
default. A source may carry multiple tags to apply different states on one hit. A positive overridden DURATION
replaces the state's base duration only — attacker duration-boost tags (`stateDurationFlat`/`Perc`/`Formula`) still
layer on top (not applied when DURATION is `-1`, since there's no base duration to boost).

CHANCE rolls through J-ABS's state application roll (see J-ABS's `<stateTypeResist>`): it meets the target's State
Rate and `<stateTypeResist>`, then the LUK between caster and target, then both battlers' fate. From a skill aimed at
the caster's opponents the state is harm, so each curse the target carries is one more chance for it to land; from any
other skill it is help, so each curse is one more hurdle. Accumulate Mode and Encore can land the state more than once
on a single hit, every landing carrying the same DURATION and STACKS, and the target's immunities are checked on every
landing.

| Variant | Read from | Fires on |
|---|---|---|
| `<applyState>` | every note source the caster has | every hit the caster lands, with anything: a poisoned-blade state, a cursed accessory, or a known skill acting as a passive |
| `<thisApplyState>` | the skill's own note | that skill's own hits |

Caster-wide entries fire first and skill-scoped ones last, so when both name the same state on one hit,
`<thisApplyState>` wins.

```
<applyState:[12, 30]>
```
Every hit this battler lands has a 30% chance to apply state 12 with its own default duration.

```
<applyState:[12, 30, -1]>
```
Every hit this battler lands has a 30% chance to apply state 12 forever, regardless of the state's own duration
tags.

```
<thisApplyState:[8, 50, 120, 2]>
```
50% chance to apply state 8 for 120 frames with 2 starting stacks, on this skill only.

```
<thisApplyState:[8, 50, 0, 2]>
```
50% chance to apply state 8 with 2 starting stacks and the state's own default duration.

```
<thisApplyState:[8, 50, -1]>
```
50% chance to apply state 8 forever, regardless of the state's own duration tags.

**See also:** J-ABS's `<stateDurationFlat>`

---

### `<applyStateWhenAfflicted:[APPLYING_STATE_ID, NECESSARY_STATE_ID, CHANCE]>` / `<thisApplyStateWhenAfflicted:[APPLYING_STATE_ID, NECESSARY_STATE_ID, CHANCE]>`

**Applies to:**
`applyStateWhenAfflicted`: Actors, Classes, Enemies, Weapons, Armors, States, Skills (the caster's own note sources; a
skill counts while the battler knows it). `thisApplyStateWhenAfflicted`: Skills (only while that skill is the one
landing the hit)

**When:**
the caster lands a hit on a target that already carried NECESSARY_STATE_ID before the hit

**Effect:**
applies APPLYING_STATE_ID to the target at CHANCE percent, but only to a target that was already afflicted with
NECESSARY_STATE_ID before this hit landed anything. A hit's own state effects land partway through the hit, so a
necessary state the same hit applies never counts: a skill that applies state 72 and carries
`<thisApplyStateWhenAfflicted:[73, 72, 100]>` puts only 72 on a fresh target, and adds 73 from its next hit on. Who put
the necessary state there does not matter. The state lands with its own default duration and stacks.

CHANCE rolls exactly as `<applyState>`'s does, through J-ABS's state application roll: State Rate, `<stateTypeResist>`,
the LUK between caster and target, then both battlers' fate. Accumulate Mode and Encore can land the state more than
once on a single hit, and the target's immunities are checked on every landing.

| Variant | Read from | Fires on |
|---|---|---|
| `<applyStateWhenAfflicted>` | every note source the caster has | every hit the caster lands, with anything |
| `<thisApplyStateWhenAfflicted>` | the skill's own note | that skill's own hits |

Caster-wide entries roll first and skill-scoped ones last.

```
<thisApplyStateWhenAfflicted:[73, 72, 100]>
```
This skill's hits apply state 73 to any target that already carried state 72 before the hit.

```
<applyStateWhenAfflicted:[37, 15, 50]>
```
On a weapon: every hit its wielder lands has a 50% chance to apply state 37 to a target already afflicted with state 15.

**See also:** `<applyState>` / `<thisApplyState>` (ungated), `<onCastSelfStateIfAfflicted>` (gated on the caster instead)

---

### `<toggleOnExecute:STATE_ID>`

**Applies to:**
Skills

**When:**
the skill executes (press-time, no hit required)

**Effect:**
a "stance" toggle: if the caster currently has STATE_ID, it's removed; if not, it's added. No
chance roll — always triggers. A skill may carry multiple tags to toggle several states
independently in one execution.

```
<toggleOnExecute:12>
```
Executing this skill flips state 12 on the caster — removes it if present, adds it if absent.

**See also:** `<toggleGroupOnExecute>` (for a coupled multi-state cycle instead of independent flags)

---

### `<toggleGroupOnExecute:[STATE_ID, STATE_ID, ...]>`

**Applies to:**
Skills

**When:**
the skill executes (press-time, no hit required)

**Effect:**
a coupled cycle group, for stance/equation-style mechanics with more than one exclusive state —
unlike stacking independent `<toggleOnExecute>` tags for the same states (which flip each one on
its own and can drift into both-active or both-inactive if anything external ever strips one of
them), this treats the whole list as one group with exactly one member "active" at a time. If none
of the listed states are active, the first one is added. If exactly one is active, it's removed and
the NEXT one in the list is added, wrapping back to the first after the last — a list longer than
two is a full cycle, not just an A/B swap. If more than one is somehow active at once (state drift
from an outside effect), all of them are removed and the group resyncs to the first entry rather
than continuing to advance from a broken position. No chance roll; always triggers. A skill may
carry multiple `<toggleGroupOnExecute>` tags to cycle several independent groups in one execution.

```
<toggleGroupOnExecute:[12, 13]>
```
A two-state stance swap: executing this skill flips from 12 to 13, or from 13 back to 12, always
landing on exactly one of the two.

```
<toggleGroupOnExecute:[12, 13, 14]>
```
A three-state cycle: 12 → 13 → 14 → 12 → ..., one step per execution.

**See also:** `<toggleOnExecute>`

---

## J-HUD-TargetFrame (`src/plugins/hud/ext/target/`)

A HUD frame that displays the player's current JABS battle target: name, optional subtext, an
optional icon, and HP/MP/TP gauges.

### `<targetFrameText:TEXT>` / `<targetFrameIcon:ICON_INDEX>`

**Applies to:**
Enemies (database note); Events on the map (JABS battler events only)

**When:**
this enemy is the player's current target

**Effect:**
`targetFrameText` shows TEXT as a subtext line between the name and gauges; `targetFrameIcon`
shows the icon at ICON_INDEX beside the gauges. If the same enemy is tagged both in the database
and on its map event, the event tag wins. Without text, gauges shift up slightly to fill the gap;
without an icon, gauges shift left.

```
<targetFrameText:I'm the coolest ghosty ever.>
<targetFrameIcon:25>
```
Targeting this enemy shows its custom subtext and icon 25 in the target frame.

---

### `<hideTargetFrame>` / `<hideTargetFrameText>` / `<hideTargetHpBar>` / `<hideTargetMpBar>` / `<hideTargetTpBar>`

**Applies to:**
Enemies (database note); Events on the map (JABS battler events only)

**When:**
this enemy is the player's current target

**Effect:**
selectively hides target-frame elements for this specific enemy. `hideTargetFrame` hides the
entire frame (text and all gauges); the others hide just their named element. Hiding the whole
frame takes priority over any individual-element tag. An event-level hide tag takes priority over
any show/hide from the database.

```
<hideTargetMpBar>
<hideTargetTpBar>
```
This enemy's target frame shows only the HP gauge (and name/text/icon if present).

---

## J-JAFTING-Create (`src/plugins/jafting/ext/create/`)

The "create" extension of JAFTING — crafting finished goods from recipes. Recipes themselves are
authored as config data rather than notetags, so this ship declares exactly one tag: the one that
lets a recipe ask for a *kind* of ingredient instead of a specific database row.

### `<ingredientType:TYPE>`

**Applies to:**
Items, Weapons, Armors

**When:**
a recipe slot asks for a category rather than a specific id

**Effect:**
declares a type this database entry can satisfy. A recipe that names a category consumes anything
carrying the matching tag, so a "needs one protein" step does not have to enumerate every meat in the
game — and adding a new one later requires no edit to the recipe.

**Repeat the tag on separate lines to declare several types.** The note is scanned line by line, so
two tags sharing a line would only yield the first.

```
<ingredientType:protein>
<ingredientType:meat>
```
This entry can fill a slot asking for `protein`, and a slot asking for `meat`.

---

## J-JAFTING-Refine (`src/plugins/jafting/ext/refine/`)

The "refine" extension of JAFTING — transfers all traits below the "Collapse Effect" divider
from a material equip onto a base equip. Requires J-JAFTING core.

### `<noRefine>` / `<notRefinementBase>` / `<notRefinementMaterial>`

**Applies to:**
Weapons, Armors

**When:**
always

**Effect:**
`noRefine` removes the equip from the refinement menu's lists entirely (unavailable as base or
material). `notRefinementBase` disables it as a "base" selection only (still usable as material)
— good for fragile equipment. `notRefinementMaterial` disables it as a "material" selection only
(still usable as a base) — good for protecting story-critical gear from being sacrificed.

```
<notRefinementMaterial>
```
This unique story item can be used as a refinement base, but can never be sacrificed as a
material.

---

### `<maxRefineCount:NUM>`

**Applies to:**
Weapons, Armors

**When:**
this equip is selected as a refinement base

**Effect:**
caps how many times this equip can be used as a base for refinement to NUM. An already-refined
equip used as a MATERIAL still counts toward the base's remaining refinement budget even if the
material itself is beyond its own cap — the base's own remaining count is what's checked.

```
<maxRefineCount:3>
```
This equip can only be refined (used as a base) 3 times total.

---

### `<maxRefinedTraits:NUM>`

**Applies to:**
Weapons, Armors

**When:**
this equip is selected as a refinement base

**Effect:**
caps the number of combined trait slots this equip can hold as a base to NUM — refining beyond
the cap is blocked even with refinement counts remaining, though same-trait stacking and
powering up existing traits is still allowed.

**Omitting the tag means no cap at all**, not a cap of zero: the eligibility check reads a missing
tag as the sentinel `0` and treats that as unlimited. An equip with no tag can be refined until it
runs out of refinement counts.

Usually paired with `<maxRefineCount>`, which limits how many times the equip may be refined at all.
The two are independent limits and whichever is reached first stops the refinement.

```
<maxRefineCount:5>
<maxRefinedTraits:3>
```
This equip can be refined five times, but can never hold more than 3 unique traits.

**See also:** `<maxRefineCount>`, `<transferrableEffectsBelow>`

---

### `<transferrableEffectsBelow>`

**Applies to:**
Weapons, Armors

**When:**
this equip is consumed as a refinement material

**Effect:**
marks the point in a note past which effects are refinement payload. Everything **above** the tag
describes what the equip *is* and never leaves it; everything **below** is what a donor hands over
when consumed.

The absence of this tag means an equip has no note effects to give — **not** that all of them
transfer. That default is what keeps a weapon's own identity from being launderable: you cannot strip
a legendary's defining tag off it by feeding it to something else.

This is the note-side counterpart to the code-63 trait divider the refinement trait parser reads.

```
<skillId:1>
<maxRefineCount:6>
<transferrableEffectsBelow>
<bonusHits:2>
```
This equip uses skill 1 and refines six times, neither of which transfers. A donor consuming it hands
over two bonus hits.

**See also:** `<noRefine>` / `<notRefinementMaterial>`

---

## J-Lighting (`src/plugins/lighting/core/`)

Takes light away from a place, and lets things in it give light back. The engine's screen tone is
uniform and cannot have holes punched in it; this adds the mask that torches cut through.

### `<ambient:[DARKNESS]>` / `<ambient:[DARKNESS, COLOR]>`

**Applies to:**
Maps only (Map Properties → Note)

**When:**
on arrival at the map — transfers, save loads and new games alike

**Effect:**
DARKNESS is how much light is gone, 0 to 100. COLOR is an optional hex for the dark itself,
defaulting to `ambient.color` in `data/config.lighting.json`. **A map with no tag gets no mask at
all**, which is what leaves every map authored before this plugin exactly as bright as it was.

Darkness from several sources *compounds* rather than summing — each takes a share of whatever light
reached it — so a 30%-dark map at a 40%-dark hour is 58% dark, not 70%. The colour of the dark is
claimed by whoever actually stated one, so a map declaring teal keeps its teal even against a source
that outranks it on darkness but has no opinion on colour.

A map's note is the correct home for this despite the usual preference for page comments: a map has
no pages, so there is nowhere else for it to live.

```
<ambient:[60]>
```
Dim but navigable — 60% of the light is gone.

```
<ambient:[85, #0a2a2a]>
```
85% of the light is gone, and what remains reads teal rather than grey.

**See also:** `<light>`, `<noToneChange>` (J-TIME)

---

### `<light:[TILES]>` / `<light:[TILES, COLOR]>` / `<light:[TILES, COLOR, INTENSITY]>` / `<light:[TILES, COLOR, INTENSITY, EFFECT]>`

**Applies to:**
Event pages (as a comment), and Actors, Classes, Skills, Weapons, Armors, States (as a note)

**When:**
on an event page, while that page is active; on a note, while the party leader has it

**Effect:**
TILES is how far the light reaches — the same unit as `<sight>`, `<proximityText>` and JABS's
`<radius>`. Fractions are allowed, so `2.5` is two and a half tiles. Lights add together, so
overlapping pools are brighter where they meet.

**Only the reach has a fixed place.** The three optional parameters are told apart by what they look
like rather than by where they sit, so they may be written in any order and any of them omitted:

| Parameter | Written as | Means | Default |
|---|---|---|---|
| COLOR | a hex, `#ffbb73` | what colour the light is | `light.color` in `data/config.lighting.json` |
| INTENSITY | a bare number, 0-100 | how evenly the circle is filled | `light.intensity` |
| EFFECT | one of `flicker`, `pulse`, `glitch` | what the light does over time | steady |

**INTENSITY is the light's shape, not its brightness.** At `0` it is brightest at its heart and fades
away to nothing, the way a flame in the open does; at `100` the whole circle burns evenly and stops
dead at the rim, the way a spotlight does. Everything between is how hard the edge is.

**EFFECT is what happens to that shape over time.** `flicker` is erratic and organic — two waves at
odds with each other, so it never repeats and two torches in a room never gutter in time. `pulse` is
steady and rhythmic, one clean wave, the same every cycle. `glitch` holds perfectly still, stutters
briefly, then holds again; the waiting is what sells a dying tube. Each is tuned by a `depth`,
`period`, `chance` and `variance` under `light.effects` in the config.

Every light starts at its own point in its cycle *and* runs at its own slightly-detuned tempo, so no
two ever settle into a fixed relationship — `variance` is how far apart they are allowed to wander,
and setting it to `0` makes a group behave as one.

The two axes are independent on purpose: a sharp circle that will not hold steady is an unsteady
spotlight, and a fuzzy one that never wavers is a street lamp. An effect costs nothing to draw —
it animates the sprite's brightness and never the picture, so a guttering torch and a steady one of
the same reach, colour and intensity share a single cached drawing.

On an **event page** the light belongs to the page, which is what makes a torch something that can be
lit: page one is a cold torch with no tag, and page two behind a self switch has both the lit graphic
and the tag. Nothing registers the event as ignitable and nothing has to remember to put it out.

On a **note** reachable from the party leader, the light follows the party. This is the only way the
player carries light — there is no player globe by default, deliberately, because a light that
follows the party everywhere makes darkness unreachable.

Every light sharing a reach, colour and intensity shares one cached texture, so a map with fifty
identical torches costs one drawing.

```
<light:[5]>
```
A plain white light reaching five tiles.

```
<light:[6, #ffbb73, flicker]>
```
A warm torch reaching six tiles, guttering.

```
<light:[5, #ffffff, 90, flicker]>
```
A sharp-edged beam that will not quite hold steady — an unsteady spotlight.

```
<light:[4, #ffeebb, 10]>
```
A soft, even, unwavering pool — a street lamp.

```
<light:[3, #88ffcc, 70, pulse]>
```
A crisp teal circle breathing in and out — a crystal.

```
<light:[2, #aaddff, 100, glitch]>
```
A hard little disc that holds, stutters, and holds again — failing machinery.

```
<light:[4.5, #ffdca8, flicker]>
```
On a Lantern armor: the party gives off light for four and a half tiles while it is equipped, and
stops when it comes off.

**See also:** `<ambient>`

---

## J-Lighting-Time (`src/plugins/lighting/ext/time/`)

Makes the sky follow the clock, as both colour and darkness. Declares no notetags of its own — it
reads J-TIME's `<noToneChange>`, and its day/night curve lives in `data/config.lighting-time.json`.

---

## J-Minimap (`src/plugins/map/core/`)

Renders a passability-driven minimap on screen showing the player, followers, and (with J-ABS)
enemy battlers and dropped loot.

### `<minimap:MARKER_TYPE>` / `<mm:MARKER_TYPE>`

**Applies to:**
Events on the map (comment)

**When:**
always

**Effect:**
marks this event with a minimap marker of MARKER_TYPE: `npc` (purple circle), `loot` (green
diamond), `object` (yellow diamond), `teleport` (hollow light-blue square, stretched across the
whole area when J-Pixelistics' `<areaEvent>` gives the event one), `questOffer` (yellow square),
`questProgress` (blue diamond), or `questTurnIn` (green circle). `mm` is a shorthand alias for
`minimap`. If multiple marker tags are present on one event, the last one found wins.

```
<minimap:loot>
```
This event shows up as a green diamond loot marker on the minimap.

**See also:** `<areaEvent>` (J-Pixelistics)

---

### `<blockMinimap>`

**Applies to:**
Maps (the map's own note field)

**When:**
always

**Effect:**
suppresses the minimap entirely while the player is on this map, regardless of the plugin's
"Start Visible" default or any toggle plugin command.

```
<blockMinimap>
```
The minimap never renders on this map.

---

## J-Message (`src/plugins/message/core/`)

Adds new `\Code[ID]` text codes for database entries (not covered here — this reference is for
`<tag>` notetags only) and a family of `<tag>` conditionals for hiding/showing "Show Choices"
branches.

### `<leaderChoiceCondition:ACTOR_ID>` / `<notLeaderChoiceCondition:ACTOR_ID>`

**Applies to:**
Event Commands (inside a "Show Choices" branch/choice comment)

**When:**
the "Show Choices" command is evaluated

**Effect:**
`leaderChoiceCondition` shows the choice only while ACTOR_ID is the current party leader;
`notLeaderChoiceCondition` hides the choice only while ACTOR_ID is the current leader. Nesting
multiple "Show Choices" commands with these tags is untested and best avoided.

```
<leaderChoiceCondition:4>
```
This choice is only visible while actor 4 is the party leader.

**See also:** `<switchOnChoiceCondition>`, `<switchOffChoiceCondition>`

---

### `<switchOnChoiceCondition:SWITCH_ID>` / `<switchOffChoiceCondition:SWITCH_ID>`

**Applies to:**
Event Commands (inside a "Show Choices" branch/choice comment)

**When:**
the "Show Choices" command is evaluated

**Effect:**
`switchOnChoiceCondition` shows the choice only while SWITCH_ID is ON;
`switchOffChoiceCondition` shows the choice only while SWITCH_ID is OFF.

```
<switchOnChoiceCondition:222>
```
This choice is only visible while switch 222 is ON.

**See also:** `<leaderChoiceCondition>`, `<notLeaderChoiceCondition>`

---

## J-Message-Chatter (`src/plugins/message/ext/chatter/`)

### `<chatter:LINE>`

**Applies to:**
Event page comments

**When:**
the page becomes active, and for as long as it stays active

**Effect:**
gives this character something to mutter to themselves as the player walks past — no button pressed,
no interpreter blocked, no input taken. Repeat the tag to give them a pool; the picker chooses
between them at random and never says the same line twice in a row. A page carrying no `<chatter:>`
tags is how chatter is switched off, so a merchant who has closed up for the night is simply page two
without one.

A line may not contain `<` or `>`. A comment carrying either is dropped before any plugin is offered
it, and the character silently says nothing. Everything else in ordinary prose is fine, question
marks and parentheses included.

```
<chatter:Lovely weather, isn't it.>
<chatter:Anything I can get you? Half price today.>
```
This character says one of these two lines whenever the player is in earshot and their wait is up.

**See also:** `<chatterRadius>`, `<chatterCooldown>`, `<chatterDelay>`, `<chatterDuration>`,
`<chatterSpeed>`, `<chatterPosition>`

---

### `<chatterRadius:TILES>` / `<chatterCooldown:FRAMES>` / `<chatterDelay:FRAMES>` / `<chatterDuration:FRAMES>` / `<chatterSpeed:FRAMES>` / `<chatterPosition:WHERE>` / `<chatterBackground:WHAT>`

**Applies to:**
Event page comments

**When:**
the page becomes active; each overrides the project default for this character only

**Effect:**
tunes one character's chatter. Every one is optional, and most chattering events want none of them —
they exist for the excitable child and the bemoaning merchant. The project's own defaults live in the
`chatter` section of `data/config.message.json`; the plugin's defaults, used when that section is
absent, are the values shown below.

| Tag | Default | Means |
|---|---|---|
| `<chatterRadius:TILES>` | 5 | how far away the player can still hear them. Distance between two points — walls are not consulted |
| `<chatterCooldown:FRAMES>` | 600 | how long they rest after a line. Counted from when the line **ends** |
| `<chatterDelay:FRAMES>` | 300 | the longest they wait before starting a line. The actual wait is rolled somewhere in that range every time, which is what keeps a row of shopkeepers out of lockstep, and it only counts down while the player is close enough to hear how it ends |
| `<chatterDuration:FRAMES>` | 180 | how long a finished line stays up. Counted from when it **finishes typing out**, so a long line is readable for as long as a short one |
| `<chatterSpeed:FRAMES>` | 2 | frames per character as the line types itself out. `0` shows the whole line at once |
| `<chatterPosition:WHERE>` | `top` | `top`, `middle` or `bottom` — which side of the character the bubble sits on, exactly as the Show Text Position dropdown means it to a `\pop` message. `middle` behaves as `top` does |
| `<chatterBackground:WHAT>` | `window` | `window`, `dim` or `transparent` — the Show Text Background dropdown's own three. `dim` greys the bubble and makes it half see-through, so the character reads as muttering under their breath permanently rather than on one line |

```
<chatter:Mind the step.>
<chatterRadius:2>
<chatterCooldown:900>
```
This character is only heard from two tiles away and takes fifteen seconds between lines.

**See also:** `<chatter>`

---

## J-Motion (`src/plugins/motion/core/`)

### `<motion:[TYPE]>` / `<motion:[TYPE, PARAM, ...]>`

**Applies to:**
Event page comments

Three plugins read this one tag, and which you need depends on where you write it: **J-Motion** for an
event page, **J-Motion-ABS** for an applied state, **J-Motion-Passive** for a passive state. Same
syntax and same types in all three — only the trigger differs.

**When:**
the page becomes active, and for as long as it stays active

**Effect:**
gives the character's sprite an ongoing motion — breathing, floating, spinning, flickering, tinting,
and so on. A motion runs for exactly as long as it is declared; nothing expires on its own and
nothing fires once, so `<motion:[shake]>` shakes until the page changes rather than shaking briefly.
Timed motion comes from the Apply Motion plugin command, which takes a duration.

Several motions compose on one character — declare as many as you like and each can be withdrawn
without disturbing the others. Two characters declaring the same motion do **not** animate in
lockstep; each starts somewhere random within its own cycle, which is what makes a room of thirty
breathing enemies read as alive. Append `sync` to any cycling motion when you actually want them in
formation.

Every parameter is positional and optional, filling in left to right from the defaults in
`data/config.motion.json`. All periods and durations are in frames, at 60 frames per second. All
angles are in degrees. Colours are written `#rrggbb`.

A tag naming a motion that does not exist, or carrying more parameters than its motion accepts, is
reported through the console rather than silently ignored.

| Type | Parameters | Does |
|---|---|---|
| `breathe` | AMOUNT, PERIOD | swells and narrows, the way a chest does |
| `stretch` | AMOUNT, PERIOD | grows and shrinks in height only |
| `pulse` | AMOUNT, PERIOD | grows and shrinks evenly, like a heartbeat |
| `float` | DISTANCE, PERIOD | hovers above the ground and settles back to it |
| `sway` | DISTANCE, PERIOD | drifts side to side |
| `swing` | ANGLE, PERIOD | rocks back and forth about its feet, like a hanging sign |
| `spin` | PERIOD, DIRECTION | turns in place; DIRECTION is `cw` or `ccw` |
| `ghost` | MIN, MAX, PERIOD | fades smoothly between two opacities |
| `flicker` | MIN, MAX, INTERVAL | jumps between opacities, like a failing lamp |
| `shake` | STRENGTH, AXIS, INTERVAL | vibrates; AXIS is `x`, `y`, or `both` |
| `hop` | HEIGHT, DURATION, REST | leaps, lands, waits, and leaps again |
| `throb` | RED, GREEN, BLUE, GRAY, PERIOD | pulses a colour tone in and out |
| `flash` | COLOR, PERIOD | strobes a colour |
| `scale` | PERCENT, DURATION | eases to a size and holds it |
| `angle` | DEGREES, DURATION | eases to an angle and holds it |
| `fade` | PERCENT, DURATION | eases to an opacity and holds it |
| `hue` | DEGREES, DURATION | eases to a hue rotation and holds it |
| `tint` | COLOR, DURATION | eases to a colour tint and holds it |

The last five travel somewhere and stay there, and ease back out when they are removed — so a
`scale` applied by a state swells the character as the state lands and settles it again when the
state drops, in both directions, with nothing extra written.

That table is the roster core ships with, not the whole vocabulary: extensions register their own
types and they are usable everywhere these are. J-Motion-ABS adds `collapse`, `fold` and `unfold`,
and J-ABS-Juice adds `squish`, `tilt`, `flip` and `charge` — each documented under the plugin that
owns it.
J-Motion-Passive adds no types of its own; it adds a place to write these.

```
<motion:[breathe]>
```
This character breathes at the default depth and rate.

```
<motion:[swing, 15, 200]>
```
This character rocks 15 degrees to either side over a 200 frame cycle.

```
<motion:[float]>
<motion:[ghost]>
```
This character hovers and fades at the same time.

```
<motion:[breathe, 0.08, 90, sync]>
```
A deeper, quicker breath, deliberately in step with every other character declaring the same thing.

```
<motion:[scale, 150]>
```
This character is permanently half again as large, easing up to it over half a second.

```
<motion:[tint, #ffa0a0]>
```
This character is tinted a pale red.

**A note on cost:** `hue`, `tint`, `throb` and `flash` are more expensive than the rest. Colouring a
sprite gives it its own render pass for the remainder of its life, and the engine never takes that
back. On a map holding a dozen coloured characters this is nothing; on one holding a hundred it is
worth knowing. Everything that only moves, scales or rotates costs nothing beyond the arithmetic.

---

## J-Motion-ABS (`src/plugins/motion/ext/abs/`)

### `<motion:[TYPE, PARAM, ...]>` on a state

**Applies to:**
States, when applied normally

**When:**
the state is applied, and for as long as it remains

**Effect:**
gives the afflicted battler's sprite a motion for the duration of the state. This is J-Motion's own
tag, read by the same parser — see the J-Motion section above for every type and parameter. What
this extension adds is that a state can carry it, which requires knowing which sprite belongs to
which battler, and only J-ABS holds both.

Each state's motions are filed under that state alone, so one expiring never disturbs the ambient
motion the creature was authored with, nor any other state's. A breathing enemy that catches fire is
breathing *and* flickering, and stops flickering by itself when the fire goes out.

**Passive states are a different plugin.** This extension animates states that were *applied*, and a
passive is never applied — J-Passive grants it by another route entirely. The same tag on a passive
needs **J-Motion-Passive**, below. That distinction matters most for affixes, which are passives.

```
<motion:[flicker]>
```
Anything afflicted by this state flickers while it lasts.

```
<motion:[scale, 150]>
```
Anything afflicted by this state swells to half again its size, easing up as the state lands and
settling back down when it drops. Both directions come free.

**See also:** `<deathMotion>`, `<motion:[TYPE]>` on a passive state

---

### `<deathMotion:STYLE>`

**Applies to:**
Enemies, States

**When:**
the enemy is defeated

**Effect:**
chooses how a battler collapses when it dies. Every enemy has a death animation whether or not one
was authored — before this plugin they simply stopped rendering on the frame they died — so this tag
chooses *which*, never *whether*.

Three styles, which are speeds as much as shapes:

| Style | Frames | Reads as |
|---|---|---|
| `swift` | 30 | a quick vertical squash. Trash mobs, gone in half a second |
| `moderate` | 60 | a topple, falling and fading. Something worth having fought |
| `slow` | 120 | a long shimmering sink. Something whose death is a moment |

**Which declaration wins:** the battler's states are consulted first, and among several the one with
the highest state **priority** as set in the editor takes it — but only states that actually declare
a death are considered, so a high-priority affix with no opinion does not silently override a lower
one that has. Failing any state, the enemy's own note. Failing that, the configured default.

That ordering is what makes affixes work without authoring anything twice: affixes are states, so an
elite version of an ordinary creature dies harder purely because of what is stuck to it.

The corpse is held on the map for exactly the style's duration and not one frame longer. Rewards and
loot still drop at the moment of defeat, so gold and items appear while the body is still coming
apart.

A death whose own commands turn the event to another page takes the collapse down with the page it
was playing on, so whatever the new page draws (the enemy's next stage, the rubble or hole it leaves
behind) appears whole rather than squashed at the bottom of the fade.

Durations live in `data/config.motion.json` under `death`, so the pacing of every death in the game
is one file.

```
<deathMotion:slow>
```
This enemy takes its time dying.

```
<deathMotion:moderate>
```
On a champion affix state: anything wearing that affix topples rather than being swatted.

**See also:** `<noDeathMotion>`, `<motion:[TYPE]>`

---

### `<noDeathMotion>`

**Applies to:**
Enemies, States

**When:**
the enemy is defeated

**Effect:**
suppresses the death animation entirely, and with it the delay that holds the corpse on the map. The
enemy leaves the instant it is defeated, exactly as everything did before this plugin existed.

For anything that runs its own show on death — a boss with a scripted collapse, an enemy whose death
event actions do something more interesting than melting — the automatic animation is in the way,
and the frames it holds open are worse than in the way.

This outranks everything, from either a state or the enemy itself. A state carrying it suppresses a
death the enemy asked for, and vice versa.

```
<noDeathMotion>
```
This enemy handles its own death.

**See also:** `<deathMotion>`

---

## J-Motion-Passive (`src/plugins/motion/ext/passive/`)

### `<motion:[TYPE, PARAM, ...]>` on a passive state

**Applies to:**
States, when granted as passives

**When:**
the passive is granted, and for as long as the battler keeps it

**Effect:**
gives the battler's sprite a motion for as long as it carries the passive. Same tag, same parser,
same types as everywhere else — see the J-Motion section above.

This is a separate plugin from J-Motion-ABS because a passive is granted by a different mechanism
than an applied state. An applied state announces its arrival and departure; a passive announces
neither, being rebuilt wholesale from every source a battler owns. So this reconciles instead of
listening, and never goes stale as a result:

- an affix rolled onto an enemy at spawn animates from its first frame
- a passive granted by a weapon starts and stops with the equipping
- a passive gated on and off mid-fight by J-Passive-Conditional starts and stops with the gate
- party cycling moves the leader's passive motions to whoever is leading now

A stacked passive animates **once**. Three stacks of one state are still one thing the sprite is
doing, and animating it three times would move the sprite three times as far as the tag asked for.

**Which motion wins:** usually nothing does — motions compose. Two things scaling a sprite multiply,
two things nudging it add, and motions on different channels never meet.

Contests happen only where a motion **claims** a channel, which combat reactions do so a hit reads
exactly as tuned rather than compounding with whatever ambient wobble the character had. Among
claimants the ranking decides it, weakest to strongest: event page, **passive**, applied state,
plugin command, combat reaction.

A held size is not a wobble, so a claim does not suppress it. An enemy at 150% that gets hit squishes
*around* its own size rather than snapping to normal for the length of the hit.

```
<motion:[scale, 150]>
```
On a champion affix state: anything wearing that affix is half again its usual size, for as long as
it wears it. This is what makes an `origin` or champion affix read at a glance.

```
<motion:[throb, 80, 0, 0, 0, 90]>
```
On a passive granted by cursed equipment: the wearer pulses red continuously while it is equipped.

**See also:** `<motion:[TYPE]>`, `<motion:[TYPE]>` on a state, `<passive:[STATE_IDS]>`

---

## J-NaturalGrowths (`src/plugins/natural/core/`)

Level-based and equipment/state-based formulaic growth for every base/ex/sp parameter, plus a
custom max-TP and HAR (Healing Rate) pair, plus enemy reward bonuses, plus every parameter another
plugin binds to natural growth. This is one tag FORMAT applied across ~45 parameter shorthands — see
the shorthand table below rather than a per-parameter entry for each.

### `<(PARAM)(Buff|Growth)(Plus|Rate):[FORMULA]>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, Enemies, States

**Formula context:**
`a` = the battler itself, `b` = the parameter's own base before any natural bonus, in the same
status-screen numbers the tag is written in (so `b` for hit is 95, not 0.95),
`v` = `$gameVariables._data`.

**When:**
`Buff` variants: continuously, only while the tagged object (equip/state/etc.) is active —
lost the moment it's removed. `Growth` variants: applied permanently once per level gained (does
NOT reverse if level later decreases, and re-applies if the level increases again through the
same range).

**Effect:**
`Plus` is a flat bonus added to the base parameter; `Rate` is a percent multiplier against
`(base + all Plus bonuses)`. Every amount is written in the numbers the status screen shows, never in
the fractions RMMZ stores: `<criBuffPlus:[10]>` is +10% crit, `<lstGrowthPlus:[1.5]>` is +1.5%
lifesteal per level, and `<atkBuffPlus:[10]>` is +10 ATK. Cost parameters (`mcr`, `tcr`, `hcr`) move
the cost as shown, so a negative amount makes things cheaper. PARAM is one of the shorthands below:

- **Base params:** `mhp`, `mmp`, `atk`, `def`, `mat`, `mdf`, `agi`, `luk`
- **Ex params:** `hit`, `eva`, `cri`, `cev`, `mev`, `mrf`, `cnt`, `hrg`, `mrg`, `trg` (tp regen)
- **Sp params:** `tgr` (targeting), `grd`, `rec`, `pha`, `mcr`, `tcr`, `pdr`, `mdr`, `fdr`, `exr`
- **Custom params (require their own plugins; plugin order does not matter):** `mtp` (max TP),
  `har` (healing rate, requires J-Base 3.5.0+), `cdm` / `ctr` (crit damage / crit taken, J-CriticalFactors),
  `dor` / `gdr` (drop rate / gold rate, J-DropsControl), `hcr` (life cost, J-Resources),
  `lst` / `mst` / `tst` (lifesteal / manasteal / techsteal, J-Resources-ABS),
  `sar` / `ser` (shield amplification / effectiveness, J-ABS-Shield), `msb` (move speed, J-ABS-Speed),
  `apr` (aptitude rate, J-Aptitude), `prof` (proficiency bonus, J-Proficiency), `sdr` (SDP rate, J-SDP)

```
<atkGrowthPlus:[a.level * 3]>
```
Every level gained permanently adds `(level × 3)` flat ATK.

```
<exrBuffPlus:[25]>
```
+25% experience rate while this tagged object is active — lost when removed.

```
<lstGrowthPlus:[1.5]>
```
Every level gained permanently adds 1.5% lifesteal; ten levels is +15%.

**See also:** J-CriticalFactors' equivalent `<cdmGrowthPlus>`/`<ctrGrowthPlus>` family (same
convention, different plugin), `<baseMaxTp>`

---

### `<baseMaxTp:[FORMULA]>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, Enemies, States

**Formula context:**
`a` = the battler itself, `b` = 0, `v` = `$gameVariables._data`.

**When:**
always (summed across all active note sources)

**Effect:**
sets the **baseline** max tech the `mtp` buff and growth tags then modify. It is the one member of
the max-tech set that establishes a starting value rather than adjusting one, which is why it has its
own tag instead of a `(Buff|Growth)(Plus|Rate)` spelling — there is no editor field for it, because
RMMZ fixed tech at a flat hundred for every battler rather than modelling it as a parameter.

```
<baseMaxTp:[50]>
```
This battler starts from a max tech of 50 before any `mtp` buffs or growths apply.

**See also:** `<mtpBuffPlus>`/`<mtpGrowthPlus>` (the family that modifies this baseline), J-Base's
`<maxTp:VALUE>`

---

### `<expPlus:[FORMULA]>` / `<goldPlus:[FORMULA]>` / `<sdpPlus:[FORMULA]>`

**Applies to:**
Enemies, States

**Formula context:**
`a` = the enemy itself, `b` = 0, `v` = `$gameVariables._data`.

**When:**
this enemy is defeated

**Effect:**
adds FORMULA on top of the database's static base value for the given reward — the static value
is effectively the "base" the formula adds onto. No `Rate` variant exists for rewards, only
`Plus`.

```
<expPlus:[5 + a.lvl * 50]>
```
Defeating this enemy grants 5 + (level × 50) bonus experience on top of its database base amount.

---

## J-Omnipedia-Monster (`src/plugins/omni/ext/monster/`)

Extends the Omnipedia with a Monsterpedia entry — a bestiary of encountered enemies.

### `<hideFromMonsterpedia>` / `<monsterFamilyIcon:ICON_INDEX>` / `<descriptionLine:TEXT>`

**Applies to:**
Enemies

**When:**
always

**Effect:**
`hideFromMonsterpedia` excludes this enemy from the Monsterpedia listing entirely.
`monsterFamilyIcon` sets the family/category icon shown in the listing. `descriptionLine` adds
one line of flavor text to the enemy's detail view; multiple tags on the same enemy each add
another line, in note order.

```
<descriptionLine:A lumbering beast of the northern peaks.>
<descriptionLine:Known to hoard shiny objects.>
```
This enemy's Monsterpedia entry shows both description lines.

---

### `<monsterType:KEY>`

**Applies to:**
Enemies

**When:**
always

**Effect:**
names the kind of entry this enemy is, which decides the page of the Monsterpedia it is listed on. The
kinds are authored in `data/config.omni.json` (use the data editor's Omnipedia board), each with a key,
a name, an icon, and whether its entries show their stats, and L2/R2 flips between their pages in the
order they are authored. An enemy without
the tag is an `enemy`, an ordinary monster. `<hideFromMonsterpedia>` still keeps a row off every page.

```
<monsterType:destructible>
```
This enemy is listed on the destructibles' page rather than among the ordinary monsters.

**See also:** `<hideFromMonsterpedia>`

---

## J-Omnipedia-Quest (`src/plugins/omni/ext/quest/`)

Extends the Omnipedia with a Questopedia entry. Quest data itself is authored entirely in an
external `data/config.quest.json` file (use the rmmz-data-editor app), not via notetags — but
this plugin adds tags that gate event pages and message choices behind quest/objective state.

### `<pageQuestCondition:[...]>` / `<choiceQuestCondition:[...]>`

**Applies to:**
Event pages (comment, gates the whole page); "Show Choices" branches (comment, gates one choice)

**When:**
page condition evaluation / choice list building

**Effect:**
gates visibility behind quest state. Accepts one of four array shapes: `[QUEST_KEY]` (valid
while the quest is active in any objective), `[QUEST_KEY, STATE]` (valid while the quest itself is
in STATE), `[QUEST_KEY, OBJECTIVE_KEY]` (valid while the objective with that key is active), or
`[QUEST_KEY, OBJECTIVE_KEY, STATE]` (valid only while that objective is in STATE). STATE is one of
`inactive`/`active`/`completed`/`failed`/`missed`, and a state word in the second slot always
means the quest's own state, so no objective key may be one. Objectives are named by key, never
by position, and a quest or objective key the quest data lacks stops the game with an error.

```
<pageQuestCondition:[herbalist_delivery, pick-herbs, completed]>
```
This event page is only active once the "herbalist_delivery" quest's `pick-herbs` objective is completed.

---

## J-Pixelistics (`src/plugins/pixel/core/`)

Sub-tile, pixel-accurate movement. Its tags decide which tiles an event counts as standing on, which
is what every trigger and "is anything here?" check reads.

### `<areaEvent:[WIDTH, HEIGHT]>`

**Applies to:**
Events on the map (page comment)

**When:**
while this page is the event's active page

**Effect:**
the event stands on every tile of a WIDTH by HEIGHT rectangle whose top-left corner is the tile it
occupies, so stepping onto any of them counts as reaching it: triggers, Get Location Info and
pathfinding all see the whole area. Both sizes are whole tiles of at least 1; anything else is not
an area tag, and the page covers its one tile. It changes where the event counts as standing,
never the size of its body. A page without the tag covers one tile again. J-Minimap stretches a
teleport marker across the whole area.

```
<areaEvent:[5, 1]>
```
This page covers the event's own tile and the four to the right of it.

**See also:** `<relativeTransfer>`, `<minimap>`

---

### `<relativeTransfer>`

**Applies to:**
Events on the map (page comment), alongside `<areaEvent>`

**When:**
a Transfer Player runs from this page

**Effect:**
the transfer lands as far along its destination as the player stood along the page's area,
measured from the event's own tile, so walking off a wide edge arrives at the matching spot on the
next map. Point the Transfer Player at where the event's own tile should land. A landing that would
fall off the destination map lands on its edge instead, with a warning in the console.

```
<areaEvent:[20, 1]>
<relativeTransfer>
```
Crossing eight tiles from the event lands the player eight tiles to the right of where the Transfer
Player points.

**See also:** `<areaEvent>`

---

## J-ABS-Pixelistics (`src/plugins/pixel/ext/abs/`)

JABS integration layer for J-Pixelistics (sub-tile pixel-accurate movement). Adapts ally AI
formation, battler hitbox queries, and dodge distance to the fractional-coordinate system.

### `<hitboxSize:N>` / `<hitboxSize:[W, H]>`

**Applies to:**
Enemies (database note); Events on the map (battler page comment)

**When:**
always

**Effect:**
overrides this enemy's collision/targeting hitbox, shared across PIXEL movement, JABS targeting,
and hitbox overlays. Centered horizontally, anchored to feet vertically. Bare N is a square
shorthand (width = height = N tiles); `[W, H]` sets width and height independently. Precedence:
event comment > enemy note > plugin parameter default.

```
<hitboxSize:[0.8, 0.5]>
```
This enemy's hitbox is 0.8 tiles wide and 0.5 tiles tall.

**See also:** `<hitboxReveal>`

---

### `<hitboxReveal:N>`

**Applies to:**
Enemies (database note); Events on the map (battler page comment)

**When:**
the player is within N tiles

**Effect:**
reveals a faint outline of this enemy's hitbox while the player is within N tiles. Precedence:
event comment > enemy note > plugin parameter default. A default range of 0 disables
proximity-based reveal unless the "Outline Always Active" plugin parameter is enabled.

```
<hitboxReveal:4.5>
```
This enemy's hitbox outline becomes visible once the player is within 4.5 tiles.

**See also:** `<hitboxSize>`

---

## J-Popups-ABS (`src/plugins/popups/ext/abs/`)

Wires up floating combat/reward popup builders for JABS (damage, healing, loot, level-ups, skill
learns, etc.) via JABS_PopupManager.

### `<noHpPopup>` / `<noMpPopup>` / `<noTpPopup>` / `<noSlipPopup>`

**Applies to:**
States

**When:**
this state ticks a slip/regen effect

**Effect:**
suppresses the floating popup for slip/regen ticks generated by this state, per-resource
(`noHpPopup`/`noMpPopup`/`noTpPopup`) or all at once (`noSlipPopup`). The underlying slip effect
still applies — only the visual popup is hidden.

```
<noSlipPopup>
```
This state's HP/MP/TP slip ticks never show a floating popup, even though they still apply.

---

## J-RegionEffects (`src/plugins/regions/core/`)

Controls map passage by region id.

### `<allowRegions:[REGION_IDS]>` / `<denyRegions:[REGION_IDS]>`

**Applies to:**
Maps (Map Properties note box)

**When:**
always

**Effect:**
`allowRegions` force-permits passage on tiles marked with any of the listed region ids;
`denyRegions` force-restricts passage on tiles marked with any listed region id. If the same
region id appears in both tags on one map, deny wins. Plugin-parameter "global" allow/deny lists
are concatenated in alongside whatever's found in these tags.

```
<denyRegions:[2,3,4]>
```
Tiles marked with region 2, 3, or 4 become impassable on this map.

---

## J-RegionEffects-Skills (`src/plugins/regions/ext/skills/`)

Auto-executes skills against characters standing on tagged region ids, via a temporary dummy
enemy battler powering the skill.

### `<regionSkill:[REGION_ID, SKILL_ID, CHANCE, CASTER_ENEMY_ID, IS_FRIENDLY]>`

**Applies to:**
Maps (Map Properties note box)

**When:**
on a timer tick (plugin param "Execute Skill Delay", default 60 frames), for any J-ABS-eligible
character standing on REGION_ID

**Effect:**
CHANCE percent chance per tick to execute SKILL_ID as a real J-ABS map action, using a dummy
battler built from CASTER_ENEMY_ID for stats/elements. IS_FRIENDLY (`true`/`false`, lowercase)
sets whether the dummy is hostile or friendly to the target's team. All five fields are required
— none can be omitted. Duplicate tags for the same region stack as independent execution attempts
(not a combined roll). A hostile tag is harm from the ground, resisted by the walker's fate alone:
each curse is one more chance to land, each lucky roll one more roll to pass, and 100% always lands.
A friendly tag is the walker's own roll.

```
<regionSkill:[1, 12, 100, 3, false]>
```
Region 1 always attempts to fire skill 12 (using enemy 3's stats, hostile) against whoever stands
on it, each tick.

---

## J-RegionEffects-States (`src/plugins/regions/ext/states/`)

Auto-applies states to characters standing on tagged region ids.

### `<regionAddState:[REGION_ID, STATE_ID, CHANCE?, ANIMATION_ID?]>`

**Applies to:**
Maps (Map Properties note box)

**When:**
on a timer tick (plugin param "Apply State Delay", default 15 frames), for any character
standing on REGION_ID

**Effect:**
attempts to apply STATE_ID with CHANCE percent chance (default 100 if omitted), optionally
playing ANIMATION_ID on success (default none if omitted). CHANCE meets the standing battler's own
State Rate and `<stateTypeResist>` for the state (a weakness raises it just as a resistance lowers
it), with no LUK edge over itself, and the battler's battler-wide fate decides the rest. A harmful
state (`<type:negative>`) is harm from the ground: each curse is one more chance to land, each lucky
roll one more roll to pass, `<veryLucky>` shakes it off below 100% and `<veryCursed>` takes it above
0%, a resisted chance of 100% always lands, and it lands at most once a tick. A helpful state is one
the battler gives itself: its luck, curse, `<veryLucky>`, `<veryCursed>`, Accumulate Mode and Encore
all count as on its own rolls. A state carrying `<immuneToFate>` gets one plain roll either way. Every
landing adds the state through J-ABS like any other application: the battler's immunities are
checked on each one, and a state it already carries is reapplied by that state's own reapply
strategy (refresh, extend or stack, see `<stackType>`). Duplicate tags for the same region (even the
same state id) stack as independent application attempts, not a combined roll.

```
<regionAddState:[12, 40]>
```
Region 12 applies state 40 at the default 100% chance, no animation, while a character stands on
it.

```
<regionAddState:[1, 3, 25, 4]>
```
Region 1 applies state 3 at 25% chance, playing animation 4 on success.

---

## J-Resources (`src/plugins/resources/core/`)

Extends the skill cost/gain system to support HP costs and gains, and tag-based flat/percent/
formula costs and gains for MP and TP layered on top of the editor's native fields.

### `<hp-cost:VALUE>` / `<hp-cost:PERCENT%>` / `<hp-cost:[FORMULA]>`

**Applies to:**
Skills

**Formula context:**
`a` = the battler executing the skill.

**When:**
the skill is executed

**Effect:**
deducts HP as a skill cost, alongside (or instead of) MP/TP. By default a battler cannot cast a
skill whose HP cost would kill them — see `<hp-cost-can-kill>` to override.

```
<hp-cost:[a.mhp / 4]>
```
Costs 25% of the caster's max HP via formula.

**See also:** `<hp-cost-can-kill>`, `<hcr>`, `<hp-gain>`

---

### `<hp-cost-can-kill>`

**Applies to:**
Skills

**When:**
the skill's HP cost would reduce the caster to 0 or below

**Effect:**
allows the skill to be cast anyway (normally blocked by a lethal HP cost).

---

### `<hcr:[VALUE]>`

**Applies to:**
Actors, Enemies, Classes, Weapons, Armors, States

**When:**
always (summed across all active note sources)

**Effect:**
HP Cost Reduction — additive subtraction from the 100 baseline applied against `<hp-cost>`
amounts (unlike MCR/TCR, which are multipliers). VALUE must be a literal numeric expression — this
formula is evaluated per note source with no live battler context (`a` is unavailable), so only
plain numbers/arithmetic are safe (e.g. `[5]`, `[10 - 2]`).

```
<hcr:[5]>
```
Reduces all HP skill costs by 5 percentage points.

---

### `<hp-gain:VALUE>` / `<mp-cost:VALUE>` / `<mp-gain:VALUE>` / `<tp-cost:VALUE>` / `<tp-gain:VALUE>` (+ `%` and `[FORMULA]` variants)

**Applies to:**
Skills

**Formula context:**
`a` = the battler executing the skill.

**When:**
the skill is executed

**Effect:**
the same flat/percent/formula tag system as `<hp-cost>`, applied to MP and TP costs (layered on
top of the editor's native cost fields, not replacing them) and to HP/MP/TP gains (restoring the
resource to the caster on use).

```
<mp-gain:[a.level]>
```
Restores MP equal to the caster's level every time this skill is used.

---

### `<stackCost:[STATE_ID, COUNT]>`

**Applies to:**
Skills only — tag lives on the skill, not the state; costs are inherent to the skill, not something
a caster's states/equips should be able to inject

**When:**
the skill's cost is checked/paid — feeds directly into `canPaySkillCost`/`paySkillCost`, so it
gates skill availability the same way insufficient MP does

**Effect:**
an alternate resource paid in JABS state stacks instead of HP/MP/TP. The battler must have at least
COUNT stacks of STATE_ID to cast; on cast, COUNT stacks are consumed via `decrementStateStacks`.
Only the last `<stackCost>` tag on a note takes effect if more than one is present. Requires J-ABS
(state stacks are a JABS concept) — leave STATE_ID's own `<stackMax:VAL>` high or unset for an
effectively uncapped charge pool.

```
<stackCost:[7, 3]>
```
Costs 3 stacks of state 7 to cast; refuses to fire below that.

**See also:** `<stackMax:VAL>`, `<autoApplyState>` / `<autoInflictState>` (natural ways to gain stacks)

---

### `<itemCost:[ITEM_ID, COUNT]>`

**Applies to:**
Skills only — tag lives on the skill

**When:**
the skill's cost is checked/paid — same hook as `<stackCost>`

**Effect:**
an alternate resource paid out of the party's own inventory (`$dataItems` only — not weapons or
armors). The party must hold at least COUNT of ITEM_ID to cast; on cast, COUNT are removed via
`$gameParty.loseItem`. Only the last `<itemCost>` tag on a note takes effect if more than one is
present.

```
<itemCost:[12, 2]>
```
Costs 2 of item 12 to cast; refuses to fire without them in stock.

**See also:** `<stackCost>`

---

## J-Resources-ABS (`src/plugins/resources/ext/abs/`)

Combat-linked HP/MP/TP resource effects for JABS: on-attack gains, on-cast gains, when-hit gains,
steal rates, and cross-battler heal-event cascades.

### `<on-attack-hp-gain:VALUE>` / `<on-attack-mp-gain:VALUE>` / `<on-attack-tp-gain:VALUE>` (+ `%` and `[FORMULA]` variants)

**Applies to:**
Skills (only the one landing the hit), Actors, Enemies, Classes, Weapons, Armors, States

**Formula context:**
`a` = the caster battler, `b` = the accumulated flat+percent base before the formula is applied.

**When:**
a skill lands a hit on the map, once for every target it hits; a miss grants nothing

**Effect:**
grants HP/MP/TP to the caster every time the skill connects, summed across the skill and every
tagged source the caster carries. Gains are scaled by the caster's REC stat.

```
<on-attack-tp-gain:[a.level / 10]>
```
Restores TP equal to one-tenth the caster's level per hit.

**See also:** `<on-cast-hp-gain>`, `<when-hit-hp-gain>`, `<lst>`

---

### `<on-cast-hp-gain:VALUE>` / `<on-cast-mp-gain:VALUE>` / `<on-cast-tp-gain:VALUE>` (+ `%` and `[FORMULA]` variants)

**Applies to:**
Skills (only the one being executed), Actors, Enemies, Classes, Weapons, Armors, States

**Formula context:**
`a` = the caster battler, `b` = the accumulated flat+percent base before the formula is applied.

**When:**
the caster executes a skill on the map, once per execution as its costs are paid, hit or miss;
retaliations and other forced skills pay no costs and do not trigger it

**Effect:**
grants HP/MP/TP to the caster, or takes it away when negative, summed across the skill and every
tagged source the caster carries. Gains are scaled by the caster's REC stat. A negative value on a
state taxes every skill its bearer uses.

```
<on-cast-hp-gain:-10%>
```
On a curse state: every skill its bearer executes costs it 10% of its max HP, whether or not it
lands.

**See also:** `<on-attack-hp-gain>`, `<hp-cost>`

---

### `<when-hit-hp-gain:VALUE>` / `<when-hit-mp-gain:VALUE>` / `<when-hit-tp-gain:VALUE>` (+ `%` and `[FORMULA]` variants)

**Applies to:**
Actors, Enemies, Classes, Weapons, Armors, States

**Formula context:**
`a` = the target battler, `b` = the raw HP damage dealt by the hit (not an accumulated base —
lets you write damage-proportional expressions like `b * 0.05`).

**When:**
this battler takes HP damage on the map

**Effect:**
grants HP/MP/TP to the battler being hit, summed across all tagged sources. Gains are scaled by
the target's REC stat.

```
<when-hit-tp-gain:[b * 0.05]>
```
Gains TP equal to 5% of the damage taken — scales with how hard the hit was.

**See also:** `<on-attack-hp-gain>`

---

### `<lst:VALUE>` / `<mst:VALUE>` / `<tst:VALUE>`

**Applies to:**
Actors, Classes, Weapons, Armors, Enemies, States

**When:**
always (battler-wide, summed across all active note sources, plus any SDP panel bonus)

**Effect:**
Lifesteal/Manasteal/Techsteal — VALUE percent of HP damage this battler deals is recovered as
HP/MP/TP respectively, every hit. The three rates are independent and can stack simultaneously.

```
<lst:10>
```
This battler recovers 10% of all HP damage they deal as HP.

---

### `<onSelf{Trigger}Heal{Output}:[PERCENT, RANGE, MAX_DEPTH?]>` / `<onAlly{Trigger}Heal{Output}:[PERCENT, RANGE, MAX_DEPTH?]>`

**Applies to:**
Actors, Enemies, Classes, Weapons, Armors, States, Skills

**When:**
this battler (onSelf) or an ally within RANGE (onAlly) receives positive HP/MP/TP recovery
matching Trigger

**Effect:**
triggers a secondary heal cascade. `onSelf`: when THIS battler's Trigger resource is healed, also
heal PERCENT% of that amount as Output — self always receives it, allies within RANGE tiles also
receive it if RANGE > 0. `onAlly`: when an ally within RANGE has their Trigger resource healed,
this battler (the observer) receives PERCENT% of that heal as Output. Trigger is one of
Hp/Mp/Tp/Any; Output is one of Hp/Mp/Tp. Secondary heals themselves re-trigger onHeal, so chains
propagate up to MAX_DEPTH (default: the `healChainDepth` plugin parameter) — a tag never echoes
itself on the same battler regardless of depth.

```
<onSelfHpHealMp:[50, 0]>
```
"Jelly Mana Transfusion" — when this battler receives HP healing, also recover 50% of that
amount as MP (self only).

```
<onAllyHpHealHp:[30, 4]>
```
"Empathic Bond" — whenever an ally within 4 tiles receives HP healing, this battler also gains
30% of that heal amount as HP.

---

## J-SDP (`src/plugins/sdp/core/`)

The Skill Development Panel (SDP) system — actors invest earned SDP points into panels for
permanent stat growth. Panels themselves are defined in an external `config.sdp.json` file, not
via notetags.

### `<sdpPoints:VALUE>`

**Applies to:**
Enemies, Items

**When:**
enemy defeat (reward) / item use on an actor (grant or consume)

**Effect:**
on an enemy, VALUE is a straight SDP-point reward yielded on defeat (same mechanism as exp/gold).
On an item, using it on an actor target grants VALUE points (or consumes them if VALUE is
negative); items can only affect actors, and skills are never eligible regardless of any tag.

```
<sdpPoints:250>
```
This enemy yields 250 SDP points on defeat.

```
<sdpPoints:-50>
```
Using this item on an actor consumes 50 of their SDP points.

**See also:** `<sdpMultiplier>`, `<sdpBonusFormula>`, `<no:sdp>`

---

### `<no:sdp>`

**Applies to:**
Enemies only

**When:**
enemy defeat (reward)

**Effect:**
refuses the SDP points the enemy would pay, whatever its `<sdpPoints:VALUE>` says, while every other
reward it carries is paid as usual. A panel dropped through `<sdpDropData>` is loot rather than points,
so that still falls. To refuse every reward at once, use J-ABS's `<noRewardPoints>`.

```
<no:sdp>
```
Defeating this enemy pays its experience, gold and AP as usual, but no SDP points.

**See also:** `<sdpPoints>`, `<noRewardPoints>`

---

### `<sdpDropData:[SDP_KEY, DROP_CHANCE]>`

**Applies to:**
Enemies

**When:**
enemy defeat

**Effect:**
drops SDP_KEY as a physical field pickup at DROP_CHANCE percent (JABS-oriented; loot is generated
dynamically with no database backing). Non-JABS projects should use `<sdpUnlock>` on an item drop
instead for equivalent functionality.

```
<sdpDropData:[ORC_1, 5]>
```
This enemy has a 5% chance to drop the "ORC_1" SDP on defeat.

**See also:** `<sdpUnlock>`

---

### `<sdpUnlock:SDP_KEY>`

**Applies to:**
Items

**When:**
the item is used

**Effect:**
unlocks the panel identified by SDP_KEY for the party, in addition to whatever else the item
does.

```
<sdpUnlock:ORC_1>
```
Using this item unlocks the "ORC_1" panel.

**See also:** `<sdpDropData>`

---

### `<sdpMultiplier:AMOUNT>` / `<sdpMultiplier:-AMOUNT>`

**Applies to:**
Actors, Classes, Weapons, Armors, Enemies, States (any valid note source; summed across all)

**When:**
always

**Effect:**
SDR (SDP rate) — a percent modifier against SDP points gained, positive or negative.

```
<sdpMultiplier:25>
```
This source grants +25% more SDP points gained.

**See also:** `<sdpBonusFormula>`

---

### `<sdpBonusFormula:[FORMULA]>`

**Applies to:**
Any valid notetag source

**Formula context:**
`a` = the actor gaining SDP points, `b` = 0 (unused), `v` = `$gameVariables._data`. Useful
helpers: `a.getMasteryCount()` (mastered subgroup count), `a.level`, `a.getTotalSdpRanks()`.

**When:**
always, evaluated after the `<sdpMultiplier>` (SDR) step

**Effect:**
the formula's result is treated as an additional bonus fraction (0.20 = +20% more points).
Multiple tags across sources sum their bonus fractions together before the final multiply.

```
<sdpBonusFormula:[a.getMasteryCount() * 0.01]>
```
An actor with 20 mastered subgroups gains an extra 20% SDP points on top of `<sdpMultiplier>`.

**See also:** `<sdpMultiplier>`

---

### `<sdpBlackout>`

**Applies to:**
Actors, Classes, Weapons, Armors, States (any of the actor's own note sources; in practice a state)

**When:**
for as long as the actor carries it

**Effect:**
switches off every panel the actor has ranked: no core parameter, ex- or sp-parameter, max TP or catalog-key
bonus (critical damage, drops, shields, resources, proficiency, AP, SDP gain) is granted until the source is gone.
Ranks, points and unlocks are untouched, so nothing is lost, and ranking up during a blackout still works; the new
rank lights up with the rest. Max HP, MP and TP shrink with everything else, so the engine trims the current values
to fit as the source lands, and lifting it restores the maximums but never what was trimmed. Masteries are learned
skills rather than panels, and stay.

```
<sdpBlackout>
```
On a 15-second state, the afflicted actor fights on their base stats alone for those 15 seconds.

**See also:** `<sdpMultiplier>`

---

## J-SkillSlots (`src/plugins/sks/core/`)

Lets actors equip skills into dedicated skill slots using a point-budget system. Skills of
non-equippable types (per plugin param) and skills tagged `<unslotted>` are implicitly always
active without consuming a slot.

### `<slotCost:AMOUNT>` / `<unslotted>`

**Applies to:**
Skills

**When:**
always

**Effect:**
`slotCost` sets how many slot points this skill consumes when equipped. `unslotted` makes the
skill perpetually active without occupying a slot at all — it never appears in the equip scene.

```
<slotCost:2>
```
This skill costs 2 slot points to equip.

**See also:** `<slotCostModifier>`

---

### `<slotCostModifier:AMOUNT>`

**Applies to:**
Actors, Classes, Weapons, Armors, States

**When:**
always (summed across all active note sources)

**Effect:**
AMOUNT is a flat modifier applied to the effective slot cost of ALL skills for that actor.
Negative reduces cost, positive increases it.

```
<slotCostModifier:-1>
```
While active, all skills cost 1 fewer slot point to equip.

**See also:** `<slotCost>`

---

### `<baseSlots:[FORMULA]>` / `<maxSlots:[FORMULA]>`

**Applies to:**
`baseSlots`: Actors, Classes only. `maxSlots`: Actors, Classes, Skills, Weapons, Armors, States

**Formula context:**
`a` = the actor, `b` = 0, `v` = `$gameVariables._data`.

**When:**
whenever the actor's slot capacity is asked for

**Effect:**
the two halves of one number, and the split is the point. **`baseSlots` sets the baseline** and is read
from the actor and its class *only* — the first one found wins, and when neither carries it the plugin
parameter default is used instead. **`maxSlots` is a bonus** that stacks on top, summed across every
note source the actor has (equips, states, learned skills included), so gear and buffs can grant slots
without any of them having to know what the baseline was. The total floors at zero.

```
<baseSlots:[4]>          (on an actor or class)
<maxSlots:[1]>           (on an accessory)
```
This actor has a baseline of 4 slots, and 5 while that accessory is equipped.

```
<baseSlots:[3 + Math.floor(a.level / 10)]>
```
Baseline grows by one slot every ten levels.

**See also:** `<baseSlotPoints>`/`<maxSlotPoints>`, the identical pairing for the point budget

---

### `<baseSlotPoints:[FORMULA]>` / `<maxSlotPoints:[FORMULA]>`

**Applies to:**
`baseSlotPoints`: Actors, Classes only. `maxSlotPoints`: Actors, Classes, Skills, Weapons, Armors,
States

**Formula context:**
`a` = the actor, `b` = 0, `v` = `$gameVariables._data`.

**When:**
whenever the actor's slot point budget is asked for

**Effect:**
exactly the `<baseSlots>`/`<maxSlots>` arrangement, applied to the point budget that `<slotCost>`
spends from rather than to the slot count. Baseline from the actor or class (else the plugin param
default), bonuses summed from every note source, floored at zero.

Having both is what lets the two axes be tuned apart: more slots without more points means more
equipped skills but cheaper ones, and more points without more slots means fewer, costlier skills.

```
<baseSlotPoints:[10]>
<maxSlotPoints:[5]>
```
A baseline budget of 10 points, plus 5 more from whatever carries the second tag.

**See also:** `<baseSlots>`/`<maxSlots>`, `<slotCost>`

---

### `<unslottedSkills:[SKILL_IDS]>`

**Applies to:**
Actors, Classes, Skills, Weapons, Armors, States

**When:**
always — collected from every note source, flattened and deduplicated, cached until the battler's
data changes

**Effect:**
exempts the listed skills from the slot requirement **for this battler only**. Unlike a skill's own
`<unslotted>` tag, which frees that skill for everyone, this is a per-battler exemption — the same
skill still costs a slot for anyone who has to learn-then-equip it through the normal pipeline. Repeat
the tag on different sources to grant more exemptions; all of them combine.

```
<unslottedSkills:[101, 102]>
```
Skills 101 and 102 are always active for this battler without occupying a slot.

**See also:** `<unslotted>`, the everyone-gets-it form

---

## J-TIME (`src/plugins/time/core/`)

A configurable time-tracking system (real or artificial), with time-of-day/season concepts, screen
tone shifts, and a large family of time-gated event page/choice conditions.

### `<noToneChange>` / `<timeBlock>`

**Applies to:**
Maps (native `.meta` map-note parsing)

**When:**
always

**Effect:**
`noToneChange` prevents the TIME system from auto-adjusting screen tone while on this map.
`timeBlock` (artificial time only) halts the flow of TIME entirely while the player is on this
map.

```
<timeBlock>
```
TIME does not advance while the player is on this map.

---

### `<{unit}Page:VALUE>` / `<{unit}Choice:VALUE>`

**Applies to:**
Event pages (comment, `Page` variant, gates the whole page); "Show Choices" branches (comment,
`Choice` variant, gates one choice)

**When:**
page condition evaluation / choice list building

**Effect:**
gates visibility to an exact time value. `{unit}` is one of: `minute`, `hour`, `day` (of the
month), `month`, `year`, `timeOfDay` (0-5 index or name: moontide/dawn/morning/afternoon/evening/night),
`seasonOfYear` (0-3 index or name: spring/summer/autumn/winter), or `dayOfWeek` (0-6 index counting
from Monday, or name: monday/tuesday/wednesday/thursday/friday/saturday/sunday).

```
<timeOfDayPage:morning>
```
This event page is only active while it's currently morning.

```
<dayOfWeekPage:sunday>
```
This event page is only active on Sundays. Every time tag on a page has to hold at once, so adding
`<timeRangePage:20:00-0:00>` narrows it to Sunday nights.

**See also:** `<{unit}RangePage>`, `<{unit}RangeChoice>`

---

### `<{unit}RangePage:START-END>` / `<{unit}RangeChoice:START-END>`

**Applies to:**
Event pages (comment, `RangePage`); "Show Choices" branches (comment, `RangeChoice`)

**When:**
page condition evaluation / choice list building

**Effect:**
same as the exact-value family, but gates on an inclusive START-END span instead of one value.
`{unit}` is one of: `minute`, `hour`, `day`, `month`, `year`.

```
<hourRangePage:9-17>
```
This event page is only active between hour 9 and hour 17, inclusive.

**See also:** `<{unit}Page>`, `<timeRangePage>`

---

### `<timeRangePage:HH:MM-HH:MM>` / `<timeRangeChoice:HH:MM-HH:MM>`

**Applies to:**
Event pages (comment); "Show Choices" branches (comment)

**When:**
page condition evaluation / choice list building

**Effect:**
shortcut for gating on an hour:minute clock-time span within a single day.

```
<timeRangeChoice:9:00-17:30>
```
This choice is only shown between 9:00am and 5:30pm.

**See also:** `<fullDateRangePage>`

---

### `<fullDateRangePage:[MINUTE,HOUR,DAY,MONTH,YEAR]-[...]>` / `<fullDateRangeChoice:[...]-[...]>`

**Applies to:**
Event pages (comment); "Show Choices" branches (comment)

**When:**
page condition evaluation / choice list building

**Effect:**
the most precise gate: an inclusive span across a full calendar date+time. Seconds are always
treated as 0 at the start of the range and 59 at the end (not independently configurable).

```
<fullDateRangePage:[0,9,29,5,2021]-[0,17,29,5,2021]>
```
This event page is only active from 9:00am to 5:00pm on day 29, month 5, year 2021 — nowhere else
on the calendar.

---

## J-Weather (`src/plugins/weather/core/`)

Draws the ambience of a place — rain, drifting snow, leaves on the wind, embers, motes of light in a
dark passage. Every one of those is the same emitter carrying a different picture along a different
path, so adding a look is a data edit in `data/config.weather.json` rather than a code change.

### `<weather:PRESET>`

**Applies to:**
Maps only (Map Properties → Note)

**When:**
on arrival at the map — transfers, save loads and new games alike

**Effect:**
Draws the named preset from `data/config.weather.json`. PRESET is a name such as `rain`, `snow`,
`fog`, `embers`, `leaves`, `motes` or `submerged`; a name nothing is configured for is reported and
draws nothing.

How hard it comes down is the map's to say as well, with `<weatherIntensity:>` beside it; a map that
names a look and no strength runs it at `moderate`. Either way the strength **never moves with the
sky**, so an authored place looks the same every time the player arrives rather than heavier or
lighter by chance.

On a map with no sky overhead the authored look still draws — a cave full of drifting motes is not
weatherless — at exactly the strength it would have anywhere else.

**A map's weather is resolved fresh on arrival and never carries in from the previous map.** Weather
that travelled with the player would make a connecting corridor look different depending on which end
they walked in from, and would force every room beside an unusual one to re-assert normality on the
way out.

```
<weather:rain>
```
A rainy field: rain at moderate strength, whatever the sky is doing.

```
<weather:motes>
```
The Forlorn Basin: faint drifting lights in dark air, at moderate strength.

### `<weatherIntensity:STRENGTH>`

**Applies to:**
Maps only (Map Properties → Note), beside a `<weather:>` tag

**When:**
on arrival at the map

**Effect:**
Sets how hard the map's own look comes down. STRENGTH is `light`, `moderate` or `heavy`, the three
stops every look in `data/config.weather.json` is authored with; any other word is not this tag at
all. A map that names a look and no strength runs it at `moderate`.

The strength holds whatever the sky is doing, and outranks a `<climate:>` on the same map, since
naming it is the more specific thing to have said. Without a `<weather:>` tag it does nothing: a map
that leaves its weather to the sky takes the sky's strength along with the sky's look.

```
<weather:rain>
<weatherIntensity:heavy>
```
A valley that always pours.

```
<weather:snow>
<weatherIntensity:light>
```
A few flakes drifting over a hot spring, morning and night.

### `<noWeather>`

**Applies to:**
Maps only (Map Properties → Note)

**When:**
on arrival at the map

**Effect:**
Nothing falls here, whatever the sky is doing. Outranks everything, including a `<weather:>` tag on
the same map.

**Deliberately rare.** An untagged map with no sky already draws nothing, so an ordinary interior
needs no tag at all. This exists for the narrower case of somewhere that genuinely *has* sky overhead
and still should not be rained on — a covered market, a colonnade, a courtyard under a canopy.

### What an untagged map does

It asks the sky. An outdoor map with no tag draws whatever the weather currently is, which is what
stops a corridor between two rainy fields being the one dry spot in the region. An indoor map with no
tag draws nothing, because there is no sky for it to ask.

Indoor and outdoor is read from J-TIME's `<noToneChange>` rather than from a tag of this plugin's
own. "Can you see the sky from here" is one question, and asking it twice eventually gets two
answers.

---

## J-Weather-Time (`src/plugins/weather/ext/time/`)

Makes the weather a thing that happens rather than a property a map owns. The sky over the island
walks between named conditions phase by phase, is rolled a year ahead so it can be read, and hands
the answer to J-Weather to draw.

### `<climate:NAME>`

**Applies to:**
Maps only (Map Properties → Note)

**When:**
on arrival at the map, and again whenever the sky moves

**Effect:**
Lets the map's own look answer the sky through a named table from the `climates` block of
`data/config.weather.json`, instead of holding the steady strength an authored look otherwise has.
A name nothing is configured for leaves the map at that steady strength. A `<weatherIntensity:>` on
the same map outranks the climate.

A climate exists for the one thing a `<weather:>` tag cannot say: that a place responds to the sky
*inversely*. The Forest of Dreams is foggiest when the sky is at its **clearest**, which no amount
of tuning the sky itself can express, because it is a statement about somewhere in particular.

A table keys on either the sky's condition (`byType`) or its strength (`byIntensity`) — one or the
other, never both — and falls back to its own `default`.

**A climate only bends a look the map already authored.** `MapWeatherResolver.resolve` consults the
strength resolver on the authored-preset branch alone, so a `<climate:>` tag on a map with no
`<weather:>` tag of its own does nothing. That is the intended shape rather than an oversight: a
place with a climate is a place with a character, and the climate says how the sky argues with it.
Since an authored look otherwise holds steady, a climate is also the only way for one to rise and
fall with the sky at all.

```
<weather:fog>
<climate:dreaming>
```
The Forest of Dreams: foggy, and thickest on a clear day.

### Event page conditions

These are **Comment commands inside an event page**, in the same style as J-TIME's, rather than
notetags on the event itself.

```
<weatherTypePage:rain>
<weatherIntensityPage:heavy>
<weatherIntensityRangePage:moderate-heavy>
```

**They match what is actually on screen — the resolved preset — rather than the sky's condition.**
That is the one genuinely surprising part. A creature that comes out on clear summer nights is
tagged `fireflies`, not `clear`, because fireflies are what a clear summer night *looks like* where
the player is standing. It is also what the weather variable already reports, and what `presetIds`
enumerates.

Both names and numbers are accepted, matching `presetIds` and `intensityIds` in the weather config.
Every condition on a page must pass, and vanilla's own page conditions are checked first — if those
fail, weather cannot rescue the page.

---

## J-Classes (`src/plugins/class/core/`)

Unlockable classes, and a scene where the player reviews them and, where the game allows it, changes
between them. Classes are unlocked for one actor at a time with the "Unlock Classes" plugin command.

### `<unlockableForActors:[ACTOR_IDS]>`

**Applies to:**
Classes only

**When:**
whenever the class is unlocked for an actor, and whenever an actor's class list is built

**Effect:**
sets the class aside for the actors it lists. It unlocks only for them: an "Unlock Classes" command
naming any other actor is refused, with a warning in the console, because an event asking for it is a
mistake in the event. Until one of those actors unlocks it, the class waits in their class list as a
dimmed "???" row that gives nothing away — no name, no icon of its own, no details — and confirming it
buzzes. Every other actor never sees it at all.

A class without the tag is open to anyone, and stays out of every list until it is unlocked, so it is
never teased. List several actors in one tag, or repeat the tag; all of them combine.

```
<unlockableForActors:[1]>
```
Only actor 1 can unlock this class, and it waits in their class list as "???" until they do.

---

## J-Classes-Aptitude (`src/plugins/class/ext/apt/`)

Connects J-Classes to J-Aptitude: the class scene shows what each class teaches, classes can sell their skills, and
a class is mastered once every skill it teaches has been learned, from that class or any other.

### `<needsClasses:[CLASS_IDS]>`

**Applies to:**
Classes

**When:**
whenever an actor learns a skill an aptitude teaches, earned or bought

**Effect:**
the class unlocks for an actor the moment they have mastered every class CLASS_IDS names, recorded exactly as
the `unlock-classes` command records an unlock. The actor whose mastery counts is the one the class would unlock
for, so a class set aside through `<unlockableForActors>` only ever waits on that actor. A class that teaches
nothing is mastered from the start. Several tags on one class combine. With J-Log installed, the dia log
announces each unlock with the actor's face. A save that had already mastered the named classes picks the class
up the next time that actor learns any skill.

```
<needsClasses:[2, 5]>
```
This class unlocks for an actor once they have mastered both class 2 and class 5.

### `<pageClassMasteredCondition:[ACTOR_ID, CLASS_ID]>`

**Applies to:**
Event pages (comment, gates the whole page)

**When:**
page condition evaluation

**Effect:**
the page is only active once ACTOR_ID has mastered CLASS_ID. A class that teaches nothing is mastered from the
start, so a page naming one is active right away. Several tags on one page must all be met, and the page's own
conditions are checked first. Learning any skill an aptitude teaches, earned or bought, makes the map check its
pages again, so the page appears the moment the class is mastered. An actor or class id the database lacks
stops the game with an error.

```
<pageClassMasteredCondition:[1, 2]>
```
This event page is only active once actor 1 has mastered class 2.
