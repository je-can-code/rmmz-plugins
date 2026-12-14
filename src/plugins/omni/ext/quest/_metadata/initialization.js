/* eslint-disable max-len */
//region initialization
import J_QUEST_PluginMetadata from './_pluginMetadata.js';

/**
 * The core where all of my extensions live: in the `J` object.
 */
globalThis.J ||= {};

//region version checks
(() =>
{
  const requiredBaseVersion = '3.2.0';
  const hasBaseRequirement = J.BASE.Helpers.satisfies(J.BASE.Metadata.Version, requiredBaseVersion);
  if (hasBaseRequirement === false)
  {
    throw new Error(`Either missing J-Base or has a lower version than the required: ${requiredBaseVersion}`);
  }

  const requiredOmniVersion = '1.0.0';
  const hasOmniRequirement = J.BASE.Helpers.satisfies(J.OMNI.Metadata.version.version(), requiredOmniVersion);
  if (hasOmniRequirement === false)
  {
    throw new Error(`Either missing J-Omnipedia or has a lower version than the required: ${requiredOmniVersion}`);
  }
})();
//endregion version check

/**
 * The plugin umbrella that governs all extensions related to the parent.
 */
J.OMNI.EXT ||= {};

/**
 * The plugin umbrella that governs all things related to this plugin.
 */
J.OMNI.EXT.QUEST = {};

/**
 * The metadata associated with this plugin.
 */
J.OMNI.EXT.QUEST.Metadata = new J_QUEST_PluginMetadata(__PLUGIN_NAME__, __PLUGIN_VERSION__);

/**
 * A collection of all aliased methods for this plugin.
 */
J.OMNI.EXT.QUEST.Aliased = {};
J.OMNI.EXT.QUEST.Aliased.DataManager = new Map();
J.OMNI.EXT.QUEST.Aliased.Game_Enemy = new Map();
J.OMNI.EXT.QUEST.Aliased.Game_Event = new Map();
J.OMNI.EXT.QUEST.Aliased.Game_Interpreter = new Map();
J.OMNI.EXT.QUEST.Aliased.Game_Map = new Map();
J.OMNI.EXT.QUEST.Aliased.Game_Party = new Map();
J.OMNI.EXT.QUEST.Aliased.Game_System = new Map();
J.OMNI.EXT.QUEST.Aliased.JABS_StandardController = new Map();
J.OMNI.EXT.QUEST.Aliased.Scene_Omnipedia = new Map();
J.OMNI.EXT.QUEST.Aliased.Window_OmnipediaList = new Map();
J.OMNI.EXT.QUEST.Aliased.Window_JabsRemapActions = new Map();

/**
 * All regular expressions used by this plugin.
 */
J.OMNI.EXT.QUEST.RegExp = {};

/**
 * Gates an event page behind a quest being active.
 *
 * <pre>
 * Structure:
 *  <pageQuestCondition:[QUEST_KEY]>
 *
 * Example:
 *  <pageQuestCondition:[main-004]>
 *
 * Translation:
 *  This page is valid while the quest "main-004" is active.
 * </pre>
 * @type {RegExp}
 */
J.OMNI.EXT.QUEST.RegExp.EventQuest = /<pageQuestCondition: ?\[([\w.-]+)]>/i;

/**
 * Gates an event page behind a quest being in a given state.<br/>
 * A state word in the second slot always means the quest's own state, never an objective: no objective key may be one
 * of the five state words, and the tag parser tries this shape before {@link EventQuestObjective}, which would match
 * a state word as well.
 *
 * <pre>
 * Structure:
 *  <pageQuestCondition:[QUEST_KEY, STATE]>
 *
 * Example:
 *  <pageQuestCondition:[main-004, completed]>
 *
 * Translation:
 *  This page is valid while the quest "main-004" is completed.
 * </pre>
 * @type {RegExp}
 */
J.OMNI.EXT.QUEST.RegExp.EventQuestState = /<pageQuestCondition: ?\[([\w.-]+), ?(inactive|active|completed|failed|missed)]>/i;

