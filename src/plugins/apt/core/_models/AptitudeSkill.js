//region AptitudeSkill
/**
 * The structure of an object and the skill that was learned.
 */
class AptitudeSkill
{
  /**
   * Constructor.
   * @param {skillId} skillId The skill id that was learned.
   * @param {boolean} [learned] Whether or not the skill was learned; defaults to false.
   */
  constructor(skillId, learned = false)
  {
    /**
     * The skill id that was learned.
     * @type {number}
     */
    this.skillId = skillId;

    /**
     * Whether or not this aptitude skill is learned.
     * @type {boolean}
     */
    this.learned = learned;

    /**
     * The "type:id" key of the aptitude that this skill was learned from.
     * @type {string}
     */
    this._learnedFrom = String.empty;
  }

  /**
   * Learns the skill.
   *
   * Only the source's key is kept, rather than anything the source has counted toward the skill. A source
   * taught some way other than earning may never have counted AP toward it at all.
   * @param {string} learnedFrom The key of the aptitude source this skill was learned from.
   */
  learnSkill(learnedFrom)
  {
    // flag the aptitude as learned.
    this.learned = true;

    // identify what aptitude it was learned from.
    this._learnedFrom = learnedFrom;
  }

  /**
   * Forgets the skill.
   */
  forgetSkill()
  {
    // flag the aptitude as not learned.
    this.learned = false;

    // clear the aptitude that it was learned from.
    this._learnedFrom = String.empty;
  }

  /**
   * Gets the key of the aptitude that this skill was learned from.
   * @returns {string}
   */
  learnedFrom()
  {
    // TODO: map this to something meaningful for output.
    return this._learnedFrom;
  }
}

SerializableRegistry.register(AptitudeSkill);

export default AptitudeSkill;
//endregion AptitudeSkill