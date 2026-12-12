//region Game_Event
import JABS_EnemyAI from '../models/JABS_EnemyAI.js';
import JABS_BattlerRole from '../models/JABS_BattlerRole.js';
import JABS_BattlerCoreData from '../models/JABS_BattlerCoreData.js';
import JABS_Battler from '../models/JABS_Battler.js';
import JABS_EnemyPool from '../managers/JABS_EnemyPool.js';
/**
 * Extends {@link Game_Event.initMembers}.<br/>
 * Bootstraps JABS battler storage on map events.
 */
J.ABS.Aliased.Game_Event.set('initMembers', Game_Event.prototype.initMembers);
Game_Event.prototype.initMembers = function()
{
  /**
   * The shared root namespace for all of J's plugin data.
   */
  this._j ||= {};

  /**
   * A grouping of all properties associated with JABS.
   */
  this._j._abs ||= {};

  /**
   * The various parameters extracted from the event on the field.
   * These parameters describe a battler's core data points so that
   * their `JABS_Battler` can be constructed.
   * @type {JABS_BattlerCoreData}
   */
  this._j._abs._battlerData = null;

  /**
   * The initial direction this event is facing.
   */
  this._j._abs._initialDirection = 0;

  /**
   * The caster's map facing when the skill was executed (cardinal row hint for action art).
   * Only applicable to action events.
   * @type {number}
   */
  this._j._abs._castedDirection = 0;

  /**
   * Whether or not this event was cloned onto the map at runtime rather than authored in the
   * editor. Dynamically-spawned events take appended indices that evaporate on the next map
   * setup, so respawn tracking must never record them.
   * @type {boolean}
   */
  this._j._abs._dynamicSpawn = false;

  /**
   * The event data this event was built from, when it was put on the map at runtime. `$dataMap` is
   * reloaded from its file every time a scene returns to the map, and that file only knows what was
   * authored, so an event like this has to carry its own data to be restored from.
   * @type {RPG_MapEvent|null}
   */
  this._j._abs._dynamicEventData = null;

  /**
   * The enemy this event rolled from its `<enemyIds:[...]>` pool, when that is someone other than
   * the enemy its page names. Zero means this event is wearing its own authored page.
   * @type {number}
   */
  this._j._abs._rolledEnemyId = 0;

  // perform original logic.
  J.ABS.Aliased.Game_Event.get('initMembers')
    .call(this);
};

/**
 * Gets the enemy this event rolled from its pool, if that was anyone but its own.
 * @returns {number} The rolled enemy's id, or zero when this event wears its authored page.
 */
Game_Event.prototype.getRolledEnemyId = function()
{
  return this._j._abs._rolledEnemyId;
};

/**
 * Sets the enemy this event rolled from its pool.
 * @param {number} enemyId The rolled enemy's id, or zero to return to the authored page.
 */
Game_Event.prototype.setRolledEnemyId = function(enemyId)
{
  this._j._abs._rolledEnemyId = enemyId;
};

/**
 * Decides who stands on this event's page, for events that declare a pool with `<enemyIds:[...]>`.
 *
 * This has to run before the page's settings are read, because a rolled enemy replaces the whole
 * page: its sprite, its speed and every comment on it. The page's conditions are the exception, and
 * they survive for free. {@link #findProperPageIndex} chooses a page by reading the authored ones
 * directly, so when a spot appears is still the spot's decision, and only who appears is the roll's.
 */
Game_Event.prototype.rollEnemyPool = function()
{
  // whatever the last page rolled belongs to that page, and this page's comments must be its own.
  this.setRolledEnemyId(0);

  // most events are exactly who they say they are.
  const enemyIds = this.getEnemyPoolOverrides();
  if (enemyIds.length === 0) return;

  // the page's own enemy is who the spot falls back on.
  const homeId = this.getBattlerIdOverrides();

  // see who turned up.
  const chosenId = JABS_EnemyPool.roll(homeId, enemyIds);

  // landing on its own enemy leaves the page as authored, with every tag on it still applying.
  if (chosenId === homeId) return;

  // anyone else wears their own page from the enemy map.
  this.setRolledEnemyId(chosenId);
};

/**
 * Flags this event as having been dynamically spawned onto the map at runtime, and holds onto the
 * data it was built from so that data can be put back whenever the map file reloads.
 * @param {RPG_MapEvent} eventData The event data this event was built from.
 */
Game_Event.prototype.flagAsDynamicSpawn = function(eventData)
{
  this._j._abs._dynamicSpawn = true;

  // the data comes along, because the flag alone is no use once the map file reloads.
  this.setDynamicEventData(eventData);
};

/**
 * Gets whether or not this event was dynamically spawned onto the map at runtime.
 * @returns {boolean}
 */
Game_Event.prototype.isDynamicSpawn = function()
{
  return this._j._abs._dynamicSpawn;
};

/**
 * Gets the event data this dynamically spawned event was built from.
 * @returns {RPG_MapEvent|null} The event data, or null for an event authored in the editor.
 */