/**
 * Gates an event page behind one of a quest's objectives being active, the objective named by its key.
 *
 * <pre>
 * Structure:
 *  <pageQuestCondition:[QUEST_KEY, OBJECTIVE_KEY]>
 *
 * Example:
 *  <pageQuestCondition:[main-004, ask-millie]>
 *
 * Translation:
 *  This page is valid while the objective "ask-millie" of the quest "main-004" is active.
 * </pre>
 * @type {RegExp}
 */
J.OMNI.EXT.QUEST.RegExp.EventQuestObjective = /<pageQuestCondition: ?\[([\w.-]+), ?([\w.-]+)]>/i;

/**
 * Gates an event page behind one of a quest's objectives being in a given state, the objective named by its key.
 *
 * <pre>
 * Structure:
 *  <pageQuestCondition:[QUEST_KEY, OBJECTIVE_KEY, STATE]>
 *
 * Example:
 *  <pageQuestCondition:[main-004, ask-millie, completed]>
 *
 * Translation:
 *  This page is valid while the objective "ask-millie" of the quest "main-004" is completed.
 * </pre>
 * @type {RegExp}
 */
J.OMNI.EXT.QUEST.RegExp.EventQuestObjectiveForState = /<pageQuestCondition: ?\[([\w.-]+), ?([\w.-]+), ?(inactive|active|completed|failed|missed)]>/i;

/**
 * Gates a single "Show Choices" branch behind a quest being active.
 *
 * <pre>
 * Structure:
 *  <choiceQuestCondition:[QUEST_KEY]>
 *
 * Example:
 *  <choiceQuestCondition:[main-004]>
 *
 * Translation:
 *  This choice is shown while the quest "main-004" is active.
 * </pre>
 * @type {RegExp}
 */
J.OMNI.EXT.QUEST.RegExp.ChoiceQuest = /<choiceQuestCondition: ?\[([\w.-]+)]>/i;

/**
 * Gates a single "Show Choices" branch behind a quest being in a given state.<br/>
 * As with {@link EventQuestState}, a state word in the second slot always means the quest's own state, and the tag
 * parser tries this shape before {@link ChoiceQuestObjective}.
 *
 * <pre>
 * Structure:
 *  <choiceQuestCondition:[QUEST_KEY, STATE]>
 *
 * Example:
 *  <choiceQuestCondition:[main-004, completed]>
 *
 * Translation:
 *  This choice is shown while the quest "main-004" is completed.
 * </pre>
 * @type {RegExp}
 */
J.OMNI.EXT.QUEST.RegExp.ChoiceQuestState = /<choiceQuestCondition: ?\[([\w.-]+), ?(inactive|active|completed|failed|missed)]>/i;

/**
 * Gates a single "Show Choices" branch behind one of a quest's objectives being active, the objective named by its key.
 *
 * <pre>
 * Structure:
 *  <choiceQuestCondition:[QUEST_KEY, OBJECTIVE_KEY]>
 *
 * Example:
 *  <choiceQuestCondition:[main-004, ask-millie]>
 *
 * Translation:
 *  This choice is shown while the objective "ask-millie" of the quest "main-004" is active.
 * </pre>
 * @type {RegExp}
 */
J.OMNI.EXT.QUEST.RegExp.ChoiceQuestObjective = /<choiceQuestCondition: ?\[([\w.-]+), ?([\w.-]+)]>/i;

/**
 * Gates a single "Show Choices" branch behind one of a quest's objectives being in a given state, the objective named
 * by its key.
 *
 * <pre>
 * Structure:
 *  <choiceQuestCondition:[QUEST_KEY, OBJECTIVE_KEY, STATE]>
 *
 * Example:
 *  <choiceQuestCondition:[main-004, ask-millie, completed]>
 *
 * Translation:
 *  This choice is shown while the objective "ask-millie" of the quest "main-004" is completed.
 * </pre>
 * @type {RegExp}
 */
J.OMNI.EXT.QUEST.RegExp.ChoiceQuestObjectiveForState = /<choiceQuestCondition: ?\[([\w.-]+), ?([\w.-]+), ?(inactive|active|completed|failed|missed)]>/i;
//endregion initialization