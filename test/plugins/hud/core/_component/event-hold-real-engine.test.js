//region plugins/hud/core/_component/event-hold-real-engine.test.js
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  installHudHostGlobals,
  setPluginContextToJBase,
  setPluginContextToJHud,
} from '../../_component/fixtures/install-hud-host-globals.js';
import { repoRoot } from '../../../../setup/repo-root.js';
import { installRealRmmzEngine } from '../../../../setup/rmmz-engine-loader.js';

/**
 * Evaluates the vendored engine's managers in a sandbox of their own and hands back its plugin manager.
 *
 * Only two of its functions are wanted: registering a plugin command, and running one with the interpreter that
 * executed it bound as `this`. That binding is the whole question this file asks, so it has to be the engine's own
 * code doing it rather than a stand-in that could only agree with itself. The sandbox keeps every other manager the
 * file defines from landing over the fixture's. The file's one reach outside itself at load time is an empty bitmap
 * for the image cache, which needs nothing more than a constructor to exist.
 * @returns {object} The engine's PluginManager.
 */
function loadEnginePluginManager()
{
  const absolutePath = path.join(repoRoot, 'project/js/rmmz_managers.js');
  const source = fs.readFileSync(absolutePath, 'utf-8');
  const sandbox = { Bitmap: function() {} };
  vm.runInNewContext(source, sandbox, { filename: absolutePath });
  return sandbox.PluginManager;
}

/**
 * Builds a J-HUD Show HUD or Hide HUD command, exactly as the editor writes one into an event list.
 * @param {string} key The command key, `showHud` or `hideHud`.
 * @returns {object}
 */
const hudCommand = key => ({ code: 357, indent: 0, parameters: [ 'j/hud/J-HUD', key, key, {} ] });

/**
 * Builds a Call Common Event command.
 * @param {number} commonEventId The common event to call.
 * @returns {object}
 */
const callCommonEvent = commonEventId => ({ code: 117, indent: 0, parameters: [ commonEventId ] });

/**
 * Builds a Wait command, which is what keeps a run going across frames.
 * @param {number} frames How many frames to wait.
 * @returns {object}
 */
const wait = frames => ({ code: 230, indent: 0, parameters: [ frames ] });

/**
 * The terminator every event list ends with.
 * @type {object}
 */
const END = { code: 0, indent: 0, parameters: [] };

/**
 * The common event a scene calls to hide the hud, shaped like Chef Adventure's own "Hide UI".
 * @type {number}
 */
const HIDE_UI = 5;

/**
 * Proves the hud hold against the real RMMZ interpreter and the real map interpreter loop.
 *
 * The hold is only as good as three things the engine does on its own: which interpreter it binds as `this` when it
 * runs a plugin command, which interpreter runs a called common event's commands, and when the map starts the next
 * event. All three live only in the engine's source, so this file runs that source: the real `Game_Interpreter`, the
 * real `Game_Map#updateInterpreter` and `#setupStartingEvent`, and the engine's own plugin command dispatch. The map
 * around them is bare, and the one piece of it replaced is where vanilla would scan the map's events for one waiting
 * to start- here the next run simply comes off a queue.
 */
