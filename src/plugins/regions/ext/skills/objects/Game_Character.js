//region Game_Character
import RegionSkillData from './../models/RegionSkillData.js';
/**
 * Extends {@link #initMembers}.<br/>
 * Also initializes the region skills members.
 */
J.REGIONS.EXT.SKILLS.Aliased.Game_Character.set('initMembers', Game_Character.prototype.initMembers);
Game_Character.prototype.initMembers = function()
{
  // perform original logic.
  J.REGIONS.EXT.SKILLS.Aliased.Game_Character.get('initMembers')
    .call(this);

  // initialize the additional members.
  this.initRegionSkillsMembers();
};

/**
 * Initializes all members associated with region states.
 */
Game_Character.prototype.initRegionSkillsMembers = function()
{
  /**
   * The shared root namespace for all of J's plugin data.
   */
  this._j ||= {};

  /**
   * A grouping of all properties associated with REGIONS.
   */
  this._j._regions ||= {};

  /**
   * A grouping of all properties associated with the region skills plugin extension.
   */
  this._j._regions._skills = {};

  /**
   * The timer that manages the (re)execution of region-derived skills.
   * @type {JABS_Timer}
   */
  this._j._regions._skills._timer = new JABS_Timer(J.REGIONS.EXT.SKILLS.Metadata.delayBetweenExecutions);
};

/**
 * Gets the region skills timer for this character.
 * @return {JABS_Timer}
 */
Game_Character.prototype.getRegionSkillsTimer = function()
{
  return this._j._regions._skills._timer;
};

/**
 * Extends {@link #update}.<br/>
 * Also handles region skills updates for the character.
 */
J.REGIONS.EXT.SKILLS.Aliased.Game_Character.set('update', Game_Character.prototype.update);
Game_Character.prototype.update = function()
{
  // perform original logic.
  J.REGIONS.EXT.SKILLS.Aliased.Game_Character.get('update')
    .call(this);

  // execute the various region skills if applicable.
  this.handleRegionSkills();
};

/**
 * Handles processing of the region states functionality.
 */
Game_Character.prototype.handleRegionSkills = function()
{
  // check to make sure we can even process region states for this character.
  if (!this.canHandleRegionSkills()) return;

  // grab the timer.
  const timer = this.getRegionSkillsTimer();

  // first, update it.
  timer.update();

  // now check if the timer is complete.
  if (timer.isTimerComplete())
  {
    // reset completed timers.
    timer.reset();

    // attempt to apply all the region states.
    this.executeRegionSkills();
  }
};

/**
 * Checks if this character should process their own region skills.
 * @return {boolean}
 */
Game_Character.prototype.canHandleRegionSkills = function()
{
  // if this character is a vehicle, then they cannot handle region skills.
  if (this.isVehicle()) return false;

  // if this character has no battler, then they cannot handle region skills.
  if (!this.hasJabsBattler()) return false;

  // they probably can have region skills executed!
  return true;
};

/**
 * Executes all relevant region skills based on their regionId.<br/>
 * Each tag rolls for its own proc through {@link #resolveRegionSkillProcCount}, and only a roll that landed goes on to
 * ready the dummy caster and cast: once per landing, at the coordinates of whoever is standing on the region.
 */
Game_Character.prototype.executeRegionSkills = function()
{
  // grab all the current region skills by this regionId.
  const regionSkillDatas = this.getRegionSkillsByCurrentRegionId();

  // if there are no region skills to execute, then there is nothing to do.
  if (regionSkillDatas.length === 0) return;

  // grab the battler associated with this character.
  const targetJabsBattler = this.getJabsBattler();

  // the battler standing on the region, whom every one of its skills is aimed at.
  const walkerBattler = targetJabsBattler.getBattler();

  // iterate over each of the region skills to execute it.
  regionSkillDatas.forEach(regionSkillData =>
  {
    // deconstruct the region skill data.
    const {
      skillId,
      casterId,
      isFriendly
    } = regionSkillData;

    // resolve how many times this proc's action should execute; a roll that landed nothing abandons the whole proc.
    const procCount = this.resolveRegionSkillProcCount(regionSkillData, walkerBattler);
    if (procCount === 0) return;

    // grab the current dummy for inspection.
    const currentDummyCaster = $jabsEngine.getMapDamageBattler();

    // validations for whether or not we need to update the dummy casting the skill.
    const hasDummyCaster = currentDummyCaster !== null && currentDummyCaster !== undefined;
    const correctCaster = hasDummyCaster && currentDummyCaster.getBattlerId() === casterId;
    const correctTeam = hasDummyCaster
      && currentDummyCaster.isFriendlyTeam(targetJabsBattler.getTeam()) === isFriendly;

    // make sure we're using the right dummy.
    if (!correctCaster || !correctTeam)
    {
      // we weren't using the right dummy, so update it.
      $jabsEngine.setMapDamageBattler(casterId, isFriendly);
    }

    // execute the skill once per success.
    for (let i = 0; i < procCount; i++)
    {
      $jabsEngine.forceMapAction(
        $jabsEngine.getMapDamageBattler(),
        skillId,
        false,
        targetJabsBattler.getX(),
        targetJabsBattler.getY(),
        true);
    }
  });
};

/**
 * Resolves how many times a region skill's proc executes against the battler standing on its region.<br/>
 * A hostile region is harm from the ground, so the walker's own fate is all that resists it, as
 * {@link JABS_Fate.resolveGroundHarmProcCount} describes: its curses give the hazard more chances to land, its lucky
 * rolls give it more to pass, and it lands at most once a tick. The caster enemy lends the skill its stats, never its
 * fate. A friendly region is a boon the walker reaches for, so it is the walker's own roll with the region's skill in
 * hand, and the walker's own fate overrides, Accumulate Mode and Encore count the landings.
 * @param {RegionSkillData} regionSkillData The region skill being rolled for.
 * @param {Game_Battler} walkerBattler The battler standing on the region.
 * @returns {number}
 */
Game_Character.prototype.resolveRegionSkillProcCount = function(regionSkillData, walkerBattler)
{
  // deconstruct the region skill data.
  const {
    skillId,
    chance,
    isFriendly
  } = regionSkillData;

  // a hostile region is harm from the ground, resisted by the walker's own fate alone.
  if (isFriendly === false) return JABS_Fate.resolveGroundHarmProcCount(walkerBattler, chance);

  // a friendly region is the walker's own roll, with the region's skill in hand.
  const skill = $dataSkills.at(skillId);
  const [ positiveRolls, negativeRolls ] = JABS_Fate.ownRolls(walkerBattler, skill);

  // count the landings by the walker's own fate overrides, Accumulate Mode and Encore.
  return RPGManager.resolveProcCount(walkerBattler, chance, positiveRolls, negativeRolls);
};

/**
 * Gets all {@link RegionSkillData}s associated with this character's current regionId.
 * @return {RegionSkillData[]}
 */
Game_Character.prototype.getRegionSkillsByCurrentRegionId = function()
{
  // grab the current regionId.
  const regionId = this.regionId();

  // return all found region states by the current regionId.
  return $gameMap.getRegionSkillsByRegionId(regionId);
};
//endregion Game_Character