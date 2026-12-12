//region Game_Enemy
import JABS_EnemyAI from '../models/JABS_EnemyAI.js';
import JABS_Battler from '../models/JABS_Battler.js';
/**
 * Extends {@link Game_Enemy.setup}.<br/>
 * Includes JABS skill initialization.
 */
J.ABS.Aliased.Game_Enemy.set('setup', Game_Enemy.prototype.setup);
Game_Enemy.prototype.setup = function(enemyId, x, y)
{
  // perform original logic.
  J.ABS.Aliased.Game_Enemy.get('setup')
    .call(this, enemyId, x, y);

  // initialize the combat skills for the battler.
  this.initAbsSkills();

  // execute the first refresh for JABS-related things.
  this.jabsRefresh();
};

/**
 * Initializes the JABS equipped skills based on skill data from this enemy.
 */
Game_Enemy.prototype.initAbsSkills = function()
{
  this.getSkillSlotManager()
    .setupSlots(this);
};

/**
 * Refreshes aspects associated with this battler in the context of JABS.
 */
Game_Enemy.prototype.jabsRefresh = function()
{
  // bonus hits are refreshed by onBattlerDataChange, which always fires before jabsRefresh.
};

/**
 * Extends {@link #onBattlerDataChange}.<br/>
 * Adds a hook for performing actions when the battler's data hase changed.
 */
J.ABS.Aliased.Game_Enemy.set('onBattlerDataChange', Game_Enemy.prototype.onBattlerDataChange);
Game_Enemy.prototype.onBattlerDataChange = function()
{
  // perform original logic.
  J.ABS.Aliased.Game_Enemy.get('onBattlerDataChange')
    .call(this);

  // bonus hits are derived from getAllNotes() which changes whenever battler data changes
  // (equips, states, passives, etc.) — recompute the cache to stay current.
  this.refreshBonusHits();

  // recompute cached CDR from note sources.
  this.refreshCdr();

  // recompute cached PER from note sources.
  this.refreshPer();

  // recompute cached luck/curse roll totals from note sources.
  this.refreshPositiveRolls();
  this.refreshNegativeRolls();

  // recompute cached bonus repeat count from note sources.
  this.refreshEncoreRepeats();

  // invalidate the projectile duration modifier cache — recomputed lazily on next access.
  this.setCachedProjectileDurationModifier(null);

  // update JABS-related things.
  this.jabsRefresh();
};

/**
 * A hook for performing actions when an actor learns a new skill.
 * @param {number} skillId The skill id of the skill learned.
 */
// eslint-disable-next-line no-unused-vars
Game_Enemy.prototype.onLearnNewSkill = function(skillId)
{
  // flag this battler for needing a data update.
  this.onBattlerDataChange();
};

/**
 * Extends {@link #learnSkill}.<br/>
 * Also rebuilds this enemy's skill slots when the skill is new to it, so its AI can reach for the skill straight away.
 * @param {number} skillId The skill id to learn.
 * @returns {boolean}
 */
J.ABS.Aliased.Game_Enemy.set('learnSkill', Game_Enemy.prototype.learnSkill);
Game_Enemy.prototype.learnSkill = function(skillId)
{
  // perform original logic.
  const learnedSkill = J.ABS.Aliased.Game_Enemy.get('learnSkill')
    .call(this, skillId);

  // check if a new skill was learned.
  if (learnedSkill)
  {
    // trigger on-skill-learning effects.
    this.onLearnNewSkill(skillId);

    // re-initialize the skill slots with the new skill.
    this.initAbsSkills();
  }

  // pass along whether anything was learned, as the original promises.
  return learnedSkill;
};

//region JABS basic attack skills
/**
 * Gets the enemy's basic attack skill id.
 * This is defined by the first "Attack Skill" trait on an enemy.
 * If there are multiple traits of this kind, only the first found will be used.
 * @returns {number}
 */
J.ABS.Aliased.Game_Enemy.set('basicAttackSkillId', Game_Enemy.prototype.basicAttackSkillId);
Game_Enemy.prototype.basicAttackSkillId = function()
{
  // check our enemy to see if we found a custom basic attack skill id.
  // perform original logic.
  const basicAttackSkillId = J.ABS.Aliased.Game_Enemy.get('basicAttackSkillId')
    .call(this);

  // if we didn't find one, return the default instead.
  return basicAttackSkillId ?? J.ABS.Metadata.DefaultEnemyAttackSkillId;
};
//endregion JABS basic attack skills

//region JABS guard skill
/**
 * Gets this enemy's guard skill id from their own notes, if any.
 * Enemies have no equipment to hang a guard skill off of- tag one directly on an
 * individual enemy to grant it guarding capability.
 * @returns {number}
 */
