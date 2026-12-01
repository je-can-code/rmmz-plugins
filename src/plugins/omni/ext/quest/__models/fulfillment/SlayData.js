//region SlayData
/**
 * The data representing the fulfillment requirements for slay-based objectives.<br/>
 * A slay either names one enemy by its id, or hunts mutants: enemies that are not just regular ones, as
 * J-Passive-Affix decides. A mutant hunt can narrow itself with a minimum stripe tier, a list of affixes, or both, and
 * every narrowing it sets must hold for a kill to count.
 */
class SlayData
{
  id = -1;
  amount = 0;

  /**
   * The lowest stripe tier a slain mutant must wear to count, or 0 when any stripe, or none, will do.
   * @type {number}
   */
  minTier = 0;

  /**
   * Whether or not this slay hunts mutants of any kind, without narrowing them any further.
   * @type {boolean}
   */
  mutant = false;

  /**
   * The affix states a slain mutant must wear at least one of to count, or empty when any affix will do.
   * @type {number[]}
   */
  stateIds = [];

  /**
   * The text naming what a mutant hunt is after, shown where a slay naming an enemy would show its name.
   * @type {string}
   */
  label = String.empty;
}

export default SlayData;
//endregion SlayData