//region Game_Map
import JABS_LootDrop from '../models/JABS_LootDrop.js';
import JABS_Battler from '../models/JABS_Battler.js';
import JABS_AiManager from './../managers/JABS_AiManager.js';
/**
 * Extends `Game_Map.setup()` to parse out battlers and populate enemies.
 */
J.ABS.Aliased.Game_Map.set('setup', Game_Map.prototype.setup);
Game_Map.prototype.setup = function(mapId)
{
  // perform original logic.
  J.ABS.Aliased.Game_Map.get('setup')
    .call(this, mapId);

  // initialize all JABS-related data.
  this.initJabsEngine();
};

/**
 * Initializes all enemies and the battle map for JABS.
 */
Game_Map.prototype.initJabsEngine = function()
{
  // don't do things if we aren't using JABS.
  if (!$jabsEngine.absEnabled) return;

  // initialize the battle map for this map.
  $jabsEngine.initialize();

  // refresh all the battlers on this map.
  this.refreshAllBattlers();
};

/**
 * Refresh all battlers on the map. This only affects existing enemies on the map.
 * If an enemy was defeated and thus removed, that enemy is gone until the map is
 * reinitialized.
 */
Game_Map.prototype.refreshAllBattlers = function()
{
  // clear out all existing battlers.
  JABS_AiManager.clearBattlers();

  // get all the parsed battlers.
  const parsedBattlers = this.parseBattlers();

  // update the battlers
  JABS_AiManager.addOrUpdateBattlers(parsedBattlers);

  // refresh the player.
  $jabsEngine.refreshPlayer1Data();
};

/**
 * Parses out all enemies from the array of events on the map.
 * @returns {JABS_Battler[]} A `Game_Enemy[]`.
 */
Game_Map.prototype.parseBattlers = function()
{
  // convert the events to battlers.
  const parsedBattlers = JABS_AiManager.convertEventsToBattlers(this.events());

  // return the conversion.
  return parsedBattlers;
};

/**
 * Refreshes a single battler on this map. Only affects existing enemies on the map.
 * This is used almost exclusively with conditional event rendering.
 *
 * A battler whose own defeat turned the event to another battler's page has handed the event on, so
 * the battler on the new page stands up at once rather than waiting out the defeat's respawn.
 * @param {Game_Event} event The event to refresh.
 */
Game_Map.prototype.refreshOneBattler = function(event)
{
  // check if we currently have a battler attached to the event.
  const currentBattler = JABS_AiManager.getBattlerByUuid(event.getJabsBattlerUuid());

  // check if a current battler is attached to the event.
  if (currentBattler)
  {
    // a defeat that handed this event on to its next battler takes its respawn wait with it.
    JABS_AiManager.releaseHandoffRespawn(event, currentBattler);

    // remove the current battler from tracking upon refresh.
    JABS_AiManager.removeBattler(currentBattler);
  }

  // attempt to convert the event to an enemy.
  const newBattler = JABS_AiManager.convertEventToBattler(event);

  // check if we have a new battler based on the refreshed event.
  if (newBattler && !event.isErased())
  {
    // add the new battler data.
    JABS_AiManager.addOrUpdateBattler(newBattler);
  }
};

/**
 * Hooks into `Game_Map.update()` to add the battle map's update.
 */
J.ABS.Aliased.Game_Map.set('update', Game_Map.prototype.update);
Game_Map.prototype.update = function(sceneActive)
{
  // perform original logic.
  J.ABS.Aliased.Game_Map.get('update')
    .call(this, sceneActive);

  // update JABS-related things.
  this.updateJabs();
};

/**
 * Updates things related to JABS.
 */
Game_Map.prototype.updateJabs = function()
{
  // update JABS battle map.
  $jabsEngine.update();
};

/**
 * Gets all action events that have yet to have a `Sprite_Character` generated for them.
 * @returns {Game_Event[]} A list of all newly added action events.
 */
Game_Map.prototype.newActionEvents = function()
{
  // the filter function for only retrieving newly-added action events.
  const filtering = event =>
  {
    // we only care about actions that also need adding.
    if (event.getActionSpriteNeedsAdding()) return true;

    // it must have already had a sprite created for this action.
    return false;
  };

  // return the new-action-filtered event list.
  return this.actionEvents()
    .filter(filtering);
};

/**
 * Gets all action events that have reached their expiration and need removal.
 * @returns {Game_Event[]} A list of all expired action events.
 */
Game_Map.prototype.expiredActionEvents = function()
{
  // the filter function for only retrieving expired action events.
  const filtering = event =>
  {
    // we only care about actions that are past their prime.
    if (event.getJabsActionNeedsRemoving()) return true;

    // the action must still be valid.
    return false;
  };

  // return the expired-action-filtered event list.
  return this.actionEvents()
    .filter(filtering);
};

