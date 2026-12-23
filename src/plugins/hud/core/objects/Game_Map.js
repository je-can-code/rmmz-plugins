//region Game_Map
/**
 * Extends {@link #setupStartingEvent}.<br/>
 * Also takes the hud back from whichever event was holding it.
 *
 * The map only ever goes looking for the next event while its own interpreter is idle- the engine's own interpreter
 * update asks once a run has ended, and the player only sets events off while none is running. So a held event has
 * always finished by the time this is called, and an event this sets up has not run a single command yet. Letting
 * go here is what keeps a hold from carrying into the next event, even one the engine starts in the very same frame
 * the held one ends.
 * @returns {boolean} True if an event was set up to start running, false otherwise.
 */
J.HUD.Aliased.Game_Map.set('setupStartingEvent', Game_Map.prototype.setupStartingEvent);
Game_Map.prototype.setupStartingEvent = function()
{
  // perform original logic.
  const eventStarted = J.HUD.Aliased.Game_Map.get('setupStartingEvent')
    .call(this);

  // whatever held the hud has finished, and whatever starts next has to take the hud for itself.
  $hudManager.releaseEventHold();

  // hand back whether an event was set up to start running.
  return eventStarted;
};
//endregion Game_Map