Game_Event.prototype.getDynamicEventData = function()
{
  return this._j._abs._dynamicEventData;
};

/**
 * Sets the event data this dynamically spawned event was built from.
 * @param {RPG_MapEvent} eventData The event data this event was built from.
 */
Game_Event.prototype.setDynamicEventData = function(eventData)
{
  this._j._abs._dynamicEventData = eventData;
};

/**
 * Sets the initial direction being faced on this event's creation.
 * @param {number} direction The initial direction faced on creation.
 */
Game_Event.prototype.setCastedDirection = function(direction)
{
  // don't turn if direction is fixed.
  if (this.isDirectionFixed()) return;

  this._j._abs._castedDirection = direction;
};

/**
 * Gets the initial direction being faced on this event's creation.
 * @returns {number}
 */
Game_Event.prototype.getCastedDirection = function()
{
  return this._j._abs._castedDirection;
};

/**
 * Modifies the `.event` method of `Game_Event` to return the data from the
 * $actionMap if it isn't a normal event.
 */
J.ABS.Aliased.Game_Event.set('event', Game_Event.prototype.event);
Game_Event.prototype.event = function()
{
  // check if this is actually an action.
  if (this.isJabsAction())
  {
    // return the action's data instead.
    return $jabsEngine.event(this.getJabsActionUuid());
  }

  // return the underlying event data.
  // perform original logic.
  return J.ABS.Aliased.Game_Event.get('event')
    .call(this);
};

/**
 * Adds an extra catch so that if there is a failure, then the failure is
 * silently ignored because bad timing is just bad luck!
 */
J.ABS.Aliased.Game_Event.set('findProperPageIndex', Game_Event.prototype.findProperPageIndex);
Game_Event.prototype.findProperPageIndex = function()
{
  try
  {
    // check original logic to see if we can return this.
    // perform original logic.
    const test = J.ABS.Aliased.Game_Event.get('findProperPageIndex')
      .call(this);

    // validate the index is indeed a proper event page index.
    if (Number.isInteger(test)) return test;
  }
  catch (err)
  {
    Diagnostics.trace(__PLUGIN_NAME__, 'could not find the page index for this event.', {
      error: err,
      event: this,
    });

    return -1;
  }
};

/**
 * Extends {@link #refresh}.<br/>
 * When an map battler is hidden by something like a switch or some
 * other condition, unveil it upon meeting such conditions.
 */
J.ABS.Aliased.Game_Event.set('refresh', Game_Event.prototype.refresh);
Game_Event.prototype.refresh = function()
{
  // check if JABS is enabled.
  if ($jabsEngine.absEnabled)
  {
    // let JABS take care of the event refresh.
    this.jabsEventRefresh();
  }
  // JABS isn't enabled.
  else
  {
    // perform original logic.
    J.ABS.Aliased.Game_Event.get('refresh')
      .call(this);
  }
};

/**
 * Overwrites {@link Game_Event.refresh}.<br/>
 * Safely handles battler transformation and page index reassignment.
 *
 * Sometimes the page index reassignment can get out of hand and requires guardrails.
 */
Game_Event.prototype.jabsEventRefresh = function()
{
  // don't refresh loot.
  if (this.isJabsLoot()) return;

  // grab the current page index.
  const newPageIndex = this.isErased()
    ? -1
    : this.findProperPageIndex();

  // check if the page index changed.
  if (this.pageIndex() !== newPageIndex)
  {
    // something may want this change to wait, and will see it through itself once it is ready.
    if (this.deferPageChange(newPageIndex) === true) return;

    // remember the page being left behind, for anything that cares what the new one replaced.
    const previousPageIndex = this.pageIndex();

    // update the page index.
    this.setPageIndex(newPageIndex);

    // run the page setup.
    this.setupPage();

    // also transform the battler if applicable.
    this.transformBattler();

    // the page and its battler are both settled, so announce the change.
    this.onPageChanged(previousPageIndex);
  }
};

/**
 * Decides whether a page change this event is about to make should be held back for now.
 *
 * A seam for extensions. J-ABS itself has no reason to delay a page, so a change always goes ahead
 * here. An extension that does hold one back takes on seeing it through: nothing re-enters this
 * refresh on its own, so it must refresh the event again once it is ready for the change to land.
 * @param {number} newPageIndex The page this event's conditions now call for.
 * @returns {boolean} True when the change was held back and must not be applied now.
 */
// eslint-disable-next-line no-unused-vars
Game_Event.prototype.deferPageChange = function(newPageIndex)
{
  return false;
};

/**
 * Announces that this event has moved to a new page and its battler has been rebuilt to match.
 *
 * A seam for extensions, and empty here on purpose. A previous page index of -2 is vanilla's value
 * for an event that has never had a page, which means this change is the event being built as the
 * map loads rather than anything happening on a map already in play.
 * @param {number} previousPageIndex The page this event was on before the change.
 */
