//region plugins/pixel/core/_component/game-character-route-steps.test.js
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  installPixelCoreHostGlobals,
  setPluginContextToJBase,
  setPluginContextToJPixel,
} from '../../_component/fixtures/install-pixel-host-globals.js';

const noop = function()
{
};

/**
 * Rupert's distance a frame at move speed 4: the engine's 0.0625 with his ten percent speed boost on top. It does not
 * divide a tile, so a route step takes fifteen frames and its last one has only 0.0375 of the tile left to cover.
 * @type {number}
 */
const BOOSTED = 0.06875;

/**
 * Same wall-aware `$gameMap` stand-in used by the movement-resolver suite; duplicated locally
 * so this file can evolve its own wall layouts independently.
 * @param {number} width
 * @param {number} height
 * @param {Set<string>} wallTiles
 */
function buildWalledPixelGameMap(width, height, wallTiles = new Set())
{
  const isWall = (x, y) => wallTiles.has(`${x},${y}`);

  return {
    width()
    {
      return width;
    },
    height()
    {
      return height;
    },
    tileWidth()
    {
      return 48;
    },
    tileHeight()
    {
      return 48;
    },
    isValid(tx, ty)
    {
      return tx >= 0 && ty >= 0 && tx < width && ty < height;
    },
    isPassable(x, y, d)
    {
      if (isWall(x, y)) return false;

      let nx = x;
      let ny = y;
      if (d === globalThis.J.PIXEL.Directions.DOWN) ny += 1;
      else if (d === globalThis.J.PIXEL.Directions.UP) ny -= 1;
      else if (d === globalThis.J.PIXEL.Directions.LEFT) nx -= 1;
      else if (d === globalThis.J.PIXEL.Directions.RIGHT) nx += 1;

      if (nx < 0 || ny < 0 || nx >= width || ny >= height) return false;
      if (isWall(nx, ny)) return false;

      return true;
    },
    distance(x0, y0, x1, y1)
    {
      const dx = x0 - x1;
      const dy = y0 - y1;

      return Math.sqrt(dx * dx + dy * dy);
    },
    isDashDisabled()
    {
      return false;
    },
    roundXWithDirection(x, _d)
    {
      return x;
    },
    roundYWithDirection(y, _d)
    {
      return y;
    },
    isCounter()
    {
      return false;
    },
    events()
    {
      return [];
    },
    eventsXyNt()
    {
      return [];
    },
    requestRefresh: noop,
  };
}

/**
 * A move route's step lands exactly one tile on, whatever the walker's speed: speed decides how many frames the step
 * takes, never how far it goes, and a diagonal step lands on the corner tile. Nothing that is not a route step- the
 * player's input, AI, a script, even a move made between a route step's own frames- travels by any of it. These
 * tests walk real routes frame by frame through the real movement and collision code.
 */
