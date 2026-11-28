//region Game_Actor
import ClassAptitudeManager from '../managers/ClassAptitudeManager.js';

/**
 * Extends {@link #initClassMembers}.<br/>
 * Also initializes the AP each class banks toward buying its skills.
 */
J.CLASS.EXT.APT.Aliased.Game_Actor.set('initClassMembers', Game_Actor.prototype.initClassMembers);
Game_Actor.prototype.initClassMembers = function()
{
  // perform original logic.
  J.CLASS.EXT.APT.Aliased.Game_Actor.get('initClassMembers')
    .call(this);

  /**
   * The AP each class has banked for this actor toward buying its skills, keyed by class id.
   *
   * Only ever filled while classes sell their skills. A class banks the AP the actor earns while wearing it, so
   * each balance is time spent in that class, waiting to be spent on what it teaches. A class with nothing
   * banked yet has no entry at all.
   * @type {Record<number, number>}
   */
  this._j._class._classAp = {};
};

/**
 * Gets the AP the given class has banked for this actor.
 *
 * Here for events to ask by script too- a trainer can check `$gameActors.actor(1).classAp(4) >= 500` in a
 * conditional branch before offering something.
 * @param {number} classId The id of the class whose AP is read.
 * @returns {number}
 */
Game_Actor.prototype.classAp = function(classId)
{
  return this._j._class._classAp[classId] ?? 0;
};

/**
 * Sets the AP the given class has banked for this actor.
 * @param {number} classId The id of the class whose AP is set.
 * @param {number} ap The AP the class now has banked.
 */
Game_Actor.prototype.setClassAp = function(classId, ap)
{
  this._j._class._classAp[classId] = ap;
};

/**
 * Determines whether this actor has learned everything the given class teaches.
 *
 * Here for events to ask by script- a trainer offering a class's next step checks this first, as
 * `$gameActors.actor(1).isClassMastered(2)` in a conditional branch.
 * @param {number} classId The id of the class being asked about.
 * @returns {boolean}
 */
Game_Actor.prototype.isClassMastered = function(classId)
{
  return ClassAptitudeManager.isMastered(this, classId);
};
//endregion Game_Actor