//region Game_Action
/**
 * Extends {@link #makeDamageValue}.<br/>
 * Also applies the subject's bonus damage against mutants, when the target is one. It wraps the finished number, so the
 * bonus scales the whole hit: elemental rates, critical, variance and guard alike.
 */
J.PASSIVE.EXT.AFFIX.Aliased.Game_Action.set('makeDamageValue', Game_Action.prototype.makeDamageValue);
Game_Action.prototype.makeDamageValue = function(target, critical)
{
  // perform original logic.
  const baseDamage = J.PASSIVE.EXT.AFFIX.Aliased.Game_Action.get('makeDamageValue')
    .call(this, target, critical);

  // apply the subject's bonus against mutants on top of the finished damage.
  return this.applyMutantDamageBonus(baseDamage, target);
};

/**
 * Applies this action's subject's bonus damage against mutants to the given damage.<br/>
 * Only harm is scaled: a heal landing on a mutant heals it no more than it would anything else, and a hit that lands
 * nothing has nothing to scale. A hit the bonus has no say in, against a regular enemy or from a subject carrying no
 * bonus, passes through exactly as it came. Everything else is scaled by the subject's multiplier against the target,
 * then rounded back to the whole number the engine deals damage in.
 * @param {number} baseDamage The damage the hit lands before this bonus, negative when it heals.
 * @param {Game_Battler} target The target being hit.
 * @returns {number}
 */
Game_Action.prototype.applyMutantDamageBonus = function(baseDamage, target)
{
  // a heal, or a hit that lands nothing, is never scaled.
  if (baseDamage <= 0) return baseDamage;

  // the bonus belongs to whoever is swinging, not to the skill being swung.
  const multiplier = this.subject()
    .mutantDamageMultiplierAgainst(target);

  // a hit the bonus has no say in passes through exactly as it came.
  if (multiplier === 1) return baseDamage;

  // scale the hit by the bonus.
  const scaledDamage = baseDamage * multiplier;

  // damage is dealt in whole numbers, so keep it one after scaling.
  return Math.round(scaledDamage);
};
//endregion Game_Action