//region plugins/message/core/windows/window-line-alignment.test.js
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { repoRoot } from '../../../../setup/repo-root.js';
import { installMinimalDatabase, installRmmzViewLayer } from '../../../../setup/rmmz-view-harness.js';

/**
 * The seams between `\align[left|center|right]` and the engine's own text pipeline, against the real
 * `Window_Base` and `Window_Message` - because what is being proved is which of the engine's paths
 * reach the alignment (the first line of a draw, every later line, the first line of every page) and
 * which must not (a measurement), and a stubbed base class would answer whatever it was written to.
 *
 * The harness fakes text as ten pixels a character, and the expected positions below are pinned
 * against that fake. They prove the pipeline measures the right line, picks the right width to line up
 * within, and moves the cursor by the difference - not that real letters land centered on a real
 * screen, which is asserted in front of a running game instead.
 */
describe('J-Message line alignment', () =>
{
  /**
   * Replaces a window's text drawing with a recorder of where each run was drawn, and in what size.
   *
   * Empty runs are left out. The engine flushes at every text code whether or not anything is waiting,
   * so a code with nothing in front of it draws an empty string - which says nothing about where any
   * letter went.
   * @param {Window_Base} window The window to record.
   * @returns {{text: string, x: number, fontSize: number}[]} The runs drawn, filled in as they happen.
   */
  function recordDraws(window)
  {
    const draws = [];

    window.contents.drawText = (text, x) =>
    {
      if (String(text) === '') return;

      draws.push({
        text: String(text),
        x,
        fontSize: window.contents.fontSize,
      });
    };

    return draws;
  }

  /**
   * A message window with the sub-windows the engine dereferences without checking.
   * @param {{open: Function}} goldWindow The gold window to hand it, so a test can watch it.
   * @returns {Window_Message}
   */
  function messageWindow(goldWindow = { open: () => {} })
  {
    const window = new Window_Message(new Rectangle(0, 0, 800, 160));

    // `newPage` reaches the name box and the `\$` code reaches the gold window, both of them unguarded.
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
    window.setGoldWindow(Object.assign({
      close: () => {},
      isOpen: () => false,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    }, goldWindow));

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

    // the minimal database names no font size, and a font reset to nothing cannot grow when a line asks
    // it to - which would leave the font tests below unable to tell a restored font from a leaked one.
    globalThis.$dataSystem.advanced.fontSize = 26;

    globalThis.$plugins = [];

    // J-Base owns the device-scaled `Bitmap`, the font reset this measures from, and the escape code
    // parsing that bold and italics ride on.
    const bundle = path.join(repoRoot, 'project/js/plugins/base/J-Base.js');
    vm.runInThisContext(fs.readFileSync(bundle, 'utf-8'), { filename: bundle });

    // the plugin reads its speaker profiles off the filesystem at load time; answering null is the
    // "this project has written no voices" path.
    globalThis.StorageManager.fsReadFile = () => null;

    globalThis.__PLUGIN_NAME__ = 'J-Message';
    globalThis.__PLUGIN_VERSION__ = '2.0.0';

    await import('../../../../../src/plugins/message/core/_metadata/initialization.js');
    await import('../../../../../src/plugins/message/core/objects/Game_Message.js');

    // the ship's own order: the base window's text pipeline first, then the message window over it.
    await import('../../../../../src/plugins/message/core/windows/Window_Base.js');
    await import('../../../../../src/plugins/message/core/windows/Window_Message.js');
  });

  beforeEach(() =>
  {
    globalThis.$gameMessage = new Game_Message();
  });

  describe('an ordinary window', () =>
  {
    it('centers a line within the width the caller drew in', () =>
    {
      // Arrange
      const window = new Window_Base(new Rectangle(0, 0, 400, 200));
      const draws = recordDraws(window);

      // Act
      window.drawTextEx('\\align[center]abc', 0, 0, 200);

      // Assert
      // the bracket is consumed along with the code: the only run drawn is the line itself.
      expect(draws.map(({ text, x }) => ({ text, x }))).toEqual([ { text: 'abc', x: 85 } ]);
    });

    it('puts a right-aligned line against the far edge of the width the caller drew in', () =>
    {
      // Arrange
      const window = new Window_Base(new Rectangle(0, 0, 400, 200));
      const draws = recordDraws(window);

      // Act
      window.drawTextEx('\\align[right]abc', 0, 0, 200);

      // Assert
      expect(draws.map(({ text, x }) => ({ text, x }))).toEqual([ { text: 'abc', x: 170 } ]);
    });

    it('leaves a line naming no alignment where it starts', () =>
    {
      // Arrange
      const window = new Window_Base(new Rectangle(0, 0, 400, 200));
      const draws = recordDraws(window);

      // Act
      window.drawTextEx('abc', 12, 0, 200);

      // Assert
      expect(draws.map(({ text, x }) => ({ text, x }))).toEqual([ { text: 'abc', x: 12 } ]);
    });

    it('lines up each line by its own code', () =>
    {
      // Arrange
      const window = new Window_Base(new Rectangle(0, 0, 400, 200));
      const draws = recordDraws(window);

      // Act
      // the first line names nothing, so only the second one moves.
      window.drawTextEx('abc\n\\align[center]de', 0, 0, 200);

      // Assert
      expect(draws.map(({ text, x }) => ({ text, x }))).toEqual([
        { text: 'abc', x: 0 },
        { text: 'de', x: 90 },
      ]);
    });

    it('lines up the whole line from a code written partway along it', () =>
    {
      // Arrange
      const window = new Window_Base(new Rectangle(0, 0, 400, 200));
      const draws = recordDraws(window);

      // Act
      window.drawTextEx('ab\\align[right]cd', 0, 0, 200);

      // Assert
      // the code splits the line into two runs; both sit where a right-aligned line puts them.
      expect(draws.map(({ text, x }) => ({ text, x }))).toEqual([
        { text: 'ab', x: 160 },
        { text: 'cd', x: 180 },
      ]);
    });

    it('draws a word that is not an alignment, and leaves the line where it starts', () =>
    {
      // Arrange
      const window = new Window_Base(new Rectangle(0, 0, 400, 200));
      const draws = recordDraws(window);

      // Act
      window.drawTextEx('\\align[middle]x', 0, 0, 200);

      // Assert
      expect(draws.map(({ text, x }) => ({ text, x }))).toEqual([ { text: '[middle]x', x: 0 } ]);
    });

    it('draws an alignment word written straight after some other code', () =>
    {
      // Arrange
      const window = new Window_Base(new Rectangle(0, 0, 400, 200));
      const draws = recordDraws(window);

      // Act
      // only the alignment code's own bracket belongs to it; this one is text that follows a size change.
      window.drawTextEx('\\{[center]x', 0, 0, 200);

      // Assert
      expect(draws.map(({ text, x }) => ({ text, x }))).toEqual([ { text: '[center]x', x: 0 } ]);
    });

    it('lines up within the rest of the window when the caller named no width', () =>
    {
      // Arrange
      // four hundred wide less twelve pixels of padding either side leaves 376 to draw in.
      const window = new Window_Base(new Rectangle(0, 0, 400, 200));
      const draws = recordDraws(window);

      // Act
      window.drawTextEx('\\align[right]abc', 20, 0);

      // Assert
      expect(draws.map(({ text, x }) => ({ text, x }))).toEqual([ { text: 'abc', x: 346 } ]);
    });

    it('measures a line at its natural width, unmoved', () =>
    {
      // Arrange
      const window = new Window_Base(new Rectangle(0, 0, 400, 200));

      // Act
      const size = window.textSizeEx('\\align[center]abc');

      // Assert
      // a measurement that moved the line would report the gap in front of it as part of the text.
      expect(size.width).toBe(30);
    });

    it('draws a line in the font it was in before the line was measured', () =>
    {
      // Arrange
      const window = new Window_Base(new Rectangle(0, 0, 400, 200));
      const draws = recordDraws(window);
      window.resetFontSettings();
      const baseSize = window.contents.fontSize;

      // Act
      // measuring the line walks its size change; drawing it must still start at the base size.
      window.drawTextEx('\\align[center]a\\{b', 0, 0, 200);

      // Assert
      const [ firstRun, secondRun ] = draws;
      expect(firstRun.fontSize).toBe(baseSize);
      expect(secondRun.fontSize).toBe(baseSize + 12);
    });
  });

  describe('a message window', () =>
  {
    it('centers the first line across the box as the message opens', () =>
    {
      // Arrange
      // 776 to draw in, less the engine's four pixels on the left and the matching four on the right.
      const window = messageWindow();

      // Act
      openMessage(window, '\\align[center]abc');

      // Assert
      expect(window.textState().x).toBe(373);
    });

    it('reveals a centered line where it was lined up', () =>
    {
      // Arrange
      const window = messageWindow();
      openMessage(window, '\\align[center]abc');

      // Act
      window.processAllText(window.textState());

      // Assert
      expect(xByCharacter(glyphsOf(window))).toEqual({ a: 373, b: 383, c: 393 });
    });

    it('centers across the room beside the face when there is one', () =>
    {
      // Arrange
      const window = messageWindow();
      $gameMessage.setFaceImage('Actor1', 0);
      $gameMessage.add('\\align[center]abc');

      // Act
      window.startMessage();

      // Assert
      // the text starts past the 144 pixel face and its 20 pixel gap, and centers in what is left.
      expect(window.textState().x).toBe(453);
    });

    it('lines up every later line of a message by its own code', () =>
    {
      // Arrange
      const window = messageWindow();
      openMessage(window, '\\align[right]ab\ncd\n\\align[center]e');

      // Act
      window.processAllText(window.textState());

      // Assert
      expect(xByCharacter(glyphsOf(window))).toEqual({ a: 752, b: 762, c: 4, d: 14, e: 383 });
    });

    it('sets nothing off while measuring a line full of window codes', () =>
    {
      // Arrange
      const goldWindow = { open: vi.fn() };
      const window = messageWindow(goldWindow);

      // Act
      // opening the message lines up its first line, which measures it before a letter is revealed.
      openMessage(window, '\\align[center]a\\.b\\!c\\$');

      // Assert
      // walked as written, the quarter-second wait, the pause and the gold window would all fire here.
      expect(window.waitCount()).toBe(0);
      expect(window.pause).toBe(false);
      expect(goldWindow.open).not.toHaveBeenCalled();
      expect(window.textState().x).toBe(373);
    });

    it('lines up a measuring pass within the message, not the box', () =>
    {
      // Arrange
      const window = messageWindow();

      // Act
      // the widest line is fifty pixels, so the one-letter line centers twenty pixels in.
      const glyphs = window.layoutMessageGlyphs('\\align[center]a\nbcdef');

      // Assert
      expect(xByCharacter(glyphs)).toEqual({ a: 24, b: 4, c: 14, d: 24, e: 34, f: 44 });
    });

    it('carries the font from one line to the next past a measuring pass', () =>
    {
      // Arrange
      const window = messageWindow();
      window.resetFontSettings();
      const baseSize = window.contents.fontSize;

      // Act
      // measuring the whole message for the second line resets the font, then walks the second line's
      // own size-down at its end - so a measurement that kept its font would lay the second line out
      // small. It must still be laid out in the larger size the first line left behind.
      const glyphs = window.layoutMessageGlyphs('\\{a\n\\align[center]b\\}');

      // Assert
      const [ , secondLineGlyph ] = glyphs;
      expect(secondLineGlyph.fontSize).toBe(baseSize + 12);
    });

    it('lines up ordinary drawing on the message window within the width it was drawn in', () =>
    {
      // Arrange
      const window = messageWindow();
      const draws = recordDraws(window);

      // Act
      window.drawTextEx('\\align[center]abc', 0, 0, 200);

      // Assert
      expect(draws.map(({ text, x }) => ({ text, x }))).toEqual([ { text: 'abc', x: 85 } ]);
    });
  });
});
//endregion plugins/message/core/windows/window-line-alignment.test.js