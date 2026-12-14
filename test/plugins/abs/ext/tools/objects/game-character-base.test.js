//region plugins/abs/ext/tools/objects/game-character-base.test.js
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

describe('J-ABS-Tools Game_CharacterBase augments (direct src import)', () =>
{
  let Game_CharacterBase;

  beforeAll(async () =>
  {
    vi.resetModules();

    globalThis.J = {
      ABS: {
        Directions: { DOWN: 2, RIGHT: 6 },
        EXT: { TOOLS: { Aliased: { Game_CharacterBase: new Map() }, Metadata: { DirectionFixAlways: true } } },
      },
    };

    function StubGameCharacterBase()
    {
    }

    StubGameCharacterBase.prototype.initMembers = vi.fn();
    globalThis.Game_CharacterBase = StubGameCharacterBase;

    globalThis.JABS_Timer = vi.fn(function(wait)
    {
      this.wait = wait;
    });

    await import('../../../../../../src/plugins/abs/ext/tools/objects/Game_CharacterBase.js');
    ({ Game_CharacterBase } = globalThis);
  });

  beforeEach(() =>
  {
    vi.clearAllMocks();
  });

  describe('initMembers', () =>
  {
    it('always calls through to the original aliased implementation', () =>
    {
      // Arrange
      const character = new Game_CharacterBase();

      // Act
      character.initMembers();

      // Assert
      expect(globalThis.J.ABS.EXT.TOOLS.Aliased.Game_CharacterBase.get('initMembers')).toHaveBeenCalledTimes(1);
    });

    it('initializes the tools grab/throw member tree', () =>
    {
      // Arrange
      const character = new Game_CharacterBase();

      // Act
      character.initMembers();

      // Assert
      expect(character._j._tools._grabThrow._grab._enabled).toBe(false);
      expect(character._j._tools._grabThrow._grab._check).toBe(false);
      expect(character._j._tools._grabThrow._grab._wait).toBeInstanceOf(globalThis.JABS_Timer);
      expect(character._j._tools._grabThrow._throw._enabled).toBe(false);
      expect(character._j._tools._grabThrow._throw._through).toBe(false);
      expect(character._j._tools._grabThrow._throw._directionFixAlways).toBe(true);
      expect(character._j._tools._grabThrow._throw._directionFix).toBe(false);
      expect(character._j._tools._grabThrow._throw._range).toBe(0);
      expect(character._j._tools._grabThrow._throw._wait).toBeInstanceOf(globalThis.JABS_Timer);
    });
  });

  describe('initToolsMembers', () =>
  {
    it('does not clobber an already-initialized _j member tree', () =>
    {
      // Arrange
      const character = new Game_CharacterBase();
      character._j = { existing: true };

      // Act
      character.initToolsMembers();

      // Assert
      expect(character._j.existing).toBe(true);
      expect(character._j._tools._grabThrow._grab._enabled).toBe(false);
    });
  });

  describe('getBodyBox', () =>
  {
    it('measures the footprint where the character stands, shaped by its own radius', () =>
    {
      // Arrange
      const character = new Game_CharacterBase();
      character.x = 3.25;
      character.y = 7.5;
      character.getEffectiveRadius = () => 0.3;
      const footprint = { left: 3.45, top: 7.9, right: 4.05, bottom: 8.5, width: 0.6, height: 0.6 };
      character.getCollisionAabbAt = vi.fn(() => footprint);

      // Act
      const result = character.getBodyBox();

      // Assert
      expect(character.getCollisionAabbAt).toHaveBeenCalledWith(3.25, 7.5, 0.3);
      expect(result).toBe(footprint);
    });
  });

  describe('canLandAt', () =>
  {
    /**
     * Builds a character that would land anywhere, until a test takes one of its reasons away.
     * @returns {object}
     */
    function buildLander()
    {
      const character = new Game_CharacterBase();
      character.getEffectiveRadius = () => 0.3;
      character.getCollisionPivotX = () => 0.5;
      character.getCollisionPivotY = () => 0.7;
      character.isOverlappingSolidTiles = vi.fn(() => false);
      character.isCharacterCollisionAt = vi.fn(() => false);
      character.isTerrainOpenWithin = vi.fn(() => true);
      return character;
    }

    it('refuses a spot whose body would sink into a solid wall, measured from its pivot', () =>
    {
      // Arrange
      const character = buildLander();
      character.isOverlappingSolidTiles = vi.fn(() => true);

      // Act
      const result = character.canLandAt(4, 6, { left: 0, top: 0, right: 1, bottom: 1 });

      // Assert
      expect(result).toBe(false);
      expect(character.isOverlappingSolidTiles).toHaveBeenCalledWith(4.5, 6.7, 0.3);
    });

    it('refuses a spot already taken by someone else\'s body, measured from the coordinates themselves', () =>
    {
      // Arrange
      const character = buildLander();
      character.isCharacterCollisionAt = vi.fn(() => true);

      // Act
      const result = character.canLandAt(4, 6, { left: 0, top: 0, right: 1, bottom: 1 });

      // Assert
      expect(result).toBe(false);
      expect(character.isCharacterCollisionAt).toHaveBeenCalledWith(4, 6, 0.3);
    });

    it('refuses a spot a wall cuts off from what the character reached for', () =>
    {
      // Arrange
      const character = buildLander();
      character.isTerrainOpenWithin = vi.fn(() => false);
      const reach = { left: 3.95, top: 0, right: 5.05, bottom: 1 };

      // Act
      const result = character.canLandAt(4, 6, reach);

      // Assert
      expect(result).toBe(false);
      expect(character.isTerrainOpenWithin).toHaveBeenCalledWith(reach);
    });

    it('lands on a spot that fits, is free, and shares open ground with what it reached for', () =>
    {
      // Arrange
      const character = buildLander();

      // Act
      const result = character.canLandAt(4, 6, { left: 0, top: 0, right: 1, bottom: 1 });

      // Assert
      expect(result).toBe(true);
    });
  });

  describe('tileSpanOf', () =>
  {
    it('lists every tile a stretch passes through, lowest first', () =>
    {
      // Arrange
      const character = new Game_CharacterBase();

      // Act
      const result = character.tileSpanOf(3.6, 5.2);

      // Assert
      expect(result).toEqual([ 3, 4, 5 ]);
    });

    it('does not claim the tile beyond a stretch that ends exactly on a tile\'s edge', () =>
    {
      // Arrange
      const character = new Game_CharacterBase();

      // Act
      const result = character.tileSpanOf(4, 5);

      // Assert
      expect(result).toEqual([ 4 ]);
    });
  });

  describe('isTerrainOpenWithin', () =>
  {
    it('is open when no wall stands between any two covered tiles', () =>
    {
      // Arrange- a 2x2 block of tiles, from (4, 6) to (5, 7).
      const character = new Game_CharacterBase();
      character.canPassTerrainOnly = vi.fn(() => true);

      // Act
      const result = character.isTerrainOpenWithin({ left: 4.2, top: 6.2, right: 5.8, bottom: 7.8 });

      // Assert- two side-by-side pairs and two stacked pairs, nothing more.
      expect(result).toBe(true);
      expect(character.canPassTerrainOnly.mock.calls).toEqual([
        [ 4, 6, 6 ],
        [ 4, 7, 6 ],
        [ 4, 6, 2 ],
        [ 5, 6, 2 ],
      ]);
    });

    it('is closed when a wall stands between two covered tiles side by side', () =>
    {
      // Arrange- the wall stands between (4, 7) and (5, 7).
      const character = new Game_CharacterBase();
      character.canPassTerrainOnly = vi.fn((x, y, direction) => !(x === 4 && y === 7 && direction === 6));

      // Act
      const result = character.isTerrainOpenWithin({ left: 4.2, top: 6.2, right: 5.8, bottom: 7.8 });

      // Assert
      expect(result).toBe(false);
    });

    it('is closed when a wall stands between two covered tiles stacked one on the other', () =>
    {
      // Arrange- the wall stands between (5, 6) and (5, 7).
      const character = new Game_CharacterBase();
      character.canPassTerrainOnly = vi.fn((x, y, direction) => !(x === 5 && y === 6 && direction === 2));

      // Act
      const result = character.isTerrainOpenWithin({ left: 4.2, top: 6.2, right: 5.8, bottom: 7.8 });

      // Assert
      expect(result).toBe(false);
    });
  });
});
//endregion plugins/abs/ext/tools/objects/game-character-base.test.js
