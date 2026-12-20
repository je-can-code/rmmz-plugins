/* eslint-disable max-len */
//region Metadata
import J_AbsPluginMetadata from './_pluginMetadata.js';

/**
 * The core where all of my extensions live: in the `J` object.
 */
globalThis.J ||= {};

//region version checks
(() =>
{
  // Check to ensure we have the minimum required version of the J-Base plugin.
  const requiredBaseVersion = '4.4.0';
  const hasBaseRequirement = J.BASE.Helpers.satisfies(J.BASE.Metadata.Version, requiredBaseVersion);
  if (!hasBaseRequirement)
  {
    throw new Error(`Either missing J-Base or has a lower version than the required: ${requiredBaseVersion}`);
  }
})();
//endregion version check

//region plugin setup and configuration
/**
 * The plugin umbrella that governs all things related to this plugin.
 */
J.ABS = {};

/**
 * The parent namespace for all JABS extensions.
 */
J.ABS.EXT = {};

//region helpers
/**
 * A collection of helpful functions for use within this plugin.
 */
J.ABS.Helpers = {};

/**
 * Transfers the player onto a freshly built copy of the map they are standing on.
 *
 * Vanilla only rebuilds a map after a load when the database's version has moved on since the save was
 * written. That is not enough for JABS: a map's enemies are built from its events when the map loads
 * and do not survive being restored out of a savefile, so the map has to be rebuilt on every load
 * regardless of whether anything in the database changed.
 *
 * It lives here rather than on a scene because two scenes need it - vanilla's load screen, and the
 * files scene that replaces it when J-Base-Save is installed. Written twice, the two would eventually
 * stop matching each other, and the symptom would be "enemies are missing, but only sometimes".
 */
J.ABS.Helpers.forceMapReload = () =>
{
  const mapId = $gameMap.mapId();
  const { x, y } = $gamePlayer;

  $gamePlayer.reserveTransfer(mapId, x, y);
  $gamePlayer.requestMapReload();
};

/**
 * A collection of helper functions for the use with the plugin manager.
 */
J.ABS.Helpers.PluginManager = {};

/**
 * A helpful function for translating a plugin command's slot to a valid slot.
 * @param {string} slot The slot from the plugin command to translate.
 * @returns {string} The translated slot.
 */
J.ABS.Helpers.PluginManager.TranslateOptionToSlot = slot =>
{
  switch (slot)
  {
    case 'Tool':
      return JABS_Button.Tool;
    case 'UsableItem':
      return JABS_Button.UsableItem;
    case 'Dodge':
      return JABS_Button.Dodge;
    case 'Offhand':
      return JABS_Button.Offhand;
    case 'L1A':
      return JABS_Button.CombatSkill1;
    case 'L1B':
      return JABS_Button.CombatSkill2;
    case 'L1X':
      return JABS_Button.CombatSkill3;
    case 'L1Y':
      return JABS_Button.CombatSkill4;
  }
};

/**
 * A helpful function for translating raw JSON from the plugin settings into elemental icon objects.
 * @param {string} obj The raw JSON.
 * @returns {{element: number, icon: number}[]} The translated elemental icon objects.
 */
J.ABS.Helpers.PluginManager.TranslateElementalIcons = obj =>
{
  // no element icons identified.
  if (!obj) return [];

  const arr = JSON.parse(obj);
  if (!arr.length) return [];
  return arr.map(el =>
  {
    const kvp = JSON.parse(el);
    const {
      elementId,
      iconIndex
    } = kvp;
    return {
      element: parseInt(elementId),
      icon: parseInt(iconIndex)
    };
  });
};
/**
 * Loads external JABS configuration from the project filesystem.
 *
 * This is the entry point for JABS moving configuration out of notes and into a centralized JSON blob.
 * The root blob must be an object; team configuration is extracted from the {@code teams} property, and
 * loot configuration from the {@code loot} property.
 *
 * External configuration is required for team rules; missing or invalid configuration will throw.
 * @param {string=} configPath The project-relative path to the external config.
 * @returns {object} The parsed root blob.
 */
J.ABS.Helpers.loadExternalConfig = (configPath = 'data/config.jabs.json') =>
{
  // load the external config; the JMZ editor guarantees the root shape.
  const options = ExternalJsonConfigLoaderOptions.Builder()
    .pluginName('J-ABS')
    .configName('external configuration')
    .build();

  const parsedConfig = ExternalJsonConfigLoader.load(configPath, options);

  // assign the external config and extracted teams into metadata.
  const metadata = J.ABS.Metadata;
  if (metadata === undefined)
  {
    throw new Error('J.ABS.Metadata must be assigned before J.ABS.Helpers.loadExternalConfig().');
  }

  metadata.ExternalConfig = parsedConfig;
  metadata.Teams = parsedConfig.teams;
  metadata.Loot = parsedConfig.loot;

  // return the parsed root blob.
  return parsedConfig;
};
//endregion helpers

//region metadata

/**
 * The metadata associated with this plugin.
 */
J.ABS.Metadata = new J_AbsPluginMetadata(__PLUGIN_NAME__, __PLUGIN_VERSION__);

// load external config after metadata is published (constructor must not call this — Metadata is not assigned yet).
J.ABS.Helpers.loadExternalConfig();
//endregion metadata

/**
 * The various default values across the engine. Often configurable.
 */
J.ABS.DefaultValues = {
  /**
   * When an enemy JABS battler has no "prepare" defined.
   * @type {number}
   */
  EnemyNoPrepare: J.ABS.Metadata.DefaultEnemyPrepareTime,

  /**
   * The ID of the map that will contain the actions for replication.
   * @type {number}
   */
  ActionMap: J.ABS.Metadata.DefaultActionMapId,

  /**
   * The ID of the map that will contain the enemies for replication.
   * @type {number}
   */
  EnemyMap: J.ABS.Metadata.DefaultEnemyMapId,

  /**
   * The default animation id for skills when it is set to "normal attack".
   * Typically used for enemies or weaponless battlers.
   * @type {number}
   */
  AttackAnimationId: J.ABS.Metadata.DefaultAttackAnimationId,

  /**
   * The skill category that governs skills that are identified as "dodge" skills.
   * @type {number}
   */
  DodgeSkillTypeId: J.ABS.Metadata.DefaultDodgeSkillTypeId,

  /**
   * The skill category that governs skills that are identified as "guard" skills.
   * @type {number}
   */
  GuardSkillTypeId: J.ABS.Metadata.DefaultGuardSkillTypeId,

  /**
   * The skill category that governs skills that are identified as "weapon" skills.
   * @type {number}
   */
  WeaponSkillTypeId: J.ABS.Metadata.DefaultWeaponSkillTypeId,

  /**
   * When an item has no cooldown defined.
   * @type {number}
   */
  CooldownlessItems: J.ABS.Metadata.DefaultToolCooldownTime,

  /**
   * Whether hitbox overlays are visible when a game boots.
   * @type {boolean}
   */
  HitboxOverlaysInitiallyVisible: J.ABS.Metadata.HitboxOverlaysInitiallyVisible,
};

/**
 * A collection of non-user-modifiable global values that are used throughout the JABS system.
 * Each variable should be documented for absolute clarity.
 */
J.ABS.Globals = {};

/**
 * Cooldown key for the battler-wide global cooldown (GCD).<br/>
 * When {@link J.ABS.Metadata.EnableGlobalCooldown} is on, executing a whitelisted skill stamps this timer;
 * other GCD-subject skills cannot be used until it elapses. Dodge and tool inputs ignore GCD.
 * @type {'global'}
 */
J.ABS.Globals.GlobalCooldownKey = 'global';

/**
 * A collection of helpful mappings for emoji balloons
 * to their numeric ID.
 */
J.ABS.Balloons = {
  /**
   * An exclamation point balloon.
   */
  Exclamation: 1,

  /**
   * A question mark balloon.
   */
  Question: 2,

  /**
   * A music note balloon.
   */
  MusicNote: 3,

  /**
   * A heart balloon.
   */
  Heart: 4,

  /**
   * An anger balloon.
   */
  Anger: 5,

  /**
   * A sweat drop balloon.
   */
  Sweat: 6,

  /**
   * A frustrated balloon.
   */
  Frustration: 7,

  /**
   * A elipses (...) or triple-dot balloon.
   */
  Silence: 8,

  /**
   * A light bulb or realization balloon.
   */
  LightBulb: 9,

  /**
   * A double-Z (zz) balloon.
   */
  Asleep: 10,

  /**
   * A green checkmark.
   */
  Check: 11,
};

/**
 * A collection of helpful mappings for `Game_Character` directions
 * to their numeric ID.
 */
J.ABS.Directions = {

  /**
   * Represents the UP direction, or 8.
   * @type {8}
   */
  UP: 8,

  /**
   * Represents the RIGHT direction, or 6.
   * @type {6}
   */
  RIGHT: 6,

  /**
   * Represents the LEFT direction, or 4.
   * @type {4}
   */
  LEFT: 4,

  /**
   * Represents the DOWN direction, or 2.
   * @type {2}
   */
  DOWN: 2,

  /**
   * Represents the diagonal LOWER LEFT direction, or 1.
   * @type {1}
   */
  LOWERLEFT: 1,

  /**
   * Represents the diagonal LOWER RIGHT direction, or 3.
   * @type {3}
   */
  LOWERRIGHT: 3,

  /**
   * Represents the diagonal UPPER LEFT direction, or 7.
   * @type {7}
   */
  UPPERLEFT: 7,

  /**
   * Represents the diagonal UPPER RIGHT direction, or 9.
   * @type {9}
   */
  UPPERRIGHT: 9,
};