// eslint-disable-next-line no-unused-vars
Game_Event.prototype.onPageChanged = function(previousPageIndex)
{
};

/**
 * Extends this method to accommodate for the possibility of that one
 * error propping up where an attempt to update an event that is no longer
 * available for updating causing the game to crash.
 */
J.ABS.Aliased.Game_Event.set('page', Game_Event.prototype.page);
Game_Event.prototype.page = function()
{
  // check to make sure we have an event to build a page from first.
  if (this.event())
  {
    // a spot that rolled someone else wears that enemy's page instead of its own.
    if (this.getRolledEnemyId() !== 0) return JABS_EnemyPool.pageOf(this.getRolledEnemyId());

    // perform original logic.
    return J.ABS.Aliased.Game_Event.get('page')
      .call(this);
  }

  // event data is gone (e.g. update after teardown). log only this event's own fields + stack, never
  // whole maps (devtools cost). the stack is captured out here rather than inside the thunk so it
  // describes the caller that reached this branch instead of the frames that print it.
  const { stack } = new Error();

  // the payload is built behind Diagnostics rather than out here, because this branch exists for an
  // event whose state is already wrong- the one situation where reading its own fields is least
  // certain to succeed, and the one where a throw would replace a survivable warning with a crash.
  Diagnostics.warn(
    __PLUGIN_NAME__,
    'Game_Event#page: missing event data (race / teardown?).',
    () => ({
      eventId: this.eventId(),
      pageIndex: this.pageIndex(),
      x: this.x,
      y: this.y,
      isJabsAction: this.isJabsAction(),
      jabsActionUuid: this.getJabsActionUuid(),
      stack,
    }),
  );

  // return null because... something went awry.
  return null;
};

/**
 * Reveals a battler that was hidden.
 */
Game_Event.prototype.transformBattler = function()
{
  const battler = this.getJabsBattler();
  if (battler)
  {
    battler.revealHiddenBattler();
  }

  $gameMap.refreshOneBattler(this);
};

/**
 * Extends the pagesettings for events and adds on custom parameters to this event.
 */
J.ABS.Aliased.Game_Event.set('setupPageSettings', Game_Event.prototype.setupPageSettings);
Game_Event.prototype.setupPageSettings = function()
{
  // decide who stands here before anything reads the page.
  this.rollEnemyPool();

  // perform original logic.
  J.ABS.Aliased.Game_Event.get('setupPageSettings')
    .call(this);

  // parse the comments on the event to potentially transform it into a battler.
  this.parseEnemyComments();
};

/**
 * Extends {@link #clearPageSettings}.<br/>
 * Also forgets the battler that the lost page described.
 *
 * An event whose conditions stop matching every one of its pages is left with no page at all-
 * a switch turning off, or a time range like `<timeRangePage:4:00-16:00>` closing. Vanilla blanks
 * the graphic and makes it passable, but it knows nothing of the battler data parsed off the page
 * that just went away. Left in place, that data still reads as a battler, and the refresh that
 * follows builds a fresh one from it: invisible, walk-through, full health, and still fightable.
 *
 * This is the mirror of {@link #setupPageSettings} parsing that data in, so a page that leaves
 * takes its battler with it.
 */
J.ABS.Aliased.Game_Event.set('clearPageSettings', Game_Event.prototype.clearPageSettings);
Game_Event.prototype.clearPageSettings = function()
{
  // perform original logic.
  J.ABS.Aliased.Game_Event.get('clearPageSettings')
    .call(this);

  // no page means no battler, so forget whatever the last page described.
  this.initializeCoreData(null);

  // and no page means nobody rolled, so the next page gets to roll for itself.
  this.setRolledEnemyId(0);
};

/**
 * Parses the comments of this event to extract battler core data if available.
 *
 * JABS parameters are prioritized in this order:
 *  1) from the comments on the event page itself.
 *  2) from the notes of the enemy in the database (requires at least enemy id in comments).
 *  3) from the defaults of all enemies.
 */
