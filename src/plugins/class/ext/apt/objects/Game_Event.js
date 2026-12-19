//region Game_Event
/**
 * Extends {@link meetsConditions}.<br/>
 * Also holds a page back until every class mastery it names has happened.
 *
 * This is how an event notices a class being mastered without watching for it: a page tagged with
 * `<pageClassMasteredCondition>` simply is not the event's page until the actor has learned everything the class
 * teaches, and the map looks at its pages again whenever a skill is learned.
 * @param {RPG_MapEventPage} page The page whose conditions are being checked.
 * @returns {boolean}
 */
J.CLASS.EXT.APT.Aliased.Game_Event.set('meetsConditions', Game_Event.prototype.meetsConditions);
Game_Event.prototype.meetsConditions = function(page)
{
  // perform original logic.
  const metOtherPageConditions = J.CLASS.EXT.APT.Aliased.Game_Event.get('meetsConditions')
    .call(this, page);

  // mastery only ever narrows a page, so a page already refused stays refused.
  if (metOtherPageConditions === false) return false;

  // grab every comment on the page that could carry a tag.
  const commentCommandList = Game_Event.getValidCommentCommandsFromPage(page);

  // the page waits on every mastery it names, so a single one still to come holds the whole page back.
  return commentCommandList
    .filter(Game_Event.isClassMasteredComment)
    .every(Game_Event.isClassMasteredCommentMet);
};

/**
 * Determines whether a comment command carries a class mastery page condition.
 * @param {RPG_EventListCommand} command The comment command being checked.
 * @returns {boolean}
 */
Game_Event.isClassMasteredComment = function(command)
{
  // a comment's text is its first and only parameter.
  const [ comment, ] = command.parameters;

  // it carries the condition when it matches the tag.
  return J.CLASS.EXT.APT.RegExp.PageClassMastered.test(comment);
};

/**
 * Determines whether the actor a mastery comment names has mastered the class it names.
 *
 * An actor or class the database lacks stops the game with an error rather than quietly keeping the page hidden
 * forever, since a tag naming one is a mistake in the event.
 * @param {RPG_EventListCommand} command A comment command already known to carry the tag.
 * @returns {boolean}
 */
Game_Event.isClassMasteredCommentMet = function(command)
{
  // a comment's text is its first and only parameter.
  const [ comment, ] = command.parameters;

  // the tag names the actor first, then the class.
  const [ , actorId, classId ] = J.CLASS.EXT.APT.RegExp.PageClassMastered.exec(comment);

  // ask that actor whether they have learned everything the class teaches.
  const actor = $gameActors.actor(Number(actorId));
  return actor.isClassMastered(Number(classId));
};
//endregion Game_Event