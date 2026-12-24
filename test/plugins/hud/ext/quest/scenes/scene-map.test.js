//region plugins/hud/ext/quest/scenes/scene-map.test.js
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { installMinimalDatabase, installRmmzViewLayer } from '../../../../../setup/rmmz-view-harness.js';

// the frame's own drawing reads the questopedia, which has no bearing on where the frame sits.
vi.mock('../../../../../../src/plugins/hud/ext/quest/windows/Window_QuestFrame.js', () => ({
  default: class Window_QuestFrame extends globalThis.Window_Base {},
}));

/**
 * Where the quest frame lands among the map's windows, beside the engine's own message windows.
 *
 * Draw order in a window layer is simply child order, so the whole question is an index. It is also a
 * seam between objects that only exists once both are real: the engine creating its message windows in
 * one order, and this extension slotting its frame in among them afterward.
 */
describe('Scene_Map quest frame layering (real view layer)', () =>
{
  beforeAll(async () =>
  {
    // the real view layer, so every window the map creates is the engine's own.
    installRmmzViewLayer();
    installMinimalDatabase();

    // the HUD core's hooks, reduced to the one thing the frame needs from them: a namespace to hang off.
    globalThis.Scene_Map.prototype.initHudMembers = function()
    {
      this._j ||= {};
      this._j._hud ||= {};
    };
    globalThis.Scene_Map.prototype.updateHudFrames = function()
    {
    };

    globalThis.J = {
      BASE: {
        Aliased: {
          Scene_Base: new Map(),
        },
      },
      HUD: {
        EXT: {
          QUEST: {
            Aliased: {
              Scene_Map: new Map(),
            },
          },
        },
      },
    };

    // J-Base's accessors for the engine's window layer and message window, then the extension itself.
    await import('../../../../../../src/plugins/_base/core/scenes/Scene_Base.js');
    await import('../../../../../../src/plugins/_base/core/scenes/Scene_Message.js');
    await import('../../../../../../src/plugins/hud/ext/quest/scenes/Scene_Map.js');
  });

  it('slips the frame in beneath every window the message system owns', () =>
  {
    // Arrange - the map scene's windows, built the way the engine builds them.
    const scene = new globalThis.Scene_Map();
    scene.initHudMembers();
    scene.createWindowLayer();

    // Act
    scene.createAllWindows();

    // Assert - just above the map name, under all seven message windows, and still the frame it tracks.
    const windows = scene.windowLayer().children;
    expect(windows.map(window => window.constructor.name)).toEqual([
      'Window_MapName',
      'Window_QuestFrame',
      'Window_Message',
      'Window_ScrollText',
      'Window_Gold',
      'Window_NameBox',
      'Window_ChoiceList',
      'Window_NumberInput',
      'Window_EventItem',
    ]);
    expect(windows[1]).toBe(scene.getQuestFrameWindow());
  });
});
//endregion plugins/hud/ext/quest/scenes/scene-map.test.js
