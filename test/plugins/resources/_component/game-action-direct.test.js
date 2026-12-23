//region plugins/resources/_component/game-action-direct.test.js
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Exercises src/plugins/resources/core/objects/Game_Action.js directly against the real test realm (no vm
 * sandbox), following the pattern in game-battler-base-and-battler-direct.test.js. The file overwrites a
 * bare host global at module-evaluation time, so this suite installs a stand-in Game_Action first, carrying
 * the engine's own applyItemUserEffect formula so the overwrite has a working original to replace.
 */
describe('Game_Action TP gain (resources core, direct src import)', () =>
{
  beforeEach(async () =>
  {
    vi.resetModules();

    // stand-in for the engine's Game_Action.
    function Game_Action()
    {
    }

    // the engine's own user effect, verbatim: the TP gain scaled by the user's tcr, rounded down.
    Game_Action.prototype.applyItemUserEffect = function()
    {
      const value = Math.floor(this.item().tpGain * this.subject().tcr);
      this.subject()
        .gainSilentTp(value);
    };

    globalThis.Game_Action = Game_Action;

    // the file under test- overwrites globalThis.Game_Action.prototype.applyItemUserEffect.
    await import('../../../../src/plugins/resources/core/objects/Game_Action.js');
  });

  afterEach(() =>
  {
    delete globalThis.Game_Action;
  });

  describe('Game_Action.prototype.applyItemUserEffect', () =>
  {
    it('pays the user the whole TP gain once, whatever the user tcr', () =>
    {
      // Arrange: at a tcr of 0.5 the engine would pay floor(3 x 0.5) = 1, so only the overwrite pays 3.
      const subject = { tcr: 0.5, gainSilentTp: vi.fn() };
      const target = { tcr: 1, gainSilentTp: vi.fn() };
      const action = new globalThis.Game_Action();
      action.item = () => ({ tpGain: 3 });
      action.subject = () => subject;

      // Act.
      action.applyItemUserEffect(target);

      // Assert: one payment of the full gain to the user, and none to the battler the action landed on.
      expect(subject.gainSilentTp.mock.calls).toEqual([ [ 3 ] ]);
      expect(target.gainSilentTp).not.toHaveBeenCalled();
    });
  });
});
//endregion plugins/resources/_component/game-action-direct.test.js
