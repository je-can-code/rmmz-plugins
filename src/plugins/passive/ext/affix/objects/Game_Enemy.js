//region Game_Enemy
/**
 * Computes the combined reward multiplier for a given reward type by scanning
 * both the enemy's database note and all currently applied states.
 * Multiple sources stack multiplicatively.
 * @param {string} rewardType The reward type key: exp, gold, sdp, ap, or drops.
 * @returns {number} The combined multiplier (1.0 when no tags are present).
 */
Game_Enemy.prototype.getRewardMultiplierByType = function(rewardType)
{
  // start with a neutral multiplier.
  let multiplier = 1.0;

  // check the enemy's database note for a base multiplier on this reward type.
  const enemyMultipliers = this.enemy().rewardMultipliers;
  if (enemyMultipliers.has(rewardType))
  {
    multiplier *= enemyMultipliers.get(rewardType);
  }

  // walk all states currently on this enemy and multiply in any matching reward tags.
  this.allStates().forEach(state =>
  {
    const stateMultipliers = state.rewardMultipliers;
    if (stateMultipliers.has(rewardType))
    {
      multiplier *= stateMultipliers.get(rewardType);
    }
  });

  return multiplier;
};

/**
 * Extends {@link Game_Enemy.prototype.getDropMultiplierBonus}.<br/>
 * Folds in any reward multipliers for the "drops" type from this enemy's note and states.
 * @returns {number} The adjusted drop multiplier.
 */
J.PASSIVE.EXT.AFFIX.Aliased.Game_Enemy.set('getDropMultiplierBonus', Game_Enemy.prototype.getDropMultiplierBonus);
Game_Enemy.prototype.getDropMultiplierBonus = function()
{
  // perform original logic.
  const base = J.PASSIVE.EXT.AFFIX.Aliased.Game_Enemy.get('getDropMultiplierBonus')
    .call(this);

  // apply any reward multiplier tags for the drops type.
  const rewardMultiplier = this.getRewardMultiplierByType('drops');

  return base * rewardMultiplier;
};

//region mutants
/**
 * Whether or not this enemy is a named, one of a kind rather than one of many.
 * @returns {boolean}
 */
Game_Enemy.prototype.isNamed = function()
{
  return this.enemy().isNamed;
};

/**
 * The stripe tier this enemy wears, read off its first enemy-prefix passive state.<br/>
 * A tiered prefix, Origin up to Elysian, is what draws the colored stripe beside an enemy's name, so this is the
 * number to ask about for "a striped enemy of tier N or better". An enemy without one sits at 0.
 * @returns {number}
 */
Game_Enemy.prototype.stripeTier = function()
{
  return J.PASSIVE.EXT.AFFIX.Helpers.resolvePassiveTierRank(this);
};

/**
 * Whether or not this enemy wears at least one of the given affix states.<br/>
 * An affix is worn as a passive state, so the passive list is the only place one can be.
 * @param {number[]} stateIds The ids of the affix states to look for.
 * @returns {boolean}
 */
Game_Enemy.prototype.hasAnyAffixState = function(stateIds)
{
  return this.getPassiveStateIds()
    .some(stateId => stateIds.includes(stateId));
};

/**
 * Whether or not this enemy wears any affix at all, a prefix or a suffix.<br/>
 * What counts as an affix is the same answer the affix roll itself uses, so the two can never disagree.
 * @returns {boolean}
 */
Game_Enemy.prototype.hasAnyAffix = function()
{
  return this.getPassiveStateIds()
    .some(stateId => J.PASSIVE.EXT.AFFIX.Metadata.isAffixStateId(stateId));
};

/**
 * Whether or not this enemy is inanimate where it stands.<br/>
 * The map event an enemy stands on can say so on its page, and the event's say wins over the database row's. Its JABS
 * battler read both when it was built, so this asks the battler. An enemy with no battler on the map, such as one only
 * being looked at in a menu, can only go by its row.
 * @returns {boolean}
 */
Game_Enemy.prototype.isInanimateOnMap = function()
{
  // find the battler this enemy is on the map, if it is on the map at all.
  const jabsBattler = JABS_AiManager.getBattlerByUuid(this.getUuid());

  // an enemy with no battler on the map can only go by its row.
  if (jabsBattler === undefined) return this.isInanimate();

  // the battler carries the event's say, with the row behind it.
  return jabsBattler.isInanimate();
};

/**
 * Whether or not this enemy is a mutant, which is anything that is not just a regular enemy.<br/>
 * A named always is, even an inanimate one, because it is one of a kind. Otherwise an inanimate enemy never is, so
 * grass, trees, ore and hazards stay out of the hunt even when they wear an affix, whether their row or their map event
 * says so. Anything else is a mutant once it wears an affix, prefix or suffix, which covers every striped enemy. Any
 * battler that is not an enemy answers false instead, through {@link Game_Battler#isMutant}.
 * @returns {boolean}
 */
Game_Enemy.prototype.isMutant = function()
{
  // a named is never a regular enemy.
  if (this.isNamed() === true) return true;

  // an inanimate thing is never part of the hunt.
  if (this.isInanimateOnMap() === true) return false;

  // anything else is a mutant once it wears an affix.
  return this.hasAnyAffix();
};
//endregion mutants
//endregion Game_Enemy