// oxlint-disable-next-line complexity
Game_Event.prototype.parseEnemyComments = function()
{
  // apply the custom move speeds from this event if any are available.
  this.applyCustomMoveSpeed();

  // if there is something stopping us from parsing comments, then do not.
  if (!this.canParseEnemyComments())
  {
    this.initializeCoreData(null);
    return;
  }

  //  determine our overrides.
  const battlerId = this.getBattlerIdOverrides();

  // get the battler data for enemies of this id.
  const enemyBattler = $gameEnemies.enemy(battlerId);

  // determine the event-page overrides for the various core battler data.
  let teamId = this.getTeamIdOverrides() ?? enemyBattler.teamId();
  const ignoredTeamIds = this.getIgnoredTeamIdsOverrides() ?? enemyBattler.ignoredTeamIds();
  const ai =this.getBattlerAiOverrides() ?? enemyBattler.ai();
  const battlerRole = this.getBattlerRoleOverrides() ?? enemyBattler.jabsBattlerRole;
  const sightRange = this.getSightRangeOverrides() ?? enemyBattler.sightRange();
  const alertedSightBoost = this.getAlertedSightBoostOverrides() ?? enemyBattler.alertedSightBoost();
  const pursuitRange = this.getPursuitRangeOverrides() ?? enemyBattler.pursuitRange();
  const alertedPursuitBoost = this.getAlertedPursuitBoostOverrides() ?? enemyBattler.alertedPursuitBoost();
  const alertDuration = this.getAlertDurationOverrides() ?? enemyBattler.alertDuration();
  const guardRange = this.getGuardRangeOverrides() ?? enemyBattler.guardRange();
  let canIdle = this.getCanIdleOverrides() ?? enemyBattler.canIdle();
  let showHpBar = this.getShowHpBarOverrides() ?? enemyBattler.showHpBar();
  const showStates = this.getShowStatesOverrides() ?? enemyBattler.showStates();
  let showBattlerName = this.getShowBattlerNameOverrides() ?? enemyBattler.showBattlerName();
  const isInvincible = this.getInvincibleOverrides() ?? enemyBattler.isInvincible();
  const isInanimate = this.getInanimateOverrides() ?? enemyBattler.isInanimate();

  // if inanimate, apply inanimate defaults unless an explicit page tag overrides them.
  if (isInanimate)
  {
    // inanimate objects belong to the neutral team.
    teamId = JABS_Battler.neutralTeamId();

    // inanimate suppresses idle, hp bar, and name unless this page forces otherwise.
    if (this.getCanIdleOverrides() === null) canIdle = false;
    if (this.getShowHpBarOverrides() === null) showHpBar = false;
    if (this.getShowBattlerNameOverrides() === null) showBattlerName = false;
  }

  // build the core data.
  const battlerCoreData = JABS_BattlerCoreData.Builder()
    .setBattlerId(battlerId)
    .setBattlerAi(ai)
    .setBattlerRole(battlerRole)
    .setTeamId(teamId)
    .setIgnoredTeamIds(ignoredTeamIds)
    .setSightRange(sightRange)
    .setAlertedSightBoost(alertedSightBoost)
    .setPursuitRange(pursuitRange)
    .setAlertedPursuitBoost(alertedPursuitBoost)
    .setAlertDuration(alertDuration)
    .setGuardRange(guardRange)
    .setCanIdle(canIdle)
    .setShowHpBar(showHpBar)
    .setShowStates(showStates)
    .setShowBattlerName(showBattlerName)
    .setIsInvincible(isInvincible)
    .setIsInanimate(isInanimate)
    .build();

  // initialize the core data based on this.
  this.initializeCoreData(battlerCoreData);
};

/**
 * Checks to see if this event [page] can have its comments parsed to
 * transform it into a `JABS_Battler`.
 * @returns {boolean} True if the event can be parsed, false otherwise.
 */
Game_Event.prototype.canParseEnemyComments = function()
{
  // if somehow it is less than -1, then do not. Weird things happen.
  if (this.findProperPageIndex() < -1) return false;

  // grab the event command list for analysis.
  const commentCommandList = this.getValidCommentCommands();

  // if we do not have a list of comments to parse, then do not.
  if (!commentCommandList.length) return false;

  // check all the commands to make sure a battler id is among them.
  const hasBattlerId = commentCommandList.some(command =>
  {
    // shorthand the comment into a variable.
    const [ comment, ] = command.parameters;

    // check to make sure this is at least an enemy of some kind.
    return J.ABS.RegExp.EnemyId.test(comment);
  });

  // if there is no battler id among the comments, then don't parse.
  if (!hasBattlerId) return false;

  // we are clear to parse out those comments!
  return true;
};

//region overrides
/**
 * Parses out the enemy id from a list of event commands.
 * @returns {number} The found battler id, or 0 if not found.
 */
Game_Event.prototype.getBattlerIdOverrides = function()
{
  // all variables gotta start somewhere.
  let battlerId = 0;

  // check all the valid event commands to see what our battler id is.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.EnemyId.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the value out of the regex capture group.
      battlerId = parseInt(regexResult[1]);
    });

  // return what we found.
  return battlerId;
};

/**
 * Parses out the pool of enemies this event may turn out to be from a list of event commands.
 * @returns {number[]} The ids in the pool, or an empty list if this event is not pooled.
 */
Game_Event.prototype.getEnemyPoolOverrides = function()
{
  // no pool by default; the event simply is the enemy it names.
  let enemyIds = [];

  // check all the valid event commands to see if this event declares a pool.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.EnemyIds.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the value out of the regex capture group.
      enemyIds = JsonMapper.parseObject(regexResult[1]);
    });

  // return what we found.
  return enemyIds;
};

/**
 * Parses out the team id from a list of event commands.
 * @returns {number|null} The found team id, or null if not found.
 */