/**
 * Gets all action events that have reached their expiration and need removal.
 * @returns {RPG_MapEvent[]} All relevant action metadatas.
 */
Game_Map.prototype.actionEventsFromDataMapByUuid = function(uuid)
{
  // the filter function for retrieving action metadatas from the datamap.
  /**
   * @param {RPG_MapEvent} metadata The metadata driving this step.
   */
  const filtering = metadata =>
  {
    // don't include invalid or non-action event metadatas.
    if (!metadata || !metadata.actionIndex) return false;

    // don't include actions metadatas that aren't related to the removed one.
    const actionMetadata = $jabsEngine.event(uuid);
    if (metadata.actionIndex !== actionMetadata.actionIndex) return false;

    // we want this metadata!
    return true;
  };

  // return the action-metadata-filtered event list.
  return $dataMap.events.filter(filtering);
};

/**
 * Gets all events that have a JABS action associated with them on the current map.
 * @returns {Game_Event[]} A list of events that have a JABS action.
 */
Game_Map.prototype.actionEvents = function()
{
  // the filter function for only retrieving action events.
  const filtering = event =>
  {
    // the only thing that matters is if we explicitly flagged it as an action.
    if (event.isJabsAction()) return true;

    // it must not be a real action.
    return false;
  };

  // return the action-filtered event list.
  return this.events()
    .filter(filtering);
};

/**
 * Gets all loot events that have yet to have a `Sprite_Character` generated for them.
 * @returns {Game_Event[]} A list of all newly added loot events.
 */
Game_Map.prototype.newLootEvents = function()
{
  // the filter function for only retrieving newly-added loot events.
  const filtering = event =>
  {
    // we only care about loot that also needs adding.
    if (event.getLootNeedsAdding()) return true;

    // it must have already had a sprite created for this loot.
    return false;
  };

  // return the new-loot-filtered event list.
  return this.lootEvents()
    .filter(filtering);
};

/**
 * Gets all loot events that have reached their expiration and need removal.
 * @returns {Game_Event[]} A list of all expired loot events.
 */
Game_Map.prototype.expiredLootEvents = function()
{
  // the filter function for only retrieving newly-added loot events.
  const filtering = event =>
  {
    // we only care about loot that is past its prime.
    if (event.getLootNeedsRemoving()) return true;

    // the loot must still be valid.
    return false;
  };

  // return the expired-loot-filtered event list.
  return this.lootEvents()
    .filter(filtering);
};

/**
 * Gets all loot event metadatas that bear the same `uuid` as requested.
 * @returns {RPG_MapEvent[]} All relevant loot metadatas.
 */
Game_Map.prototype.lootEventsFromDataMapByUuid = function(uuid)
{
  // the filter function for retrieving loot metadatas from the datamap.
  /**
   * @param {RPG_MapEvent} metadata The metadata driving this step.
   */
  const filtering = metadata =>
  {
    // don't include invalid or non-action event metadatas.
    if (!metadata || !metadata.uuid) return false;

    // don't include loot metadatas that aren't related to the removed one.
    if (metadata.uuid !== uuid) return false;

    // we want this metadata!
    return true;
  };

  // return the action-metadata-filtered event list.
  return $dataMap.events.filter(filtering);
};

/**
 * Gets all events that have a `JABS_LootDrop` associated with them on the current map.
 * @returns {Game_Event[]} A list of events that have a `JABS_LootDrop`.
 */
Game_Map.prototype.lootEvents = function()
{
  // the filter function for only retrieving action events.
  const filtering = event =>
  {
    // only check if they are loot.
    if (event.isJabsLoot()) return true;

    // it must not be loot.
    return false;
  };

  // return the loot-filtered event list.
  return this.events()
    .filter(filtering);
};

/**
 * Clears leader data from another battler by it's `uuid`.
 * @param {string} followerUuid The `uuid` of the battler to clear leader data for.
 */
Game_Map.prototype.clearLeaderDataByUuid = function(followerUuid)
{
  const battler = JABS_AiManager.getBattlerByUuid(followerUuid);
  if (battler)
  {
    battler.clearLeaderData();
  }
};

/**
 * Retrieves all events that are identified as loot on the map currently.
 */
Game_Map.prototype.getJabsLootDrops = function()
{
  return this.events()
    .filter(event => event.isJabsLoot());
};

/**
 * Gets all battler events that have yet to have a `Sprite_Character` generated for them.
 * @returns {Game_Event[]} A list of all newly added battler events.
 */
Game_Map.prototype.newBattlerEvents = function()
{
  // the filter function for only retrieving newly-added battler events.
  const filtering = event =>
  {
    // we only care about battler events.
    if (event.isJabsLoot()) return false;

    // we only care about battler events.
    if (event.isJabsAction()) return false;

    // we only care about loot that also needs adding.
    if (event.doesBattlerNeedAdding()) return true;

    // it must have already had a sprite created for this loot.
    return false;
  };

  // return the new-loot-filtered event list.
  return this.events()
    .filter(filtering);
};

