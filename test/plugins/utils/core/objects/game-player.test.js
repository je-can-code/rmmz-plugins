//region plugins/utils/core/objects/game-player.test.js
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// whether a playtest asked for a tile is the service's question, answered here by each test.
vi.mock('../../../../../src/plugins/utils/core/services/PlaytestStart.js', () => ({
  default: {
    isRequested: vi.fn(),
    startMapId: () => 476,
    startX: () => 17,
    startY: () => 20,
  },
}));

describe('Game_Player ext/utils augments (direct src import)', () =>
{
  let Game_Player;
  let PlaytestStart;

  beforeAll(async () =>
  {
    vi.resetModules();

    function StubGamePlayer()
    {
    }

    // the engine's new-game setup, reduced to what it does: reserve System.json's start, facing down, unfaded.
    StubGamePlayer.prototype.setupForNewGame = function()
    {
      this.engineSetupRan = true;
      this.reserveTransfer(4, 8, 11, 2, 0);
    };

    // a reservation is just remembered, so whichever one was made last is the one that would happen.
    StubGamePlayer.prototype.reserveTransfer = function(mapId, x, y, direction, fadeType)
    {
      this.reserved = [ mapId, x, y, direction, fadeType ];
    };

    globalThis.Game_Player = StubGamePlayer;
    globalThis.J = {
      UTILS: {
        Aliased: {
          Game_Player: new Map(),
        },
      },
    };

    await import('../../../../../src/plugins/utils/core/objects/Game_Player.js');
    ({ Game_Player } = globalThis);
    ({ default: PlaytestStart } = await import('../../../../../src/plugins/utils/core/services/PlaytestStart.js'));
  });

  beforeEach(() =>
  {
    vi.restoreAllMocks();
  });

  describe('setupForNewGame', () =>
  {
    it('starts a playtest launched from a chosen tile on that tile', () =>
    {
      // Arrange
      PlaytestStart.isRequested.mockReturnValue(true);
      const player = new Game_Player();

      // Act
      player.setupForNewGame();

      // Assert - the chosen tile, facing down and unfaded, after the engine's own setup still ran.
      expect(player.reserved).toEqual([ 476, 17, 20, 2, 0 ]);
      expect(player.engineSetupRan).toBe(true);
    });

    it('keeps System.json\'s start for a normal launch', () =>
    {
      // Arrange
      PlaytestStart.isRequested.mockReturnValue(false);
      const player = new Game_Player();

      // Act
      player.setupForNewGame();

      // Assert - the reservation the engine made, untouched.
      expect(player.reserved).toEqual([ 4, 8, 11, 2, 0 ]);
    });
  });

  describe('battler', () =>
  {
    it('returns the party leader battler', () =>
    {
      // Arrange
      const player = new Game_Player();
      const leader = {};
      globalThis.$gameParty = { leader: () => leader };

      // Act
      const result = player.battler();

      // Assert
      expect(result).toBe(leader);
    });

    it('warns and returns null when there is no leader', () =>
    {
      // Arrange
      const player = new Game_Player();
      globalThis.$gameParty = { leader: () => null };
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Act
      const result = player.battler();

      // Assert
      expect(result).toEqual(null);
      expect(warnSpy).toHaveBeenCalled();
    });
  });
});
//endregion plugins/utils/core/objects/game-player.test.js