Game_Event.prototype.getTeamIdOverrides = function()
{
  // no override by default; the caller falls back to the enemy database's own team id.
  let teamId = null;

  // check all the valid event commands to see if we have an override for team.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.TeamId.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the value out of the regex capture group.
      teamId = parseInt(regexResult[1]);
    });

  // return what we found.
  return teamId;
};

/**
 * Parses out the team ids this battler ignores when choosing a target from a list of event commands.
 * @returns {number[]|null} The found team ids, or null if not found.
 */
Game_Event.prototype.getIgnoredTeamIdsOverrides = function()
{
  // no override by default; the caller falls back to the enemy database's own ignored teams.
  let ignoredTeamIds = null;

  // check all the valid event commands to see if we have an override for ignored teams.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.IgnoreTeams.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the list out of the regex capture group.
      ignoredTeamIds = JsonMapper.parseObject(regexResult[1]);
    });

  // return what we found.
  return ignoredTeamIds;
};

/**
 * Parses out the battler ai including their bonus ai traits.
 * @returns {JABS_EnemyAI|null} The constructed battler AI, or null if no ai trait comment was found.
 */
Game_Event.prototype.getBattlerAiOverrides = function()
{
  // track whether any ai trait comment was encountered at all.
  let found = false;

  // default to not having any ai traits.
  let careful = false;
  let executor = false;
  let reckless = false;
  let healer = false;
  let cleanser = false;
  let buffer = false;
  let tactical = false;
  let berserker = false;

  // check all the valid event commands to see if we have any ai traits.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if this battler has the "careful" ai trait.
      if (J.ABS.RegExp.AiTraitCareful.test(comment))
      {
        careful = true;
        found = true;
      }

      // check if this battler has the "executor" ai trait.
      if (J.ABS.RegExp.AiTraitExecutor.test(comment))
      {
        executor = true;
        found = true;
      }

      // check if this battler has the "reckless" ai trait.
      if (J.ABS.RegExp.AiTraitReckless.test(comment))
      {
        reckless = true;
        found = true;
      }

      // check if this battler has the "healer" ai trait.
      if (J.ABS.RegExp.AiTraitHealer.test(comment))
      {
        healer = true;
        found = true;
      }

      // check if this battler has the "cleanser" ai trait.
      if (J.ABS.RegExp.AiTraitCleanser.test(comment))
      {
        cleanser = true;
        found = true;
      }

      // check if this battler has the "buffer" ai trait.
      if (J.ABS.RegExp.AiTraitBuffer.test(comment))
      {
        buffer = true;
        found = true;
      }

      // check if this battler has the "tactical" ai trait.
      if (J.ABS.RegExp.AiTraitTactical.test(comment))
      {
        tactical = true;
        found = true;
      }

      // check if this battler has the "berserker" ai trait.
      if (J.ABS.RegExp.AiTraitBerserker.test(comment))
      {
        berserker = true;
        found = true;
      }
    });

  // return null when no ai trait tags were present so the caller can fall back to the database.
  if (found === false) return null;

  // return the overridden battler ai.
  return new JABS_EnemyAI(careful, executor, reckless, healer, cleanser, buffer, tactical, berserker);
};

/**
 * Parses out the sight range from a list of event commands.
 * @returns {number|null} The found sight range, or null if not found.
 */
Game_Event.prototype.getSightRangeOverrides = function()
{
  // core combat values are null by default.
  let sightRange = null;

  // check all the valid event commands to see if we have an override for sight.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.Sight.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the value out of the regex capture group.
      sightRange = parseInt(regexResult[1]);
    });

  // return what we found.
  return sightRange;
};

/**
 * Parses out the respawn declaration from a list of event commands.
 * @returns {any[]|null} The found `[METHOD, PARAM]` pair, or null if not found.
 */
Game_Event.prototype.getRespawnOverrides = function()
{
  // respawn declarations are null by default.
  let respawnData = null;

  // check all the valid event commands to see if we have an override for respawning.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.Respawn.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the value out of the regex capture group.
      respawnData = JsonMapper.parseObject(regexResult[1]);
    });

  // return what we found.
  return respawnData;
};

/**
 * Parses out the no-respawn permanence flag from a list of event commands.
 * @returns {boolean|null} True if this placement never respawns, or null if not found.
 */
Game_Event.prototype.getNoRespawnOverrides = function()
{
  // permanence is null by default so the caller can fall back to the enemy database.
  let noRespawn = null;

  // check all the valid event commands to see if we have an override for permanence.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      if (J.ABS.RegExp.NoRespawn.test(comment))
      {
        // flag the placement as permanent.
        noRespawn = true;
      }
    });

  // return what we found.
  return noRespawn;
};

/**
 * Parses out the respawn animation id from a list of event commands.
 * @returns {number|null} The found animation id, or null if not found.
 */
Game_Event.prototype.getRespawnAnimationOverrides = function()
{
  // animation overrides are null by default.
  let respawnAnimationId = null;

  // check all the valid event commands to see if we have an override for the animation.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.RespawnAnimation.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the value out of the regex capture group.
      respawnAnimationId = parseInt(regexResult[1]);
    });

  // return what we found.
  return respawnAnimationId;
};

