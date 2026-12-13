//region Game_Event
import QuestManager from './../managers/QuestManager.js';
import OmniQuest from './../__models/OmniQuest.js';
import OmniConditional from './../__models/OmniConditional.js';

/**
 * Extends {@link meetsConditions}.<br/>
 * Also includes the custom conditions that relate to a quest.
 * @param {any} page The page driving this step.
 * @returns {boolean}
 */
J.OMNI.EXT.QUEST.Aliased.Game_Event.set('meetsConditions', Game_Event.prototype.meetsConditions);
Game_Event.prototype.meetsConditions = function(page)
{
  // check original conditions.
  // perform original logic.
  const metOtherPageConditions = J.OMNI.EXT.QUEST.Aliased.Game_Event.get('meetsConditions')
    .call(this, page);

  // if other conditions aren't met, then quest conditions don't override that.
  if (!metOtherPageConditions) return false;

  // grab the list of valid comments.
  const commentCommandList = Game_Event.getValidCommentCommandsFromPage(page);

  // there aren't any comments on this event at all.
  if (commentCommandList.length === 0) return true;

  // gather all quest comments from the comment commands of this event.
  const questConditionals = Game_Event.toQuestConditionals(commentCommandList);

  // if there are none, then this event is fine to proceed!
  if (questConditionals.length === 0) return true;

  // determine if all the quest conditionals are satisfied.
  return questConditionals.every(Game_Event.questConditionalMet, this);
};

/**
 * Filters the comment commands to only quest conditionals- should any exist in the collection.
 * @param {RPG_EventListCommand[]} commentCommandList The comment commands to potentially convert to conditionals.
 * @returns {OmniConditional[]}
 */
Game_Event.toQuestConditionals = function(commentCommandList)
{
  // gather all quest comments from the comment commands of this event.
  const questCommentCommands = commentCommandList
    .filter(Game_Event.filterCommentCommandsByEventQuestConditional, this);

  // if there are no quest conditionals available for parsing, don't bother.
  if (questCommentCommands.length === 0) return [];

  // map all the quest conditionals from the parsed regex.
  return questCommentCommands.map(Game_Event.toQuestConditional, this);
};

/**
 * Converts a known comment event command into a conditional for quest control, from either an event page's tag or a
 * choice's tag.<br/>
 * The shapes are tried from the most specific down, and the quest-state shape before the objective shape: both carry
 * a single word in the second slot, and a state word there always means the quest's own state, never an objective.
 * Each conditional is built from the captures of the shape that matched, so a key is always read as written.
 * @param {RPG_EventListCommand} commentCommand The comment command to parse into a conditional.
 * @returns {OmniConditional}
 */
Game_Event.toQuestConditional = function(commentCommand)
{
  // shorthand the comment into a variable.
  const [ comment, ] = commentCommand.parameters;

  // grab every shape a quest conditional can take, on an event page and in a choice.
  const {
    EventQuest,
    EventQuestState,
    EventQuestObjective,
    EventQuestObjectiveForState,
    ChoiceQuest,
    ChoiceQuestState,
    ChoiceQuestObjective,
    ChoiceQuestObjectiveForState,
  } = J.OMNI.EXT.QUEST.RegExp;

  // check if its a "while this objective of this quest is in this state" condition.
  const objectiveForState = EventQuestObjectiveForState.exec(comment) ?? ChoiceQuestObjectiveForState.exec(comment);
  if (objectiveForState !== null)
  {
    // the named objective has to be in the named state.
    const [ , questKey, objectiveKey, state ] = objectiveForState;
    const targetState = OmniQuest.FromStringToStateId(state);
    return new OmniConditional(questKey, objectiveKey, targetState);
  }

  // check if its a "while this quest is in this state" condition, before a state word could read as an objective.
  const questForState = EventQuestState.exec(comment) ?? ChoiceQuestState.exec(comment);
  if (questForState !== null)
  {
    // the quest itself has to be in the named state.
    const [ , questKey, state ] = questForState;
    const targetState = OmniQuest.FromStringToStateId(state);
    return new OmniConditional(questKey, String.empty, targetState);
  }

  // check if its a "while this objective of this quest is active" condition.
  const objective = EventQuestObjective.exec(comment) ?? ChoiceQuestObjective.exec(comment);
  if (objective !== null)
  {
    // the named objective has to be active.
    const [ , questKey, objectiveKey ] = objective;
    return new OmniConditional(questKey, objectiveKey, OmniQuest.States.Active);
  }

  // check if its a basic "while this quest is active" condition.
  const quest = EventQuest.exec(comment) ?? ChoiceQuest.exec(comment);
  if (quest !== null)
  {
    // the quest itself has to be active.
    const [ , questKey ] = quest;
    return new OmniConditional(questKey, String.empty, OmniQuest.States.Active);
  }

  // only comments already known to carry a quest conditional belong here.
  throw new Error(`unknown quest conditional tag: ${comment}`);
};

/**
 * A filter function for only including comment event commands relevant to quests.
 * @param {RPG_EventListCommand} command The command being evaluated.
 * @returns {boolean}
 */
Game_Event.filterCommentCommandsByEventQuestConditional = function(command)
{
  // identify the actual comment being evaluated.
  const [ comment, ] = command.parameters;

  // in case the command isn't even valid for comment-validation.
  if (!comment) return false;

  // extract the types of regex we will be considering.
  const {
    EventQuest,
    EventQuestState,
    EventQuestObjective,
    EventQuestObjectiveForState
  } = J.OMNI.EXT.QUEST.RegExp;
  return [ EventQuest, EventQuestState, EventQuestObjective, EventQuestObjectiveForState, ]
    .some(regex => regex.test(comment));
};

/**
 * A filter function for only including comment event commands relevant to quests.
 * @param {RPG_EventListCommand} command The command being evaluated.
 * @returns {boolean}
 */
Game_Event.filterCommentCommandsByChoiceQuestConditional = function(command)
{
  // identify the actual comment being evaluated.
  const [ comment, ] = command.parameters;

  // in case the command isn't even valid for comment-validation.
  if (!comment) return false;

  // extract the types of regex we will be considering.
  const {
    ChoiceQuest,
    ChoiceQuestState,
    ChoiceQuestObjective,
    ChoiceQuestObjectiveForState
  } = J.OMNI.EXT.QUEST.RegExp;
  return [ ChoiceQuest, ChoiceQuestState, ChoiceQuestObjective, ChoiceQuestObjectiveForState, ]
    .some(regex => regex.test(comment));
};

/**
 * Evaluates a {@link OmniConditional} to see if its requirements are currently met.
 * @param {OmniConditional} questConditional The quest conditional to evaluate satisfaction of.
 * @returns {boolean}
 */
Game_Event.questConditionalMet = function(questConditional)
{
  // grab reference to this quest.
  const quest = QuestManager.quest(questConditional.questKey);

  // a conditional naming an objective waits on that objective.
  if (questConditional.objectiveKey !== String.empty)
  {
    // validate the quest objective is in the target state- which defaults to active.
    return quest.isObjectiveInState(questConditional.state, questConditional.objectiveKey);
  }

  // a conditional naming no objective waits on the quest itself being in the target state.
  return quest.state === questConditional.state;
};
//endregion Game_Event