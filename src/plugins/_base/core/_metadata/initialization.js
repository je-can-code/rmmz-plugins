/**
 * The core where all of my extensions live: in the `J` object.
 */
globalThis.J ||= {};

/**
 * The plugin umbrella that governs all things related to this plugin.
 */
J.BASE = {};

/**
 * The plugin umbrella that governs all extensions of J-Base.
 */
J.BASE.EXT = {};

/**
 * The `metadata` associated with this plugin, such as version.
 */
J.BASE.Metadata = {};
J.BASE.Metadata.Name = __PLUGIN_NAME__;
J.BASE.Metadata.Version = __PLUGIN_VERSION__;

/**
 * The actual `plugin parameters` extracted from RMMZ.
 */
J.BASE.PluginParameters = PluginManager.parameters(J.BASE.Metadata.Name);
J.BASE.Metadata.BaseTpMaxActors = Number(J.BASE.PluginParameters['actorBaseTp']);
J.BASE.Metadata.BaseTpMaxEnemies = Number(J.BASE.PluginParameters['enemyBaseTp']);

/**
 * How many generations of a save slot are kept on disk before the oldest are pruned.
 *
 * Every save writes a whole new generation and then points the slot at it, so the previous ones are
 * still loadable. Keeping three means the failure mode of a bad save is "you lost the last save"
 * rather than "you lost the file", which is the entire promise of the save system.
 *
 * The coalesce is the same pattern the note-parsing helpers use: a parameter the editor has not
 * written into `plugins.js` yet reads as `undefined`, and this one has to hold a usable number from
 * the first boot after the plugin is updated rather than after someone opens the plugin manager.
 */
J.BASE.Metadata.retainedSaveGenerations = Number(J.BASE.PluginParameters['retainedSaveGenerations'] ?? 3);

/**
 * The common event executed once at the start of a new game, or 0 to execute nothing.
 *
 * Bootstrapping a new game from a map event means every map that can be started on needs its own copy
 * of that event, and a new test map silently starts without it- the failure mode is a playtest that
 * looks fine until something much later depends on setup that never ran. Reserving the event from
 * {@link DataManager.setupNewGame} instead makes it a property of starting a game rather than of
 * standing on a particular tile, so it runs exactly once no matter where the player begins.
 *
 * Coalesces the same way {@link J.BASE.Metadata.retainedSaveGenerations} does, so a plugins.js that
 * predates this parameter reads as "no startup event" instead of `NaN`.
 */
J.BASE.Metadata.newGameCommonEventId = Number(J.BASE.PluginParameters['newGameCommonEventId'] ?? 0);

// TODO: plugin parameterize this and make it "show/minimal/hide".
J.BASE.Metadata.ShowExternalFileLoadInfo = false;

/**
 * The various traits captured here by id with a more meaningful descriptor.
 */
J.BASE.Traits = {
  /**
   * Defines a modification to one of the base parameters.
   * `.dataId` represents the parameter id, while `.value` represents the % modifier.
   */
  B_PARAMETER: 21,

  /**
   * Defines a modification to one of the ex parameters.
   * `.dataId` represents the parameter id, while `.value` represents the % modifier.
   */
  X_PARAMETER: 22,

  /**
   * Defines a modification to one of the sp parameters.
   * `.dataId` represents the parameter id, while `.value` represents the % modifier.
   */
  S_PARAMETER: 23,

  /**
   * Defines the element associated with a skill/equipment/enemy.
   * `.dataId` represents the id of the element.
   */
  ATTACK_ELEMENT: 31,

  /**
   * Defines the speed of deciding what action to take.
   * Caps at 1000 in the editor.
   */
  ATTACK_SPEED: 33,

  /**
   * Defines the number of times an action will repeat.
   * Caps at +/- 9 in the editor.
   *
   * In the context of JABS, this adds onto the number of bonus hits an
   * actor will have globally.
   */
  ATTACK_REPEATS: 34,

  /**
   * Defines the basic attack skill id.
   * For weapons and enemies, this represents the skill used for attacking.
   * For armor, this does nothing directly- but when used in the context of
   * JAFTING's refinement, it can redefine the skill used when a weapon attacks.
   */
  ATTACK_SKILLID: 35,

  /**
   * Defines the addition/learning of a new skill category/type by means of trait.
   * The `dataId` for this trait represents the skill type id being learned.
   */
  ADD_SKILLTYPE: 41,

  /**
   * Defines the removal/forgetting of a previous skill category/type by means of trait.
   * The `dataId` for this trait represents the skill type id being forgotten.
   */
  SEAL_SKILLTYPE: 42,

  /**
   * Defines the addition/learning of a new skill by means of trait.
   * The `dataId` for this trait represents the skill id being learned.
   */
  ADD_SKILL: 43,

  /**
   * Defines the removal/forgetting of a previous skill by means of trait.
   * The `dataId` for this trait represents the skill id being forgotten.
   */
  SEAL_SKILL: 44,

  /**
   * The `DIVIDER` trait, specifically for JAFTING's refinement functionality.
   */
  NO_DISAPPEAR: 63,
};

