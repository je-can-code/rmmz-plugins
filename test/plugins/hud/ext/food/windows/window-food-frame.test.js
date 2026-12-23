//region plugins/hud/ext/food/windows/window-food-frame.test.js
import { beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * The food strip's visibility.
 *
 * The strip is part of the HUD, so it steps aside whenever the HUD is hidden, even with a food chain
 * running underneath it. A cutscene hides the HUD, and a food bar left hanging over the dialogue is the
 * failure this guards.
 */
describe('J-HUD-Food Window_FoodFrame (unit, all downstream dependencies mocked)', () =>
{
  /** @type {typeof import('../../../../../../src/plugins/hud/ext/food/windows/Window_FoodFrame.js').default} */
  let Window_FoodFrame;

  beforeAll(async () =>
  {
    vi.resetModules();

    // the base class only has to exist for the strip to be defined; no test here constructs one.
    globalThis.Window_Base = class {};

    ({ default: Window_FoodFrame } = await import(
      '../../../../../../src/plugins/hud/ext/food/windows/Window_FoodFrame.js'));
  });

  /**
   * Builds a strip with a food chain running on the leader- a battler, a leader, a plan, and a live
   * segment- so the HUD itself is the only thing left to decide whether it shows.
   * @returns {Window_FoodFrame}
   */
  function buildRunningChainWindow()
  {
    const player = { getUuid: () => 'leader-uuid' };
    const plan = { isEmpty: () => false };
    globalThis.$jabsEngine = { getPlayer1: () => player, getFoodChainPlanByUuid: () => plan };
    globalThis.$gameParty = { leader: () => ({}) };

    const window = Object.create(Window_FoodFrame.prototype);
    window.contents = { clear: vi.fn() };
    window.show = vi.fn();
    window.hide = vi.fn();
    window.resolveActiveStateId = vi.fn(() => 251);
    window.drawActiveStateIcon = vi.fn();
    window.drawVerticalBar = vi.fn();
    window.drawChainLabels = vi.fn();
    return window;
  }

  describe('refresh', () =>
  {
    it('hides with the rest of the HUD, even with a chain running', () =>
    {
      // Arrange- everything else about this strip says show.
      const window = buildRunningChainWindow();
      globalThis.$hudManager = { canShowHud: () => false };

      // Act
      window.refresh();

      // Assert
      expect(window.hide)
        .toHaveBeenCalled();
      expect(window.show)
        .not
        .toHaveBeenCalled();
      expect(window.drawVerticalBar)
        .not
        .toHaveBeenCalled();
    });

    it('shows the running chain while the HUD is up', () =>
    {
      // Arrange
      const window = buildRunningChainWindow();
      globalThis.$hudManager = { canShowHud: () => true };

      // Act
      window.refresh();

      // Assert
      expect(window.show)
        .toHaveBeenCalled();
      expect(window.hide)
        .not
        .toHaveBeenCalled();
      expect(window.drawVerticalBar)
        .toHaveBeenCalledWith(expect.anything(), 'leader-uuid', 251);
    });
  });
});
//endregion plugins/hud/ext/food/windows/window-food-frame.test.js