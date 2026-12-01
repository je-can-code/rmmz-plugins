//region Game_Party
/**
 * The actorIds that correlate with elemental actors in regards to Chef Adventure.
 * @type {number[]}
 */
Game_Party.ELEMENTAL_ALLY_ACTOR_IDS = [ 3, 4, 5, 6 ];

/**
 * Gets all current actors that are just the elemental variety.
 * @returns {Game_Actor[]}
 */
Game_Party.prototype.elementalActors = function()
{
  return $gameParty.battleMembers()
    .filter(member => Game_Party.ELEMENTAL_ALLY_ACTOR_IDS.contains(member.actorId()));
};

/**
 * Gets all current JABS Battlers that are just the elemental variety.
 * @returns {JABS_Battler[]}
 */
Game_Party.prototype.elementalJabsBattlers = function()
{
  // a filter function for identifying if a jabs battler is also an elemental ally in the context of CA.
  const filtering = jabsBattler =>
  {
    // grab the actor's id of this jabs battler.
    const actorId = jabsBattler.getBattler()
      .actorId();

    // identify if the actor id is among the known elemental actor id list.
    // return what we found.
    return Game_Party.ELEMENTAL_ALLY_ACTOR_IDS.includes(actorId);
  };

  // filter the battlers to only the elemental ones that are currently unlocked.
  // return what was found.
  return JABS_AiManager.getActorBattlers()
    .filter(filtering, this);
};

/**
 * Determine if the leader is the given actorId.
 * @param {number} actorId The actor id to compare the leader's actor id with.
 * @returns {boolean} True if the leader is the same actor as the designated id, false otherwise.
 */
Game_Party.prototype.isLeaderActor = function(actorId)
{
  // determine if the leader is the same as the designated actor.
  return this.leader()
    .actorId() === actorId;
};

/**
 * Whether or not anyone out on the field with the party carries a lure for the named.<br/>
 * Only battle members count, the ones actually out there with the leader: a lure left on someone sitting in reserve
 * draws nothing out. One member carrying it is enough for the whole party.
 * @returns {boolean}
 */
Game_Party.prototype.hasNamedLure = function()
{
  // one member out on the field carrying a lure is enough.
  return this.battleMembers()
    .some(member => member.hasNamedLure());
};
//endregion Game_Party