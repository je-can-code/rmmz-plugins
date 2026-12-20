//region plugins/abs/core/managers/jabs-enemy-pool.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * JABS_EnemyPool's only same-ship import is JABS_Engine, and all it wants from there is the enemy
 * clone list, so the engine is mocked down to that one static. RPGManager is a J-Base global: the
 * weighted roll itself is covered in J-Base, and what matters here is what gets handed to it.
 */
describe('JABS_EnemyPool (unit, the engine mocked down to its clone list)', () =>
{
  /** @type {typeof import('../../../../../src/plugins/abs/core/managers/JABS_EnemyPool.js').default} */
  let JABS_EnemyPool;
  let getEnemyCloneList;
  let warnSpy;
  let noteWeights;
  let leaderLevel;

  beforeAll(async () =>
  {
    vi.resetModules();

    getEnemyCloneList = vi.fn();
    vi.doMock('../../../../../src/plugins/abs/core/managers/JABS_Engine.js', () => ({
      default: { getEnemyCloneList },
    }));

    globalThis.J = {
      ABS: {
        Metadata: { DefaultEnemyPoolHomeWeight: 85, DefaultEnemyPoolLevelGap: 10 },
        RegExp: { EnemyWeightOverride: 'the-override-regex', EnemyPoolLevelGap: 'the-gap-regex' },
      },
    };

    ({ default: JABS_EnemyPool } = await import(
      '../../../../../src/plugins/abs/core/managers/JABS_EnemyPool.js'));
  });

  beforeEach(() =>
  {
    // the enemy map is keyed by event id: 302, 303 and 305 have events here, and 304 deliberately does not.
    const clones = [];
    clones[301] = { pages: [ 'page-301' ] };
    clones[302] = { pages: [ 'page-302' ] };
    clones[303] = { pages: [ 'page-303' ] };
    clones[305] = { pages: [ 'page-305' ] };
    getEnemyCloneList.mockReset();
    getEnemyCloneList.mockReturnValue(clones);

    // J-LevelMaster is installed unless a test says otherwise.
    globalThis.J.LEVEL = {};

    // what each enemy's own note says about it: its weight in a pool, and the level it stands at.
    noteWeights = { 301: 85, 302: 8, 303: 4, 305: 1 };
    const enemyLevels = { 301: 5, 302: 23, 303: 40, 304: 60, 305: 100 };
    globalThis.$gameEnemies = {
      enemy: vi.fn(enemyId => ({ enemyWeight: () => noteWeights[enemyId], level: enemyLevels[enemyId] })),
    };

    // a leader high enough that nobody in the shared fixtures is capped, unless a test lowers it.
    leaderLevel = 50;
    globalThis.$gameParty = { leader: () => ({ level: leaderLevel }) };

    globalThis.$dataMap = { note: 'the-map-note' };
    globalThis.RPGManager = {
      weightedMapChoice: vi.fn(() => 302),
      getArraysFromNotesByRegex: vi.fn(() => []),
      getNumberFromNoteByRegex: vi.fn(() => null),
    };

    // Diagnostics is installed globally by test setup; per-repo convention the spy is restored
    // manually per test rather than via restoreAllMocks.
    warnSpy = vi.spyOn(globalThis.Diagnostics, 'warn')
      .mockImplementation(() => {});
  });

  afterEach(() =>
  {
    warnSpy.mockRestore();
  });

  describe('constructor', () =>
  {
    it('refuses to be instantiated, because this is a static class', () =>
    {
      // Act & Assert
      expect(() => new JABS_EnemyPool()).toThrow('This is a static class.');
    });
  });

  describe('roll()', () =>
  {
    it('leaves the spot as itself when the enemy map has not arrived yet', () =>
    {
      // Arrange
      getEnemyCloneList.mockReturnValue(null);

      // Act
      const result = JABS_EnemyPool.roll(301, [ 301, 302 ]);

      // Assert
      expect(result).toBe(301);
      expect(globalThis.RPGManager.weightedMapChoice).not.toHaveBeenCalled();
    });

    it('rolls the pool against the sum of its weights and returns who it chose', () =>
    {
      // Act
      const result = JABS_EnemyPool.roll(301, [ 301, 302, 303 ]);

      // Assert
      expect(result).toBe(302);
      const [ [ weights, totalWeight ] ] = globalThis.RPGManager.weightedMapChoice.mock.calls;
      expect([ ...weights.entries() ]).toEqual([ [ 301, 85 ], [ 302, 8 ], [ 303, 4 ] ]);
      expect(totalWeight).toBe(97);
    });

    it('leaves the spot as itself when nobody in the pool could be drawn', () =>
    {
      // Arrange
      globalThis.RPGManager.weightedMapChoice.mockReturnValue(null);

      // Act
      const result = JABS_EnemyPool.roll(301, [ 302, 303 ]);

      // Assert
      expect(result).toBe(301);
    });
  });

  describe('weightsFor()', () =>
  {
    it('leaves out and reports an enemy with no event on the enemy map, keeping everyone else', () =>
    {
      // Act
      const result = JABS_EnemyPool.weightsFor(301, [ 301, 302, 304 ]);

      // Assert
      expect([ ...result.keys() ]).toEqual([ 301, 302 ]);
      expect(warnSpy).toHaveBeenCalledOnce();
      const [ [ , message ] ] = warnSpy.mock.calls;
      expect(message).toContain('[ 304 ]');
    });

    it('keeps the spot\'s own enemy even when the enemy map has no event for it', () =>
    {
      // Act
      const result = JABS_EnemyPool.weightsFor(304, [ 304, 302 ]);

      // Assert
      expect([ ...result.entries() ]).toEqual([ [ 304, 85 ], [ 302, 8 ] ]);
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('leaves out anyone above the level cap, keeping anyone standing at it or under it', () =>
    {
      // Arrange
      leaderLevel = 13;

      // Act
      const result = JABS_EnemyPool.weightsFor(301, [ 301, 302, 303 ]);

      // Assert
      expect([ ...result.keys() ]).toEqual([ 301, 302 ]);
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('keeps the spot\'s own enemy however far above the level cap it stands', () =>
    {
      // Arrange
      leaderLevel = 13;

      // Act
      const result = JABS_EnemyPool.weightsFor(303, [ 303, 305 ]);

      // Assert
      expect([ ...result.entries() ]).toEqual([ [ 303, 85 ] ]);
      expect(warnSpy).not.toHaveBeenCalled();
    });
  });

  describe('levelCap()', () =>
  {
    it('adds the current map\'s gap to the party leader\'s level', () =>
    {
      // Arrange
      leaderLevel = 13;
      globalThis.RPGManager.getNumberFromNoteByRegex.mockReturnValue(7);

      // Act
      const result = JABS_EnemyPool.levelCap();

      // Assert
      expect(result).toBe(20);
    });
  });

  describe('levelGap()', () =>
  {
    it('takes the gap the current map\'s note names', () =>
    {
      // Arrange
      globalThis.RPGManager.getNumberFromNoteByRegex.mockReturnValue(25);

      // Act
      const result = JABS_EnemyPool.levelGap();

      // Assert
      expect(result).toBe(25);
      expect(globalThis.RPGManager.getNumberFromNoteByRegex)
        .toHaveBeenCalledWith(globalThis.$dataMap, 'the-gap-regex', true);
    });

    it('keeps a map\'s gap of zero rather than taking the plugin\'s', () =>
    {
      // Arrange
      globalThis.RPGManager.getNumberFromNoteByRegex.mockReturnValue(0);

      // Act
      const result = JABS_EnemyPool.levelGap();

      // Assert
      expect(result).toBe(0);
    });

    it('falls back to the plugin\'s gap when the map names none', () =>
    {
      // Act
      const result = JABS_EnemyPool.levelGap();

      // Assert
      expect(result).toBe(10);
    });
  });

  describe('isAboveLevelCap()', () =>
  {
    it('is true for an enemy whose level is above the cap', () =>
    {
      // Act
      const result = JABS_EnemyPool.isAboveLevelCap(303, 23);

      // Assert
      expect(result).toBe(true);
    });

    it('is false for an enemy standing exactly at the cap', () =>
    {
      // Act
      const result = JABS_EnemyPool.isAboveLevelCap(302, 23);

      // Assert
      expect(result).toBe(false);
      expect(globalThis.$gameEnemies.enemy).toHaveBeenCalledWith(302);
    });

    it('measures nobody when J-LevelMaster is not installed', () =>
    {
      // Arrange
      delete globalThis.J.LEVEL;

      // Act
      const result = JABS_EnemyPool.isAboveLevelCap(305, 0);

      // Assert
      expect(result).toBe(false);
      expect(globalThis.$gameEnemies.enemy).not.toHaveBeenCalled();
    });
  });

  describe('weightOf()', () =>
  {
    it('prefers the map\'s opinion of an enemy over its note', () =>
    {
      // Arrange
      const overrides = new Map([ [ 302, 30 ], [ 303, 0 ] ]);

      // Act
      const result = JABS_EnemyPool.weightOf(302, 301, overrides);

      // Assert
      expect(result).toBe(30);
    });

    it('prefers the map\'s opinion of the spot\'s own enemy over the home weight', () =>
    {
      // Arrange
      const overrides = new Map([ [ 301, 0 ] ]);

      // Act
      const result = JABS_EnemyPool.weightOf(301, 301, overrides);

      // Assert
      expect(result).toBe(0);
    });

    it('counts the spot\'s own enemy for the home weight, whatever its note says', () =>
    {
      // Arrange
      noteWeights[303] = 4;

      // Act
      const result = JABS_EnemyPool.weightOf(303, 303, new Map());

      // Assert
      expect(result).toBe(85);
    });

    it('counts everyone else for what their note says', () =>
    {
      // Act
      const result = JABS_EnemyPool.weightOf(303, 301, new Map());

      // Assert
      expect(result).toBe(4);
    });
  });

  describe('mapOverrides()', () =>
  {
    it('builds a lookup from the pairs on the current map\'s note', () =>
    {
      // Arrange
      globalThis.RPGManager.getArraysFromNotesByRegex.mockReturnValue([ [ 302, 30 ], [ 303, 0 ] ]);

      // Act
      const result = JABS_EnemyPool.mapOverrides();

      // Assert
      expect([ ...result.entries() ]).toEqual([ [ 302, 30 ], [ 303, 0 ] ]);
      expect(globalThis.RPGManager.getArraysFromNotesByRegex)
        .toHaveBeenCalledWith(globalThis.$dataMap, 'the-override-regex');
    });
  });

  describe('hasPage()', () =>
  {
    it('returns true for an enemy with an event on the enemy map', () =>
    {
      // Act
      const result = JABS_EnemyPool.hasPage(302);

      // Assert
      expect(result).toBe(true);
    });

    it('returns false for an enemy with no event on the enemy map', () =>
    {
      // Act
      const result = JABS_EnemyPool.hasPage(304);

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('pageOf()', () =>
  {
    it('returns the only page of that enemy\'s event, not a neighbour\'s', () =>
    {
      // Act
      const result = JABS_EnemyPool.pageOf(303);

      // Assert
      expect(result).toBe('page-303');
    });
  });
});
//endregion plugins/abs/core/managers/jabs-enemy-pool.test.js