/**
 * Adds a provided event to the current map's event list, at the slot its own id names.
 *
 * INVARIANT- an event's INDEX IS ITS ID. Vanilla resolves events with `this._events[eventId]` and
 * builds that list as `this._events[event.id]`, so a slot is not a place an event happens to sit: it
 * is the event's identity, and the only thing that makes `$gameMap.event(id)` mean anything.
 *
 * Every spawner reaches here having already chosen an index, written its data to
 * `$dataMap.events[index]`, and built the event with that same index - so honouring the id it hands
 * over is what keeps the runtime list and the data list describing the same world. Searching for a
 * free slot instead would file the event under a number unrelated to its data, and an event that
 * cannot find its own data cannot find its pages, its comments, or its name.
 *
 * {@link Game_Map#removeEvent} nulls a slot rather than splicing it out, which is what leaves those
 * indices free to be chosen again by the next spawn.
 * @param {Game_Event} event The `Game_Event` to add to this map.
 */
Game_Map.prototype.addEvent = function(event)
{
  // the event already knows where it belongs; putting it anywhere else is what breaks the lookup.
  this.setEventByIndex(event.eventId(), event);
};

/**
 * Puts the data of everything spawned at runtime back into `$dataMap.events`.
 *
 * Vanilla reloads `$dataMap` from its file every time a scene returns to the map, and the file only
 * knows what was authored, while the live events carry on untouched. That leaves the two lists
 * describing different worlds, which is the one thing the invariant on {@link Game_Map#addEvent}
 * forbids: a spawned enemy can no longer find its pages and loses its body, and the slot it sits in
 * reads as free, so the next thing dropped lands on top of whatever is still standing there.
 */
Game_Map.prototype.restoreDynamicEventData = function()
{
  // only events put here at runtime carry data the file has never heard of.
  const dynamicEvents = this.events()
    .filter(event => event.isDynamicSpawn());

  // each one goes back into the slot its own id names.
  dynamicEvents.forEach(event =>
  {
    $dataMap.events[event.eventId()] = event.getDynamicEventData();
  });
};

/**
 * Removes a provided event from the current map's event list.
 * @param {Game_Event} eventToRemove The `Game_Event` to remove from this map.
 */
Game_Map.prototype.removeEvent = function(eventToRemove)
{
  // find the index of the event we're trying to remove.
  const eventIndex = this.rawEvents().findIndex(event => event === eventToRemove);

  // confirm we found the event to remove.
  if (eventIndex > -1)
  {
    // remove it if it's an action event.
    this.handleActionEventRemoval(eventToRemove);

    // remove it if it's a loot event.
    this.handleLootEventRemoval(eventToRemove);

    // null the slot rather than splicing- an index IS an event id, so removing the entry would
    // renumber every event after it. See the invariant on addEvent().
    this.clearEventByIndex(eventIndex);
  }
};

/**
 * Handles the removal of events with an underlying JABS action from the map.
 * @param {Game_Event} actionToRemove The `Game_Event` to remove from this map.
 */
Game_Map.prototype.handleActionEventRemoval = function(actionToRemove)
{
  // don't process if this event isn't an action.
  // only handle actions.
  if (!actionToRemove.isJabsAction()) return;

  // get the relevant metadatas for the action.
  const actionMetadatas = this.actionEventsFromDataMapByUuid(actionToRemove.getJabsActionUuid());

  // all removed events get erased.
  // ensure event is erased visually/logic-wise.
  actionToRemove.erase();

  // and also to cleanup the current list of active jabs action events.
  // purge internal tracking.
  $jabsEngine.clearActionEvents();

  // iterate over each of the metadatas for deletion.
  actionMetadatas.forEach(actionMetadata =>
  {
    // instead of deleting (which creates sparse arrays), null the slot.
    // maintain dense array kind.
    $dataMap.events[actionMetadata.actionIndex] = null;
  });
};

/**
 * Handles the removal of events with an underlying `JABS_LootDrop` from the map.
 * @param {Game_Event} lootToRemove The `Game_Event` to remove from this map.
 */
Game_Map.prototype.handleLootEventRemoval = function(lootToRemove)
{
  // don't process if this event isn't loot.
  // only handle loot.
  if (!lootToRemove.isJabsLoot()) return;

  // get the relevant metadatas for the loot.
  const lootUuid = lootToRemove.getJabsLoot()
    .uuid();

  const lootMetadatas = this.lootEventsFromDataMapByUuid(lootUuid);

  // iterate over each of the metadatas for deletion.
  lootMetadatas.forEach(lootMetadata =>
  {
    // instead of deleting (which creates sparse arrays), null the slot.
    // maintain dense array kind.
    $dataMap.events[lootMetadata.lootIndex] = null;
  });
};

