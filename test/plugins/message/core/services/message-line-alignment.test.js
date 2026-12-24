//region plugins/message/core/services/message-line-alignment.test.js
import { beforeAll, describe, expect, it } from 'vitest';

import {
  installMessageHostGlobals,
  setPluginContextToJBase,
  setPluginContextToJMessage,
} from '../../_component/fixtures/install-message-host-globals.js';

/**
 * The rules behind `\align[left|center|right]`, against J-Message's real regular expressions rather
 * than stand-ins - a stubbed table would answer whatever the stub was written to answer, and the
 * regular expressions are half of what decides which line moves.
 *
 * Every text below is written the way the engine hands it over once converted: each backslash the
 * author typed has already become the escape character, which is what the service reads.
 *
 * Fixtures that select by identity carry near-miss siblings on purpose: a code that begins with the
 * same five letters, a word that is not an alignment, a symbol that is a reveal code only when it
 * follows an escape character. Given exactly one candidate, "matches this one" and "matches
 * everything" are the same program.
 */
describe('J-Message MessageLineAlignment (direct src import)', () =>
{
  /** @type {typeof import('../../../../../src/plugins/message/core/services/MessageLineAlignment.js').default} */
  let MessageLineAlignment;

  /**
   * The escape character every text code begins with once the engine has converted the text.
   * @type {string}
   */
  const ESC = '\x1b';

  beforeAll(async () =>
  {
    // the service answers with String.empty, which J-Base installs onto the String constructor.
    if (String.empty === undefined)
    {
      Object.defineProperty(String, 'empty', {
        value: '',
        writable: false,
        configurable: true,
      });
    }

    installMessageHostGlobals();

    setPluginContextToJBase();
    await import('../../../../../src/plugins/_base/core/_metadata/initialization.js');

    // the real regular expressions live in J-Message's bootstrap, and the service reads them from there.
    setPluginContextToJMessage();
    await import('../../../../../src/plugins/message/core/_metadata/initialization.js');

    ({ default: MessageLineAlignment } = await import(
      '../../../../../src/plugins/message/core/services/MessageLineAlignment.js'));
  });

  describe('lineAt', () =>
  {
    it('reads up to the next line break', () =>
    {
      // Arrange
      const text = 'first\nsecond\nthird';

      // Act
      const line = MessageLineAlignment.lineAt(text, 6);

      // Assert
      expect(line).toBe('second');
    });

    it('reads to the end of the text when no line break follows', () =>
    {
      // Arrange
      const text = 'first\nlast';

      // Act
      const line = MessageLineAlignment.lineAt(text, 6);

      // Assert
      expect(line).toBe('last');
    });
  });

  describe('linesOf', () =>
  {
    it('splits a text into its lines, in order', () =>
    {
      // Arrange
      const text = 'one\ntwo\nthree';

      // Act
      const lines = MessageLineAlignment.linesOf(text);

      // Assert
      expect(lines).toEqual([ 'one', 'two', 'three' ]);
    });
  });

  describe('alignmentOf', () =>
  {
    it('puts a line with no codes at all on the left', () =>
    {
      // Arrange
      const line = 'just words';

      // Act
      const alignment = MessageLineAlignment.alignmentOf(line);

      // Assert
      expect(alignment).toBe('left');
    });

    it('puts a line with only other codes on the left', () =>
    {
      // Arrange
      // a code beginning with the same five letters, a word that is not an alignment, and a color.
      const line = `${ESC}ALIGNX[center]a${ESC}ALIGN[middle]b${ESC}C[2]c`;

      // Act
      const alignment = MessageLineAlignment.alignmentOf(line);

      // Assert
      expect(alignment).toBe('left');
    });

    it('ignores the code written as plain text with no escape character in front of it', () =>
    {
      // Arrange
      // a backslash the author escaped on purpose survives conversion as a real backslash, not as the
      // escape character, so this is text to draw rather than a code.
      const line = '\\ALIGN[center]shown as written';

      // Act
      const alignment = MessageLineAlignment.alignmentOf(line);

      // Assert
      expect(alignment).toBe('left');
    });

    it('reads a centered line', () =>
    {
      // Arrange
      const line = `${ESC}align[center]Thanks for playing!`;

      // Act
      const alignment = MessageLineAlignment.alignmentOf(line);

      // Assert
      expect(alignment).toBe('center');
    });

    it('reads the code wherever it sits on the line, beside other codes', () =>
    {
      // Arrange
      const line = `${ESC}C[2]Name${ESC}C[0] says ${ESC}ALIGN[right]hello`;

      // Act
      const alignment = MessageLineAlignment.alignmentOf(line);

      // Assert
      expect(alignment).toBe('right');
    });

    it('lets the last alignment written on a line win', () =>
    {
      // Arrange
      const line = `${ESC}align[right]a${ESC}align[center]b`;

      // Act
      const alignment = MessageLineAlignment.alignmentOf(line);

      // Assert
      expect(alignment).toBe('center');
    });

    it('reads the word in whatever case the author typed it', () =>
    {
      // Arrange
      const line = `${ESC}Align[CENTER]shouting`;

      // Act
      const alignment = MessageLineAlignment.alignmentOf(line);

      // Assert
      expect(alignment).toBe('center');
    });

    it('reads a left alignment named outright', () =>
    {
      // Arrange
      // after a right, so a left that went unread would leave the line on the right instead.
      const line = `${ESC}align[right]a${ESC}align[left]b`;

      // Act
      const alignment = MessageLineAlignment.alignmentOf(line);

      // Assert
      expect(alignment).toBe('left');
    });
  });

  describe('alignmentNamedBy', () =>
  {
    it('answers empty for a code that is not the alignment code', () =>
    {
      // Arrange
      const code = 'C[2]colored';

      // Act
      const alignment = MessageLineAlignment.alignmentNamedBy(code);

      // Assert
      expect(alignment).toBe('');
    });

    it('answers the alignment a code names, in lower case', () =>
    {
      // Arrange
      const code = 'ALIGN[Right]rest of the line';

      // Act
      const alignment = MessageLineAlignment.alignmentNamedBy(code);

      // Assert
      expect(alignment).toBe('right');
    });
  });

  describe('parameterAt', () =>
  {
    it('answers the bracket and word that follow the code name', () =>
    {
      // Arrange
      // the engine's cursor sits just past the code name, at the bracket.
      const text = `${ESC}ALIGN[center]Thanks`;

      // Act
      const parameter = MessageLineAlignment.parameterAt(text, 6);

      // Assert
      expect(parameter).toBe('[center]');
    });

    it('answers empty when the bracket holds a word that is not an alignment', () =>
    {
      // Arrange
      const text = `${ESC}ALIGN[middle]Thanks`;

      // Act
      const parameter = MessageLineAlignment.parameterAt(text, 6);

      // Assert
      expect(parameter).toBe('');
    });

    it('answers empty when no bracket follows at all', () =>
    {
      // Arrange
      // a valid bracket further along the line is not the one at the cursor.
      const text = `${ESC}ALIGN Thanks [center]`;

      // Act
      const parameter = MessageLineAlignment.parameterAt(text, 6);

      // Assert
      expect(parameter).toBe('');
    });
  });

  describe('appliesTo', () =>
  {
    it('leaves a measuring pass alone', () =>
    {
      // Arrange
      const textState = { drawing: false, rtl: false };

      // Act
      const applies = MessageLineAlignment.appliesTo(textState);

      // Assert
      expect(applies).toBe(false);
    });

    it('leaves right-to-left text alone', () =>
    {
      // Arrange
      const textState = { drawing: true, rtl: true };

      // Act
      const applies = MessageLineAlignment.appliesTo(textState);

      // Assert
      expect(applies).toBe(false);
    });

    it('lines up left-to-right text that is being drawn', () =>
    {
      // Arrange
      const textState = { drawing: true, rtl: false };

      // Act
      const applies = MessageLineAlignment.appliesTo(textState);

      // Assert
      expect(applies).toBe(true);
    });
  });

  describe('offsetFor', () =>
  {
    it('moves a centered line by half its spare room', () =>
    {
      // Arrange & Act
      const offset = MessageLineAlignment.offsetFor('center', 200, 50);

      // Assert
      expect(offset).toBe(75);
    });

    it('moves a right-aligned line by all of its spare room', () =>
    {
      // Arrange & Act
      const offset = MessageLineAlignment.offsetFor('right', 200, 50);

      // Assert
      expect(offset).toBe(150);
    });

    it('does not move a left-aligned line at all', () =>
    {
      // Arrange & Act
      const offset = MessageLineAlignment.offsetFor('left', 200, 50);

      // Assert
      expect(offset).toBe(0);
    });

    it('rounds a half pixel down to a whole one', () =>
    {
      // Arrange & Act
      // fifty-one spare pixels split in two is twenty-five and a half.
      const offset = MessageLineAlignment.offsetFor('center', 101, 50);

      // Assert
      expect(offset).toBe(25);
    });

    it('does not move a line exactly as wide as its window', () =>
    {
      // Arrange & Act
      const offset = MessageLineAlignment.offsetFor('right', 200, 200);

      // Assert
      expect(offset).toBe(0);
    });

    it('does not move a line wider than its window off the left edge', () =>
    {
      // Arrange & Act
      // unclamped, this would start the line forty pixels left of where it can be seen.
      const offset = MessageLineAlignment.offsetFor('right', 200, 240);

      // Assert
      expect(offset).toBe(0);
    });
  });

  describe('shareOf', () =>
  {
    it('gives a centered line half of its spare room in front', () =>
    {
      // Arrange & Act
      const share = MessageLineAlignment.shareOf('center');

      // Assert
      expect(share).toBe(0.5);
    });

    it('gives a right-aligned line all of its spare room in front', () =>
    {
      // Arrange & Act
      const share = MessageLineAlignment.shareOf('right');

      // Assert
      expect(share).toBe(1);
    });

    it('gives a left-aligned line none of its spare room in front', () =>
    {
      // Arrange & Act
      const share = MessageLineAlignment.shareOf('left');

      // Assert
      expect(share).toBe(0);
    });
  });

  describe('areaWidthFor', () =>
  {
    it('uses the width the caller drew within when it named one', () =>
    {
      // Arrange & Act
      const width = MessageLineAlignment.areaWidthFor(300, 800, 8);

      // Assert
      expect(width).toBe(300);
    });

    it('uses the rest of the window when the caller handed over zero', () =>
    {
      // Arrange & Act
      const width = MessageLineAlignment.areaWidthFor(0, 800, 8);

      // Assert
      expect(width).toBe(792);
    });

    it('uses the rest of the window when the caller left the width off', () =>
    {
      // Arrange & Act
      const width = MessageLineAlignment.areaWidthFor(undefined, 800, 20);

      // Assert
      expect(width).toBe(780);
    });
  });

  describe('messageBoxWidthFor', () =>
  {
    it('spans from where the text starts to just short of the box edge', () =>
    {
      // Arrange & Act
      // a face pushes the text to 164; the box keeps four pixels clear on the right.
      const width = MessageLineAlignment.messageBoxWidthFor(776, 164);

      // Assert
      expect(width).toBe(608);
    });
  });

  describe('withoutRevealCodes', () =>
  {
    it('takes out every code that acts on a message window', () =>
    {
      // Arrange
      const text = `a${ESC}$b${ESC}.c${ESC}|d${ESC}!e${ESC}>f${ESC}<g${ESC}^h`;

      // Act
      const measurable = MessageLineAlignment.withoutRevealCodes(text);

      // Assert
      expect(measurable).toBe('abcdefgh');
    });

    it('keeps the codes that take up room, and the same symbols written as plain text', () =>
    {
      // Arrange
      // a font size change and an icon change the width; a dollar sign with no escape character in
      // front of it is just a dollar sign.
      const text = `${ESC}{big${ESC}} ${ESC}I[87] costs $5!`;

      // Act
      const measurable = MessageLineAlignment.withoutRevealCodes(text);

      // Assert
      expect(measurable).toBe(text);
    });
  });
});
//endregion plugins/message/core/services/message-line-alignment.test.js