/**
 * The various collision shapes an attack can be.
 */
J.ABS.Shapes = {
  /**
   * A circle shaped hitbox.
   */
  Circle: 'circle',

  /**
   * A rhombus (aka diamond) shaped hitbox.
   */
  Rhombus: 'rhombus',

  /**
   * A square around the target hitbox.
   */
  Square: 'square',

  /**
   * A line from the target hitbox.
   */
  Line: 'line',

  /**
   * An arc shape hitbox in front of the action.
   */
  Arc: 'arc',

  /**
   * A wall in front of the target hitbox.
   */
  Wall: 'wall',

  /**
   * A cross from the target hitbox.
   */
  Cross: 'cross'
};

/**
 * Strongly-typed projectile formation names used across JABS.
 */
J.ABS.ProjectileFormations = {
  /**
   * A single spoke in the forward direction.
   */
  Line: 'line',

  /**
   * Three spokes: forward, forward-left, forward-right.
   */
  Spray: 'spray',

  /**
   * Four cardinals: up, right, down, left.
   */
  Cross: 'cross',

  /**
   * Four diagonals: up-right, down-right, down-left, up-left.
   */
  Xburst: 'xburst',

  /**
   * All eight directions: cardinals + diagonals.
   */
  Nova: 'nova',
};
//endregion plugin setup & configuration

/**
 * A collection of helpful mappings for `notes` that are placed in
 * various locations, like events on the map, or in a database enemy.
 */
J.ABS.Notetags = {
  MoveType: {
    Forward: 'forward',
    Backward: 'backward',
    Directional: 'directional',
  }
};

/**
 * All regular expressions used by this plugin.
 */
