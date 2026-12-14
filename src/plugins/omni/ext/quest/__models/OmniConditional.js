//region OmniConditional
import OmniQuest from './OmniQuest.js';

/**
 * A condition read from a quest conditional tag, gating an event page or a single choice behind the state of a quest,
 * or of one of its objectives named by its key.
 */
class OmniConditional
{
  /**
   * The key of the quest this condition waits on.
   * @type {string}
   */
  questKey = String.empty;

  /**
   * The key of the objective this condition waits on, or an empty string when it waits on the quest itself.
   * @type {string}
   */
  objectiveKey = String.empty;

  /**
   * The state the quest, or the named objective, has to be in for this condition to be met.
   * @type {number}
   */
  state = OmniQuest.States.Inactive;

  /**
   * Constructor.
   * @param {string} questKey The key of the quest this condition waits on.
   * @param {string} objectiveKey The key of the objective this condition waits on, or an empty string for the quest.
   * @param {number} state The state the quest or the objective has to be in, one of {@link OmniQuest.States}.
   */
  constructor(questKey, objectiveKey, state)
  {
    this.questKey = questKey;
    this.objectiveKey = objectiveKey;
    this.state = state;
  }
}

export default OmniConditional;
//endregion OmniConditional