/**
 * String keys representing the three core battler resources.
 * Passed as the first argument to {@link Game_Battler#onHeal} so listeners
 * can branch without comparing magic strings themselves.
 */
J.BASE.Resource = {
  /**
   * Hit points — the primary health resource.
   */
  HP: 'hp',

  /**
   * Magic points — the mana / skill cost resource.
   */
  MP: 'mp',

  /**
   * Tech points — the limit / combo resource.
   */
  TP: 'tp',
};

/**
 * All regular expressions used by this plugin.
 */
J.BASE.RegExp = {};

/**
 * The basic structure for the maximum count of a number of items holdable is.
 */
J.BASE.RegExp.MaxItems = /<max:(\d+)>/gi;

/**
 * Outgoing heal potency multiplier — the sender-side counterpart to REC (`<har:25>` = +25%).
 */
J.BASE.RegExp.HealAmplification = /<har:(-?\d+)>/gi;

/**
 * The definition of what a parsable comment in an event looks like.
 * This enforces a structure that enables the following tags to be valid:
 *  <pre>
 *    <someBooleanKey>
 *    <someKeyWithNumberValue:123>
 *    <someKeyWithArrayAndSingleNumberValue:[123]>
 *    <someKeyWithArrayAndManyNumberValues:[123,456]>
 *    <someKeyWithStringValue:someValue>
 *    <someKeyWithRangeValue:startRange-endRange>
 *    <someKeyWithHexColorValue:#ffa0a0>
 *    <someKeyWithMessageTextCodes:she said \~this\~ and \=that\=>
 *    <someKeyWithProseValue:Anything I can get you? Half price (today only); ask me.>
 *  </pre>
 *
 * A comment failing this is dropped before any plugin is offered it, silently and with no
 * diagnostic - so the character class is worth widening deliberately rather than discovering. The
 * `~`, `%` and `=` entries are J-Message's effect codes: a tag carrying message text needs to be
 * able to say `\~` without the whole tag vanishing, which is what this cost before they were added.
 * The sentence punctuation - `?`, `(`, `)` and `;` - is here for the same reason: a tag whose value
 * is prose a character says out loud is ordinary now, and a shopkeeper asking a question is the
 * single most likely line anybody writes.
 */