/**
 * Removes all actions on the map that have been flagged for removal.
 */
Game_Map.prototype.clearExpiredJabsActionEvents = function()
{
  // grab the list of expired action events.
  const expiredActionEvents = this.expiredActionEvents();

  // get all the game_event sprites that need removing.
  expiredActionEvents.forEach(this.clearExpiredJabsActionEvent, this);
};

/**
 * Clears a particular action event from the map.
 * @param {Game_Event} event The action event to clear.
 */
Game_Map.prototype.clearExpiredJabsActionEvent = function(event)
{
  this.removeEvent(event);
};

/**
 * Removes all loot on the map that has been flagged for removal.
 */
Game_Map.prototype.clearExpiredLootEvents = function()
{
  // grab the list of expired loot events.
  const expiredLootEvents = this.expiredLootEvents();

  // get all the game_event sprites that need removing.
  expiredLootEvents.forEach(this.clearExpiredLootEvent, this);
};

/**
 * Clears a particular loot event from the map.
 * @param {Game_Event} lootEvent The loot event to clear.
 */
Game_Map.prototype.clearExpiredLootEvent = function(lootEvent)
{
  this.removeEvent(lootEvent);
};

/**
 * Handles event interaction for events in front of the player. If they exist,
 * and the player meets the criteria to interact with the event, then do so.
 * It also prevents the player from swinging their weapon willy nilly at NPCs.
 * Checks the player's own occupied tile before the front tile: under pixel movement a
 * feet-anchored body can legitimately be standing on an event's tile (doorstep geometry), and
 * the attack-vs-interact decision has to agree with wherever {@link Game_Player#startMapEvent}
 * will actually look, or the button press swings a weapon instead of interacting.
 * @param {JABS_Battler} jabsBattler The battler to check the fore-facing events of.
 * @returns {boolean} True if there is an event infront of the player, false otherwise.
 */
Game_Map.prototype.hasInteractableEventInFront = function(jabsBattler)
{
  const player = jabsBattler.getCharacter();
  const direction = player.direction();

  // resolve the tile this character's body actually occupies.
  const x1 = player.occupiedTileX();
  const y1 = player.occupiedTileY();
  const x2 = $gameMap.roundXWithDirection(x1, direction);
  const y2 = $gameMap.roundYWithDirection(y1, direction);

  // look over events on the player's own tile first; overlap geometry means an interactable
  // event can be right underfoot rather than strictly "in front".
  for (const event of this.eventsXy(x1, y1))
  {
    // if the player is standing on/overlapping an enemy, let them continue attacking.
    if (event.isJabsBattler()) return false;

    if (this.isInteractableEvent(event))
    {
      return true;
    }
  }

  // look over events directly infront of the player.
  for (const event of this.eventsXy(x2, y2))
  {
    // if the player is mashing the button at an enemy, let them continue.
    if (event.isJabsBattler()) return false;

    if (this.isInteractableEvent(event))
    {
      return true;
    }
  }

  // if we're looking over a counter, address events a space away instead.
  if ($gameMap.isCounter(x2, y2))
  {
    const x3 = $gameMap.roundXWithDirection(x2, direction);
    const y3 = $gameMap.roundYWithDirection(y2, direction);
    for (const event of $gameMap.eventsXy(x3, y3))
    {
      // if the player is mashing the button at an enemy, let them continue.
      if (event.isJabsBattler()) return false;

      if (this.isInteractableEvent(event))
      {
        return true;
      }
    }
  }

  return false;
};

/**
 * Determines whether an event near the player is something a button press could mean to reach.<br/>
 * What a battle leaves on the map are events too, and they read exactly like an NPC: actions and loot
 * alike are built from a normal-priority, action-button template. An action is born on its caster's tile
 * and loot lands wherever its enemy fell, so counting either one would have a player's own swing, or the
 * gold it just knocked loose, refuse the next swing. Scenery does the same thing from the other direction:
 * a torch is an event with default settings and a comment for its light, and fighting beside one would
 * otherwise eat every swing aimed its way, with nothing on the page for the button to reach instead.
 * @param {Game_Event} event The event to check.
 * @returns {boolean} True if the button means this event, false otherwise.
 */
Game_Map.prototype.isInteractableEvent = function(event)
{
  // nothing a battle leaves behind has anything to say.
  if (event.isJabsAction() || event.isJabsLoot()) return false;

  // it has to answer to a button or a touch, and stand at the player's level to be reached.
  if (event.isTriggerIn([ 0, 1, 2 ]) === false || event.isNormalPriority() === false) return false;

  // and there has to be something there for the button to reach.
  return event.hasRunnableCommands();
};
//endregion Game_Map