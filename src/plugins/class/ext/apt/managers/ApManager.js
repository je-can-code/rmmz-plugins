//region ApManager
import ClassAptitudeManager from './ClassAptitudeManager.js';

/**
 * Extends {@link ApManager.acquisitionMethod}.<br/>
 * Claims every class for buying, once classes sell their skills.
 * @param {Game_Actor} actor The actor the source teaches.
 * @param {string} sourceKey The stable key of the source being asked about.
 * @returns {string}
 */
J.CLASS.EXT.APT.Aliased.ApManager.set('acquisitionMethod', ApManager.acquisitionMethod);
ApManager.acquisitionMethod = function(actor, sourceKey)
{
  // perform original logic.
  const method = J.CLASS.EXT.APT.Aliased.ApManager.get('acquisitionMethod')
    .call(this, actor, sourceKey);

  // a class selling its skills is bought from, whatever it would have been otherwise.
  if (ClassAptitudeManager.isClaimedForBuying(sourceKey) === true) return ClassAptitudeManager.BUY_METHOD;

  return method;
};

/**
 * Extends {@link ApManager.applyApToSource}.<br/>
 * Also banks the AP a class selling its skills collects, toward buying them.
 *
 * J-Aptitude leaves a bought source untouched, since it only fills the skills of a source that is earned. This
 * is the one place every award reaches a source, plain AP and typed AP's untyped share alike, so it is where a
 * class's bank is paid into.
 * @param {Game_Actor} actor The actor gaining AP.
 * @param {string} sourceKey The stable key for this source.
 * @param {AptitudeTeachable[]} teachables The skills this source teaches.
 * @param {number} amount The AP awarded for this tick.
 * @param {string} cause The cause string for debugging/toasts.
 */
J.CLASS.EXT.APT.Aliased.ApManager.set('applyApToSource', ApManager.applyApToSource);
ApManager.applyApToSource = function(actor, sourceKey, teachables, amount, cause)
{
  // perform original logic.
  J.CLASS.EXT.APT.Aliased.ApManager.get('applyApToSource')
    .call(this, actor, sourceKey, teachables, amount, cause);

  // only a class bought from banks what it collects.
  if (ClassAptitudeManager.isBoughtClassSource(actor, sourceKey) === false) return;

  // bank it with the class, toward whichever of its skills the actor buys.
  ClassAptitudeManager.bankAp(actor, sourceKey, amount);
};
//endregion ApManager