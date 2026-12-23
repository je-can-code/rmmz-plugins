//region plugins/abs/core/_component/respawn-defeat-handoff.test.js
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * A defeat whose own commands turn its event to another battler page has handed the event on, and
 * the battler on that page stands up at once. This file proves it against the REAL page-change
 * refresh J-ABS patches onto Game_Map, the REAL conversion gates in JABS_AiManager, the REAL respawn
 * methods and records, and the REAL registry on Game_System- the chain the mocked unit tiers each
 * cover one link of, which is how a staged wall could vanish for two minutes between its first kill
 * and its second with every file at full coverage. Only the models a conversion constructs are stood
 * in for, since the gates around them are what is under test.
 */
describe('respawn defeat handoff (real refresh, gates, methods and registry)', () =>
{
  // the map and the event whose first stage hands off to its second.
  const MAP_ID = 43;
  const EVENT_ID = 6;

  // the frame the first stage fell on, and the frame its two-minute wait comes due.
  const DEATH_FRAME = 1000;
  const DUE_FRAME = 8200;

  /** @type {typeof import('../../../../../src/plugins/abs/core/managers/JABS_AiManager.js').default} */
  let JABS_AiManager;

  /** @type {typeof import('../../../../../src/plugins/abs/core/models/JABS_RespawnRecord.js').default} */
  let JABS_RespawnRecord;

  beforeAll(async () =>
  {
    vi.resetModules();

    Object.defineProperty(String, 'empty', {
      enumerable: true,
      configurable: true,
      get: () => '',
    });

    globalThis.J = {
      ABS: {
        Aliased: {
          Game_Map: new Map(),
          Game_System: new Map(),
        },
        Directions: {
          UP: 8, RIGHT: 6, LEFT: 4, DOWN: 2,
          LOWERLEFT: 1, LOWERRIGHT: 3, UPPERLEFT: 7, UPPERRIGHT: 9,
        },
        Metadata: { MaxAiUpdateRange: 15 },
      },
    };
    globalThis.RPGManager = { chanceIn100: () => false };

    // the record registers itself as serializable the moment it is imported.
    globalThis.SerializableRegistry = { register: () => {} };

    // the engine classes J-ABS patches, bare but for the hooks its aliases capture.
    function Game_Map()
    {
    }
    Game_Map.prototype.setup = function() {};
    Game_Map.prototype.update = function() {};
    Game_Map.prototype.mapId = function() { return MAP_ID; };
    globalThis.Game_Map = Game_Map;

    function Game_System()
    {
    }
    Game_System.prototype.initMembers = function() {};
    globalThis.Game_System = Game_System;

    // the enemy a conversion builds, which only needs to be healable.
    globalThis.Game_Enemy = class
    {
      recoverAll()
      {
      }
    };

    // the models a conversion constructs and the siblings the manager imports, stood in for.
    vi.doMock('../../../../../src/plugins/abs/core/managers/JABS_TeamRules.js', () => ({ default: class {} }));
    vi.doMock('../../../../../src/plugins/abs/core/models/JABS_Location.js', () => ({ default: class {} }));
    vi.doMock('../../../../../src/plugins/abs/core/models/JABS_BattlerCoreData.js', () => ({ default: class {} }));
    vi.doMock('../../../../../src/plugins/abs/core/models/JABS_ActionOptions.js', () => ({ default: class {} }));
    vi.doMock('../../../../../src/plugins/abs/core/models/JABS_Action.js', () => ({ default: class {} }));
    vi.doMock('../../../../../src/plugins/abs/core/models/JABS_LootDrop.js', () => ({ default: class {} }));
    vi.doMock('../../../../../src/plugins/abs/core/models/JABS_Battler.js', () => ({
      default: class
      {
        getUuid()
        {
          return 'second-stage';
        }
      },
    }));

    ({ default: JABS_AiManager } = await import('../../../../../src/plugins/abs/core/managers/JABS_AiManager.js'));
    ({ default: JABS_RespawnRecord } = await import('../../../../../src/plugins/abs/core/models/JABS_RespawnRecord.js'));
    await import('../../../../../src/plugins/abs/core/objects/Game_System.js');
    await import('../../../../../src/plugins/abs/core/objects/Game_Map.js');
  });

  beforeEach(() =>
  {
    // the tracked battlers live on a static map, so nothing tracked by one test may reach the next.
    JABS_AiManager.clearBattlers();

    // the clock reads the frame the first stage fell on, well short of its wait coming due.
    globalThis.Graphics = { frameCount: DEATH_FRAME };

    globalThis.$gameMap = new Game_Map();

    // a system whose respawn registry is seeded the way a new game seeds it.
    globalThis.$gameSystem = new Game_System();
    $gameSystem.initMembers();
  });

  /**
   * Builds the battler on the page being left, tracked the way any battler on the map is.
   * @param {boolean} dying Whether the battler is still dying from its defeat.
   * @returns {object} The tracked battler.
   */
  function trackLeavingBattler(dying)
  {
    const battler = {
      getUuid: () => 'first-stage',
      isDying: () => dying,
    };
    JABS_AiManager.addOrUpdateBattler(battler);
    return battler;
  }

  /**
   * Builds the event as its page refresh leaves it: already on its new page, and still carrying the
   * uuid of the battler on the page it left.
   * @param {boolean} newPageHasBattler Whether the page the event turned to carries a battler.
   * @returns {object} The event.
   */
  function buildTurnedEvent(newPageHasBattler)
  {
    return {
      _erased: false,
      _battlerUuid: 'first-stage',
      eventId: () => EVENT_ID,
      isJabsBattler: () => newPageHasBattler,
      getBattlerId: () => 41,
      getBattlerCoreData: () => ({}),
      getJabsBattlerUuid()
      {
        return this._battlerUuid;
      },
      setJabsBattlerUuid(uuid)
      {
        this._battlerUuid = uuid;
      },
      isErased()
      {
        return this._erased;
      },
      erase()
      {
        this._erased = true;
      },
    };
  }

  /**
   * Files the wait a defeat files against the event's place in the world.
   * @param {boolean} permanent Whether the defeated battler was never to return.
   * @returns {JABS_RespawnRecord} The filed record.
   */
  function fileDefeatRecord(permanent)
  {
    const record = permanent
      ? new JABS_RespawnRecord(JABS_RespawnRecord.PERMANENT_METHOD, String.empty, 0)
      : new JABS_RespawnRecord('seconds', '120', DUE_FRAME);
    $gameSystem.setRespawnRecord(MAP_ID, EVENT_ID, record);
    return record;
  }

  it('stands the next battler up at once when the kill itself turned the page', () =>
  {
    // Arrange- the first stage is dying, its defeat filed a two-minute wait, and the event has turned to the second stage.
    trackLeavingBattler(true);
    fileDefeatRecord(false);
    const event = buildTurnedEvent(true);

    // Act
    $gameMap.refreshOneBattler(event);

    // Assert- the second stage stands on the map with a battler of its own, and nothing is left waiting.
    expect(event.isErased()).toBe(false);
    expect(event.getJabsBattlerUuid()).toBe('second-stage');
    expect(JABS_AiManager.getBattlerByUuid('second-stage')).not.toBeUndefined();
    expect(JABS_AiManager.getBattlerByUuid('first-stage')).toBeUndefined();
    expect($gameSystem.respawnRecord(MAP_ID, EVENT_ID)).toBeNull();
  });

  it('stands the next battler up at once even when the battler that fell was never to return', () =>
  {
    // Arrange- the same handoff, but the first stage declared itself permanent.
    trackLeavingBattler(true);
    fileDefeatRecord(true);
    const event = buildTurnedEvent(true);

    // Act
    $gameMap.refreshOneBattler(event);

    // Assert- the event became something else, so the permanence went with the battler that fell.
    expect(event.isErased()).toBe(false);
    expect(JABS_AiManager.getBattlerByUuid('second-stage')).not.toBeUndefined();
    expect($gameSystem.respawnRecord(MAP_ID, EVENT_ID)).toBeNull();
  });

  it('keeps the wait when the kill turned the event to a page with no battler on it', () =>
  {
    // Arrange- the defeat turned the event into something plain, an opened passage or a corpse.
    trackLeavingBattler(true);
    const record = fileDefeatRecord(false);
    const event = buildTurnedEvent(false);

    // Act
    $gameMap.refreshOneBattler(event);

    // Assert- the plain page stays up, the battler that fell is gone, and its wait is still the one on file.
    expect(event.isErased()).toBe(false);
    expect(event.getJabsBattlerUuid()).toBe(String.empty);
    expect(JABS_AiManager.getBattlerByUuid('first-stage')).toBeUndefined();
    expect($gameSystem.respawnRecord(MAP_ID, EVENT_ID)).toBe(record);
  });
});
//endregion plugins/abs/core/_component/respawn-defeat-handoff.test.js