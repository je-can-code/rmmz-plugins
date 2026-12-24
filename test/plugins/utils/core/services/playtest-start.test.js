//region plugins/utils/core/services/playtest-start.test.js
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import PlaytestStart from '../../../../../src/plugins/utils/core/services/PlaytestStart.js';

/**
 * The start tile a playtest is launched with, read out of RPG Maker's own launch options.
 *
 * The three places this is read from are the ones RPG Maker itself reads: the query string, then the first
 * launch argument under NW.js. Each test builds exactly the launch it describes from those, plus the engine's
 * answer to whether this is a playtest at all.
 */
describe('PlaytestStart', () =>
{
  /**
   * Whether the engine's own option check reports a playtest, as each test arranges it.
   * @type {boolean}
   */
  let isPlaytest = true;

  /**
   * Whether this realm is NW.js, as each test arranges it.
   * @type {boolean}
   */
  let isNwjs = true;

  beforeAll(() =>
  {
    // the empty-string sentinel J-Base installs onto the String constructor at boot.
    if (String.empty === undefined)
    {
      Object.defineProperty(String, 'empty', {
        value: '',
        writable: false,
        configurable: true,
      });
    }

    // the engine's two answers this reads, each under the test's control.
    globalThis.Utils = {
      isOptionValid: name => name === 'test' && isPlaytest,
      isNwjs: () => isNwjs,
    };
  });

  beforeEach(() =>
  {
    // a playtest under NW.js, with nothing in the query string, unless a test says otherwise.
    isPlaytest = true;
    isNwjs = true;
    Object.defineProperty(globalThis, 'location', {
      value: { search: '' },
      writable: true,
      configurable: true,
    });
  });

  /**
   * Launches with the given first argument after the game folder, the way NW.js hands it over.
   * @param {string} optionString The `&`-joined options the launcher sent.
   */
  const launchWith = optionString =>
  {
    globalThis.nw = { App: { argv: [ optionString ] } };
  };

  describe('isRequested', () =>
  {
    it('honors a playtest launched with all three options', () =>
    {
      // Arrange - exactly what the editor sends for "Playtest from here".
      launchWith('test&startMapId=476&startX=17&startY=20');

      // Act
      const result = PlaytestStart.isRequested();

      // Assert
      expect(result).toBe(true);
    });

    it('honors a tile in the map\'s top-left corner', () =>
    {
      // Arrange - zero is the lowest a coordinate may be.
      launchWith('test&startMapId=1&startX=0&startY=0');

      // Act
      const result = PlaytestStart.isRequested();

      // Assert
      expect(result).toBe(true);
    });

    it('turns away a launch that is not a playtest, however good its options', () =>
    {
      // Arrange - the same options, but the engine says this is not a playtest.
      launchWith('test&startMapId=476&startX=17&startY=20');
      isPlaytest = false;

      // Act
      const result = PlaytestStart.isRequested();

      // Assert
      expect(result).toBe(false);
    });

    it('turns away a start map below one', () =>
    {
      // Arrange - a perfectly good tile, on the map System.json uses to mean none.
      launchWith('test&startMapId=0&startX=17&startY=20');

      // Act
      const result = PlaytestStart.isRequested();

      // Assert
      expect(result).toBe(false);
    });

    it('turns away a launch missing its x', () =>
    {
      // Arrange - the map and the row, but no column.
      launchWith('test&startMapId=476&startY=20');

      // Act
      const result = PlaytestStart.isRequested();

      // Assert
      expect(result).toBe(false);
    });

    it('turns away a y that is not a whole number', () =>
    {
      // Arrange - the map and the column are fine; the row is half a tile.
      launchWith('test&startMapId=476&startX=17&startY=20.5');

      // Act
      const result = PlaytestStart.isRequested();

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('startMapId, startX and startY', () =>
  {
    it('read the requested tile as the numbers it spells', () =>
    {
      // Arrange
      launchWith('test&startMapId=476&startX=17&startY=20');

      // Act
      const tile = [ PlaytestStart.startMapId(), PlaytestStart.startX(), PlaytestStart.startY() ];

      // Assert
      expect(tile).toEqual([ 476, 17, 20 ]);
    });
  });

  describe('optionValue', () =>
  {
    it('reads the query string before the launch argument', () =>
    {
      // Arrange - the option in both places, with different values, so the winner is visible.
      globalThis.location.search = '?test&startMapId=5';
      launchWith('test&startMapId=7');

      // Act
      const result = PlaytestStart.optionValue('startMapId');

      // Assert
      expect(result).toBe('5');
    });

    it('falls back to the first launch argument under NW.js', () =>
    {
      // Arrange - nothing in the query string, the way a NW.js playtest launches.
      launchWith('test&startMapId=476');

      // Act
      const result = PlaytestStart.optionValue('startMapId');

      // Assert
      expect(result).toBe('476');
    });

    it('reads nothing outside NW.js when the query string lacks the option', () =>
    {
      // Arrange - a browser, where there is no nw to look through at all.
      isNwjs = false;
      delete globalThis.nw;

      // Act
      const result = PlaytestStart.optionValue('startMapId');

      // Assert
      expect(result).toBe('');
    });

    it('reads nothing from a NW.js launch given no arguments', () =>
    {
      // Arrange - the game folder alone, and nothing after it.
      globalThis.nw = { App: { argv: [] } };

      // Act
      const result = PlaytestStart.optionValue('startMapId');

      // Assert
      expect(result).toBe('');
    });
  });

  describe('valueIn', () =>
  {
    it('reads the value of the option named, passing over one that merely starts the same', () =>
    {
      // Arrange - a sibling whose name begins with the one asked for comes first, and has to be skipped.
      const optionString = 'test&startXL=9&startX=17';

      // Act
      const result = PlaytestStart.valueIn(optionString, 'startX');

      // Assert
      expect(result).toBe('17');
    });

    it('reads nothing for an option the string does not carry', () =>
    {
      // Arrange
      const optionString = 'test&startMapId=476';

      // Act
      const result = PlaytestStart.valueIn(optionString, 'startY');

      // Assert
      expect(result).toBe('');
    });
  });

  describe('isWholeNumberAtLeast', () =>
  {
    it('accepts the plain spelling of a number at the minimum', () =>
    {
      // Arrange & Act
      const result = PlaytestStart.isWholeNumberAtLeast('1', 1);

      // Assert
      expect(result).toBe(true);
    });

    it('turns away a number below the minimum', () =>
    {
      // Arrange & Act - one short of the minimum, and below zero for a minimum of zero.
      const results = [ PlaytestStart.isWholeNumberAtLeast('0', 1), PlaytestStart.isWholeNumberAtLeast('-1', 0) ];

      // Assert
      expect(results).toEqual([ false, false ]);
    });

    it('turns away every other way of spelling a number', () =>
    {
      // Arrange - each of these is a number to Number(), and none of them is what the launcher sends.
      const spellings = [ '01', '+1', '1.0', ' 1', '1e2', '0x10', '' ];

      // Act
      const results = spellings.map(text => PlaytestStart.isWholeNumberAtLeast(text, 0));

      // Assert
      expect(results).toEqual([ false, false, false, false, false, false, false ]);
    });

    it('turns away a fraction, even spelled plainly', () =>
    {
      // Arrange & Act - "1.5" reads back as itself, so only the whole-number check can catch it.
      const result = PlaytestStart.isWholeNumberAtLeast('1.5', 0);

      // Assert
      expect(result).toBe(false);
    });
  });
});
//endregion plugins/utils/core/services/playtest-start.test.js