/**
 * The animation this event's battler announces itself with.
 *
 * Resolved by the usual ladder: a comment on the event's page outranks the enemy's own note, which in
 * turn falls back to the plugin's default. Named for respawning because that is where it began, but it
 * is the one flourish a battler has for appearing on the map at all, so anything bringing a battler into
 * view- or taking one out of it- may play it. Only meaningful while a battler stands on this event, since
 * the enemy's note is read off that battler.
 * @returns {number} The animation id, where 0 means nobody wants one.
 */
Game_Event.prototype.respawnAnimationId = function()
{
  // an animation written on the page itself wins outright.
  const override = this.getRespawnAnimationOverrides();
  if (override !== null) return override;

  // otherwise the enemy decides, and falls back to the default on its own.
  const enemy = this.getJabsBattler()
    .getBattler();

  return enemy.respawnAnimationId();
};

/**
 * Parses out the alerted sight boost from a list of event commands.
 * @returns {number|null} The found alerted sight boost range, or null if not found.
 */
Game_Event.prototype.getAlertedSightBoostOverrides = function()
{
  // core combat values are null by default.
  let alertedSightBoost = null;

  // check all the valid event commands to see if we have an override for this.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.AlertedSightBoost.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the value out of the regex capture group.
      alertedSightBoost = parseInt(regexResult[1]);
    });

  // return what we found.
  return alertedSightBoost;
};

/**
 * Parses out the pursuit range from a list of event commands.
 * @returns {number|null} The found pursuit range, or null if not found.
 */
Game_Event.prototype.getPursuitRangeOverrides = function()
{
  // core combat values are null by default.
  let pursuitRange = null;

  // check all the valid event commands to see if we have an override for this.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.Pursuit.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the value out of the regex capture group.
      pursuitRange = parseInt(regexResult[1]);
    });

  // return what we found.
  return pursuitRange;
};

/**
 * Parses out the guard range from a list of event commands.
 * Only relevant for guardian-role battlers; null signals the ward-pursuit fallback.
 * @returns {number|null} The found guard range, or null if not found.
 */
Game_Event.prototype.getGuardRangeOverrides = function()
{
  // guard range is null by default.
  let guardRange = null;

  // check all the valid event commands to see if we have an override for this.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.GuardRange.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the value out of the regex capture group.
      guardRange = parseInt(regexResult[1]);
    });

  // return what we found.
  return guardRange;
};

/**
 * Parses out the alerted pursuit boost from a list of event commands.
 * @returns {number|null} The found alerted pursuit boost range, or null if not found.
 */
Game_Event.prototype.getAlertedPursuitBoostOverrides = function()
{
  // core combat values are null by default.
  let alertedPursuitBoost = null;

  // check all the valid event commands to see if we have an override for this.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.AlertedPursuitBoost.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the value out of the regex capture group.
      alertedPursuitBoost = parseFloat(regexResult[1]);
    });

  // return what we found.
  return alertedPursuitBoost;
};

/**
 * Parses out the alert duration from a list of event commands.
 * @returns {number|null} The found alert duration, or null if not found.
 */
Game_Event.prototype.getAlertDurationOverrides = function()
{
  // core combat values are null by default.
  let alertDuration = null;

  // check all the valid event commands to see if we have an override for this.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if the comment matches the regex.
      const regexResult = J.ABS.RegExp.AlertDuration.exec(comment);

      // if the comment didn't match, then don't try to parse it.
      if (!regexResult) return;

      // parse the value out of the regex capture group.
      alertDuration = parseInt(regexResult[1]);
    });

  // return what we found.
  return alertDuration;
};

/**
 * Parses out the override for whether or not this battler can idle about.
 * @returns {boolean|null} True if we force-allow idling, false if we force-disallow, null if no overrides.
 */
Game_Event.prototype.getCanIdleOverrides = function()
{
  // all variables gotta start somewhere.
  let canIdle = null;

  // check all the valid event commands to see if we have any config options.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if this battler has the "noIdle" config option.
      if (J.ABS.RegExp.ConfigNoIdle.test(comment))
      {
        // parse the value out of the regex capture group.
        canIdle = false;
      }

      // check if this battler has the "canIdle" config option.
      if (J.ABS.RegExp.ConfigCanIdle.test(comment))
      {
        // parse the value out of the regex capture group.
        canIdle = true;
      }
    });

  // return the truth.
  return canIdle;
};

/**
 * Parses out the override for whether or not this battler can show its hp bar.
 * @returns {boolean|null} True if we force-allow showing, false if we force-disallow, null if no overrides.
 */
