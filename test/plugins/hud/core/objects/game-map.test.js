//region plugins/hud/core/objects/game-map.test.js
import { beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * Where the hud gets taken back from an event that held it.
 *
 * The map only goes looking for the next event while its own interpreter is idle, so this is the one moment a held
 * event is guaranteed to have finished and the next has not yet run a single command. The real-engine proof of that
 * timing lives in `_component/event-hold-real-engine.test.js`; this file pins the alias itself.
 */
describe('J-HUD Game_Map (direct src import)', () =>
{
  beforeAll(async () =>
  {
    vi.resetModules();

    globalThis.J = { HUD: { Aliased: { Game_Map: new Map() } } };

    function Game_Map()
    {
    }

    // vanilla answers whether it found an event to start.
    Game_Map.prototype.setupStartingEvent = vi.fn(() => true);
    globalThis.Game_Map = Game_Map;

    await import('../../../../../src/plugins/hud/core/objects/Game_Map.js');
  });

  it('lets go of any hold, and still answers whether vanilla set an event up', () =>
  {
    // Arrange
    globalThis.$hudManager = { releaseEventHold: vi.fn() };
    const map = new globalThis.Game_Map();

    // Act
    const eventStarted = map.setupStartingEvent();

    // Assert
    expect(globalThis.J.HUD.Aliased.Game_Map.get('setupStartingEvent')).toHaveBeenCalled();
    expect(globalThis.$hudManager.releaseEventHold).toHaveBeenCalled();
    expect(eventStarted).toBe(true);
  });
});
//endregion plugins/hud/core/objects/game-map.test.js