describe('J-Pixelistics move route steps (direct src import)', () =>
{
  beforeAll(async () =>
  {
    vi.resetModules();

    installPixelCoreHostGlobals();

    setPluginContextToJBase();
    await import('../../../../../src/plugins/_base/core/_metadata/initialization.js');
    await import('../../../../../src/plugins/_base/core/objects/Game_CharacterBase.js');
    await import('../../../../../src/plugins/_base/core/objects/Game_Character.js');

    setPluginContextToJPixel();
    await import('../../../../../src/plugins/pixel/core/_metadata/initialization.js');
    await import('../../../../../src/plugins/pixel/core/objects/Game_CharacterBase.js');
    await import('../../../../../src/plugins/pixel/core/objects/Game_Character.js');

    ({ default: globalThis.PIXEL_CollisionManager } = await import('../../../../../src/plugins/pixel/core/managers/PIXEL_CollisionManager.js'));
  });

  beforeEach(() =>
  {
    globalThis.$gamePlayer = new globalThis.Game_Player();
    globalThis.$gamePlayer.initMembers();
    globalThis.$gamePlayer._followers = { _data: [] };
  });

  /**
   * Rebuilds the subcell collision table for a fresh `$gameMap` and returns a character standing on it.
   * @param {object} gameMap
   * @param {number} x
   * @param {number} y
   * @param {number} perFrame The distance the character covers a frame.
   * @returns {Game_Character}
   */
  function makeCharacterOn(gameMap, x, y, perFrame)
  {
    globalThis.$gameMap = gameMap;
    globalThis.$dataMap = { width: gameMap.width(), height: gameMap.height() };
    globalThis.PIXEL_CollisionManager.initConfig();
    globalThis.PIXEL_CollisionManager.setupCollision();

    const character = new globalThis.Game_Character();
    character.initMembers();
    character.setMoveSpeed(4);
    character.distancePerFrame = function()
    {
      return perFrame;
    };
    character.relocate(x, y);
    return character;
  }

  /**
   * Hands a character a move route of the given movement codes, dispatched the way the engine dispatches them.
   * @param {Game_Character} character
   * @param {number[]} codes The route's movement codes, 1 to 8.
   */
  function giveRoute(character, codes)
  {
    const list = codes.map(code => ({ code, parameters: [] }));
    list.push({ code: 0, parameters: [] });
    character._moveRoute = { list, repeat: false, skippable: false };
    character._moveRouteIndex = 0;
    character._waitCount = 0;

    // mirrors rmmz_objects.js's dispatch of the eight movement codes, which is all a route step needs here.
    const moves = {
      1: () => character.moveStraight(2),
      2: () => character.moveStraight(4),
      3: () => character.moveStraight(6),
      4: () => character.moveStraight(8),
      5: () => character.moveDiagonally(4, 2),
      6: () => character.moveDiagonally(6, 2),
      7: () => character.moveDiagonally(4, 8),
      8: () => character.moveDiagonally(6, 8),
    };
    character.processMoveCommand = function(command)
    {
      moves[command.code]();
    };
  }

  /**
   * Runs a character's move route for the given number of frames.
   * @param {Game_Character} character
   * @param {number} frames
   */
  function runFrames(character, frames)
  {
    for (let frame = 0; frame < frames; frame++)
    {
      character.updateRoutineMove();
    }
  }

  /**
   * Puts a character part-way through a route step's cycle without flagging it as taking that step, the way it
   * stands between two of the step's frames, when AI or a script may move it.
   * @param {Game_Character} character
   * @param {number} framesLeft
   */
  function standBetweenStepFrames(character, framesLeft)
  {
    character.beginRepeatMove();
    character.setRepeatMoveCount(framesLeft);
  }

  //region pixelRouteFrameDistance
  describe('pixelRouteFrameDistance', () =>
  {
    it('covers the full distance a frame covers on every frame of a step but its last', () =>
    {
      // Arrange: two frames left, so this frame is not yet the last.
      const character = makeCharacterOn(buildWalledPixelGameMap(5, 5), 2, 2, BOOSTED);
      character.setRepeatMoveCount(2);

      // Act
      const distance = character.pixelRouteFrameDistance();

      // Assert
      expect(distance)
        .toBe(0.06875);
    });

    it('covers only what is left of the tile on the last frame of a step', () =>
    {
      // Arrange: fifteen frames a step at this speed, fourteen of them full, and this is the fifteenth.
      const character = makeCharacterOn(buildWalledPixelGameMap(5, 5), 2, 2, BOOSTED);
      character.setRepeatMoveCount(1);

      // Act
      const distance = character.pixelRouteFrameDistance();

      // Assert
      expect(distance)
        .toBeCloseTo(0.0375, 12);
    });
  });
  //endregion pixelRouteFrameDistance

  //region straightMoveDistance
  describe('straightMoveDistance', () =>
  {
    it('walks a route step\'s exact piece of its tile while taking a route step', () =>
    {
      // Arrange: the last frame of a step, whose piece is shorter than a full frame.
      const character = makeCharacterOn(buildWalledPixelGameMap(5, 5), 2, 2, BOOSTED);
      character.setRepeatMoveCount(1);
      character.flagTakingRouteStep(true);

      // Act
      const distance = character.straightMoveDistance();

      // Assert
      expect(distance)
        .toBeCloseTo(0.0375, 12);
    });

    it('covers the full distance a frame covers for any move that is not a route step', () =>
    {
      // Arrange: the very same last frame of a step, but this move is not the step's own.
      const character = makeCharacterOn(buildWalledPixelGameMap(5, 5), 2, 2, BOOSTED);
      standBetweenStepFrames(character, 1);

      // Act
      const distance = character.straightMoveDistance();

      // Assert
      expect(distance)
        .toBe(0.06875);
    });
  });
  //endregion straightMoveDistance

  //region diagonalMoveDistance
  describe('diagonalMoveDistance', () =>
  {
    it('moves a route step\'s full piece along each axis while taking a route step', () =>
    {
      // Arrange: mid-step, so the piece is a full frame's distance, not the reduced diagonal one.
      const character = makeCharacterOn(buildWalledPixelGameMap(5, 5), 2, 2, BOOSTED);
      character.setRepeatMoveCount(5);
      character.flagTakingRouteStep(true);

      // Act
      const distance = character.diagonalMoveDistance();

      // Assert
      expect(distance)
        .toBe(0.06875);
    });

    it('keeps the reduced diagonal distance for any move that is not a route step', () =>
    {
      // Arrange: mid-step again, but this move is not the step's own.
      const character = makeCharacterOn(buildWalledPixelGameMap(5, 5), 2, 2, BOOSTED);
      standBetweenStepFrames(character, 5);

      // Act
      const distance = character.diagonalMoveDistance();

      // Assert
      expect(distance)
        .toBeCloseTo(0.048613591206575, 12);
    });
  });
  //endregion diagonalMoveDistance

  //region route steps
  describe('route steps, frame by frame', () =>
  {
    it('covers a full frame\'s distance on each of the first fourteen frames of a boosted step', () =>
    {
      // Arrange
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10), 5, 5, BOOSTED);
      giveRoute(character, [ 2 ]);

      // Act
      runFrames(character, 14);

      // Assert: fourteen full frames left, with 0.0375 of the tile still to go.
      expect(character._x)
        .toBeCloseTo(4.0375, 12);
    });

    it('lands a boosted straight step exactly one tile on', () =>
    {
      // Arrange
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10), 5, 5, BOOSTED);
      giveRoute(character, [ 2 ]);

      // Act
      runFrames(character, 15);

      // Assert
      expect(character._x)
        .toBeCloseTo(4, 12);
      expect(character.moveRouteIndex())
        .toBe(1);
    });

    it('lands sixteen boosted steps exactly sixteen tiles on', () =>
    {
      // Arrange: sixteen steps, each with a short last frame; a full last frame on each would add up to half a tile.
      const character = makeCharacterOn(buildWalledPixelGameMap(24, 4), 20, 1, BOOSTED);
      giveRoute(character, Array.from({ length: 16 }, () => 2));

      // Act
      runFrames(character, 16 * 15);

      // Assert
      expect(character._x)
        .toBeCloseTo(4, 12);
    });

    it('covers a full frame on every frame of a step at an engine speed, its last included', () =>
    {
      // Arrange: 0.0625 divides a tile, so all sixteen frames are full ones.
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10), 5, 5, 0.0625);
      giveRoute(character, [ 2 ]);

      // Act
      runFrames(character, 15);
      const beforeLastFrame = character._x;
      runFrames(character, 1);

      // Assert
      expect(beforeLastFrame)
        .toBe(4.0625);
      expect(character._x)
        .toBe(4);
    });

    it('lands a diagonal step on the corner tile', () =>
    {
      // Arrange
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10), 5, 5, 0.0625);
      giveRoute(character, [ 5 ]);

      // Act
      runFrames(character, 16);

      // Assert: one tile along each axis, in the same sixteen frames a straight step takes.
      expect(character._x)
        .toBe(4);
      expect(character._y)
        .toBe(6);
    });

    it('lands a boosted diagonal step on the corner tile', () =>
    {
      // Arrange: up and to the right this time.
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10), 5, 5, BOOSTED);
      giveRoute(character, [ 8 ]);

      // Act
      runFrames(character, 15);

      // Assert
      expect(character._x)
        .toBeCloseTo(6, 12);
      expect(character._y)
        .toBeCloseTo(4, 12);
    });

    it('brings a boosted straight step to rest flush against a wall', () =>
    {
      // Arrange: the step ends with the body a hair clear of the wall at column 3. A full frame probed on the last
      // piece would reach into the wall and stop the step short.
      const walls = new Set([ '3,4', '3,5', '3,6' ]);
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10, walls), 4.81, 5, BOOSTED);
      giveRoute(character, [ 2 ]);

      // Act
      runFrames(character, 15);

      // Assert
      expect(character._x)
        .toBeCloseTo(3.81, 12);
    });

    it('checks a diagonal step\'s landing where the step really lands', () =>
    {
      // Arrange: at the map's left edge, a full piece would land the anchor off the map, while the reduced diagonal
      // distance would still land it on. Only the full piece is where this step goes.
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10), 0.05, 5, BOOSTED);
      giveRoute(character, [ 5 ]);

      // Act
      runFrames(character, 1);

      // Assert: the landing is off the map, so the step does not move.
      expect(character._x)
        .toBe(0.05);
      expect(character._y)
        .toBe(5);
    });

    it('brings a boosted diagonal step to rest flush against a wall', () =>
    {
      // Arrange: the same wall, met by a step down and to the left; a full frame probed on either leg of the last
      // piece would reach into it.
      const walls = new Set([ '3,4', '3,5', '3,6', '3,7' ]);
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10, walls), 4.81, 5, BOOSTED);
      giveRoute(character, [ 5 ]);

      // Act
      runFrames(character, 15);

      // Assert
      expect(character._x)
        .toBeCloseTo(3.81, 12);
      expect(character._y)
        .toBeCloseTo(6, 12);
    });
  });
  //endregion route steps

  //region moves that are not route steps
  describe('moves that are not route steps', () =>
  {
    it('moves a full frame straight when moved between the frames of its own route step', () =>
    {
      // Arrange: the step's last frame is next, whose own piece would be the short 0.0375.
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10), 5, 5, BOOSTED);
      giveRoute(character, [ 2 ]);
      runFrames(character, 14);
      const startX = character._x;

      // Act: AI or a script moves it before the route's next frame.
      character.moveStraight(4);

      // Assert
      expect(startX - character._x)
        .toBeCloseTo(0.06875, 12);
    });

    it('keeps the reduced diagonal when moved between the frames of its own route step', () =>
    {
      // Arrange
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10), 5, 5, BOOSTED);
      giveRoute(character, [ 2 ]);
      runFrames(character, 5);
      const start = { x: character._x, y: character._y };

      // Act
      character.moveDiagonally(4, 2);

      // Assert
      expect(start.x - character._x)
        .toBeCloseTo(0.048613591206575, 12);
      expect(character._y - start.y)
        .toBeCloseTo(0.048613591206575, 12);
    });

    it('keeps the reduced diagonal for a character with no route at all', () =>
    {
      // Arrange
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10), 5, 5, 0.0625);

      // Act
      character.moveDiagonally(4, 2);

      // Assert
      expect(5 - character._x)
        .toBeCloseTo(0.044194173824159, 12);
      expect(character._y - 5)
        .toBeCloseTo(0.044194173824159, 12);
    });

    it('walks the player\'s input diagonal at the reduced distance, whatever the route-step flag says', () =>
    {
      // Arrange: input movement never asks whether a route step is under way, so even a raised flag leaves it alone.
      const character = makeCharacterOn(buildWalledPixelGameMap(10, 10), 5, 5, 0.0625);
      character.flagTakingRouteStep(true);

      // Act
      character.pixelMoveByInput(1);

      // Assert
      expect(5 - character._x)
        .toBeCloseTo(0.044194173824159, 12);
      expect(character._y - 5)
        .toBeCloseTo(0.044194173824159, 12);
    });
  });
  //endregion moves that are not route steps
});
//endregion plugins/pixel/core/_component/game-character-route-steps.test.js
