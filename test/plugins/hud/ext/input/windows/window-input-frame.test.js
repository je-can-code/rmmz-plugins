//region plugins/hud/ext/input/windows/window-input-frame.test.js
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// the key slot sprites are a whole tree of their own, and nothing here draws one.
vi.mock('../../../../../../src/plugins/hud/ext/input/sprites/Sprite_InputKeySlot.js', () => ({ default: class {} }));

/**
 * The button diamond stepping aside for events and messages.
 *
 * Whether anything is in the way is {@link HudInterferenceResolver.isEventInterfering}'s call, tested on its own
 * terms. All the diamond does with the answer is route it, so these pin which way each answer sends it.
 */
describe('J-HUD-InputFrame Window_InputFrame (unit, all downstream dependencies mocked)', () =>
{
  /** @type {typeof import('../../../../../../src/plugins/hud/ext/input/windows/Window_InputFrame.js').default} */
  let Window_InputFrame;

  beforeAll(async () =>
  {
    vi.resetModules();

    // the base class only has to exist for the diamond to be defined; no test here constructs one.
    globalThis.Window_Frame = class {};

    ({ default: Window_InputFrame } = await import(
      '../../../../../../src/plugins/hud/ext/input/windows/Window_InputFrame.js'));
  });

  /**
   * Whether the resolver will report something in the way.
   * @type {boolean}
   */
  let interfering;

  beforeEach(() =>
  {
    interfering = false;
    globalThis.HudInterferenceResolver = { isEventInterfering: () => interfering };
  });

  /**
   * Builds a diamond whose open, close and sprite handling only record that they happened.
   * @param {boolean} closed Whether the diamond has already finished closing.
   * @returns {Window_InputFrame}
   */
  const buildDiamond = closed =>
  {
    const diamond = Object.create(Window_InputFrame.prototype);
    diamond.isClosed = () => closed;
    diamond.hideSprites = vi.fn();
    diamond.close = vi.fn();
    diamond.open = vi.fn();
    return diamond;
  };

  it('hides its sprites and closes while something is in the way', () =>
  {
    // Arrange
    interfering = true;
    const diamond = buildDiamond(false);

    // Act
    diamond.handleMessageWindowInterference();

    // Assert
    expect(diamond.hideSprites).toHaveBeenCalled();
    expect(diamond.close).toHaveBeenCalled();
    expect(diamond.open).not.toHaveBeenCalled();
  });

  it('leaves an already closed diamond be while something is still in the way', () =>
  {
    // Arrange
    interfering = true;
    const diamond = buildDiamond(true);

    // Act
    diamond.handleMessageWindowInterference();

    // Assert- closing again would hide sprites every frame for nothing; opening would undo the step aside.
    expect(diamond.hideSprites).not.toHaveBeenCalled();
    expect(diamond.close).not.toHaveBeenCalled();
    expect(diamond.open).not.toHaveBeenCalled();
  });

  it('opens once nothing is in the way', () =>
  {
    // Arrange- left closed from earlier, which must not stop it coming back.
    interfering = false;
    const diamond = buildDiamond(true);

    // Act
    diamond.handleMessageWindowInterference();

    // Assert
    expect(diamond.open).toHaveBeenCalled();
    expect(diamond.close).not.toHaveBeenCalled();
  });
});
//endregion plugins/hud/ext/input/windows/window-input-frame.test.js