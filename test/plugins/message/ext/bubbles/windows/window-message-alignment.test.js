//region plugins/message/ext/bubbles/windows/window-message-alignment.test.js
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { installPluginManagerWithParams } from '../../../../../setup/install-plugin-manager-with-params.js';
import { repoRoot } from '../../../../../setup/repo-root.js';
import { installMinimalDatabase, installRmmzViewLayer } from '../../../../../setup/rmmz-view-harness.js';

/**
 * How `\align[left|center|right]` lines up a floating message, against the real `Window_Message` with
 * J-Message-Bubbles patched over it.
 *
 * A floating message is measured before it reveals, and the glyphs that measuring produced are what
 * its bubble is drawn from after the message ends. So the reveal has to line its lines up exactly the
 * way the measuring did - within the message's widest line - or the words would jump the moment their
 * speaker stopped talking. What is proved here is that the reveal asks the same question the measuring
 * pass asks, through the same seam, and lands every letter on the same pixel.
 *
 * The harness fakes text as ten pixels a character; the positions below are pinned against that fake.
 */
describe('J-Message-Bubbles line alignment', () =>
{
  /**
   * Whoever `$gamePlayer` was before a test stood somebody in for them.
   * @type {Game_Player}
   */
  let realPlayer;

  /**
   * A message window with the sub-windows the engine dereferences without checking.
   * @returns {Window_Message}
   */
  function messageWindow()
  {
    const window = new Window_Message(new Rectangle(0, 0, 800, 160));

    // `newPage` reaches the name box, and a floating message closes it and blanks its name.
    window.setNameBoxWindow({
      setName: () => {},
      start: () => {},
      close: () => {},
      isOpen: () => false,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    });
    window.setGoldWindow({
      open: () => {},
      close: () => {},
      isOpen: () => false,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    });

    return window;
  }

  /**
   * Opens a message in the window without revealing any of it.
   * @param {Window_Message} window The window to open the message in.
   * @param {string} text The message text, escape codes included.
   */
  function openMessage(window, text)
  {
    $gameMessage.clear();
    $gameMessage.add(text);

    window.startMessage();

    // the engine reveals nothing until the window has finished opening.
    window.openness = 255;
  }

  /**
   * The glyphs currently on a message window's plane.
   * @param {Window_Message} window The window to read.
   * @returns {MessageGlyph[]}
   */
  function glyphsOf(window)
  {
    return window.messageGlyphLayer()
      .glyphSprites()
      .map(sprite => sprite.glyph());
  }

  /**
   * Where each character of a list of glyphs sits horizontally, keyed by the character.
   * @param {MessageGlyph[]} glyphs The glyphs to read.
   * @returns {Object<string, number>}
   */
  function xByCharacter(glyphs)
  {
    const positions = {};

    glyphs.forEach(glyph =>
    {
      positions[ glyph.character ] = glyph.x;
    });

    return positions;
  }

  beforeAll(async () =>
  {
    installRmmzViewLayer();
    installMinimalDatabase();

    // the minimal database names no font size, and every width below is measured in the default font.
    globalThis.$dataSystem.advanced.fontSize = 26;

    globalThis.$plugins = [];

    // J-Base owns the device-scaled `Bitmap`, the font reset this measures from, and the plugin
    // metadata both ships build their own on.
    const bundle = path.join(repoRoot, 'project/js/plugins/base/J-Base.js');
    vm.runInThisContext(fs.readFileSync(bundle, 'utf-8'), { filename: bundle });

    // the plugin reads its speaker profiles off the filesystem at load time; answering null is the
    // "this project has written no voices" path.
    globalThis.StorageManager.fsReadFile = () => null;

    // the lowest J-Message the bubbles will load on top of.
    globalThis.__PLUGIN_NAME__ = 'J-Message';
    globalThis.__PLUGIN_VERSION__ = '2.2.0';

    await import('../../../../../../src/plugins/message/core/_metadata/initialization.js');
    await import('../../../../../../src/plugins/message/core/objects/Game_Message.js');
    await import('../../../../../../src/plugins/message/core/windows/Window_Base.js');
    await import('../../../../../../src/plugins/message/core/windows/Window_Message.js');

    // the bubbles reach J-Message's effect registry by its global name, which the shipped bundle hoists
    // and a direct import does not.
    const { default: MessageEffectRegistry } = await import(
      '../../../../../../src/plugins/message/core/services/MessageEffectRegistry.js');
    globalThis.MessageEffectRegistry = MessageEffectRegistry;

    installPluginManagerWithParams(globalThis, 'J-Message-Bubbles', {});
    globalThis.__PLUGIN_NAME__ = 'J-Message-Bubbles';
    globalThis.__PLUGIN_VERSION__ = '1.0.0';

    // the pop code is read off the message as it is gathered, and the window floats whatever it names.
    await import('../../../../../../src/plugins/message/ext/bubbles/_metadata/initialization.js');
    await import('../../../../../../src/plugins/message/ext/bubbles/objects/Game_Message.js');
    await import('../../../../../../src/plugins/message/ext/bubbles/windows/Window_Message.js');
  });

  beforeEach(() =>
  {
    globalThis.$gameMessage = new Game_Message();

    // the speaker a floating message is placed against: only where they stand on screen is ever read.
    realPlayer = globalThis.$gamePlayer;
    globalThis.$gamePlayer = {
      screenX: () => 400,
      bubbleAnchorY: () => 300,
    };
  });

  afterEach(() =>
  {
    globalThis.$gamePlayer = realPlayer;
  });

  it('reveals a floating message lined up within its widest line, where it was measured', () =>
  {
    // Arrange
    const window = messageWindow();
    openMessage(window, '\\pop[player]\\align[center]a\nbcdef');

    // Act
    window.processAllText(window.textState());

    // Assert
    // the widest line is fifty pixels, so the one-letter line centers twenty pixels into it, past the
    // bubble's four pixel edge. Lined up across the window instead, it would sit hundreds of pixels out.
    expect(xByCharacter(glyphsOf(window))).toEqual({ a: 24, b: 4, c: 14, d: 24, e: 34, f: 44 });

    // the glyphs measured before the reveal, which the bubble left behind is drawn from, agree.
    expect(xByCharacter(window.bubbleEntry().glyphs)).toEqual({ a: 24, b: 4, c: 14, d: 24, e: 34, f: 44 });
  });

  it('lines a message in its usual box up across the box', () =>
  {
    // Arrange
    // 776 to draw in, less the engine's four pixels on the left and the matching four on the right.
    const window = messageWindow();

    // Act
    openMessage(window, '\\align[center]abc');

    // Assert
    expect(window.textState().x).toBe(373);
  });
});
//endregion plugins/message/ext/bubbles/windows/window-message-alignment.test.js