J.ABS.RegExp = {
  //region ON SKILLS
  ActionId: /<actionId:[ ]?(\d+)>/gi,
  HideFromJabsMenu: /<hideFromJabsMenu>/gi,

  // pre-execution-related.
  CastTime: /<castTime:[ ]?(\d+)>/gi,
  CastAnimation: /<castAnimation:[ ]?(\d+)>/gi,

  // channeling-related: repeatedly executes a child skill every tick for a total duration.
  Channel: /<channel:[ ]?(\[(?:0|[1-9][0-9]*),[ ]?(?:0|[1-9][0-9]*)])>/gi,
  ChannelTickSpeed: /<channelTickSpeed:[ ]?(\d+)>/gi,
  OnChannelComplete: /<onChannelComplete:[ ]?(\[\d+(?:,[ ]?\d+)*])>/gi,

  // casting/channeling interruption-related.
  CannotMoveToInterrupt: /<cannotMoveToInterrupt>/i,
  ThisCannotBeInterrupted: /<thisCannotBeInterrupted>/i,
  Interrupt: /<interrupt:[ ]?(\d+)>/gi,

  // post-execution-related.
  Cooldown: /<cooldown:[ ]?(\d+)>/gi,
  UniqueCooldown: /<uniqueCooldown>/gi,
  // exempt from GCD stamp and block; either spelling works.
  Ogcd: /<(?:ogcd|noGlobalCooldown)>/gi,
  // optional per-skill GCD duration override in frames.
  GlobalCooldownFrames: /<gcd:[ ]?(\d+)>/gi,
  // battler-wide GCD reduction rate; positive values shorten GCD, negative lengthen it.
  GlobalCooldownReduction: /<cdr:\[([+\-*/ ().\w]+)]>/gi,
  ParryExtensionRate: /<per:\[([+\-*/ ().\w]+)]>/gi,

  // action size/shape/count related.
  Degrees: /<degrees:[ ]?(\d+)>/gi,
  Range: /<radius:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,
  Shape: /<hitbox:[ ]?(circle|rhombus|square|line|arc|wall|cross)>/gi,
  Projectile: /<projectile:[ ]?(\d+)>/gi,
  ProjectileFormation: /<formation:[ ]?(line|spray|cross|xburst|nova)>/gi,
  Thickness: /<thickness:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,

  // action-execution-related.
  Direct: /<direct>/i,
  DirectLock: /<directLock>/i,
  DirectStateTarget: /<directStateTarget:[ ]?(\d+)>/gi,
  Proximity: /<proximity:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,
  InnerRadius: /<innerRadius:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,
  Duration: /<duration:[ ]?(\d+)>/gi,
  Knockback: /<knockback:[ ]?(\d+)>/gi,
  IgnoreTerrain: /<ignoreTerrain>/i,
  DelayData: /<delay:[ ]?(\[-?\d+,[ ]?(true|false)(?:,[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?))?])>/gi,
  Linger: /<linger:[ ]?(\d+)>/gi,
  OnDefeatedTarget: /<onDefeatedTarget>/gi,

  // animation-related.
  SelfAnimationId: /<selfAnimationId:[ ]?(\d+)>/gi,
  OnCastAnimationId: /<onCastAnimationId:[ ]?(\d+)>/gi,

  // combo-related.
  ComboAction: /<combo:[ ]?(\[\d+(?:,[ ]?\d+){0,2}])>/gi,
  ComboStarter: /<comboStarter>/gi,
  AiSkillExclusion: /<aiSkillExclusion>/gi,

  /**
   * The states a skill follows up on. While its target carries one of them, an enemy AI with the tactical trait casts
   * this skill before anything else, which is how a boss reads a combo off the field: one battler lays a state,
   * another cashes it in. Ally AI does not read it.
   *
   * <pre>
   * Structure:
   *  <aiFollowUp:[STATE_IDS]>
   *
   * Example:
   *  <aiFollowUp:[2090, 4]>
   *
   * Translation:
   *  While its target carries state 2090 or state 4, a tactical enemy casts this first.
   * </pre>
   * @type {RegExp}
   */
  AiFollowUp: /<aiFollowUp:[ ]?(\[[\d, ]+])>/i,

  /**
   * The declaration that an enemy AI saves a skill for its follow-up: it never comes up in an ordinary decision or as
   * an interrupt, only when its target carries a state it follows up on, so it is never on cooldown when that moment
   * arrives. Unlike `<aiSkillExclusion>`, the skill stays in the AI's pool. Ally AI does not read it.
   *
   * <pre>
   * Structure:
   *  <aiFollowUpOnly>
   *
   * Example:
   *  <aiFollowUpOnly>
   *
   * Translation:
   *  An enemy casts this only as a follow-up.
   * </pre>
   * @type {RegExp}
   */
  AiFollowUpOnly: /<aiFollowUpOnly>/i,
  FreeCombo: /<freeCombo>/gi,

  // learning-related
  NoAutoAssign: /<noAutoAssign>/gi,
  UpgradeOverSkill: /<upgradeOverSkill:[ ]?(\d+)>/i,
  NoSkillUpgrading: /<noUpgrade>/i,
  UpgradeOnlySkill: /<onlyUpgrade>/i,

  // a boolean tag that flags a skill as eligible to be assigned into the offhand slot
  // by the player from the in-game JABS quick menu.
  OffhandEligible: /<offhandEligible>/i,

  // aggro-related.
  BonusAggro: /<aggro:[ ]?(-?\d+)>/gi,
  AggroMultiplier: /<aggroMultiplier:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,
  AggroPercent: /<aggroPercent:[ ]?(-?\d+)>/gi,
  NotMyAggro: /<notMyAggro:[ ]?(-?\d+)>/gi,
  NotMyAggroPercent: /<notMyAggroPercent:[ ]?(-?\d+)>/gi,

  // hits-related.
  Unparryable: /<unparryable>/gi,

  /**
   * Extra battle-effect applications per target per pierce tick, from the executing skill note only.
   *
   * <pre>
   * Structure:
   *  <bonus-hits:AMOUNT>
   *
   * Example:
   *  <bonus-hits:2>
   *
   * Translation:
   *  Adds 2 to per-connection bonus hits (3 total applies per target per tick with base 1).
   * </pre>
   * @type {RegExp}
   */
  BonusHitsSkillNote: /<bonus-hits:[ ]?(\d+)>/gi,

  /**
   * Formula variant of {@link BonusHitsSkillNote}. Evaluated with `a` bound to the caster.
   *
   * <pre>
   * Structure:
   *  <bonus-hits:[FORMULA]>
   *
   * Example:
   *  <bonus-hits:[a.luk / 10]>
   * </pre>
   * @type {RegExp}
   */
  BonusHitsSkillNoteFormula: /<bonus-hits:[ ]?\[([+\-*/ ().\w]+)]>/gi,

  /**
   * Bonus hits per connection from battler-side notes, applied to basic attacks only.
   *
   * <pre>
   * Structure:
   *  <bonus-hits-basic:AMOUNT>
   *
   * Example:
   *  <bonus-hits-basic:1>
   * </pre>
   * @type {RegExp}
   */
  BonusHitsScopeBasic: /<bonus-hits-basic:[ ]?(\d+)>/gi,

  /**
   * Formula variant of {@link BonusHitsScopeBasic}. Evaluated with `a` bound to the battler.
   *
   * <pre>
   * Structure:
   *  <bonus-hits-basic:[FORMULA]>
   *
   * Example:
   *  <bonus-hits-basic:[a.luk / 10]>
   * </pre>
   * @type {RegExp}
   */
  BonusHitsScopeBasicFormula: /<bonus-hits-basic:[ ]?\[([+\-*/ ().\w]+)]>/gi,

  /**
   * Bonus hits per connection from battler-side notes, applied to non-basic skills only.
   *
   * <pre>
   * Structure:
   *  <bonus-hits-skill:AMOUNT>
   *
   * Example:
   *  <bonus-hits-skill:1>
   * </pre>
   * @type {RegExp}
   */
  BonusHitsScopeSkill: /<bonus-hits-skill:[ ]?(\d+)>/gi,

  /**
   * Formula variant of {@link BonusHitsScopeSkill}. Evaluated with `a` bound to the battler.
   *
   * <pre>
   * Structure:
   *  <bonus-hits-skill:[FORMULA]>
   *
   * Example:
   *  <bonus-hits-skill:[a.luk / 10]>
   * </pre>
   * @type {RegExp}
   */
  BonusHitsScopeSkillFormula: /<bonus-hits-skill:[ ]?\[([+\-*/ ().\w]+)]>/gi,

  /**
   * Bonus hits per connection from battler-side notes, applied to all JABS actions.
   *
   * <pre>
   * Structure:
   *  <bonus-hits-global:AMOUNT>
   *
   * Example:
   *  <bonus-hits-global:1>
   * </pre>
   * @type {RegExp}
   */
  BonusHitsScopeGlobal: /<bonus-hits-global:[ ]?(\d+)>/gi,

  /**
   * Formula variant of {@link BonusHitsScopeGlobal}. Evaluated with `a` bound to the battler.
   *
   * <pre>
   * Structure:
   *  <bonus-hits-global:[FORMULA]>
   *
   * Example:
   *  <bonus-hits-global:[a.luk / 10]>
   * </pre>
   * @type {RegExp}
   */
  BonusHitsScopeGlobalFormula: /<bonus-hits-global:[ ]?\[([+\-*/ ().\w]+)]>/gi,

  /**
   * Battler-wide bonus positive rerolls fed into chanceIn100 whenever this battler is the party
   * wanting a roll to succeed (e.g. the attacker landing a hit/crit/state-apply). Evaluated with
   * `a` bound to this battler, summed across every note source. No floor or cap.
   * Structure: <luckyRolls:[FORMULA]>
   * @type {RegExp}
   */
  LuckyRolls: /<luckyRolls:[ ]?\[([+\-*/ ().\w]+)]>/gi,

  /**
   * Same as {@link LuckyRolls}, but read from a specific skill's own note only- lets a skill
   * grant its caster bonus positive rerolls specifically while using it.
   * Structure: <thisLuckyRolls:[FORMULA]>
   * @type {RegExp}
   */
  ThisLuckyRolls: /<thisLuckyRolls:[ ]?\[([+\-*/ ().\w]+)]>/gi,

  /**
   * Battler-wide bad fate, fed into chanceIn100 against this battler. On its own rolls each curse is
   * one more roll it has to pass as well; on harm aimed at it, one more chance for that harm to land;
   * on help aimed at it, one more roll that help has to pass. Evaluated with `a` bound to this
   * battler, summed across every note source. No floor or cap.
   * Structure: <cursedRolls:[FORMULA]>
   * @type {RegExp}
   */
  CursedRolls: /<cursedRolls:[ ]?\[([+\-*/ ().\w]+)]>/gi,

  /**
   * Same as {@link CursedRolls}, but read from a specific skill's own note only- curses its caster's
   * fortune specifically while using it.
   * Structure: <thisCursedRolls:[FORMULA]>
   * @type {RegExp}
   */
  ThisCursedRolls: /<thisCursedRolls:[ ]?\[([+\-*/ ().\w]+)]>/gi,

  /**
   * Battler-wide flag that short-circuits any `chanceIn100`/`shouldTrigger` roll this battler is
   * the positive-roller for straight to guaranteed success- no roll occurs at all. True bypass,
   * not an absurd reroll count.
   * Structure: <veryLucky>
   * @type {RegExp}
   */
  VeryLucky: /<veryLucky>/i,

  /**
   * Battler-wide flag that short-circuits any `chanceIn100`/`shouldTrigger` roll this battler is
   * the positive-roller for straight to guaranteed failure- no roll occurs at all.
   * Structure: <veryCursed>
   * @type {RegExp}
   */
  VeryCursed: /<veryCursed>/i,

  /**
   * Battler-wide bonus repeat count: whenever this battler is the positive-roller for a
   * repeatable-action proc (state application, forced skill execution), each individual success
   * executes `1 + encoreRepeats` times instead of once. Evaluated with `a` bound to this battler,
   * summed across every note source. No floor or cap.
   * Structure: <encoreRepeats:[FORMULA]>
   * @type {RegExp}
   */
  EncoreRepeats: /<encoreRepeats:[ ]?\[([+\-*/ ().\w]+)]>/gi,

  /**
   * Battler-wide flag that switches this battler's repeatable-action procs into Accumulate Mode:
   * instead of stopping at the first successful positive roll, every one of the positive rolls is
   * counted, and the proc's action executes once per success (subject to `<encoreRepeats>` on
   * top of that).
   * Structure: <accumulate>
   * @type {RegExp}
   */
  Accumulate: /<accumulate>/i,

  PiercingData: /<pierce:[ ]?(\[\d+,[ ]?\d+])>/gi,

  // guarding-related.
  Guard: /<guard:[ ]?(\[-?\d+,[ ]?-?\d+])>/gi,

  /**
   * The number of frames between each re-execution of a guard skill while the guard button is
   * held down. A guard skill declaring this fires itself on that cadence for as long as the
   * stance is maintained, which is how a guard can do something other than reduce damage -
   * applying a state, paying an upkeep cost, accumulating a shield.
   *
   * <pre>
   * Structure:
   *  <guardInterval:FRAMES>
   *
   * Example:
   *  <guardInterval:60>
   *
   * Translation:
   *  While guarding, re-execute this skill once every 60 frames.
   * </pre>
   * @type {RegExp}
   */
  GuardInterval: /<guardInterval:[ ]?(\d+)>/gi,
  Parry: /<parry:[ ]?(\d+)>/gi,
  CounterParry: /<counterParry:[ ]?(\[\d+(?:\.\d+)?(?:,\s*\d+(?:\.\d+)?)*])>/gi,
  CounterGuard: /<counterGuard:[ ]?(\[\d+(?:\.\d+)?(?:,\s*\d+(?:\.\d+)?)*])>/gi,

  // dodge-related.
  DodgeSteps: /<dodge:[ ]?(\d+)>/gi,
  DodgeSpeed: /<dodgeSpeed:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,
  MoveType: /<moveType:[ ]?(forward|backward|directional)>/gi,
  InvincibleDodge: /<invincibleDodge>/gi,
  IFrames: /<iframes:[ ]?(\[\d+,[ ]?\d+])>/gi,

  // visual metadata (per-skill; optional; sprites only; hitboxes unchanged).
  VisOffset: /<visOffset:[ ]?(\[-?\d+,[ ]?-?\d+])>/gi,
  VisAnchor: /<visAnchor:[ ]?(\[(?:1(?:\.0+)?|0?\.\d+|0),[ ]?(?:1(?:\.0+)?|0?\.\d+|0)])>/gi,
  VisRotate: /<visRotate>/gi,
  VisScale: /<visScale:[ ]?(\[-?\d+(?:\.\d+)?,[ ]?-?\d+(?:\.\d+)?])>/gi,
  VisZ: /<visZ:[ ]?(-?\d+)>/gi,
  VisDebug: /<visDebug>/gi,

  // visual directional metadata (cardinals U/D/L/R; diagonals UR/UL/DR/DL).
  VisOffsetU: /<visOffsetU:[ ]?(\[-?\d+,[ ]?-?\d+])>/gi,
  VisOffsetD: /<visOffsetD:[ ]?(\[-?\d+,[ ]?-?\d+])>/gi,
  VisOffsetL: /<visOffsetL:[ ]?(\[-?\d+,[ ]?-?\d+])>/gi,
  VisOffsetR: /<visOffsetR:[ ]?(\[-?\d+,[ ]?-?\d+])>/gi,
  VisOffsetUR: /<visOffsetUR:[ ]?(\[-?\d+,[ ]?-?\d+])>/gi,
  VisOffsetUL: /<visOffsetUL:[ ]?(\[-?\d+,[ ]?-?\d+])>/gi,
  VisOffsetDR: /<visOffsetDR:[ ]?(\[-?\d+,[ ]?-?\d+])>/gi,
  VisOffsetDL: /<visOffsetDL:[ ]?(\[-?\d+,[ ]?-?\d+])>/gi,

  // cast preview (skill-level).
  NoCastPreviewSkill: /<noCastPreview>/gi,
  CastPreviewWarnAt: /<castPreviewWarnAt:[ ]?(\d+)>/gi,

  // on-hit state purge.
  PurgeStates: /<purgeStates:[ ]?(\[.*?])>/i,

  // slip amplification scoped to states applied by this skill specifically.
  ThisDotAmpRate: /<thisDotAmpRate:[ ]?(-?\d+)%?>/gi,
  ThisHotAmpRate: /<thisHotAmpRate:[ ]?(-?\d+)%?>/gi,
  //endregion ON SKILLS

  //region ON EQUIPS
  // skill-related.
  SkillId: /<skillId:[ ]?(\d+)>/gi,
  OffhandSkillId: /<offhandSkillId:[ ]?(\d+)>/gi,
  GuardSkillId: /<guardSkillId:[ ]?(\d+)>/gi,

  // knockback-related.
  KnockbackResist: /<knockbackResist:[ ]?(\d+)>/gi,
  ProximityKnockback: /<proximityKnockback:[ ]?(\[(?:0|[1-9][0-9]*)(?:\.[0-9]+)?,[ ]?-?(?:0|[1-9][0-9]*)])>/gi,

  // unconditional outgoing knockback amplification- no proximity requirement, unlike ProximityKnockback.
  // KnockbackAmp reads from the caster's getAllNotes() (any source); ThisKnockbackAmp is skill-scoped,
  // read from the executing skill's own note only. Both sum additively with each other and with
  // ProximityKnockback into one final outgoing-knockback multiplier.
  KnockbackAmp: /<knockbackAmp:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,
  ThisKnockbackAmp: /<thisKnockbackAmp:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  // parry-related.
  IgnoreParry: /<ignoreParry:[ ]?(\d+)>/gi,
  ThisIgnoreParry: /<thisIgnoreParry:[ ]?(\d+)>/gi,
  //endregion ON EQUIPS

  //region ON ITEMS
  UseOnPickup: /<useOnPickup>/gi,
  Expires: /<expires:[ ]?(\d+)>/gi,
  // marks an item as a tool (hookshot, bomb, etc.) for the tool slot; without
  // this tag, regular consumables land in the usable-item slot instead.
  JabsTool: /<jabsTool>/i,
  //endregion ON ITEMS

  //region ON STATES
  // definition-related.
  NoLogs: /<noLogs>/i,

  // state-application immunity/resistance, read from the target's own notes (not the applied state).
  StateTypeResist: /<stateTypeResist:[ ]?(\[[a-zA-Z][a-zA-Z0-9_-]*,[ ]?-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?])>/gi,
  StateTypeImmune: /<stateTypeImmune:[ ]?([a-zA-Z][a-zA-Z0-9_-]*)>/gi,
  ImmuneToNegatives: /<immuneToNegatives>/gi,
  ImmuneToStates: /<immuneToStates>/gi,
  ImmuneToAll: /<immuneToAll>/gi,

  // fate exemption, read from the applied state's own notes: no battler's fate weighs on a roll for this state.
  ImmuneToFate: /<immuneToFate>/i,

  // casting/channeling interruption immunity, read from all of a battler's own note sources.
  CannotBeInterrupted: /<cannotBeInterrupted>/i,

  // damage immunity, read from all of a battler's own note sources: no harm lowers its HP or MP.
  NoDamage: /<noDamage>/i,

  // kill floors, read from all of a battler's own note sources: what it casts stops one HP short of
  // killing itself (self) or an opponent (target). The "this" forms are skill-scoped, read from the
  // executing skill's own note only.
  NoSelfKill: /<noSelfKill>/i,
  ThisNoSelfKill: /<thisNoSelfKill>/i,
  NoTargetKill: /<noTargetKill>/i,
  ThisNoTargetKill: /<thisNoTargetKill>/i,

  // function-related.
  ReapplyType: /<stackType:[ ]?(refresh|extend|stack)>/gi,

  ReapplyRefreshDiminish: /<stateRefreshDiminish:[ ]?(-?\d+)>/gi,
  ReapplyRefreshReset: /<stateRefreshReset:[ ]?(\d+)>/gi,

  ReapplyExtendAmount: /<stackExtendAmount:[ ]?(\d+)>/gi,
  ReapplyExtendMax: /<stackExtendMax:[ ]?(\d+)>/gi,

  ReapplyStackMax: /<stackMax:[ ]?(\d+)>/gi,
  StackMaxBoost: /<stackMaxBoost:[ ]?([-+]?\d+)>/gi,
  ThisStackMaxBoost: /<thisStackMaxBoost:[ ]?([-+]?\d+)>/gi,
  StateApplicationAmount: /<applyStacks:[ ]?(\d+)>/gi,
  LoseAllStacksAtOnce: /<loseAllStacksAtOnce>/gi,
  StackOnExpire: /<stackOnExpire>/gi,
  StacksConvertToState: /<stacksConvertToState:(\[\d+,[ ]?\d+])>/gi,
  RemoveOnConvert: /<removeOnConvert>/gi,
  ConvertUsesCaster: /<convertUsesCaster>/gi,
  SkillTransform: /<skillTransform:[ ]?(\[\d+,[ ]?\d+])>/gi,

  /**
   * Redirects an entire slot to a skill, regardless of what is equipped in it.
   *
   * Where {@link #SkillTransform} keys on the skill currently occupying a slot, this keys on the
   * slot itself — which is the only way to reach a slot that holds an item id rather than a skill
   * id, or one that is empty. The slot's stored contents are never mutated; resolution happens at
   * execution and display time and reverts the instant the source note goes away.
   *
   * <pre>
   * Structure:
   *  <slotTransform:[SLOT_KEY, SKILL_ID]>
   *
   * Example:
   *  <slotTransform:[UsableItem, 512]>
   *
   * Translation:
   *  while this note source is active, the UsableItem (R2) slot executes skill 512
   * </pre>
   * @type {RegExp}
   */
  SlotTransform: /<slotTransform:[ ]?(\[[\w-]+,[ ]?\d+])>/gi,

  // jabs core ailment functionalities.
  Paralyzed: /<paralyzed>/gi,
  Rooted: /<rooted>/gi,
  Disabled: /<disabled>/gi,
  Muted: /<muted>/gi,

  // aggro-related.
  AggroLock: /<aggroLock>/gi,
  AggroOutAmp: /<aggroOutAmp:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,
  AggroInAmp: /<aggroInAmp:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,

  // slip hp/mp/tp effects.
  SlipHpFlat: /<hpFlat:[ ]?(-?\d+)>/gi,
  SlipMpFlat: /<mpFlat:[ ]?(-?\d+)>/gi,
  SlipTpFlat: /<tpFlat:[ ]?(-?\d+)>/gi,
  SlipHpPercent: /<hpPercent:[ ]?(-?\d+)%?>/gi,
  SlipMpPercent: /<mpPercent:[ ]?(-?\d+)%?>/gi,
  SlipTpPercent: /<tpPercent:[ ]?(-?\d+)%?>/gi,
  SlipHpFormula: /<hpFormula:\[([+\-*/ ().\w]+)]>/gi,
  SlipMpFormula: /<mpFormula:\[([+\-*/ ().\w]+)]>/gi,
  SlipTpFormula: /<tpFormula:\[([+\-*/ ().\w]+)]>/gi,

  // state duration-related.
  StateDuration: /<stateDuration:[ ]?(\d+)>/i,
  StateDurationSec: /<stateDurationSec:[ ]?(\d+)>/i,
  IndefiniteState: /<indefiniteState>/i,
  StateDurationFlatPlus: /<stateDurationFlat:[ ]?([-+]?\d+)>/gi,
  StateDurationPercentPlus: /<stateDurationPerc:[ ]?([-+]?\d+)>/gi,
  StateDurationFormulaPlus: /<stateDurationFormula:\[([+\-*/ ().\w]+)]>/gi,
  ThisStateDurationFlatPlus: /<thisStateDurationFlat:[ ]?([-+]?\d+)>/gi,
  ThisStateDurationPercentPlus: /<thisStateDurationPerc:[ ]?([-+]?\d+)>/gi,
  ThisStateDurationFormulaPlus: /<thisStateDurationFormula:\[([+\-*/ ().\w]+)]>/gi,

  // tick speed-related.
  ThisTickSpeed: /<thisTickSpeed:[ ]?(\d+)>/gi,
  TickSpeedFlat: /<tickSpeedFlat:[ ]?(-?\d+)>/gi,
  TickSpeedPercent: /<tickSpeedPercent:[ ]?(-?\d+)%?>/gi,
  TickSpeedTypePercent: /<tickSpeedTypePercent:(\[[a-zA-Z][a-zA-Z0-9_-]*,[ ]?-?\d+])>/gi,

  // slip amplification-related; battler-wide, summed across every note source (actor/class/
  // weapon/armor/state) on the battler applying the slip.
  DotAmpRate: /<dotAmpRate:[ ]?(-?\d+)%?>/gi,
  HotAmpRate: /<hotAmpRate:[ ]?(-?\d+)%?>/gi,
  //endregion ON STATES

  //region ON BATTLERS
  // core concepts.
  EnemyId: /<enemyId:[ ]?(\d+)>/i,

  /**
   * Every enemy a placed event may turn out to be, rolled each time the event is built.
   * The event still names its own enemy with `<enemyId:N>`, and that id belongs in this list too if
   * the spot should ever roll itself.
   *
   * <pre>
   * Structure:
   *  <enemyIds:[ENEMY_ID, ENEMY_ID, ...]>
   *
   * Example:
   *  <enemyIds:[301, 302, 303]>
   *
   * Translation:
   *  This spot rolls between enemies 301, 302 and 303 each time it is built.
   * </pre>
   * @type {RegExp}
   */
  EnemyIds: /<enemyIds:[ ]?(\[\d+(?:,[ ]?\d+)*])>/i,

  /**
   * How likely an enemy is to be chosen when a pooled spot rolls it, relative to the rest of the pool.
   * An enemy without one is never chosen, which is the same as being reserved at a weight of zero.
   *
   * <pre>
   * Structure:
   *  <enemy-weight:WEIGHT>
   *
   * Example:
   *  <enemy-weight:8>
   *
   * Translation:
   *  This enemy carries a weight of 8 in any pool that names it.
   * </pre>
   * @type {RegExp}
   */
  EnemyWeight: /<enemy-weight:[ ]?(\d+)>/i,

  /**
   * One map's own opinion of how likely an enemy is, replacing that enemy's weight while on this map.
   * A weight of zero keeps the enemy off the map's rolls entirely.
   *
   * <pre>
   * Structure:
   *  <enemy-weight-override:[ENEMY_ID, WEIGHT]>
   *
   * Example:
   *  <enemy-weight-override:[302, 30]>
   *
   * Translation:
   *  On this map, enemy 302 carries a weight of 30 in any pool that names it.
   * </pre>
   * @type {RegExp}
   */
  EnemyWeightOverride: /<enemy-weight-override:[ ]?(\[\d+,[ ]?\d+])>/i,

  /**
   * One map's own gap: how many levels above the party leader a pooled spot on this map may roll in
   * place of its own enemy, replacing the plugin's gap while on this map.
   *
   * <pre>
   * Structure:
   *  <enemy-pool-level-gap:GAP>
   *
   * Example:
   *  <enemy-pool-level-gap:25>
   *
   * Translation:
   *  On this map, a pooled spot may roll anyone up to 25 levels above the party leader.
   * </pre>
   * @type {RegExp}
   */
  EnemyPoolLevelGap: /<enemy-pool-level-gap:[ ]?(\d+)>/i,
  TeamId: /<teamId:[ ]?(\d+)>/i,

  /**
   * The teams this battler pays no mind to when choosing what to fight. A battler on one of them is left
   * alone until it strikes this battler or the leader; hits still land both ways, so only the choosing
   * changes. Read from an actor's class or own notes, or an enemy's notes and event page comments.
   *
   * <pre>
   * Structure:
   *  <ignoreTeams:[TEAMS]>
   *
   * Example:
   *  <ignoreTeams:[3]>
   *
   * Translation:
   *  Nothing on team 3 is picked as a target, until that very battler has struck this one or the leader.
   * </pre>
   * @type {RegExp}
   */
  IgnoreTeams: /<ignoreTeams:[ ]?(\[\d+(?:,[ ]?\d+)*])>/i,
  Sight: /<sight:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/i,
  Pursuit: /<pursuit:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/i,
  GuardRange: /<guardRange:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/i,
  MoveSpeed: /<moveSpeed:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/i,
  PrepareTime: /<prepare:[ ]?(\d+)>/i,

  // respawn-related.
  /**
   * The respawn declaration for a defeated battler, as a method and its parameter.
   * The method names how the return moment is measured; the parameter feeds that method.
   * Core ships the "seconds" method; extensions may register additional methods.
   *
   * <pre>
   * Structure:
   *  <respawn:[METHOD, PARAM]>
   *
   * Example:
   *  <respawn:[seconds, 90]>
   *
   * Translation:
   *  This battler returns 90 seconds of playtime after its defeat.
   * </pre>
   * @type {RegExp}
   */
  Respawn: /<respawn:[ ]?(\[[\w-]+,[ ]?[\w-]+])>/i,

  /**
   * The declaration that a defeated battler never returns.
   * The permanence is recorded at death and survives every save thereafter.
   *
   * <pre>
   * Structure:
   *  <noRespawn>
   *
   * Example:
   *  <noRespawn>
   *
   * Translation:
   *  Once defeated, this battler is gone for the rest of the playthrough.
   * </pre>
   * @type {RegExp}
   */
  NoRespawn: /<noRespawn>/i,

  /**
   * The animation to play on a battler's event when it respawns on the map.
   *
   * <pre>
   * Structure:
   *  <respawnAnimation:ANIMATION_ID>
   *
   * Example:
   *  <respawnAnimation:12>
   *
   * Translation:
   *  Animation 12 plays on the event as the battler returns.
   * </pre>
   * @type {RegExp}
   */
  RespawnAnimation: /<respawnAnimation:[ ]?(\d+)>/i,

  // reward-related.
  /**
   * The declaration that a defeated enemy grants no reward points of any kind.
   * Every reward that passes through the shared reward gate is refused: experience and gold here, and
   * whatever an extension pays through that same gate, such as SDP points or AP. Drops are loot rather
   * than points, so they still fall.
   *
   * <pre>
   * Structure:
   *  <noRewardPoints>
   *
   * Example:
   *  <noRewardPoints>
   *
   * Translation:
   *  Defeating this enemy grants no experience, gold, SDP points or AP. Its drops still fall.
   * </pre>
   * @type {RegExp}
   */
  NoRewardPoints: /<noRewardPoints>/i,

  /**
   * The declaration that a defeated enemy grants no experience.
   * Only experience is refused; every other reward the enemy carries is paid as usual.
   *
   * <pre>
   * Structure:
   *  <no:exp>
   *
   * Example:
   *  <no:exp>
   *
   * Translation:
   *  Defeating this enemy grants no experience. Its gold, SDP points, AP and drops are untouched.
   * </pre>
   * @type {RegExp}
   */
  NoExp: /<no:[ ]?exp>/i,

  /**
   * The declaration that a defeated enemy grants no gold.
   * Only gold is refused; every other reward the enemy carries is paid as usual.
   *
   * <pre>
   * Structure:
   *  <no:gold>
   *
   * Example:
   *  <no:gold>
   *
   * Translation:
   *  Defeating this enemy grants no gold. Its experience, SDP points, AP and drops are untouched.
   * </pre>
   * @type {RegExp}
   */
  NoGold: /<no:[ ]?gold>/i,

  // bonus concepts.
  VisionMultiplier: /<visionMultiplier:[ ]?(-?\d+)>/i,
  ProjectileDurationMultiplier: /<projectileDuration:[ ]?(-?\d+)>/i,

  // alert-related.
  AlertDuration: /<alertDuration:[ ]?(\d+)>/i,
  AlertedSightBoost: /<alertedSightBoost:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/i,
  AlertedPursuitBoost: /<alertedPursuitBoost:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/i,

  // ai traits.
  AiTraitCareful: /<aiTrait:[ ]?careful>/i,
  AiTraitExecutor: /<aiTrait:[ ]?executor>/i,
  AiTraitReckless: /<aiTrait:[ ]?reckless>/i,
  AiTraitHealer: /<aiTrait:[ ]?healer>/i,
  AiTraitCleanser: /<aiTrait:[ ]?cleanser>/i,
  AiTraitBuffer: /<aiTrait:[ ]?buffer>/i,
  AiTraitTactical: /<aiTrait:[ ]?tactical>/i,
  AiTraitBerserker: /<aiTrait:[ ]?berserker>/i,

  // legacy coordination traits (backward compat aliases for jabsRole).
  AiTraitFollower: /<aiTrait:[ ]?follower>/i,
  AiTraitLeader: /<aiTrait:[ ]?leader>/i,

  // battler roles — structural position in group coordination.
  AiRoleLeader: /<aiRole:[ ]?leader>/i,
  AiRoleFollower: /<aiRole:[ ]?follower>/i,
  AiRoleGuardian: /<aiRole:[ ]?guardian>/i,
  AiRoleWard: /<aiRole:[ ]?ward>/i,
  AiRoleSolo: /<aiRole:[ ]?solo>/i,
  AiRoleSentinel: /<aiRole:[ ]?sentinel>/i,

  // miscellaneous combat configurables.
  ConfigNoIdle: /<jabsConfig:[ ]?noIdle>/i,
  ConfigCanIdle: /<jabsConfig:[ ]?canIdle>/i,
  ConfigNoHpBar: /<jabsConfig:[ ]?noHpBar>/i,
  ConfigShowHpBar: /<jabsConfig:[ ]?showHpBar>/i,
  ConfigShowStates: /<jabsConfig:[ ]?showStates>/i,
  ConfigHideStates: /<jabsConfig:[ ]?hideStates>/i,
  ConfigInanimate: /<jabsConfig:[ ]?inanimate>/i,
  ConfigNotInanimate: /<jabsConfig:[ ]?notInanimate>/i,
  ConfigInvincible: /<jabsConfig:[ ]?invincible>/i,
  ConfigNotInvincible: /<jabsConfig:[ ]?notInvincible>/i,
  ConfigNoName: /<jabsConfig:[ ]?noName>/i,
  ConfigShowName: /<jabsConfig:[ ]?showName>/i,

  // cast preview (battler-level: all skills from this battler).
  NoCastPreviewsBattler: /<noCastPreviews>/gi,

  // counter-related (on-chance-effect)
  OnOwnDefeat: /<onOwnDefeat:[ ]?(\[\d+,?[ ]?\d+?])>/gi,
  OnTargetDefeat: /<onTargetDefeat:[ ]?(\[\d+,?[ ]?\d+?])>/gi,

  // evasion-related (on-chance-effect)
  OnEvadeApply: /<onEvadeApply:[ ]?(\[\d+,?[ ]?\d+?])>/gi,
  OnEvadeApplySelf: /<onEvadeApplySelf:[ ]?(\[\d+,?[ ]?\d+?])>/gi,
  OnEvadeExecute: /<onEvadeExecute:[ ]?(\[\d+,?[ ]?\d+?])>/gi,

  /**
   * Percent damage bonus per negative state (isNegativeType) currently active on the target.
   * All PerDebuffBuff values from getAllNotes() are summed, then multiplied by the debuff count.
   * Applied before guard reduction in the damage pipeline.
   *
   * <pre>
   * Structure:
   *  <perDebuffBuff:N>
   *
   * Example:
   *  <perDebuffBuff:5>
   *
   * Translation:
   *  +5% damage for every negative state active on the target.
   * </pre>
   * @type {RegExp}
   */
  PerDebuffBuff: /<perDebuffBuff:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Flat percent damage bonus applied when the target has a specific state active.
   * Reads from getAllNotes(). Multiple tags for different state ids each fire independently.
   * Applied before guard reduction in the damage pipeline.
   *
   * <pre>
   * Structure:
   *  <bonusDamageIfState:[STATE_ID, PCT]>
   *
   * Example:
   *  <bonusDamageIfState:[14, 25]>
   *
   * Translation:
   *  +25% damage if the target currently has state 14 active.
   * </pre>
   * @type {RegExp}
   */
  BonusDamageIfState: /<bonusDamageIfState:[ ]?(\[\d+,[ ]?\d+])>/gi,

  /**
   * Flat percent damage bonus applied when the target has a specific state active.
   * Reads from this.item() only — fires only when THIS skill is the action being resolved.
   * Multiple tags for different state ids each fire independently and stack additively.
   * Applied before guard reduction in the damage pipeline.
   *
   * <pre>
   * Structure:
   *  <thisBonusDamageIfState:[STATE_ID, PCT]>
   *
   * Example:
   *  <thisBonusDamageIfState:[14, 100]>
   *
   * Translation:
   *  +100% damage from this skill if the target currently has state 14 active.
   * </pre>
   * @type {RegExp}
   */
  ThisBonusDamageIfState: /<thisBonusDamageIfState:[ ]?(\[\d+,[ ]?\d+])>/gi,

  /**
   * Flat percent damage bonus applied when the CASTER currently has a specific state active.
   * Reads from the caster's getAllNotes() sources (actor, class, equips, states).
   * Multiple tags for different state ids each fire independently and stack additively.
   * Applied before guard reduction in the damage pipeline.
   *
   * <pre>
   * Structure:
   *  <bonusDamageIfSelfState:[STATE_ID, PCT]>
   *
   * Example:
   *  <bonusDamageIfSelfState:[29, 50]>
   *
   * Translation:
   *  +50% damage if the caster currently has state 29 active.
   * </pre>
   * @type {RegExp}
   */
  BonusDamageIfSelfState: /<bonusDamageIfSelfState:[ ]?(\[\d+,[ ]?\d+])>/gi,

  /**
   * Flat percent damage bonus applied when the CASTER currently has a specific state active.
   * Reads from this.item() only — fires only when THIS skill is the action being resolved.
   * Multiple tags for different state ids each fire independently and stack additively.
   * Applied before guard reduction in the damage pipeline.
   *
   * <pre>
   * Structure:
   *  <thisBonusDamageIfSelfState:[STATE_ID, PCT]>
   *
   * Example:
   *  <thisBonusDamageIfSelfState:[29, 50]>
   *
   * Translation:
   *  +50% damage from this skill if the caster currently has state 29 active.
   * </pre>
   * @type {RegExp}
   */
  ThisBonusDamageIfSelfState: /<thisBonusDamageIfSelfState:[ ]?(\[\d+,[ ]?\d+])>/gi,

  /**
   * Unconditional flat percent damage bonus applied to every action the caster performs.
   * Reads from the caster's getAllNotes() sources (actor, class, equips, states) — unlike
   * thisBonusDamage, this is not scoped to one skill; it applies caster-wide. All values found
   * across every note source are summed. Applied before guard reduction in the damage pipeline.
   *
   * <pre>
   * Structure:
   *  <bonusDamage:PCT>
   *
   * Example:
   *  <bonusDamage:15>
   *
   * Translation:
   *  This battler always deals +15% damage with every action, regardless of target state.
   * </pre>
   * @type {RegExp}
   */
  BonusDamage: /<bonusDamage:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Unconditional flat percent damage bonus applied when THIS skill is the action being resolved.
   * Reads from this.item() only — does not read from getAllNotes() and does not affect other skills.
   * Applied before guard reduction in the damage pipeline.
   *
   * <pre>
   * Structure:
   *  <thisBonusDamage:PCT>
   *
   * Example:
   *  <thisBonusDamage:20>
   *
   * Translation:
   *  This skill always deals +20% damage, regardless of target state.
   * </pre>
   * @type {RegExp}
   */
  ThisBonusDamage: /<thisBonusDamage:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Flat percent damage bonus applied when the target has at least one active state
   * carrying the given type classifier (see RPG_State's stateTypes()).
   * Reads from getAllNotes(). Multiple tags for different types each fire independently.
   * Applied before guard reduction in the damage pipeline.
   *
   * <pre>
   * Structure:
   *  <bonusDamageIfStateType:[TYPE, PCT]>
   *
   * Example:
   *  <bonusDamageIfStateType:[poison, 25]>
   *
   * Translation:
   *  +25% damage if the target has any active state classified as "poison".
   * </pre>
   * @type {RegExp}
   */
  BonusDamageIfStateType: /<bonusDamageIfStateType:[ ]?(\[[a-zA-Z][a-zA-Z0-9_-]*,[ ]?-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?])>/gi,

  /**
   * Percent damage bonus per active state carrying the given type classifier
   * (see RPG_State's stateTypes()). Each tag's PCT is multiplied by the count of
   * distinct active states on the target bearing that type, then summed across tags.
   * Reads from getAllNotes(). Applied before guard reduction in the damage pipeline.
   *
   * <pre>
   * Structure:
   *  <bonusDamagePerStateType:[TYPE, PCT]>
   *
   * Example:
   *  <bonusDamagePerStateType:[poison, 10]>
   *
   * Translation:
   *  +10% damage for every active state classified as "poison" on the target.
   * </pre>
   * @type {RegExp}
   */
  BonusDamagePerStateType: /<bonusDamagePerStateType:[ ]?(\[[a-zA-Z][a-zA-Z0-9_-]*,[ ]?-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?])>/gi,

  /**
   * Pierces the target's physical and magical damage rates while it carries at least one active
   * state with the given type classifier (see RPG_Base's types()). A rate below 1.00, resistance and
   * immunity alike, is lifted to an even 1.00, while a rate already at or above 1.00 is a
   * vulnerability and stands. Heals are never pierced. Reads from getAllNotes(), so it works from any
   * note source the battler carries; several tags naming different types pierce on any one of them.
   *
   * <pre>
   * Structure:
   *  <pierceDamageRateIfStateType:TYPE>
   *
   * Example:
   *  <pierceDamageRateIfStateType:cc>
   *
   * Translation:
   *  Against a target with any active state classified as "cc", this battler's physical and magical
   *  hits treat the target's PDR and MDR as no lower than 100%.
   * </pre>
   * @type {RegExp}
   */
  PierceDamageRateIfStateType: /<pierceDamageRateIfStateType:[ ]?([a-zA-Z][a-zA-Z0-9_-]*)>/gi,

  /**
   * Percent damage bonus per stack of one specific state currently active on the target.
   * Unlike BonusDamagePerStateType (which counts distinct states of a type), this reads the
   * stack count of one named state and multiplies accordingly. No stack cap is enforced here-
   * whatever cap the state itself carries is the only ceiling. Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <bonusDamagePerStateStack:[STATE_ID, PCT]>
   *
   * Example:
   *  <bonusDamagePerStateStack:[14, 2]>
   *
   * Translation:
   *  +2% damage per stack of state 14 currently on the target.
   * </pre>
   * @type {RegExp}
   */
  BonusDamagePerStateStack: /<bonusDamagePerStateStack:[ ]?(\[\d+,[ ]?-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?])>/gi,

  /**
   * Percent damage bonus per stack of one specific state currently active on the target.
   * Reads from this.item() only — fires only when this specific skill is the action being
   * resolved, unlike BonusDamagePerStateStack which reads from the caster's getAllNotes().
   * No stack cap is enforced here- whatever cap the state itself carries is the only ceiling.
   *
   * <pre>
   * Structure:
   *  <thisBonusDamagePerStateStack:[STATE_ID, PCT]>
   *
   * Example:
   *  <thisBonusDamagePerStateStack:[14, 2]>
   *
   * Translation:
   *  +2% damage per stack of state 14 currently on the target, from this skill only.
   * </pre>
   * @type {RegExp}
   */
  ThisBonusDamagePerStateStack: /<thisBonusDamagePerStateStack:[ ]?(\[\d+,[ ]?-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?])>/gi,

  /**
   * Flat percent damage bonus per distinct state currently on the target that this battler
   * personally applied. Counts distinct authored states, not stack depth of any one state-
   * distinct from BonusDamagePerStateStack above. Lives on a passive state; always active
   * regardless of which skill is executing. Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <bonusDamageForMyStateCount:PCT>
   *
   * Example:
   *  <bonusDamageForMyStateCount:5>
   *
   * Translation:
   *  +5% damage per distinct state this battler has authored on the target.
   * </pre>
   * @type {RegExp}
   */
  BonusDamageForMyStateCount: /<bonusDamageForMyStateCount:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Skill-scoped counterpart to BonusDamageForMyStateCount- applies only when this specific
   * skill is the action being resolved. Reads from this.item() only.
   *
   * <pre>
   * Structure:
   *  <thisBonusDamageForMyStateCount:PCT>
   *
   * Example:
   *  <thisBonusDamageForMyStateCount:5>
   *
   * Translation:
   *  +5% damage per distinct state this battler has authored on the target, when this skill lands.
   * </pre>
   * @type {RegExp}
   */
  ThisBonusDamageForMyStateCount: /<thisBonusDamageForMyStateCount:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Percent damage vulnerability per stack of any state this battler has personally authored on
   * the target, collected by whichever attacker is currently dealing damage- not just this
   * battler. Lives on the author's passive/kit notes, but is read via each tracked state's
   * source rather than via this.subject(), so the bonus applies to damage from anyone once the
   * author's stacks are present. Unlike BonusDamageForMyStateCount (distinct state count), this
   * scales by total stack count across every state the author has applied.
   *
   * <pre>
   * Structure:
   *  <vulnerabilityPerAuthoredStateStack:PCT>
   *
   * Example:
   *  <vulnerabilityPerAuthoredStateStack:10>
   *
   * Translation:
   *  +10% damage from anyone, per stack of any state this battler has applied to the target.
   * </pre>
   * @type {RegExp}
   */
  VulnerabilityPerAuthoredStateStack: /<vulnerabilityPerAuthoredStateStack:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Execute-style percent damage bonus that scales with how far under a hp threshold the target
   * currently is. Reads from getAllNotes() (actor, class, equips, states). The gate opens once
   * target hp% <= THRESHOLD_PCT, then the bonus scales by PCT_PER_POINT for every percentage
   * point the target is under that threshold- not a flat one-time bonus.
   * Applied before guard reduction in the damage pipeline.
   *
   * <pre>
   * Structure:
   *  <bonusDamageIfTargetHpBelow:[THRESHOLD_PCT, PCT_PER_POINT]>
   *
   * Example:
   *  <bonusDamageIfTargetHpBelow:[50, 2]>
   *
   * Translation:
   *  Once the target is at or under 50% hp, gain +2% damage for every percentage point they are
   *  under 50%- +40% at 30% hp, +80% at 10% hp.
   * </pre>
   * @type {RegExp}
   */
  BonusDamageIfTargetHpBelow: /<bonusDamageIfTargetHpBelow:[ ]?(\[-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?,[ ]?-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?])>/gi,

  /**
   * Skill-scoped counterpart to BonusDamageIfTargetHpBelow- applies only when this specific
   * skill is the action being resolved. Reads from this.item() only.
   *
   * <pre>
   * Structure:
   *  <thisBonusDamageIfTargetHpBelow:[THRESHOLD_PCT, PCT_PER_POINT]>
   *
   * Example:
   *  <thisBonusDamageIfTargetHpBelow:[50, 2]>
   *
   * Translation:
   *  When this skill lands on a target at or under 50% hp, gain +2% damage from this skill for
   *  every percentage point they are under 50%.
   * </pre>
   * @type {RegExp}
   */
  ThisBonusDamageIfTargetHpBelow: /<thisBonusDamageIfTargetHpBelow:[ ]?(\[-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?,[ ]?-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?])>/gi,

  /**
   * Flat tile addition applied to radius, proximity, and thickness before the rate multiplier.
   * Signed decimal; negative values shrink reach. Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <rangeBuff:N>
   *
   * Example:
   *  <rangeBuff:2>
   *
   * Translation:
   *  Adds 2 tiles flat to every outgoing action's radius, proximity, and thickness.
   * </pre>
   * @type {RegExp}
   */
  RangeBuff: /<rangeBuff:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Multiplicative rate applied to radius, proximity, and thickness after the buff step.
   * Base-1.0 delta model: each tag contributes (N - 1.0) to the accumulator.
   * Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <rangeRate:N>
   *
   * Example:
   *  <rangeRate:1.5>
   *
   * Translation:
   *  All outgoing actions have 1.5x radius, proximity, and thickness.
   *  A second <rangeRate:1.5> stacks to 2.0x (each contributes +0.5 to the accumulator).
   * </pre>
   * @type {RegExp}
   */
  RangeRate: /<rangeRate:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,

  /**
   * Flat tile addition applied only to radius (AoE splash zone), after rangeBuff but before rate.
   * Negative values shrink the splash zone.
   * Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <radiusBuff:N>
   *
   * Example:
   *  <radiusBuff:2>
   *
   * Translation:
   *  Adds 2 tiles flat to every outgoing action's radius only (not proximity or thickness).
   * </pre>
   * @type {RegExp}
   */
  RadiusBuff: /<radiusBuff:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Multiplicative rate applied only to radius (AoE splash zone), after all buffs.
   * Base-1.0 delta model: each tag contributes (N - 1.0) to the accumulator.
   * Stacks with rangeRate.
   * Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <radiusRate:N>
   *
   * Example:
   *  <radiusRate:1.5>
   *
   * Translation:
   *  All outgoing actions have 1.5x radius only (not proximity or thickness).
   * </pre>
   * @type {RegExp}
   */
  RadiusRate: /<radiusRate:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,

  /**
   * Flat tile addition applied only to proximity (targeting reach), after rangeBuff but before rate.
   * Negative values shorten targeting reach.
   * Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <proximityBuff:N>
   *
   * Example:
   *  <proximityBuff:2>
   *
   * Translation:
   *  Adds 2 tiles flat to every outgoing action's proximity only (not radius or thickness).
   * </pre>
   * @type {RegExp}
   */
  ProximityBuff: /<proximityBuff:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Multiplicative rate applied only to proximity (targeting reach), after all buffs.
   * Base-1.0 delta model: each tag contributes (N - 1.0) to the accumulator.
   * Stacks with rangeRate.
   * Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <proximityRate:N>
   *
   * Example:
   *  <proximityRate:1.5>
   *
   * Translation:
   *  All outgoing actions have 1.5x proximity only (not radius or thickness).
   * </pre>
   * @type {RegExp}
   */
  ProximityRate: /<proximityRate:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,

  /**
   * Flat tile addition applied only to thickness (LINE/WALL hitbox width), after rangeBuff but before rate.
   * Negative values narrow the hitbox.
   * Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <thicknessBuff:N>
   *
   * Example:
   *  <thicknessBuff:1>
   *
   * Translation:
   *  Adds 1 tile flat to every outgoing action's thickness only (not radius or proximity).
   * </pre>
   * @type {RegExp}
   */
  ThicknessBuff: /<thicknessBuff:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Multiplicative rate applied only to thickness (LINE/WALL hitbox width), after all buffs.
   * Base-1.0 delta model: each tag contributes (N - 1.0) to the accumulator.
   * Stacks with rangeRate.
   * Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <thicknessRate:N>
   *
   * Example:
   *  <thicknessRate:1.5>
   *
   * Translation:
   *  All outgoing actions have 1.5x thickness only (not radius or proximity).
   * </pre>
   * @type {RegExp}
   */
  ThicknessRate: /<thicknessRate:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,

  /**
   * Self-scoped counterpart to rangeBuff: flat tile addition to radius, proximity, and thickness,
   * read only from this skill's own note (this.getBaseSkill()), not the caster's getAllNotes().
   * Stacks additively with rangeBuff.
   *
   * <pre>
   * Structure:
   *  <thisRangeBuff:N>
   *
   * Example:
   *  <thisRangeBuff:2>
   *
   * Translation:
   *  This skill alone gets +2 tiles flat to radius, proximity, and thickness.
   * </pre>
   * @type {RegExp}
   */
  ThisRangeBuff: /<thisRangeBuff:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Self-scoped counterpart to rangeRate: multiplicative rate applied to radius, proximity, and
   * thickness, read only from this skill's own note. Base-1.0 delta model, same as rangeRate.
   * Stacks additively with rangeRate.
   *
   * <pre>
   * Structure:
   *  <thisRangeRate:N>
   *
   * Example:
   *  <thisRangeRate:1.5>
   *
   * Translation:
   *  This skill alone has 1.5x radius, proximity, and thickness.
   * </pre>
   * @type {RegExp}
   */
  ThisRangeRate: /<thisRangeRate:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,

  /**
   * Self-scoped counterpart to radiusBuff, read only from this skill's own note.
   * Stacks additively with radiusBuff (and thisRangeBuff).
   *
   * <pre>
   * Structure:
   *  <thisRadiusBuff:N>
   *
   * Example:
   *  <thisRadiusBuff:2>
   *
   * Translation:
   *  This skill alone gets +2 tiles flat to radius only (not proximity or thickness).
   * </pre>
   * @type {RegExp}
   */
  ThisRadiusBuff: /<thisRadiusBuff:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Self-scoped counterpart to radiusRate, read only from this skill's own note.
   * Stacks additively with radiusRate (and thisRangeRate).
   *
   * <pre>
   * Structure:
   *  <thisRadiusRate:N>
   *
   * Example:
   *  <thisRadiusRate:1.5>
   *
   * Translation:
   *  This skill alone has 1.5x radius only (not proximity or thickness).
   * </pre>
   * @type {RegExp}
   */
  ThisRadiusRate: /<thisRadiusRate:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,

  /**
   * Self-scoped counterpart to proximityBuff, read only from this skill's own note.
   * Stacks additively with proximityBuff (and thisRangeBuff).
   *
   * <pre>
   * Structure:
   *  <thisProximityBuff:N>
   *
   * Example:
   *  <thisProximityBuff:2>
   *
   * Translation:
   *  This skill alone gets +2 tiles flat to proximity only (not radius or thickness).
   * </pre>
   * @type {RegExp}
   */
  ThisProximityBuff: /<thisProximityBuff:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Self-scoped counterpart to proximityRate, read only from this skill's own note.
   * Stacks additively with proximityRate (and thisRangeRate).
   *
   * <pre>
   * Structure:
   *  <thisProximityRate:N>
   *
   * Example:
   *  <thisProximityRate:1.5>
   *
   * Translation:
   *  This skill alone has 1.5x proximity only (not radius or thickness).
   * </pre>
   * @type {RegExp}
   */
  ThisProximityRate: /<thisProximityRate:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,

  /**
   * Self-scoped counterpart to thicknessBuff, read only from this skill's own note.
   * Stacks additively with thicknessBuff (and thisRangeBuff).
   *
   * <pre>
   * Structure:
   *  <thisThicknessBuff:N>
   *
   * Example:
   *  <thisThicknessBuff:1>
   *
   * Translation:
   *  This skill alone gets +1 tile flat to thickness only (not radius or proximity).
   * </pre>
   * @type {RegExp}
   */
  ThisThicknessBuff: /<thisThicknessBuff:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Self-scoped counterpart to thicknessRate, read only from this skill's own note.
   * Stacks additively with thicknessRate (and thisRangeRate).
   *
   * <pre>
   * Structure:
   *  <thisThicknessRate:N>
   *
   * Example:
   *  <thisThicknessRate:1.5>
   *
   * Translation:
   *  This skill alone has 1.5x thickness only (not radius or proximity).
   * </pre>
   * @type {RegExp}
   */
  ThisThicknessRate: /<thisThicknessRate:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,

  /**
   * Flat tile addition to the bearer's loot magnet radius, before the rate multiplier.
   * Signed decimal; negative values shrink the radius. Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <lootMagnetBuff:N>
   *
   * Example:
   *  <lootMagnetBuff:8>
   *
   * Translation:
   *  Adds 8 tiles flat to how far away this battler draws loot toward themselves.
   * </pre>
   * @type {RegExp}
   */
  LootMagnetBuff: /<lootMagnetBuff:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Multiplicative rate applied to the bearer's loot magnet radius, after the buff step.
   * Base-1.0 delta model: each tag contributes (N - 1.0) to the accumulator.
   * Reads from getAllNotes().
   *
   * <pre>
   * Structure:
   *  <lootMagnetRate:N>
   *
   * Example:
   *  <lootMagnetRate:1.5>
   *
   * Translation:
   *  This battler's loot magnet radius is 1.5x.
   *  A second <lootMagnetRate:1.5> stacks to 2.0x (each contributes +0.5 to the accumulator).
   * </pre>
   * @type {RegExp}
   */
  LootMagnetRate: /<lootMagnetRate:[ ]?((0|([1-9][0-9]*))(\.[0-9]+)?)>/gi,

  /**
   * Passive/state/equip skill history damage bonus.
   * Reads from getAllNotes(); applies to every attack by the bearer.
   * TYPE_ID = 0 is the sentinel for "any skill type".
   *
   * <pre>
   * Structure:
   *  <skillHistoryBonus:[TYPE_ID, WINDOW, PCT, COUNT_MODE]>
   *
   * Example:
   *  <skillHistoryBonus:[0, 10, 5, unique]>
   *
   * Translation:
   *  +5% damage per unique skill used in the last 10 seconds (any type).
   *  COUNT_MODE values: all | unique | streak | distinct_types
   * </pre>
   * @type {RegExp}
   */
  SkillHistoryBonus: /<skillHistoryBonus:[ ]?(\[\d+,[ ]?\d+,[ ]?\d+,[ ]?[a-z_]+])>/gi,

  /**
   * Per-skill history damage bonus; only fires when this specific skill is the action.
   * Reads from this.item(). History scope is limited to this skill's own id.
   *
   * <pre>
   * Structure:
   *  <thisSkillHistoryBonus:[WINDOW, PCT, COUNT_MODE]>
   *
   * Example:
   *  <thisSkillHistoryBonus:[3, 8, streak]>
   *
   * Translation:
   *  +8% damage per consecutive cast of this skill in the last 3 seconds.
   *  COUNT_MODE values: all | unique | streak | distinct_types
   * </pre>
   * @type {RegExp}
   */
  ThisSkillHistoryBonus: /<thisSkillHistoryBonus:[ ]?(\[\d+,[ ]?\d+,[ ]?[a-z_]+])>/gi,

  /**
   * Percent direct damage bonus per second of resolved cast time on the action.
   * Reads from getAllNotes() on the caster. Stacks additively with thisCastTimeDamageBonus.
   *
   * <pre>
   * Structure:
   *  <castTimeDamageBonus:N>
   *
   * Example:
   *  <castTimeDamageBonus:12>
   *
   * Translation:
   *  +12% direct damage per second spent casting (e.g. 3s cast → +36%).
   * </pre>
   * @type {RegExp}
   */
  CastTimeDamageBonus: /<castTimeDamageBonus:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,

  /**
   * Per-skill cast-time direct damage bonus; only fires when this specific skill resolves.
   * Reads from this.item() note. Stacks additively with castTimeDamageBonus sources.
   *
   * <pre>
   * Structure:
   *  <thisCastTimeDamageBonus:N>
   *
   * Example:
   *  <thisCastTimeDamageBonus:20>
   *
   * Translation:
   *  +20% direct damage per second of this skill's resolved cast time.
   * </pre>
   * @type {RegExp}
   */
  ThisCastTimeDamageBonus: /<thisCastTimeDamageBonus:[ ]?(-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)>/gi,
  //endregion ON BATTLERS

  //region ON STATES (EXPIRY CHAIN)
  // when a state expires naturally, apply another state at a given percent chance.
  ApplyStateOnExpire: /<applyStateOnExpire:[ ]?(\[\d+,[ ]?\d+])>/gi,
  //endregion ON STATES (EXPIRY CHAIN)

  //region ON STATES (SPREAD)
  Spread: /<spread:[ ]?(\[\d+,[ ]?\d+])>/gi,
  Viral: /<viral>/gi,
  SpreadTick: /<spreadTick:(\d+)>/gi,
  SpreadPerTick: /<spreadPerTick:(\d+)>/gi,
  SpreadPreferUnafflicted: /<spreadPreferUnafflicted>/gi,
  SpreadSkipAfflicted: /<spreadSkipAfflicted>/gi,
  //endregion ON STATES (SPREAD)

  //region ON BATTLERS OR STATES
  Retaliate: /<retaliate:[ ]?(\[\d+,?[ ]?\d+?(?:,?[ ]?\w+)?])>/gi,
  //endregion ON BATTLERS OR STATES

  //region ON ACTORS/CLASSES
  ConfigNoSwitch: /<noSwitch>/i,
  ConfigAutoAssignSkills: /<autoAssignSkills>/gi,
  ConfigAutoUpgradeSkills: /<autoUpgradeSkills>/gi,
  BlacklistAutoAssignSkillType: /<noAutoAssignType:[ ]?(\[[\d, ]+])>/gi,
  //endregion ON ACTORS/CLASSES
};

/**
 * A collection of all aliased methods for this plugin.
 */
J.ABS.Aliased = {
  DataManager: new Map(),

  Game_Actor: new Map(),
  Game_Action: new Map(),
  Game_ActionResult: new Map(),
  Game_Battler: new Map(),
  Game_Character: new Map(),
  Game_CharacterBase: new Map(),
  Game_Enemy: new Map(),
  Game_Event: new Map(),
  Game_Interpreter: new Map(),
  JABS_Battler: new Map(),
  Game_Map: new Map(),
  Game_Party: new Map(),
  Game_Player: new Map(),
  Game_System: new Map(),
  Game_Unit: new Map(),

  RPG_Actor: new Map(),
  RPG_Enemy: new Map(),
  RPG_Skill: new Map(),

  Scene_Boot: new Map(),
  Scene_Files: new Map(),
  Scene_Load: new Map(),
  Scene_Map: new Map(),

  Sprite_Animation: new Map(),
  Sprite_AnimationMV: new Map(),
  Spriteset_Map: new Map(),
  Sprite_Character: new Map(),
  Sprite_Gauge: new Map(),
};
//endregion Metadata