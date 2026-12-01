//region Game_Battler
/**
 * Whether this battler is a mutant: anything that is not just a regular enemy.<br/>
 * Only an enemy can be one, so every other battler answers false here, and {@link Game_Enemy#isMutant} gives an
 * enemy's own answer. Living on every battler is what lets anything ask the question of any target without first
 * checking what kind of battler it is holding.
 * @returns {boolean}
 */
Game_Battler.prototype.isMutant = function()
{
  return false;
};

/**
 * The bonus damage this battler deals to mutants, as a whole-number percent.<br/>
 * Read from every source the battler carries, gear, states, passives and all, so an accessory, a buff or a class can
 * each grant it without any of them needing to know about the others. Every source adds into the one bonus, and a
 * battler carrying none sits at 0.
 * @returns {number}
 */
Game_Battler.prototype.mutantDamageBonus = function()
{
  // every source this battler carries, wherever it comes from.
  const notes = this.getAllNotes();

  // add up every bonus against mutants among them.
  return RPGManager.getSumFromAllNotesByRegex(notes, J.PASSIVE.EXT.AFFIX.RegExp.MutantDamage);
};

/**
 * The multiplier this battler's damage takes against the given target for being a mutant.<br/>
 * Keyed on what the target is rather than on what the attack is made of, the same way a slayer bonus is. A target that
 * is not a mutant takes the hit at an even 1, the identity for the multiplication this feeds. A mutant takes this
 * battler's whole bonus on top of the hit.
 * @param {Game_Battler} target The target being struck.
 * @returns {number}
 */
Game_Battler.prototype.mutantDamageMultiplierAgainst = function(target)
{
  // a target that is not a mutant takes the hit as it is.
  if (target.isMutant() === false) return 1;

  // a mutant takes this battler's whole bonus, as a percent on top of the hit.
  const bonus = this.mutantDamageBonus();
  return 1 + (bonus / 100);
};
//endregion Game_Battler