Game_Enemy.prototype.getGuardSkillId = function()
{
  // return the enemy's declared guard skill id from their own notes, if any.
  return this.databaseData().jabsGuardSkillId ?? 0;
};
//endregion JABS guard skill

//region JABS battler properties
/**
 * Gets the `uuid` of this enemy.
 *
 * Overridden purely to survive the moment before this enemy knows what it is. Vanilla's
 * {@link Game_Enemy.initialize} runs {@link Game_Battler.initialize} first- which reaches
 * {@link Game_Battler.clearStates}, and through it this method- and only afterwards calls
 * {@link Game_Enemy.setup} to assign the enemy id. Until that happens {@link Game_Enemy.enemy}
 * has no database record to return, so the inherited implementation's call to
 * {@link Game_Enemy.name} throws while reading a name off nothing.
 *
 * The empty return is therefore the expected state during construction rather than a fault, and
 * deliberately stays silent about it: every enemy ever built passes through here exactly once, so
 * warning would report the lifecycle working as designed. {@link Game_Actor.getUuid} guards the
 * same moment the same way, for the same reason.
 * @returns {string}
 */
Game_Enemy.prototype.getUuid = function()
{
  // validate we have an enemy to be named after.
  if (this.enemy())
  {
    // enemies share their database ids with every other copy of themselves, so the generated uuid
    // has to come along to tell two of the same enemy apart.
    return `${this.name()}_${this.uuid()}`;
  }

  // an enemy still being constructed has no identity to offer, and no tracked states to find by it.
  return String.empty;
};

/**
 * Gets the enemy's prepare time from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {number}
 */
Game_Enemy.prototype.prepareTime = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // find the trait that is for prepare time.
  const prepareTimeTrait = referenceData.traits.find(trait => trait.code === J.BASE.Traits.ATTACK_SPEED);

  // if we found a trait, prefer that first.
  if (prepareTimeTrait) return prepareTimeTrait.value;

  // grab the prepare time from the notes of the battler.
  const prepareFromNotes = referenceData.jabsPrepareTime;

  // if we found a note, prefer that second.
  if (prepareFromNotes) return prepareFromNotes;

  // if we don't have a trait or note, then just return the default.
  return J.ABS.Metadata.DefaultEnemyPrepareTime;
};

/**
 * Gets the enemy's team id from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {number}
 */
Game_Enemy.prototype.teamId = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // grab the team id from the battler.
  const teamId = referenceData.jabsTeamId;

  // if they don't have a team id tag, then return the default.
  if (!teamId) return JABS_Battler.enemyTeamId();

  // return the team id.
  return referenceData.jabsTeamId;
};

/**
 * Gets the team ids this enemy ignores when choosing a target, from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {number[]}
 */
Game_Enemy.prototype.ignoredTeamIds = function()
{
  return this.databaseData().jabsIgnoredTeamIds;
};

/**
 * Gets the enemy's ai from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {JABS_EnemyAI}
 */
Game_Enemy.prototype.ai = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // grab the battler ai from the battler.
  const battlerAi = referenceData.jabsBattlerAi;

  // return what we found.
  return battlerAi;
};

/**
 * Gets how likely this enemy is to be chosen when a pooled spot rolls it.
 * Having no weight at all means the same as a weight of zero: this enemy is never chosen.
 * @returns {number}
 */
Game_Enemy.prototype.enemyWeight = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // return the weight from the notes of the battler.
  return referenceData.jabsEnemyWeight;
};

/**
 * Gets the enemy's respawn declaration from their notes, as a `[METHOD, PARAM]` pair.
 * This will be overwritten by values provided from an event.
 * Falls back to the world default from plugin parameters; when the world declares no default
 * method, this resolves to null and the battler is simply never tracked.
 * @returns {any[]|null}
 */
Game_Enemy.prototype.respawnData = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // grab the respawn declaration from the notes of the battler.
  const respawnData = referenceData.jabsRespawnData;

  // check if the respawn declaration is a non-null value.
  if (respawnData !== null)
  {
    // return the parsed respawn declaration.
    return respawnData;
  }

  // an empty default method means the world tracks nothing by default.
  if (J.ABS.Metadata.DefaultRespawnMethod === String.empty) return null;

  // build the pair from the world defaults.
  return [ J.ABS.Metadata.DefaultRespawnMethod, J.ABS.Metadata.DefaultRespawnParam ];
};

/**
 * Gets whether or not this enemy is finite- defeated once, gone for the playthrough.
 * This will be overwritten by values provided from an event.
 * There is deliberately no world default for permanence; it is opt-in per species or placement.
 * @returns {boolean}
 */