Game_Event.prototype.getShowHpBarOverrides = function()
{
  // all variables gotta start somewhere.
  let showHpBar = null;

  // check all the valid event commands to see if we have any config options.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if this battler has the "noHpBar" config option.
      if (J.ABS.RegExp.ConfigNoHpBar.test(comment))
      {
        // parse the value out of the regex capture group.
        showHpBar = false;
      }

      // check if this battler has the "showHpBar" config option.
      if (J.ABS.RegExp.ConfigShowHpBar.test(comment))
      {
        // parse the value out of the regex capture group.
        showHpBar = true;
      }
    });

  // return the truth.
  return showHpBar;
};

/**
 * Parses out the override for whether or not this battler can show its affliction strip.
 * @returns {boolean|null} True if we force-allow showing, false if we force-disallow, null if no overrides.
 */
Game_Event.prototype.getShowStatesOverrides = function()
{
  let showStates = null;

  this.getValidCommentCommands()
    .forEach(command =>
    {
      const [ comment, ] = command.parameters;

      if (J.ABS.RegExp.ConfigHideStates.test(comment))
      {
        showStates = false;
      }

      if (J.ABS.RegExp.ConfigShowStates.test(comment))
      {
        showStates = true;
      }
    });

  return showStates;
};

/**
 * Parses out the override for whether or not this battler is inanimate.
 * @returns {boolean|null} True if we force-inanimate, false if we force-un-inanimate, null if no overrides.
 */
Game_Event.prototype.getInanimateOverrides = function()
{
  // all variables gotta start somewhere.
  let inanimate = null;

  // check all the valid event commands to see if we have any config options.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if this battler has the "notInanimate" config option.
      if (J.ABS.RegExp.ConfigNotInanimate.test(comment))
      {
        // parse the value out of the regex capture group.
        inanimate = false;
      }

      // check if this battler has the "inanimate" config option.
      if (J.ABS.RegExp.ConfigInanimate.test(comment))
      {
        // parse the value out of the regex capture group.
        inanimate = true;
      }
    });

  // return the truth.
  return inanimate;
};

/**
 * Parses out the override for whether or not this battler is invincible.
 * @returns {boolean|null} True if we force-invincibile, false if we force-un-invincible, null if no overrides.
 */
Game_Event.prototype.getInvincibleOverrides = function()
{
  // all variables gotta start somewhere.
  let isInvincible = null;

  // check all the valid event commands to see if we have any ai traits.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if this battler has the "invincible" config option.
      if (J.ABS.RegExp.ConfigInvincible.test(comment))
      {
        // parse the value out of the regex capture group.
        isInvincible = true;
      }

      // check if this battler has the "notInvincible" config option.
      if (J.ABS.RegExp.ConfigNotInvincible.test(comment))
      {
        // parse the value out of the regex capture group.
        isInvincible = false;
      }
    });

  // return the truth.
  return isInvincible;
};

/**
 * Parses out the override for whether or not this battler can show its name.
 * @returns {boolean|null} True if we force-allow showing, false if we force-disallow, null if no overrides.
 */
Game_Event.prototype.getShowBattlerNameOverrides = function()
{
  // all variables gotta start somewhere.
  let showBattlerName = null;

  // check all the valid event commands to see if we have any ai traits.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check if this battler has the "notInvincible" config option.
      if (J.ABS.RegExp.ConfigNoName.test(comment))
      {
        // parse the value out of the regex capture group.
        showBattlerName = false;
      }

      // check if this battler has the "invincible" config option.
      if (J.ABS.RegExp.ConfigShowName.test(comment))
      {
        // parse the value out of the regex capture group.
        showBattlerName = true;
      }
    });

  // return the truth.
  return showBattlerName;
};

/**
 * Parses out the battler role from event comments.
 * Supports the {@code <aiRole:>} tag family and the legacy
 * {@code <aiTrait: leader>} / {@code <aiTrait: follower>} aliases.
 * @returns {JABS_BattlerRole|null} The constructed role, or null if no role tags were found.
 */
Game_Event.prototype.getBattlerRoleOverrides = function()
{
  // track whether any role tag was encountered at all.
  let found = false;
  let leader = false;
  let follower = false;
  let guardian = false;
  let ward = false;
  let solo = false;
  let sentinel = false;

  // check all the valid event commands to see if we have any role tags.
  this.getValidCommentCommands()
    .forEach(command =>
    {
      // shorthand the comment into a variable.
      const [ comment, ] = command.parameters;

      // check the aiRole tag family.
      if (J.ABS.RegExp.AiRoleLeader.test(comment))
      {
        leader = true;
        found = true;
      }

      if (J.ABS.RegExp.AiRoleFollower.test(comment))
      {
        follower = true;
        found = true;
      }

      if (J.ABS.RegExp.AiRoleGuardian.test(comment))
      {
        guardian = true;
        found = true;
      }

      if (J.ABS.RegExp.AiRoleWard.test(comment))
      {
        ward = true;
        found = true;
      }

      if (J.ABS.RegExp.AiRoleSolo.test(comment))
      {
        solo = true;
        found = true;
      }

      if (J.ABS.RegExp.AiRoleSentinel.test(comment))
      {
        sentinel = true;
        found = true;
      }

      // also honor the legacy aiTrait:leader and aiTrait:follower aliases.
      if (J.ABS.RegExp.AiTraitLeader.test(comment))
      {
        leader = true;
        found = true;
      }

      if (J.ABS.RegExp.AiTraitFollower.test(comment))
      {
        follower = true;
        found = true;
      }
    });

  // return null when no role tags were present so the caller can fall back to the database.
  if (found === false) return null;

  return new JABS_BattlerRole(leader, follower, guardian, ward, solo, sentinel);
};
//endregion overrides

