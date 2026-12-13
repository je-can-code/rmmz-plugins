//region OmniObjective
import OmniObjectiveLogs from './OmniObjectiveLogs.js';
import OmniFulfillmentData from './OmniFulfillmentData.js';
/**
 * A class representing the data shape of a single objective on a quest.
 */
class OmniObjective
{
  /**
   * The various types that a quest objective can be.
   * <pre>
   *     Indiscriminate: -1
   *     Destination: 0
   *     Fetch: 1
   *     Slay: 2
   *     Quest: 3
   * </pre>
   */
  static Types = {
    /**
     * An objective that is of type "indiscriminate" means that it does not have any known fulfillment criteria as far
     * as the player is concerned, and thus must be manually handled by the developer with events and/or plugin
     * commands.
     */
    Indiscriminate: "Indiscriminate",

    /**
     * An objective that is of type "destination" means that to fulfill the objective, the player must arrive at a
     * particular mapId, usually within a set of coordinates on a given map. These types of quests will stop being
     * monitored once the objective has been achieved.
     */
    Destination: "Destination",

    /**
     * An objective that is of type "fetch" means that to fulfill the objective, the player must acquire one or more of
     * a specified item/weapon/armor in their inventory at a given time. These types of quests are perpetually monitored
     * until the quest is turned in, so the objective can potentially go in and out of a "completed" state.
     */
    Fetch: "Fetch",

    /**
     * An objective that is of type "slay" means that to fulfill the objective, the player must defeat one or more of a
     * specified enemy after the objective has been made active. Once the enemy has been defeated X times, the objective
     * will be identified as completed and will cease being monitored.
     */
    Slay: "Slay",

    /**
     * An objective that is of type "quest" means that to fulfill the objective, the player must fully complete another
     * quest. Once the quest in question is completed, this objective will also be completed, however, if the target
     * quest is failed, this objective will be considered failed as well, usually resulting in the quest this objective
     * belonging to being considered failed.
     */
    Quest: "Quest",
  }

  /**
   * The various states that an objective can be in.
   * <pre>
   *     Inactive: 0
   *     Active: 1
   *     Completed: 2
   *     Failed: 3
   *     Missed: 4
   * </pre>
   * @type {{Active: number, Failed: number, Completed: number, Inactive: number, Missed: number}}
   */
  static States = {
    /**
     * When an objective is in the "inactive" state, it means it has yet to be discovered by the player so it will not
     * show up in the questopedia.
     */
    Inactive: 0,

    /**
     * When an objective is in the "active" state, it means it is currently being tracked, whatever the objective is.
     */
    Active: 1,

    /**
     * When an objective is in the "completed" state, it means it was was successfully completed and the next objective
     * in the quest should be or already is activated.
     */
    Completed: 2,

    /**
     * When an objective is in the "failed" state, it means it was activated, but the fulfillment critera were not met.
     * Typically a failed objective means the quest is a failure.
     */
    Failed: 3,

    /**
     * When an objective is in the "missed" state, it means it was activated either intentionally or otherwise, and the
     * fulfillment criteria were not met. However, missed objectives typically don't fail quests.
     */
    Missed: 4,
  }

  static FetchTypes = {
    /**
     * The default state for a fetch objective before a real type has been chosen.
     */
    Unset: -1,
    Item: 0,
    Weapon: 1,
    Armor: 2,
  }

  //region properties
  /**
   * The key naming this objective within its quest, like `ask-millie`. Events, scripts and tags name an objective by
   * this key, so it is unique within its quest, made only of letters, digits, underscores, dots and dashes, and never
   * one of the five state words (`inactive`, `active`, `completed`, `failed`, `missed`), since a tag naming a state
   * word in that slot means the quest's own state.<br/>
   * The key only names the objective. Where it sits in its quest's list of objectives is what orders it, so moving an
   * objective in the list never changes what anything that names it points at.
   * @type {string}
   */
  key = String.empty;

  /**
   * The type of objective this is, defining how the fulfillment criteria is monitored.
   * @type {number}
   */
  type = OmniObjective.Types.Indiscriminate;

  /**
   * The contextual description that will be displayed in the objective itself regarding why the objective should be
   * completed.
   * @type {string}
   */
  description = String.empty;

  /**
   * The log information associated with the different states of this objective.
   * @type {OmniObjectiveLogs}
   */
  logs = null;

  /**
   * The various data points that define how the objective can be fulfilled.
   * @type {OmniFulfillmentData}
   */
  fulfillment = null;

  /**
   * Whether or not this objective is hidden by default.
   * @type {boolean}
   */
  hiddenByDefault = true;

  /**
   * Whether or not this objective is considered "optional", in that it is not strictly required to complete the parent
   * quest. Typically these objectives will end up "missed" if not completed rather than "failed".
   * @type {boolean}
   */
  isOptional = false;

  //endregion properties

  /**
   * Constructor.
   * @param {string} key The key naming this objective within its quest.
   * @param {number} type The common classification of this objective.
   * @param {string} description The contextural description of this objective.
   * @param {OmniObjectiveLogs} logs The log information associated with the different states of this objective.
   * @param {OmniFulfillmentData} fulfillment The fulfillment data for this objective.
   * @param {boolean=} hiddenByDefault Whether or not this objective will be hidden upon activating the parent quest.
   * @param {boolean=} isOptional Whether or not this objective is optional for its parent quest.
   */
  constructor(key, type, description, logs, fulfillment, hiddenByDefault = true, isOptional = false)
  {
    this.key = key;
    this.type = type;
    this.description = description;
    this.logs = logs;
    this.fulfillment = fulfillment;

    // assign hidden by default on this instance for callers.
    this.hiddenByDefault = hiddenByDefault;
    this.isOptional = isOptional;
  }

  /**
   * The various fulfillment string templates that are re-used based on the type of template the objective is. For each
   * of the {@link OmniObjective.Types}, the expected templateDetails shape varies as described below.
   * <pre>
   *   Indiscriminate: Should be a single string representing what the UI will display for this objective.
   *   Destination: Should be three elements, a string destination, and the x,y coordinates as numbers.
   *   Fetch: Should be the number to fetch, and the thing to fetch the number of.
   *   Slay: Should be the number to defeat, and the text naming what to defeat that many of.
   *   Quest: Should be the name of the quest or some other clue to fulfill the objective.
   * </pre>
   * @param {number} type The type that aligns with one of {@link OmniObjective.Types}.
   * @param {(string|number)[]} templateDetails The details plugged into the template; the slots vary by type.
   * @returns {string} The templated fulfillment for this objective.
   */
  static FulfillmentTemplate(type, templateDetails)
  {
    switch (type)
    {
      case OmniObjective.Types.Indiscriminate:
        return templateDetails.at(0);

      case OmniObjective.Types.Destination:
        return `Navigate to ${templateDetails.at(0)} at [${templateDetails.at(1)}, ${templateDetails.at(2)}].`;

      case OmniObjective.Types.Fetch:
        return `Acquire \\*${templateDetails.at(0)}\\* ${templateDetails.at(1)}.`;

      case OmniObjective.Types.Slay:
        return `Defeat \\*${templateDetails.at(0)}\\* ${templateDetails.at(1)}.`;

      case OmniObjective.Types.Quest:
        return `Complete the other quest(s): ${templateDetails.at(0)}.`;

      default:
        return 'This objective is not defined.';
    }

  }
}

export default OmniObjective;
//endregion OmniObjective