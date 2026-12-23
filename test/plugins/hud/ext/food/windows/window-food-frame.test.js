//region plugins/hud/ext/food/windows/window-food-frame.test.js
import { beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * The food strip's visibility.
 *
 * The strip is part of the HUD, so it steps aside whenever the HUD is hidden, even with a food chain
 * running underneath it, and whenever an event or a message is in the way of it. A food bar drawn across
 * the dialogue is the failure both guard.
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
   * segment- so the HUD and whatever is in the way of it are the only things left to decide whether it
   * shows.
   * @param {boolean} eventInterfering Whether an event or a message is in the way of the strip.
   * @returns {Window_FoodFrame}
   */
  function buildRunningChainWindow(eventInterfering)
  {
    const player = { getUuid: () => 'leader-uuid' };
    const plan = { isEmpty: () => false };
    globalThis.$jabsEngine = { getPlayer1: () => player, getFoodChainPlanByUuid: () => plan };
    globalThis.$gameParty = { leader: () => ({}) };
    globalThis.HudInterferenceResolver = { isEventInterfering: () => eventInterfering };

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
      // Arrange- everything else about this strip says show, nothing in the way of it included.
      const window = buildRunningChainWindow(false);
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

    it('steps aside while an event or a message is in the way, even with the HUD up and a chain running', () =>
    {
      // Arrange- the HUD is up and the chain is running, so the event in the way is the only reason left.
      const window = buildRunningChainWindow(true);
      globalThis.$hudManager = { canShowHud: () => true };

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

    it('shows the running chain while the HUD is up and nothing is in the way', () =>
    {
      // Arrange
      const window = buildRunningChainWindow(false);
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