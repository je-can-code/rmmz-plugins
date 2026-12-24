//region plugins/utils/_component/scene-boot-autostart.test.js
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { installUtilsHostGlobals, setPluginContextToJBase, setPluginContextToJUtils } from './fixtures/install-utils-host-globals.js';

// whether a playtest asked for a tile is the service's question, answered here by each test.
vi.mock('../../../../src/plugins/utils/core/services/PlaytestStart.js', () => ({
  default: {
    isRequested: vi.fn(() => false),
  },
}));

describe('J-SystemUtilities Scene_Boot behavior (direct src import)', () =>
{
  let PlaytestStart;

  beforeAll(async () =>
  {
    vi.resetModules();

    installUtilsHostGlobals();

    // the engine's start-position check, made observable before the alias captures it.
    globalThis.Scene_Boot.prototype.checkPlayerLocation = function()
    {
      globalThis.__utilsOriginalCheckPlayerLocationCalled = true;
    };

    setPluginContextToJBase();
    await import('../../../../src/plugins/_base/core/_metadata/initialization.js');

    setPluginContextToJUtils();
    await import('../../../../src/plugins/utils/core/_metadata/initialization.js');

    // patches globalThis.Scene_Boot.prototype directly, no vm involved.
    await import('../../../../src/plugins/utils/core/scenes/Scene_Boot.js');
    ({ default: PlaytestStart } = await import('../../../../src/plugins/utils/core/services/PlaytestStart.js'));
  });

  /**
   * Clears the record of what the last boot did, and watches where the next one goes.
   */
  const resetBootRecord = () =>
  {
    globalThis.__utilsOriginalStartNormalGameCalled = false;
    globalThis.__utilsOriginalCheckPlayerLocationCalled = false;
    globalThis.__utilsSetupNewGameCalled = false;
    globalThis.__utilsGotoCalledWith = null;
    globalThis.SceneManager.goto = function(sceneCtor)
    {
      globalThis.__utilsGotoCalledWith = sceneCtor;
    };
  };

  it('startNormalGame autostarts when autostartNewgame is true', () =>
  {
    // Arrange
    resetBootRecord();
    globalThis.J.UTILS.Metadata.autostartNewgame = true;
    PlaytestStart.isRequested.mockReturnValue(false);
    const boot = new globalThis.Scene_Boot();

    // Act
    boot.startNormalGame();

    // Assert
    expect(globalThis.__utilsSetupNewGameCalled).toBe(true);
    expect(globalThis.__utilsGotoCalledWith).toBe(globalThis.Scene_Map);
    expect(globalThis.__utilsOriginalStartNormalGameCalled).toBe(false);
  });

  it('startNormalGame goes straight to a new game for a playtest launched from a chosen tile', () =>
  {
    // Arrange - the parameter is off, so only the requested tile can be the reason.
    resetBootRecord();
    globalThis.J.UTILS.Metadata.autostartNewgame = false;
    PlaytestStart.isRequested.mockReturnValue(true);
    const boot = new globalThis.Scene_Boot();

    // Act
    boot.startNormalGame();

    // Assert
    expect(globalThis.__utilsSetupNewGameCalled).toBe(true);
    expect(globalThis.__utilsGotoCalledWith).toBe(globalThis.Scene_Map);
    expect(globalThis.__utilsOriginalStartNormalGameCalled).toBe(false);
  });

  it('startNormalGame shows the title as normal when neither applies', () =>
  {
    // Arrange - the parameter is off and no tile was asked for.
    resetBootRecord();
    globalThis.J.UTILS.Metadata.autostartNewgame = false;
    PlaytestStart.isRequested.mockReturnValue(false);
    const boot = new globalThis.Scene_Boot();

    // Act
    boot.startNormalGame();

    // Assert - the engine's own path, and none of the direct start.
    expect(globalThis.__utilsOriginalStartNormalGameCalled).toBe(true);
    expect(globalThis.__utilsSetupNewGameCalled).toBe(false);
    expect(globalThis.__utilsGotoCalledWith).toBe(null);
  });

  it('checkPlayerLocation lets a requested tile through without asking System.json', () =>
  {
    // Arrange
    resetBootRecord();
    PlaytestStart.isRequested.mockReturnValue(true);
    const boot = new globalThis.Scene_Boot();

    // Act
    boot.checkPlayerLocation();

    // Assert
    expect(globalThis.__utilsOriginalCheckPlayerLocationCalled).toBe(false);
  });

  it('checkPlayerLocation performs the engine\'s own check for a normal launch', () =>
  {
    // Arrange
    resetBootRecord();
    PlaytestStart.isRequested.mockReturnValue(false);
    const boot = new globalThis.Scene_Boot();

    // Act
    boot.checkPlayerLocation();

    // Assert
    expect(globalThis.__utilsOriginalCheckPlayerLocationCalled).toBe(true);
  });
});
//endregion plugins/utils/_component/scene-boot-autostart.test.js