Game_Enemy.prototype.isNoRespawn = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // an absent tag simply means the battler is not finite.
  return referenceData.jabsNoRespawn ?? false;
};

/**
 * Gets the animation id to play on this enemy's event when it respawns.
 * This will be overwritten by values provided from an event.
 * @returns {number}
 */
Game_Enemy.prototype.respawnAnimationId = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // grab the respawn animation id from the notes of the battler.
  const respawnAnimationId = referenceData.jabsRespawnAnimationId;

  // check if the respawn animation id is a non-null value.
  if (respawnAnimationId !== null)
  {
    // return the parsed respawn animation id.
    return respawnAnimationId;
  }

  // if we don't have a note, then just return the default.
  return J.ABS.Metadata.DefaultRespawnAnimationId;
};

/**
 * Gets the enemy's sight range from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {number}
 */
Game_Enemy.prototype.sightRange = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // grab the sight range from the notes of the battler.
  const sightRange = referenceData.jabsSightRange;

  // check if the sight range is a non-null value.
  if (sightRange !== null)
  {
    // return the parsed sight range.
    return sightRange;
  }

  // if we don't have a note, then just return the default.
  return J.ABS.Metadata.DefaultEnemySightRange;
};

/**
 * Gets the enemy's boost to sight range when alerted from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {number}
 */
Game_Enemy.prototype.alertedSightBoost = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // grab the alerted sight boost from the notes of the battler.
  const alertedSightBoost = referenceData.jabsAlertedSightBoost;

  // check if the alerted sight boost is a non-null value.
  if (alertedSightBoost !== null)
  {
    // return the parsed alerted sight boost.
    return alertedSightBoost;
  }

  // if we don't have a note, then just return the default.
  return J.ABS.Metadata.DefaultEnemyAlertedSightBoost;
};

/**
 * Gets the enemy's pursuit range from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {number}
 */
Game_Enemy.prototype.pursuitRange = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // grab the pursuit range from the notes of the battler.
  const pursuitRange = referenceData.jabsPursuitRange;

  // check if the pursuit range is a non-null value.
  if (pursuitRange !== null)
  {
    // return the parsed pursuit range.
    return pursuitRange;
  }

  // if we don't have a note, then just return the default.
  return J.ABS.Metadata.DefaultEnemyPursuitRange;
};

/**
 * Gets the enemy's guard range from their notes.
 * When set, overrides the default fallback behavior for guardian-role battlers,
 * defining how far they will scan for threatened wards and pursue attackers.
 * Returns null when not defined, signaling the guardian to use the ward-pursuit fallback.
 * @returns {number|null}
 */
Game_Enemy.prototype.guardRange = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // return the parsed value, or null if not tagged.
  return referenceData.jabsGuardRange;
};

/**
 * Gets the enemy's boost to pursuit range when alerted from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {number}
 */
Game_Enemy.prototype.alertedPursuitBoost = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // grab the alerted pursuit boost from the notes of the battler.
  const alertedSightBoost = referenceData.jabsAlertedPursuitBoost;

  // check if the alerted pursuit boost is a non-null value.
  if (alertedSightBoost !== null)
  {
    // return the parsed alerted pursuit boost.
    return alertedSightBoost;
  }

  // if we don't have a note, then just return the default.
  return J.ABS.Metadata.DefaultEnemyAlertedPursuitBoost;
};

/**
 * Gets the enemy's duration for being alerted from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {number}
 */
Game_Enemy.prototype.alertDuration = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // grab the alert duration from the notes of the battler.
  const alertDuration = referenceData.jabsAlertDuration;

  // check if the alert duration is a non-null value.
  if (alertDuration !== null)
  {
    // return the parsed alert duration.
    return alertDuration;
  }

  // if we don't have a note, then just return the default.
  return J.ABS.Metadata.DefaultEnemyAlertDuration;
};

/**
 * Gets whether or not an enemy can idle about from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {boolean}
 */
Game_Enemy.prototype.canIdle = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // check if we are allowed to idle.
  const canIdle = referenceData.jabsConfigCanIdle;

  // if we found a non-null value, return it.
  if (canIdle !== null) return canIdle;

  // check if we are disallowed from idling.
  const cannotIdle = referenceData.jabsConfigNoIdle;

  // prohibition tag present → not idle (invert presence to "can idle").
  if (cannotIdle !== null) return !cannotIdle;

  // inanimate battlers do not idle unless an explicit config tag overrides that.
  if (this.isInanimate()) return false;

  // if we have no notes regarding this, then return the default.
  return J.ABS.Metadata.DefaultEnemyCanIdle;
};

/**
 * Gets whether or not an enemy has a visible hp bar from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {boolean}
 */