describe('J-HUD event hold (real engine)', () =>
{
  /** @type {typeof import('../../../../../src/plugins/hud/core/managers/HudManager.js').default} */
  let HudManager;

  beforeAll(async () =>
  {
    vi.resetModules();

    installHudHostGlobals();

    // the host fixture lays placeholder engine classes down; swap the real engine in over them. The
    // engine loader brings its own minimal PIXI shape, so the fixture's is set aside for the load and
    // its extra members restored afterward for the plugin metadata that reads them.
    const fixturePixi = globalThis.PIXI;
    delete globalThis.PIXI;
    installRealRmmzEngine();
    globalThis.PIXI = { ...fixturePixi, ...globalThis.PIXI };

    // plugin commands register and run exactly as the engine does it; the fixture keeps answering parameters.
    const enginePluginManager = loadEnginePluginManager();
    globalThis.PluginManager._commands = {};
    globalThis.PluginManager.registerCommand = enginePluginManager.registerCommand;
    globalThis.PluginManager.callCommand = enginePluginManager.callCommand;

    // an interpreter only ever stops early for a scene change, and none happens here.
    globalThis.SceneManager = { isSceneChanging: () => false };

    setPluginContextToJBase();
    await import('../../../../../src/plugins/_base/core/_metadata/initialization.js');
    await import('../../../../../src/plugins/_base/core/objects/Game_Interpreter.js');
    await import('../../../../../src/plugins/_base/core/objects/Game_Map.js');

    setPluginContextToJHud();
    await import('../../../../../src/plugins/hud/core/_metadata/initialization.js');
    await import('../../../../../src/plugins/hud/core/objects/Game_Map.js');
    ({ default: HudManager } = await import('../../../../../src/plugins/hud/core/managers/HudManager.js'));
  });

  /**
   * The map under test. Its interpreter, update loop and event setup are all the engine's own.
   * @type {Game_Map}
   */
  let map;

  /**
   * The event pages waiting to start on the map, first in line first.
   * @type {{list: object[], eventId: number}[]}
   */
  let startingEvents;

  /**
   * The common events waiting to be run by the map's interpreter, the way the engine runs a reserved one.
   * @type {object[]}
   */
  let reservedCommonEvents;

  beforeEach(() =>
  {
    globalThis.$hudManager = new HudManager();

    // Chef Adventure's own shape: a common event that hides the hud, called from a scene's page.
    globalThis.$dataCommonEvents = [];
    globalThis.$dataCommonEvents[HIDE_UI] = { id: HIDE_UI, name: 'Hide UI', list: [ hudCommand('hideHud'), END ] };

    reservedCommonEvents = [];
    globalThis.$gameTemp = {
      isCommonEventReserved: () => reservedCommonEvents.length > 0,
      retrieveCommonEvent: () => reservedCommonEvents.shift(),
    };

    startingEvents = [];
    map = Object.create(globalThis.Game_Map.prototype);
    map._mapId = 1;
    map._events = [];
    map._needsRefresh = false;
    map._interpreter = new globalThis.Game_Interpreter();

    // vanilla scans the map for an event flagged to start and sets the interpreter up with its page; the next
    // run comes off the queue instead.
    map.setupStartingMapEvent = function()
    {
      const startingEvent = startingEvents.shift();
      if (startingEvent === undefined) return false;

      this._interpreter.setup(startingEvent.list, startingEvent.eventId);
      return true;
    };

    // neither a playtest event nor an autorun common event is ever waiting here.
    map.setupTestEvent = () => false;
    map.setupAutorunCommonEvent = () => false;

    globalThis.$gameMap = map;
  });

  /**
   * Runs the map's interpreter one frame at a time until nothing is running, the way the map's own update does.
   * @returns {number} How many frames it took.
   */
  const runUntilIdle = () =>
  {
    let frames = 0;
    do
    {
      map.updateInterpreter();
      frames += 1;
    }
    while (map.isEventRunning() && frames < 60);

    return frames;
  };

  /**
   * Wraps the manager's hold so every command that offers it records whether the hud ended up held.
   * @returns {boolean[]} Whether the hud was held straight after each offer, in order.
   */
  const recordHolds = () =>
  {
    const holds = [];
    const manager = globalThis.$hudManager;
    const holdForMapEvent = manager.holdForMapEvent.bind(manager);
    manager.holdForMapEvent = interpreter =>
    {
      holdForMapEvent(interpreter);
      holds.push(manager.isHeldByEvent());
    };

    return holds;
  };

  it('keeps a hold taken inside a called common event after that common event has finished', () =>
  {
    // Arrange- a scene calls Hide UI, then carries on.
    startingEvents.push({ list: [ callCommonEvent(HIDE_UI), wait(5), END ], eventId: 15 });

    // Act- one frame: the scene starts, Hide UI runs on its child interpreter and finishes, and the scene waits.
    map.updateInterpreter();

    // Assert
    expect(map.interpreter()
      .childInterpreter()).toBeNull();
    expect(map.isEventRunning()).toBe(true);
    expect(globalThis.$hudManager.isHeldByEvent()).toBe(true);
  });

  it('lets go of the hold once the event that took it has finished', () =>
  {
    // Arrange- Show HUD straight from the scene's own page.
    const holds = recordHolds();
    startingEvents.push({ list: [ hudCommand('showHud'), wait(3), END ], eventId: 15 });

    // Act
    runUntilIdle();

    // Assert- held while the scene ran, and not a moment after.
    expect(holds).toEqual([ true ]);
    expect(globalThis.$hudManager.isHeldByEvent()).toBe(false);
  });

  it('never hands the hold to an event the engine starts in the same frame the held one ends', () =>
  {
    // Arrange- a scene whose very last command is Show HUD, and a chat queued right behind it.
    const holds = recordHolds();
    startingEvents.push({ list: [ callCommonEvent(HIDE_UI), hudCommand('showHud'), END ], eventId: 15 });
    startingEvents.push({ list: [ wait(5), END ], eventId: 4 });

    // Act- one frame: the scene runs start to finish, and the engine starts the chat before the frame is out.
    map.updateInterpreter();

    // Assert- both commands took the hold, yet the chat is running without it.
    expect(holds).toEqual([ true, true ]);
    expect(map.interpreter()
      .eventId()).toBe(4);
    expect(map.isEventRunning()).toBe(true);
    expect(globalThis.$hudManager.isHeldByEvent()).toBe(false);
  });

  it('lets go when a common event run straight on the map\'s interpreter ends, though it has no event id', () =>
  {
    // Arrange- the engine runs a reserved common event on the map's own interpreter with an event id of 0, and an
    // event id of 0 is the one case where the map never clears its interpreter after the run.
    const holds = recordHolds();
    reservedCommonEvents.push({ id: 9, name: 'a reserved common event', list: [ hudCommand('showHud'), wait(2), END ] });

    // Act
    runUntilIdle();

    // Assert
    expect(holds).toEqual([ true ]);
    expect(map.interpreter()
      .eventId()).toBe(0);
    expect(globalThis.$hudManager.isHeldByEvent()).toBe(false);
  });

  it('shows the hud for a parallel event without letting it take the hold', () =>
  {
    // Arrange- a parallel event runs on an interpreter of its own, while the map's runs a scene.
    const holds = recordHolds();
    const requests = [];
    const manager = globalThis.$hudManager;
    const requestShowHud = manager.requestShowHud.bind(manager);
    manager.requestShowHud = () =>
    {
      requests.push('show');
      requestShowHud();
    };

    startingEvents.push({ list: [ wait(10), END ], eventId: 15 });
    map.updateInterpreter();
    const parallelInterpreter = new globalThis.Game_Interpreter();
    parallelInterpreter.setup([ hudCommand('showHud'), END ], 7);

    // Act
    parallelInterpreter.update();

    // Assert- the request went through, and the hold was offered and turned down.
    expect(requests).toEqual([ 'show' ]);
    expect(holds).toEqual([ false ]);
    expect(map.isEventRunning()).toBe(true);
  });
});
//endregion plugins/hud/core/_component/event-hold-real-engine.test.js