J.BASE.RegExp.ParsableComment = /^<[[\]\w :"',.!?+\-*/\\#~%=();]+>$/i;

/**
 * The basic structure for retrieving summable max tech values.
 */
J.BASE.RegExp.MaxTp = /<maxTp: ?(-?\d+)>/i;

//region this-parameter bases
/**
 * A flat amount of one parameter that **this row itself carries**, rather than one it grants its bearer.
 *
 * <pre>
 * Structure:
 *  <this{PARAM}:AMOUNT>
 *
 * Example:
 *  <thisAtk:15>
 *
 * Translation:
 *  This row contributes 15 points of ATK of its own.
 * </pre>
 *
 * **Why these exist.** RMMZ gives equipment a `params` array for the eight base parameters and nothing at
 * all for the twenty ex- and sp-parameters, which can only ever arrive as traits. A trait has no amount
 * of its own to speak of - it multiplies whatever the *battler* already has - so there is no way in the
 * editor to say "this shield is worth 25 points of parry". These tags are that missing field, in the same
 * manner {@link J.BASE.RegExp.MaxTp} is the missing field for a resource RMMZ never modelled.
 *
 * That matters because it is what lets a percentage scale the *item* instead of its wearer. A `+25% ATK`
 * on a sword can multiply the sword's own contribution once the sword has one, which keeps a legendary
 * blade permanently worth more than a plussed-up Iron Sword - and stops a defensive stat being piled onto
 * anything that will hold it.
 *
 * All twenty-eight are declared, including the eight the editor already covers via `params`. A refinement
 * merge can produce any of them, so a `<thisAtk:>` arriving on a merged output needs somewhere to land
 * rather than a special case. Where a row declares both, the two sum.
 *
 * **Amounts are in display units** - the same numbers the editor and the UI show, not the internal rates.
 * `<thisGrd:25>` is twenty-five points of parry, matching the convention `<sar:25>` already uses.
 */

//region base parameters
/**
 * Flat max hit points this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisMhp = /<thisMhp: ?(-?\d+)>/i;

/**
 * Flat max magi this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisMmp = /<thisMmp: ?(-?\d+)>/i;

/**
 * Flat max tech this row carries.
 *
 * Belongs beside max life and max magi - {@link ParameterKeys} files it as a long parameter alongside them
 * and `PassiveRuleThreshold` treats all three as max resources - and it is only absent from the eight
 * because RMMZ fixed tech at a flat hundred for every battler rather than modelling it.
 *
 * Distinct from {@link J.BASE.RegExp.MaxTp}, which grants its **bearer** extra max tech wherever it is
 * declared. This one is an amount the row itself is worth, so a percentage can scale it. A row may carry
 * both, and they mean different things.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisMtp = /<thisMtp: ?(-?\d+)>/i;

/**
 * Flat attack this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisAtk = /<thisAtk: ?(-?\d+)>/i;

/**
 * Flat defense this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisDef = /<thisDef: ?(-?\d+)>/i;

/**
 * Flat magic attack this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisMat = /<thisMat: ?(-?\d+)>/i;

/**
 * Flat magic defense this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisMdf = /<thisMdf: ?(-?\d+)>/i;

/**
 * Flat agility this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisAgi = /<thisAgi: ?(-?\d+)>/i;

/**
 * Flat luck this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisLuk = /<thisLuk: ?(-?\d+)>/i;
//endregion base parameters

//region ex-parameters
/**
 * Flat accuracy this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisHit = /<thisHit: ?(-?\d+)>/i;

/**
 * Flat evasion this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisEva = /<thisEva: ?(-?\d+)>/i;

/**
 * Flat critical hit chance this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisCri = /<thisCri: ?(-?\d+)>/i;

/**
 * Flat critical evasion this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisCev = /<thisCev: ?(-?\d+)>/i;

/**
 * Flat magic evasion this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisMev = /<thisMev: ?(-?\d+)>/i;

/**
 * Flat magic reflection this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisMrf = /<thisMrf: ?(-?\d+)>/i;

/**
 * Flat counter attack chance this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisCnt = /<thisCnt: ?(-?\d+)>/i;

/**
 * Flat hp regeneration this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisHrg = /<thisHrg: ?(-?\d+)>/i;

/**
 * Flat magi regeneration this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisMrg = /<thisMrg: ?(-?\d+)>/i;

/**
 * Flat tech regeneration this row carries.
 *
 * Mind the neighbour: this is regeneration, while {@link J.BASE.RegExp.ThisTgr} one region below is
 * target rate. The two abbreviations are a transposition apart and mean unrelated things.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisTrg = /<thisTrg: ?(-?\d+)>/i;
//endregion ex-parameters

//region sp-parameters
/**
 * Flat target rate this row carries - how much aggro it draws.
 *
 * Mind the neighbour: this is target rate, while {@link J.BASE.RegExp.ThisTrg} one region above is tech
 * regeneration.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisTgr = /<thisTgr: ?(-?\d+)>/i;

/**
 * Flat guard rate this row carries - parry.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisGrd = /<thisGrd: ?(-?\d+)>/i;

/**
 * Flat recovery rate this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisRec = /<thisRec: ?(-?\d+)>/i;

/**
 * Flat pharmacology this row carries - potency of consumed items.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisPha = /<thisPha: ?(-?\d+)>/i;

/**
 * Flat magi cost reduction this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisMcr = /<thisMcr: ?(-?\d+)>/i;

/**
 * Flat tech charge rate this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisTcr = /<thisTcr: ?(-?\d+)>/i;

/**
 * Flat physical damage rate this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisPdr = /<thisPdr: ?(-?\d+)>/i;

/**
 * Flat magical damage rate this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisMdr = /<thisMdr: ?(-?\d+)>/i;

/**
 * Flat floor damage rate this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisFdr = /<thisFdr: ?(-?\d+)>/i;

/**
 * Flat experience rate this row carries.
 * @type {RegExp}
 */
J.BASE.RegExp.ThisExr = /<thisExr: ?(-?\d+)>/i;
//endregion sp-parameters
//endregion this-parameter bases

/**
 * One or more type classifiers assigned to a state.
 * Multiple tags on the same state are all collected.
 *
 * <pre>
 * Structure:
 *  <type:CLASSIFIER>
 *
 * Example:
 *  <type:poison>
 *
 * Translation:
 *  This state belongs to the "poison" classifier category.
 * </pre>
 * @type {RegExp}
 */
J.BASE.RegExp.ClassifierType = /<type:[ ]?([a-zA-Z][a-zA-Z0-9_-]*)>/gi;

/**
 * A collection of all aliased methods for this plugin.
 */
J.BASE.Aliased = {
  AudioManager: new Map(),
  Bitmap: new Map(),
  ConfigManager: new Map(),
  DataManager: new Map(),
  JsonEx: new Map(),
  Game_Action: new Map(),
  Game_BattlerBase: new Map(),
  Game_Character: {},
  Game_Actor: new Map(),
  Game_Battler: new Map(),
  Game_Enemy: new Map(),
  Game_ActionResult: new Map(),
  Game_Item: new Map(),
  Game_Map: new Map(),
  Game_Party: new Map(),
  Game_Temp: new Map(),
  Game_Timer: new Map(),
  Game_System: new Map(),
  Graphics: new Map(),
  Input: new Map(),
  Scene_Base: new Map(),
  Scene_Boot: new Map(),
  Scene_Map: new Map(),
  Scene_MenuBase: new Map(),
  SoundManager: new Map(),
  Sprite_Animation: new Map(),
  Sprite_Character: new Map(),
  Sprite_Damage: new Map(),
  Spriteset_Map: new Map(),
  Window_Base: new Map(),
  Window_Command: new Map(),
  Window_ScrollText: new Map(),
  Window_Selectable: new Map(),
};

//region Helpers
import RPG_BaseItem from './../database/base/RPG_BaseItem.js';
/**
 * The helper functions used commonly throughout my plugins.
 */
J.BASE.Helpers = {};

/**
 * Quick and dirty semver without having access to the full nodejs ecosystem.
 * Checks to ensure the version meets the required version- same as `semver.satisfies()`.
 * Double tilda is shorthand for `parseInt()`.
 * @param {string} currentVersion String representation of the version being checked.
 * @param {string} minimumVersion String representation of the minimum required version.
 * @returns {boolean}
 */
J.BASE.Helpers.satisfies = function(currentVersion, minimumVersion)
{
  const currentVersionParts = currentVersion.split('.');
  const minimumVersionParts = minimumVersion.split('.');
  for (const i in currentVersionParts)
  {
    const a = ~~currentVersionParts[i];
    const b = ~~minimumVersionParts[i];
    if (a > b) return true;
    if (a < b) return false;
  }

  return true; // must be the same
};

/**
 * Parses a base-10 integer from plugin parameter values, using a fallback when missing or invalid.
 *
 * @param {string|number|undefined|null} value Raw plugin parameter value.
 * @param {number} fallback Used when the value is empty or not a finite integer.
 * @returns {number}
 */
J.BASE.Helpers.parsePluginInt = function(value, fallback)
{
  const parsed = Number.parseInt(String(value), 10);

  if (Number.isFinite(parsed))
  {
    return parsed;
  }

  return fallback;
};

/**
 * Generates a `uuid`- a universally unique identifier- for this battler.
 * @returns {string} The `uuid`.
 */
J.BASE.Helpers.generateUuid = function()
{
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'
    .replace(/[xy]/g, c =>
    {
      const r = Math.random() * 16 | 0, v = c === 'x'
        ? r
        : (r & 0x3 | 0x8);
      return v.toString(16);
    });
};

/**
 * Generates a vastly shorter version of the `uuid`.
 * @returns {string} The `uuid`.
 */
J.BASE.Helpers.shortUuid = function()
{
  // NOTE: unlike generateUuid this template carries no `y` placeholder. `y` marks the RFC-4122
  // variant position, which only means something in a full-length uuid- a short id has no variant
  // to encode. matching on it here, and carrying the variant-bit arithmetic that goes with it, was
  // inherited from copying the full generator and could never fire.
  return 'xxx-xxx'
    .replace(/x/g, () =>
    {
      // a single random nibble, rendered as one hexadecimal digit.
      const nibble = Math.random() * 16 | 0;

      return nibble.toString(16);
    });
};

/**
 * Updates the value of a numeric variable by a given amount.
 *
 * NOTE: This assumes the variable contains only a number.
 * @param {number} variableId The id of the variable to modify.
 * @param {number} amount The amount to modify the variable by.
 */
J.BASE.Helpers.modVariable = function(variableId, amount)
{
  const oldValue = $gameVariables.value(variableId);
  const newValue = oldValue + amount;
  $gameVariables.setValue(variableId, newValue);
};

/**
 * Provides a random integer within the range.
 * @param {number} min The lower bound for random numbers (inclusive).
 * @param {number} max The upper bound for random numbers (exclusive).
 */
J.BASE.Helpers.getRandomNumber = function(min, max)
{
  return Math.floor(min + Math.random() * (max + 1 - min))
};

/**
 * Translates the id and type into a proper `RPG::Item`.
 * @param {number} id The id of the item in the database.
 * @param {string} type An abbreviation for the type of item this is.
 * @returns {RPG_BaseItem} The `RPG::Item` of the correct id and type.
 */
J.BASE.Helpers.translateItem = function(id, type)
{
  switch (type)
  {
    case "i":
      return $dataItems[id];
    case "w":
      return $dataWeapons[id];
    case "a":
      return $dataArmors[id];
  }
};

/**
 * Extracts the key portion from a tag.
 * Captures everything between the `<` and `:`.
 *
 * If the optional `asBoolean` is provided as true, then it will instead
 * capture everything between the `<` and `>`.
 *
 * This assumes it is one of the following formats:<br/>
 *  `<someKey:someValue>`<br/>
 *  `<someBooleanKey>`
 * @param {RegExp} structure The structure of the regular expression.
 * @param {boolean} asBoolean True if we want everything between `<` and `>`, false if only `<` and `:`.
 * @returns {string}
 */
J.BASE.Helpers.getKeyFromRegexp = function(structure, asBoolean = false)
{
  const stringifiedStructure = structure.toString();
  const openChar = '<';
  const closeChar = asBoolean
    ? '>'
    : ':';
  return stringifiedStructure
    .substring(stringifiedStructure.indexOf(openChar) + 1, stringifiedStructure.indexOf(closeChar));
};

/**
 * Extends the global javascript {@link String} object.
 * Adds a new property: {@link String.empty}, which is just an empty string.
 *
 * This is used to more clearly show developer intent rather than just arbitrarily
 * adding empty double quotes all over the place.
 * @type {string}
 */
Object.defineProperty(
  String,
  "empty",
  {
    value: "",
    writable: false
  }
);

/**
 * Extends the global javascript {@link Array} object.
 * Adds a new property: {@link Array.empty}, which is just an empty array.
 *
 * This is used to more clearly show developer intent rather than just arbitrarily
 * adding empty hard brackets all over the place.
 * @type {[]}
 */
Object.defineProperty(Array, "empty", {
  enumerable: true,
  configurable: false,
  get: function()
  {
    return Array.of();
  },
});

/**
 * Executes a given function a given number of `times`.
 * This uses `.forEach()` under the covers, so build your functions accordingly.
 * @param {number} times The times driving this step.
 * @param {Function} func The function
 * @param {undefined|any=} thisArg What represents "this" in the `.forEach()`; defaults to undefined.
 */
Array.iterate = function(times, func, thisArg = undefined)
{
  [ ...Array(times) ].forEach(func, thisArg);
};

/**
 * Adds a given number of days based on this date.
 * @param {number} days The number of days to add to a date.
 * @returns {Date} The updated date with the designated days.
 */
Date.prototype.addDays = function(days)
{
  const result = new Date(this.valueOf());
  result.setDate(result.getDate() + days);
  return result;
};

/**
 * Adds a given number of hours based on this date.
 * @param {number} hours The number of hours to add to a date.
 * @returns {Date} The updated date with the designated hours.
 */
Date.prototype.addHours = function(hours)
{
  this.setTime(this.getTime() + (hours * 60 * 60 * 1000));
  return this;
};

/**
 * Adds a given number of minutes based on this date.
 * @param {number} minutes The number of minutes to add to a date.
 * @returns {Date} The updated date with the designated minutes.
 */
Date.prototype.addMinutes = function(minutes)
{
  this.setTime(this.getTime() + (minutes * 60 * 1000));
  return this;
};

/**
 * Masks all characters of a given string with the given masking character.
 * @param {string} stringToMask The string to mask behind the maskingCharacter.
 * @param {string=} maskingCharacter The character to mask with; defaults to "?".
 * @returns {string} The masked string.
 */
J.BASE.Helpers.maskString = function(stringToMask, maskingCharacter = "?")
{
  // the regexp for what to mask.
  const structure = /[0-9A-Za-z\-()[\]*!?'"=@,.]/ig;

  // return the masked string content.
  return stringToMask.toString()
    .replace(structure, maskingCharacter);
};
//endregion Helpers