Game_Enemy.prototype.showHpBar = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // check if we are allowed to show the hp bar.
  const showHpBar = referenceData.jabsConfigShowHpBar;

  // if we found a non-null value, return it.
  if (showHpBar !== null) return showHpBar;

  // check if we are disallowed from showing the hp bar.
  const noHpBar = referenceData.jabsConfigNoHpBar;

  // prohibition tag present → hide bar.
  if (noHpBar !== null) return !noHpBar;

  // inanimate battlers hide their hp bar unless an explicit config tag overrides that.
  if (this.isInanimate()) return false;

  // if we have no notes regarding this, then return the default.
  return J.ABS.Metadata.DefaultEnemyShowHpBar;
};

/**
 * Gets whether or not an enemy shows the map affliction strip from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {boolean}
 */
Game_Enemy.prototype.showStates = function()
{
  const referenceData = this.databaseData();
  const showStates = referenceData.jabsConfigShowStates;

  if (showStates !== null)
  {
    return showStates;
  }

  const hideStates = referenceData.jabsConfigHideStates;

  if (hideStates !== null)
  {
    return !hideStates;
  }

  return true;
};

/**
 * Gets whether or not an enemy has a visible battler name from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {boolean}
 */
Game_Enemy.prototype.showBattlerName = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // check if we are allowed to show the battler's name.
  const showName = referenceData.jabsConfigShowName;

  // if we found a non-null value, return it.
  if (showName !== null) return showName;

  // check if we are disallowed from showing the battler's name.
  const noName = referenceData.jabsConfigNoName;

  // prohibition tag present → hide name.
  if (noName !== null) return !noName;

  // inanimate battlers hide their name unless an explicit config tag overrides that.
  if (this.isInanimate()) return false;

  // if we have no notes regarding this, then return the default.
  return J.ABS.Metadata.DefaultEnemyShowBattlerName;
};

/**
 * Gets whether or not an enemy is invincible from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {boolean}
 */
Game_Enemy.prototype.isInvincible = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // check if we are enabling invincibility.
  const isInvincible = referenceData.jabsConfigInvincible;

  // if we found a non-null value, return it.
  if (isInvincible !== null) return isInvincible;

  // check if we are disabling invincibility.
  const notInvincible = referenceData.jabsConfigNotInvincible;

  // prohibition tag present → not invincible.
  if (notInvincible !== null) return !notInvincible;

  // if we have no notes regarding this, then return the default.
  return J.ABS.Metadata.DefaultEnemyIsInvincible;
};

/**
 * Gets whether or not an enemy is inanimate from their notes.
 * This will be overwritten by values provided from an event.
 * @returns {boolean}
 */
Game_Enemy.prototype.isInanimate = function()
{
  // grab the reference data for this battler.
  const referenceData = this.databaseData();

  // check if we are enabling inanimate (non-collidable) behavior.
  const isInanimate = referenceData.jabsConfigInanimate;

  // if we found a non-null value, return it.
  if (isInanimate !== null) return isInanimate;

  // check if we are disabling inanimate behavior.
  const notInanimate = referenceData.jabsConfigNotInanimate;

  // prohibition tag present → animate (collidable / normal).
  if (notInanimate !== null) return !notInanimate;

  // if we have no notes regarding this, then return the default.
  return J.ABS.Metadata.DefaultEnemyIsInanimate;
};
//endregion JABS battler properties

//region JABS rewards
/**
 * Whether this enemy refuses every reward point when defeated.
 * Read by the shared reward gate, so one tag refuses experience, gold, and any extension's points.
 * @returns {boolean}
 */
Game_Enemy.prototype.hasNoRewardPoints = function()
{
  return this.enemy().noRewardPoints;
};

/**
 * Whether this enemy refuses experience when defeated, leaving its other rewards alone.
 * @returns {boolean}
 */
Game_Enemy.prototype.hasNoExp = function()
{
  return this.enemy().noExp;
};

/**
 * Whether this enemy refuses gold when defeated, leaving its other rewards alone.
 * @returns {boolean}
 */
Game_Enemy.prototype.hasNoGold = function()
{
  return this.enemy().noGold;
};
//endregion JABS rewards

//region JABS bonus hits
/**
 * Gets all collections of sources that will be scanned for bonus hits.
 *
 * For enemies, this includes:
 *   - All applied states
 *   - The enemy's own data
 * @returns {RPG_BaseItem[][]}
 */
Game_Enemy.prototype.getBonusHitsSources = function()
{
  return [
    // allStates includes passive states; states() only returns regular states.
    this.allStates(),

    // the enemy itself may contain bonus hits.
    [ this.databaseData() ],
  ];
};
//endregion JABS bonus hits
//endregion Game_Enemy