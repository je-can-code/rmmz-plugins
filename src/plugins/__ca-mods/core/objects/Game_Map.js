//region Game_Map
/**
 * The variable holding each map's roll for whether the rare and named enemies show up on it.<br/>
 * In CA, every named's chance page waits on this variable reaching its threshold, so the higher the roll, the more of
 * them show up.
 * @type {number}
 */
Game_Map.NAMED_SPAWN_ROLL_VARIABLE_ID = 13;

/**
 * Extends {@link #setup}.<br/>
 * Upon map initialization, rolls this map's chance for the rare and named enemies to show up.
 */
J.CAMods.Aliased.Game_Map.set('setup', Game_Map.prototype.setup);
Game_Map.prototype.setup = function(mapId)
{
  // perform original logic.
  J.CAMods.Aliased.Game_Map.get('setup')
    .call(this, mapId);

  // roll whether the rare and named enemies show up on this map.
  this.rollNamedSpawnChance();
};

/**
 * Rolls this map's chance for the rare and named enemies to show up, and stores it where their events read it.<br/>
 * Storing it is also what asks the map to refresh, so every named's event re-checks its pages against the new roll.
 */
Game_Map.prototype.rollNamedSpawnChance = function()
{
  // roll for this map.
  const roll = this.namedSpawnRoll();

  // store it where the named events read it.
  $gameVariables.setValue(Game_Map.NAMED_SPAWN_ROLL_VARIABLE_ID, roll);
};

/**
 * This map's roll for the rare and named enemies, from 1 to 100.<br/>
 * A party carrying a lure always rolls 100, which clears every threshold a named waits on, so every named that can
 * show up does. Only the roll is a sure thing: a named still waits on anything else its event asks for, like a story
 * switch or the time of day.
 * @returns {number}
 */
Game_Map.prototype.namedSpawnRoll = function()
{
  // a party carrying a lure always rolls the best there is.
  if ($gameParty.hasNamedLure() === true) return 100;

  // otherwise, a fresh roll from 1 to 100.
  return Math.randomInt(100) + 1;
};
//endregion Game_Map