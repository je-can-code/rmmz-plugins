//region plugins/_base/core/scenes/scene-message.test.js
import { beforeAll, describe, expect, it } from 'vitest';

import { installMinimalDatabase, installRmmzViewLayer } from '../../../../setup/rmmz-view-harness.js';

/**
 * J-Base's accessor for the engine's message window, against the engine's real message windows.
 *
 * The accessor itself is one line. What is worth pinning is the promise its documentation makes and its
 * callers lean on: that this is the first window the message system creates, so going in just below it
 * means going in below all of them.
 */
describe('Scene_Message.messageWindow (real view layer)', () =>
{
  beforeAll(async () =>
  {
    // the real view layer, so every window the scene creates is the engine's own.
    installRmmzViewLayer();
    installMinimalDatabase();

    await import('../../../../../src/plugins/_base/core/scenes/Scene_Message.js');
  });

  it('hands back the message window, with every other message window above it', () =>
  {
    // Arrange - the map scene's windows, built the way the engine builds them.
    const scene = new globalThis.Scene_Map();
    scene.createWindowLayer();
    scene.createAllWindows();

    // Act
    const messageWindow = scene.messageWindow();

    // Assert - the engine's message window, followed by the other six the message system owns.
    const windows = scene._windowLayer.children;
    const above = windows.slice(windows.indexOf(messageWindow) + 1);
    expect(messageWindow.constructor.name).toBe('Window_Message');
    expect(above.map(window => window.constructor.name)).toEqual([
      'Window_ScrollText',
      'Window_Gold',
      'Window_NameBox',
      'Window_ChoiceList',
      'Window_NumberInput',
      'Window_EventItem',
    ]);
  });
});
//endregion plugins/_base/core/scenes/scene-message.test.js