/**
 * Binds the initial core battler data to the event.
 * @param {JABS_BattlerCoreData|null} battlerCoreData The core data of this battler.
 */
Game_Event.prototype.initializeCoreData = function(battlerCoreData)
{
  this.setBattlerCoreData(battlerCoreData);
};

/**
 * Reads the custom move speed out of a list of comments.
 * @param {RPG_EventListCommand[]} commentCommandList The comment commands to read.
 * @returns {number|null} The last custom move speed found, or null when none of them declare one.
 */
Game_Event.readCustomMoveSpeed = function(commentCommandList)
{
  // initialize the move speed.
  let moveSpeed = null;

  // iterate over the comments.
  commentCommandList.forEach(command =>
  {
    // shorthand the comment into a variable.
    const [ comment, ] = command.parameters;

    // check if the comment matches the regex.
    const regexResult = J.ABS.RegExp.MoveSpeed.exec(comment);

    // if the comment didn't match, then don't try to parse it.
    if (!regexResult) return;

    // parse the value out of the regex capture group.
    moveSpeed = parseFloat(regexResult[1]);
  });

  return moveSpeed;
};

/**
 * Applies the custom move speed if available.
 */
Game_Event.prototype.applyCustomMoveSpeed = function()
{
  // read the speed off this event's own comments.
  const moveSpeed = Game_Event.readCustomMoveSpeed(this.getValidCommentCommands());

  // check if we encountered additional move speed modifiers.
  if (moveSpeed !== null)
  {
    // set the new movespeed.
    this.setMoveSpeed(moveSpeed);
  }
};

/**
 * Gets the core battler data for this event.
 * @returns {JABS_BattlerCoreData}
 */
Game_Event.prototype.getBattlerCoreData = function()
{
  return this._j._abs._battlerData;
};

/**
 * Sets the core battler data for this event.
 * @param {JABS_BattlerCoreData} data The core data of the battler this event represents.
 */
Game_Event.prototype.setBattlerCoreData = function(data)
{
  this._j._abs._battlerData = data;
};

/**
 * Gets whether or not this event is a JABS battler.
 * @returns {boolean}
 */
Game_Event.prototype.isJabsBattler = function()
{
  return !!this.getBattlerCoreData();
};

/**
 * Gets whether or not this event's active page has anything on it to run.<br/>
 * A page of nothing but comments is how a torch carries its light: it reads as an NPC in every way the
 * engine can tell, but a button pressed at it reaches nothing.
 * @returns {boolean} True if at least one command on the page does something, false otherwise.
 */
Game_Event.prototype.hasRunnableCommands = function()
{
  // every list ends on a terminator, and comments are there to be read rather than run.
  const isRunnable = command => command.code !== 0 && Game_Event.matchesControlCode(command.code) === false;

  return this.list()
    .some(isRunnable);
};

/**
 * Gets the battler's id from their core data.
 * @returns {number}
 */
Game_Event.prototype.getBattlerId = function()
{
  const data = this.getBattlerCoreData();
  if (!data) return 0;

  return data.battlerId();
};

/**
 * Get the {@link JABS_Battler} who generated this action.
 * @returns {JABS_Battler|null} The caster, or null if this isn't an action.
 */
Game_Event.prototype.getCaster = function()
{
  // if this isn't an action, then there is no caster.
  if (!this.isJabsAction()) return null;

  // grab the underlying action.
  const jabsAction = this.getJabsAction();

  // return the caster.
  return jabsAction.getCaster();
};

/**
 * Moves this event to be at the same coordinates as the caster.
 * If there is no caster, it will do nothing.
 *
 * This is designed to be used from within a custom move route.
 */
Game_Event.prototype.existOnCaster = function()
{
  // grab the caster.
  const caster = this.getCaster();

  // if for whatever reason we have no caster, then do not follow.
  if (!caster) return;

  // copy the caster character’s logical + continuous coords directly.
  // `locate()` uses `setPosition()`, which rounds `_x`/`_y`; drift vs `_realX`/`_realY` reads as a lagging hitbox.
  const c = caster.getCharacter();

  // store  real x on the instance for later reads.
  this.setRealX(c._realX);
  this.setRealY(c._realY);
  this.setX(c._x);
  this.setY(c._y);
  this.straighten();
  this.refreshBushDepth();
};
//endregion Game_Event