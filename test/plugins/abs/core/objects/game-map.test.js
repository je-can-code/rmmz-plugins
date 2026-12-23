//region plugins/abs/core/objects/game-map.test.js
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Game_Map.js is a prototype-patch file (aliases and adds methods onto the real RMMZ
 * `Game_Map.prototype`), so this file direct-imports it against bare placeholder engine globals
 * rather than nesting a vm context. Every sibling model/manager it imports is mocked per the
 * "unit tier mocks all downstream file-external dependencies" convention. Aliased-original hooks
 * are captured as `vi.fn()`s so tests can assert calls without reassigning the prototype after
 * import (reassignment would not affect the reference the Aliased map already captured).
 */
describe('J-ABS Game_Map (unit, all downstream dependencies mocked)', () =>
{
  let originalSetup;
  let originalUpdate;
  let JABS_AiManagerMock;

  beforeAll(async () =>
  {
    vi.resetModules();

    globalThis.J = { ABS: { Aliased: { Game_Map: new Map() } } };

    function Game_Map()
    {
    }
    originalSetup = vi.fn();
    originalUpdate = vi.fn();
    Game_Map.prototype.setup = originalSetup;
    Game_Map.prototype.update = originalUpdate;

    // J-Base owns these; the abs layer reads and writes the event list through them.
    Game_Map.prototype.rawEvents = function() { return this._events; };
    Game_Map.prototype.setEventByIndex = function(index, newEvent) { this._events[index] = newEvent; };
    Game_Map.prototype.clearEventByIndex = function(index) { this._events[index] = null; };
    globalThis.Game_Map = Game_Map;

    // sibling model/manager dependencies- mocked entirely per the unit-tier convention.
    vi.doMock('../../../../../src/plugins/abs/core/models/JABS_LootDrop.js', () => ({ default: class {} }));
    vi.doMock('../../../../../src/plugins/abs/core/models/JABS_Battler.js', () => ({ default: class {} }));
    JABS_AiManagerMock = {
      clearBattlers: vi.fn(),
      addOrUpdateBattlers: vi.fn(),
      convertEventsToBattlers: vi.fn(() => []),
      getBattlerByUuid: vi.fn(),
      releaseHandoffRespawn: vi.fn(),
      removeBattler: vi.fn(),
      convertEventToBattler: vi.fn(),
      addOrUpdateBattler: vi.fn(),
    };
    vi.doMock('../../../../../src/plugins/abs/core/managers/JABS_AiManager.js', () => ({ default: JABS_AiManagerMock }));

    await import('../../../../../src/plugins/abs/core/objects/Game_Map.js');
  });

  beforeEach(() =>
  {
    originalSetup.mockClear();
    originalUpdate.mockClear();
    Object.values(JABS_AiManagerMock).forEach(fn => fn.mockClear());
    JABS_AiManagerMock.convertEventsToBattlers.mockReturnValue([]);
    globalThis.$jabsEngine = {
      absEnabled: true,
      initialize: vi.fn(),
      refreshPlayer1Data: vi.fn(),
      update: vi.fn(),
      event: vi.fn(),
      clearActionEvents: vi.fn(),
    };
    globalThis.$dataMap = { events: [] };
    globalThis.$gameMap = {
      roundXWithDirection: (x) => x,
      roundYWithDirection: (y) => y,
      isCounter: () => false,
      eventsXy: vi.fn(() => []),
    };
  });

  /**
   * Builds a real Game_Map-prototype-backed instance with sane, overridable defaults.
   * @param {object} [overrides] Instance-level overrides.
   * @returns {object} A stubbed Game_Map instance.
   */
  function buildMap(overrides = {})
  {
    const map = Object.create(globalThis.Game_Map.prototype);
    Object.assign(map, {
      _events: [],
      events: () => [],
      eventsXy: () => [],
      ...overrides,
    });
    return map;
  }

  describe('setup()/initJabsEngine()', () =>
  {
    it('performs original logic then initializes jabs when enabled', () =>
    {
      const map = buildMap();
      const initSpy = vi.spyOn(map, 'initJabsEngine');

      map.setup(1);

      expect(originalSetup).toHaveBeenCalledWith(1);
      expect(initSpy).toHaveBeenCalled();
    });

    it('does nothing further when JABS is disabled', () =>
    {
      globalThis.$jabsEngine.absEnabled = false;
      const map = buildMap();

      map.initJabsEngine();

      expect(globalThis.$jabsEngine.initialize).not.toHaveBeenCalled();
    });

    it('initializes the battle map and refreshes all battlers when enabled', () =>
    {
      const map = buildMap();
      const refreshSpy = vi.spyOn(map, 'refreshAllBattlers').mockImplementation(() => {});

      map.initJabsEngine();

      expect(globalThis.$jabsEngine.initialize).toHaveBeenCalled();
      expect(refreshSpy).toHaveBeenCalled();
    });
  });

  describe('refreshAllBattlers()/parseBattlers()', () =>
  {
    it('clears, parses, and re-tracks battlers, then refreshes the player', () =>
    {
      const parsedBattlers = [ { tag: 'battler' } ];
      JABS_AiManagerMock.convertEventsToBattlers.mockReturnValue(parsedBattlers);
      const events = [ { tag: 'event' } ];
      const map = buildMap({ events: () => events });

      map.refreshAllBattlers();

      expect(JABS_AiManagerMock.clearBattlers).toHaveBeenCalled();
      expect(JABS_AiManagerMock.convertEventsToBattlers).toHaveBeenCalledWith(events);
      expect(JABS_AiManagerMock.addOrUpdateBattlers).toHaveBeenCalledWith(parsedBattlers);
      expect(globalThis.$jabsEngine.refreshPlayer1Data).toHaveBeenCalled();
    });
  });

  describe('refreshOneBattler()', () =>
  {
    it('offers the leaving battler\'s wait up and removes it from tracking before converting', () =>
    {
      // Arrange
      const currentBattler = { tag: 'current' };
      JABS_AiManagerMock.getBattlerByUuid.mockReturnValue(currentBattler);
      const event = { getJabsBattlerUuid: () => 'uuid', isErased: () => false };
      const map = buildMap();

      // Act
      map.refreshOneBattler(event);

      // Assert- the wait is settled for the battler leaving, before the new page's battler is built.
      expect(JABS_AiManagerMock.releaseHandoffRespawn).toHaveBeenCalledWith(event, currentBattler);
      expect(JABS_AiManagerMock.removeBattler).toHaveBeenCalledWith(currentBattler);
      const [ releaseOrder ] = JABS_AiManagerMock.releaseHandoffRespawn.mock.invocationCallOrder;
      const [ conversionOrder ] = JABS_AiManagerMock.convertEventToBattler.mock.invocationCallOrder;
      expect(releaseOrder).toBeLessThan(conversionOrder);
    });

    it('neither offers a wait up nor removes anything when there is no currently-tracked battler', () =>
    {
      // Arrange
      JABS_AiManagerMock.getBattlerByUuid.mockReturnValue(undefined);
      const event = { getJabsBattlerUuid: () => 'uuid', isErased: () => false };
      const map = buildMap();

      // Act
      map.refreshOneBattler(event);

      // Assert- the conversion still ran, so the refresh itself happened.
      expect(JABS_AiManagerMock.releaseHandoffRespawn).not.toHaveBeenCalled();
      expect(JABS_AiManagerMock.removeBattler).not.toHaveBeenCalled();
      expect(JABS_AiManagerMock.convertEventToBattler).toHaveBeenCalledWith(event);
    });

    it('adds the newly converted battler when the event is not erased', () =>
    {
      const newBattler = { tag: 'new' };
      JABS_AiManagerMock.convertEventToBattler.mockReturnValue(newBattler);
      const event = { getJabsBattlerUuid: () => 'uuid', isErased: () => false };
      const map = buildMap();

      map.refreshOneBattler(event);

      expect(JABS_AiManagerMock.addOrUpdateBattler).toHaveBeenCalledWith(newBattler);
    });

    it('does not add a battler for an erased event', () =>
    {
      JABS_AiManagerMock.convertEventToBattler.mockReturnValue({ tag: 'new' });
      const event = { getJabsBattlerUuid: () => 'uuid', isErased: () => true };
      const map = buildMap();

      map.refreshOneBattler(event);

      expect(JABS_AiManagerMock.addOrUpdateBattler).not.toHaveBeenCalled();
    });

    it('does not add when conversion produced no battler', () =>
    {
      JABS_AiManagerMock.convertEventToBattler.mockReturnValue(null);
      const event = { getJabsBattlerUuid: () => 'uuid', isErased: () => false };
      const map = buildMap();

      map.refreshOneBattler(event);

      expect(JABS_AiManagerMock.addOrUpdateBattler).not.toHaveBeenCalled();
    });
  });

  describe('update()/updateJabs()', () =>
  {
    it('performs original logic then updates jabs', () =>
    {
      const map = buildMap();

      map.update(true);

      expect(originalUpdate).toHaveBeenCalledWith(true);
      expect(globalThis.$jabsEngine.update).toHaveBeenCalled();
    });
  });

  describe('newActionEvents()/expiredActionEvents()/actionEvents()', () =>
  {
    it('filters to only action events', () =>
    {
      const actionEvent = { isJabsAction: () => true };
      const normalEvent = { isJabsAction: () => false };
      const map = buildMap({ events: () => [ actionEvent, normalEvent ] });

      expect(map.actionEvents()).toEqual([ actionEvent ]);
    });

    it('filters action events needing sprite addition', () =>
    {
      const needsAdding = { isJabsAction: () => true, getActionSpriteNeedsAdding: () => true };
      const doesNotNeedAdding = { isJabsAction: () => true, getActionSpriteNeedsAdding: () => false };
      const map = buildMap({ events: () => [ needsAdding, doesNotNeedAdding ] });

      expect(map.newActionEvents()).toEqual([ needsAdding ]);
    });

    it('filters action events flagged for removal', () =>
    {
      const expired = { isJabsAction: () => true, getJabsActionNeedsRemoving: () => true };
      const active = { isJabsAction: () => true, getJabsActionNeedsRemoving: () => false };
      const map = buildMap({ events: () => [ expired, active ] });

      expect(map.expiredActionEvents()).toEqual([ expired ]);
    });
  });

  describe('actionEventsFromDataMapByUuid()', () =>
  {
    it('excludes metadata with no actionIndex', () =>
    {
      globalThis.$dataMap.events = [ null, { actionIndex: 0 } ];
      const map = buildMap();

      expect(map.actionEventsFromDataMapByUuid('uuid')).toEqual([]);
    });

    it('includes only metadata matching the resolved action index', () =>
    {
      globalThis.$jabsEngine.event.mockReturnValue({ actionIndex: 2 });
      const matching = { actionIndex: 2 };
      const nonMatching = { actionIndex: 3 };
      globalThis.$dataMap.events = [ matching, nonMatching ];
      const map = buildMap();

      expect(map.actionEventsFromDataMapByUuid('uuid')).toEqual([ matching ]);
    });
  });

  describe('newLootEvents()/expiredLootEvents()/lootEvents()', () =>
  {
    it('filters to only loot events', () =>
    {
      const lootEvent = { isJabsLoot: () => true };
      const normalEvent = { isJabsLoot: () => false };
      const map = buildMap({ events: () => [ lootEvent, normalEvent ] });

      expect(map.lootEvents()).toEqual([ lootEvent ]);
    });

    it('filters loot events needing sprite addition', () =>
    {
      const needsAdding = { isJabsLoot: () => true, getLootNeedsAdding: () => true };
      const doesNotNeedAdding = { isJabsLoot: () => true, getLootNeedsAdding: () => false };
      const map = buildMap({ events: () => [ needsAdding, doesNotNeedAdding ] });

      expect(map.newLootEvents()).toEqual([ needsAdding ]);
    });

    it('filters loot events flagged for removal', () =>
    {
      const expired = { isJabsLoot: () => true, getLootNeedsRemoving: () => true };
      const active = { isJabsLoot: () => true, getLootNeedsRemoving: () => false };
      const map = buildMap({ events: () => [ expired, active ] });

      expect(map.expiredLootEvents()).toEqual([ expired ]);
    });
  });

  describe('lootEventsFromDataMapByUuid()', () =>
  {
    it('excludes metadata with no uuid', () =>
    {
      globalThis.$dataMap.events = [ null, {} ];
      const map = buildMap();

      expect(map.lootEventsFromDataMapByUuid('uuid')).toEqual([]);
    });

    it('includes only metadata matching the given uuid', () =>
    {
      const matching = { uuid: 'match' };
      const nonMatching = { uuid: 'other' };
      globalThis.$dataMap.events = [ matching, nonMatching ];
      const map = buildMap();

      expect(map.lootEventsFromDataMapByUuid('match')).toEqual([ matching ]);
    });
  });

  describe('clearLeaderDataByUuid()', () =>
  {
    it('does nothing when no battler is found', () =>
    {
      JABS_AiManagerMock.getBattlerByUuid.mockReturnValue(undefined);
      const map = buildMap();

      expect(() => map.clearLeaderDataByUuid('uuid')).not.toThrow();
    });

    it('clears leader data when the battler is found', () =>
    {
      const battler = { clearLeaderData: vi.fn() };
      JABS_AiManagerMock.getBattlerByUuid.mockReturnValue(battler);
      const map = buildMap();

      map.clearLeaderDataByUuid('uuid');

      expect(battler.clearLeaderData).toHaveBeenCalled();
    });
  });

  describe('getJabsLootDrops()', () =>
  {
    it('returns all loot events on the map', () =>
    {
      const lootEvent = { isJabsLoot: () => true };
      const map = buildMap({ events: () => [ lootEvent, { isJabsLoot: () => false } ] });

      expect(map.getJabsLootDrops()).toEqual([ lootEvent ]);
    });
  });

  describe('newBattlerEvents()', () =>
  {
    it('excludes loot events', () =>
    {
      const event = { isJabsLoot: () => true, isJabsAction: () => false, doesBattlerNeedAdding: () => true };
      const map = buildMap({ events: () => [ event ] });

      expect(map.newBattlerEvents()).toEqual([]);
    });

    it('excludes action events', () =>
    {
      const event = { isJabsLoot: () => false, isJabsAction: () => true, doesBattlerNeedAdding: () => true };
      const map = buildMap({ events: () => [ event ] });

      expect(map.newBattlerEvents()).toEqual([]);
    });

    it('includes battler events flagged as needing addition', () =>
    {
      const event = { isJabsLoot: () => false, isJabsAction: () => false, doesBattlerNeedAdding: () => true };
      const map = buildMap({ events: () => [ event ] });

      expect(map.newBattlerEvents()).toEqual([ event ]);
    });

    it('excludes battler events not flagged as needing addition', () =>
    {
      const event = { isJabsLoot: () => false, isJabsAction: () => false, doesBattlerNeedAdding: () => false };
      const map = buildMap({ events: () => [ event ] });

      expect(map.newBattlerEvents()).toEqual([]);
    });
  });

  describe('addEvent()', () =>
  {
    it('files an event at the slot its own id names', () =>
    {
      // Arrange
      const existing = { tag: 'existing' };
      const newEvent = {
        tag: 'new',
        eventId: () => 1,
      };
      const map = buildMap({ _events: [ existing, null, existing ] });

      // Act
      map.addEvent(newEvent);

      // Assert
      expect(map._events).toEqual([ existing, newEvent, existing ]);
    });

    it('leaves a free slot alone when the arriving event is not named for it', () =>
    {
      // Arrange
      // slot 1 is empty and is the one a hole-search would have claimed; this event says it is 3.
      const existing = { tag: 'existing' };
      const newEvent = {
        tag: 'new',
        eventId: () => 3,
      };
      const map = buildMap({ _events: [ existing, null, existing ] });

      // Act
      map.addEvent(newEvent);

      // Assert
      // taking that hole would file the event under an id unrelated to where its data was written,
      // and an event that cannot find its own data cannot find its pages or its comments.
      expect(map._events.at(1)).toBeNull();
      expect(map._events.at(3)).toBe(newEvent);
    });

    it('extends the list when the id sits past its end', () =>
    {
      // Arrange
      const existing = { tag: 'existing' };
      const newEvent = {
        tag: 'new',
        eventId: () => 1,
      };
      const map = buildMap({ _events: [ existing ] });

      // Act
      map.addEvent(newEvent);

      // Assert
      expect(map._events).toEqual([ existing, newEvent ]);
    });
  });

  describe('restoreDynamicEventData()', () =>
  {
    /**
     * Builds a live event as the restore sees it, spawned at runtime when it carries data.
     * @param {number} eventId The event's id.
     * @param {object|null} eventData The data it was spawned from, or null for an authored event.
     * @returns {object} A stubbed live event.
     */
    function buildLiveEvent(eventId, eventData)
    {
      return {
        eventId: () => eventId,
        isDynamicSpawn: () => eventData !== null,
        getDynamicEventData: () => eventData,
      };
    }

    it('puts a spawned event back into the slot its own id names', () =>
    {
      // Arrange
      // the reloaded file only knows the authored event, and the spawn sat past the end of it.
      const spawnData = { id: 120, x: 5, y: 8 };
      globalThis.$dataMap = { events: [ null, { id: 1 } ] };
      const map = buildMap({ events: () => [ buildLiveEvent(1, null), buildLiveEvent(3, spawnData) ] });

      // Act
      map.restoreDynamicEventData();

      // Assert
      expect(globalThis.$dataMap.events[3]).toBe(spawnData);
    });

    it('fills a slot below the end of the list, which is where loot drops land', () =>
    {
      // Arrange
      // slot zero is the first hole a drop finds, and the reload just emptied it again.
      const lootData = { id: 1, lootIndex: 0 };
      globalThis.$dataMap = { events: [ null, { id: 1 } ] };
      const map = buildMap({ events: () => [ buildLiveEvent(0, lootData), buildLiveEvent(1, null) ] });

      // Act
      map.restoreDynamicEventData();

      // Assert
      expect(globalThis.$dataMap.events[0]).toBe(lootData);
    });

    it('leaves an authored event with the data the file just gave it', () =>
    {
      // Arrange
      // the authored event must survive beside a real spawn: "restore this one" and "restore
      // everyone" are the same program when only one event is on the map.
      const authoredData = { id: 1, fromTheFile: true };
      const spawnData = { id: 120 };
      globalThis.$dataMap = { events: [ null, authoredData ] };
      const map = buildMap({ events: () => [ buildLiveEvent(1, null), buildLiveEvent(2, spawnData) ] });

      // Act
      map.restoreDynamicEventData();

      // Assert
      expect(globalThis.$dataMap.events[1]).toBe(authoredData);
      expect(globalThis.$dataMap.events[2]).toBe(spawnData);
    });

    it('changes nothing on a map where nothing was spawned', () =>
    {
      // Arrange
      const authoredData = { id: 1 };
      globalThis.$dataMap = { events: [ null, authoredData ] };
      const map = buildMap({ events: () => [ buildLiveEvent(1, null) ] });

      // Act
      map.restoreDynamicEventData();

      // Assert
      expect(globalThis.$dataMap.events).toEqual([ null, authoredData ]);
    });
  });

  describe('removeEvent()', () =>
  {
    it('does nothing when the event is not tracked', () =>
    {
      const map = buildMap({ _events: [ {} ] });

      expect(() => map.removeEvent({})).not.toThrow();
    });

    it('nulls the slot and runs action/loot cleanup for a tracked event', () =>
    {
      const eventToRemove = { isJabsAction: () => false, isJabsLoot: () => false };
      const map = buildMap({ _events: [ eventToRemove ] });
      const actionSpy = vi.spyOn(map, 'handleActionEventRemoval');
      const lootSpy = vi.spyOn(map, 'handleLootEventRemoval');

      map.removeEvent(eventToRemove);

      expect(actionSpy).toHaveBeenCalledWith(eventToRemove);
      expect(lootSpy).toHaveBeenCalledWith(eventToRemove);
      expect(map._events).toEqual([ null ]);
    });
  });

  describe('handleActionEventRemoval()', () =>
  {
    it('does nothing for a non-action event', () =>
    {
      const event = { isJabsAction: () => false };
      const map = buildMap();

      map.handleActionEventRemoval(event);

      expect(globalThis.$jabsEngine.clearActionEvents).not.toHaveBeenCalled();
    });

    it('erases the event and clears the tracked action event metadata', () =>
    {
      const metadata = { actionIndex: 1 };
      globalThis.$dataMap.events = [ null, metadata ];
      globalThis.$jabsEngine.event.mockReturnValue(metadata);
      const event = { isJabsAction: () => true, getJabsActionUuid: () => 'uuid', erase: vi.fn() };
      const map = buildMap();

      map.handleActionEventRemoval(event);

      expect(event.erase).toHaveBeenCalled();
      expect(globalThis.$jabsEngine.clearActionEvents).toHaveBeenCalled();
      expect(globalThis.$dataMap.events[1]).toBeNull();
    });
  });

  describe('handleLootEventRemoval()', () =>
  {
    it('does nothing for a non-loot event', () =>
    {
      const event = { isJabsLoot: () => false };
      const map = buildMap();

      expect(() => map.handleLootEventRemoval(event)).not.toThrow();
    });

    it('nulls the matching loot metadata slot', () =>
    {
      const metadata = { uuid: 'loot-uuid', lootIndex: 2 };
      globalThis.$dataMap.events = [ null, null, metadata ];
      const event = { isJabsLoot: () => true, getJabsLoot: () => ({ uuid: () => 'loot-uuid' }) };
      const map = buildMap();

      map.handleLootEventRemoval(event);

      expect(globalThis.$dataMap.events[2]).toBeNull();
    });
  });

  describe('clearExpiredJabsActionEvents()/clearExpiredJabsActionEvent()', () =>
  {
    it('removes every expired action event', () =>
    {
      const expired = { isJabsAction: () => true, getJabsActionNeedsRemoving: () => true };
      const map = buildMap({ events: () => [ expired ] });
      const removeSpy = vi.spyOn(map, 'removeEvent').mockImplementation(() => {});

      map.clearExpiredJabsActionEvents();

      expect(removeSpy).toHaveBeenCalledWith(expired);
    });
  });

  describe('clearExpiredLootEvents()/clearExpiredLootEvent()', () =>
  {
    it('removes every expired loot event', () =>
    {
      const expired = { isJabsLoot: () => true, getLootNeedsRemoving: () => true };
      const map = buildMap({ events: () => [ expired ] });
      const removeSpy = vi.spyOn(map, 'removeEvent').mockImplementation(() => {});

      map.clearExpiredLootEvents();

      expect(removeSpy).toHaveBeenCalledWith(expired);
    });
  });

  describe('hasInteractableEventInFront()', () =>
  {
    /**
     * Builds a fake jabs battler test double positioned/facing as given.
     * @param {number} x The x coordinate.
     * @param {number} y The y coordinate.
     * @param {number} direction The facing direction.
     * @returns {object} A fake jabs battler.
     */
    function buildJabsBattler(x, y, direction)
    {
      return {
        getCharacter: () => ({
          x,
          y,
          direction: () => direction,
          occupiedTileX: () => x,
          occupiedTileY: () => y,
        }),
      };
    }

    /**
     * Builds a fake event that answers the way a plain NPC does, with any answer swapped out as given.
     * @param {object} overrides The answers that differ from an NPC's.
     * @returns {object} A fake event.
     */
    function buildEvent(overrides = {})
    {
      return {
        isJabsBattler: () => false,
        isJabsAction: () => false,
        isJabsLoot: () => false,
        isTriggerIn: () => true,
        isNormalPriority: () => true,
        hasRunnableCommands: () => true,
        ...overrides,
      };
    }

    /**
     * Builds a fake event that answers the way a torch does: an NPC in every respect but one, which
     * is that its page holds a comment for its light and nothing a button could reach.
     * @returns {object} A fake scenery event.
     */
    function buildSceneryEvent()
    {
      return buildEvent({ hasRunnableCommands: () => false });
    }

    /**
     * Builds a fake event that answers the way a battle's action does: everything about it reads as an
     * NPC, which is why it takes a check of its own to tell the two apart.
     * @returns {object} A fake action event.
     */
    function buildActionEvent()
    {
      return buildEvent({ isJabsAction: () => true });
    }

    /**
     * Builds a fake event that answers the way dropped loot does, which reads as an NPC just the same.
     * @returns {object} A fake loot event.
     */
    function buildLootEvent()
    {
      return buildEvent({ isJabsLoot: () => true });
    }

    it('returns false when an enemy battler event is directly in front', () =>
    {
      const map = buildMap({
        eventsXy: () => [ { isJabsBattler: () => true } ],
      });

      expect(map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2))).toEqual(false);
    });

    it('returns true when a normal-priority, triggerable event is directly in front', () =>
    {
      const map = buildMap({
        eventsXy: () => [ buildEvent() ],
      });

      expect(map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2))).toEqual(true);
    });

    it('returns false when the event in front is not interactable', () =>
    {
      const map = buildMap({
        eventsXy: () => [ buildEvent({ isTriggerIn: () => false }) ],
      });

      expect(map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2))).toEqual(false);
    });

    it('swings past scenery with nothing on its page to run', () =>
    {
      // Arrange: the torch answers to a button and stands at the player's level, so what its page
      // holds is the only thing left that can tell it apart from an NPC.
      const map = buildMap({
        eventsXy: () => [ buildSceneryEvent() ],
      });

      // Act
      const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

      // Assert
      expect(result).toEqual(false);
    });

    it('still stops for an NPC standing on the same tile as scenery', () =>
    {
      // Arrange: scenery comes first, and it has to be passed over rather than end the search.
      const map = buildMap({
        eventsXy: () => [ buildSceneryEvent(), buildEvent() ],
      });

      // Act
      const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

      // Assert
      expect(result).toEqual(true);
    });

    it('checks one tile further when standing on a counter', () =>
    {
      globalThis.$gameMap.isCounter = () => true;
      globalThis.$gameMap.eventsXy = vi.fn(() => [
        buildEvent(),
      ]);
      const map = buildMap({ eventsXy: () => [] });

      expect(map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2))).toEqual(true);
    });

    it('returns false when the event beyond the counter is not a normal-priority trigger', () =>
    {
      globalThis.$gameMap.isCounter = () => true;
      globalThis.$gameMap.eventsXy = vi.fn(() => [
        buildEvent({ isTriggerIn: () => false }),
      ]);
      const map = buildMap({ eventsXy: () => [] });

      expect(map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2))).toEqual(false);
    });

    it('returns false when the event beyond the counter is triggerable but not normal priority', () =>
    {
      // Arrange: the counter hop happens and the event beyond it is triggerable, leaving its
      // above/below priority as the only reason the reach across the counter can fail.
      globalThis.$gameMap.isCounter = () => true;
      globalThis.$gameMap.eventsXy = vi.fn(() => [
        buildEvent({ isNormalPriority: () => false }),
      ]);
      const map = buildMap({ eventsXy: () => [] });

      // Act & Assert
      expect(map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2))).toEqual(false);
    });

    it('swings through an action beyond a counter', () =>
    {
      // Arrange
      globalThis.$gameMap.isCounter = () => true;
      globalThis.$gameMap.eventsXy = vi.fn(() => [ buildActionEvent() ]);
      const map = buildMap({ eventsXy: () => [] });

      // Act
      const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

      // Assert
      expect(result).toEqual(false);
      expect(globalThis.$gameMap.eventsXy).toHaveBeenCalled();
    });

    it('does not look beyond the front tile when it is not a counter', () =>
    {
      // Arrange: an unmistakably interactable event sits on the far side of the front tile while
      // both nearer tiles are empty, so the counter check is the only gate that can hold it back.
      globalThis.$gameMap.isCounter = () => false;
      globalThis.$gameMap.eventsXy = vi.fn(() => [
        buildEvent(),
      ]);
      const map = buildMap({ eventsXy: () => [] });

      // Act
      const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

      // Assert: without a counter in the way, the tile two steps out is simply out of reach.
      expect(result).toEqual(false);
      expect(globalThis.$gameMap.eventsXy).not.toHaveBeenCalled();
    });

    it('returns false when an enemy is found beyond the counter', () =>
    {
      globalThis.$gameMap.isCounter = () => true;
      globalThis.$gameMap.eventsXy = vi.fn(() => [ { isJabsBattler: () => true } ]);
      const map = buildMap({ eventsXy: () => [] });

      expect(map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2))).toEqual(false);
    });

    /**
     * The cases above leave the tile ahead of the player indistinguishable from the tile beneath
     * them, because the default direction-rounding stubs hand back the coordinate unchanged. That
     * makes the player's own tile answer for both lookups, so the front-tile pass never actually
     * runs. These cases separate the two tiles so the front-tile pass is genuinely exercised.
     */
    describe('with the tile ahead distinct from the tile underfoot', () =>
    {
      /**
       * Makes facing down actually advance a tile, and routes each tile's events separately.
       * @param {object[]} underfoot The events occupying the player's own tile.
       * @param {object[]} ahead The events occupying the tile the player faces.
       */
      const mapWithTiles = (underfoot, ahead) =>
      {
        globalThis.$gameMap.roundYWithDirection = (y, direction) => (direction === 2
          ? y + 1
          : y);

        return buildMap({
          eventsXy: (x, y) => (y === 0
            ? underfoot
            : ahead),
        });
      };

      it('returns false when the tile ahead holds an enemy battler', () =>
      {
        // Arrange
        const map = mapWithTiles([], [ { isJabsBattler: () => true } ]);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        // swinging at an enemy ahead must stay an attack rather than becoming an interaction.
        expect(result).toEqual(false);
      });

      it('returns true when the tile ahead holds a normal-priority triggerable event', () =>
      {
        // Arrange
        const map = mapWithTiles([], [
          buildEvent(),
        ]);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        expect(result).toEqual(true);
      });

      it('keeps looking when the event ahead is not triggerable', () =>
      {
        // Arrange
        const map = mapWithTiles([], [
          buildEvent({ isTriggerIn: () => false }),
        ]);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        expect(result).toEqual(false);
      });

      it('keeps looking when the event ahead is triggerable but not normal priority', () =>
      {
        // Arrange
        const map = mapWithTiles([], [
          buildEvent({ isNormalPriority: () => false }),
        ]);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        // an above/below-priority event shares the tile rather than blocking it, so it is not
        // something the player is standing in front of and reaching for.
        expect(result).toEqual(false);
      });

      it('keeps looking when the event underfoot is triggerable but not normal priority', () =>
      {
        // Arrange: nothing ahead either, so the only thing that can produce an interaction is the
        // underfoot event- and its above/below priority is the only reason it must not.
        const map = mapWithTiles(
          [
            buildEvent({ isNormalPriority: () => false }),
          ],
          []);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        // an event sharing the player's tile at above/below priority is scenery to walk over, not
        // a doorstep to reach for.
        expect(result).toEqual(false);
      });

      it('swings through an action underfoot', () =>
      {
        // Arrange: this is exactly what a swing leaves behind, an on-caster action under the caster.
        const map = mapWithTiles([ buildActionEvent() ], []);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        expect(result).toEqual(false);
      });

      it('swings through an action ahead', () =>
      {
        // Arrange
        const map = mapWithTiles([], [ buildActionEvent() ]);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        expect(result).toEqual(false);
      });

      it('swings through loot underfoot', () =>
      {
        // Arrange
        const map = mapWithTiles([ buildLootEvent() ], []);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        expect(result).toEqual(false);
      });

      it('swings through loot ahead', () =>
      {
        // Arrange
        const map = mapWithTiles([], [ buildLootEvent() ]);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        expect(result).toEqual(false);
      });

      it('still reaches an NPC sharing a tile with an action', () =>
      {
        // Arrange: the action is seen first and has to be passed over, not treated as the answer.
        const map = mapWithTiles([ buildActionEvent(), buildEvent() ], []);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        expect(result).toEqual(true);
      });

      it('still reaches an NPC ahead with an action underfoot', () =>
      {
        // Arrange: an action underfoot ends nothing, so the tile ahead still gets its say.
        const map = mapWithTiles([ buildActionEvent() ], [ buildEvent() ]);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        expect(result).toEqual(true);
      });

      it('still swings at an enemy sharing a tile with an action', () =>
      {
        // Arrange: an enemy always leaves its attack on its own tile, and it must stay a target.
        const map = mapWithTiles([ buildActionEvent(), { isJabsBattler: () => true } ], [ buildEvent() ]);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        expect(result).toEqual(false);
      });

      it('prefers the event underfoot over the one ahead', () =>
      {
        // Arrange
        const map = mapWithTiles(
          [
            buildEvent(),
          ],
          [ { isJabsBattler: () => true } ]);

        // Act
        const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2));

        // Assert
        // the doorstep case: a feet-anchored body standing on an event's tile interacts with it
        // even when an enemy occupies the tile ahead.
        expect(result).toEqual(true);
      });
    });

    it('returns false when nothing interactable is found anywhere', () =>
    {
      const map = buildMap({ eventsXy: () => [] });

      expect(map.hasInteractableEventInFront(buildJabsBattler(0, 0, 2))).toEqual(false);
    });

    it('finds a triggerable event on the player\'s own occupied tile, distinct from the front tile', () =>
    {
      // Arrange: a real direction-aware round so the base tile (0,0) and front tile (0,-1)
      // genuinely differ- this is the doorstep case, where the interactable event is underfoot
      // rather than strictly ahead.
      globalThis.$gameMap.roundYWithDirection = (y, d) => y + (d === 8 ? -1 : 0);
      const onBaseTile = buildEvent();
      const map = buildMap({
        eventsXy: (x, y) => (y === 0 ? [ onBaseTile ] : []),
      });

      // Act
      const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 8));

      // Assert
      expect(result).toBe(true);
    });

    it('preserves battler precedence: a battler on the base tile still blocks interaction, even with nothing in front', () =>
    {
      // Arrange
      globalThis.$gameMap.roundYWithDirection = (y, d) => y + (d === 8 ? -1 : 0);
      const battlerOnBaseTile = { isJabsBattler: () => true };
      const map = buildMap({
        eventsXy: (x, y) => (y === 0 ? [ battlerOnBaseTile ] : []),
      });

      // Act
      const result = map.hasInteractableEventInFront(buildJabsBattler(0, 0, 8));

      // Assert: standing on/overlapping an enemy must never be reinterpreted as "interact".
      expect(result).toBe(false);
    });
  });
});
//endregion plugins/abs/core/objects/game-map.test.js
