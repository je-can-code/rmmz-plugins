//region plugins/hud/ext/party/windows/window-party-frame.test.js
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// the value sprites import this very window back, and nothing here draws one.
vi.mock('../../../../../../src/plugins/hud/ext/party/sprites/Sprite_ActorValue.js', () => ({ default: class {} }));

/**
 * The party frame stepping aside for events and messages.
 *
 * Whether anything is in the way is {@link HudInterferenceResolver.isEventInterfering}'s call, tested on its own
 * terms. All the frame does with the answer is route it, so these pin which way each answer sends it.
 */
describe('J-HUD-PartyFrame Window_PartyFrame (unit, all downstream dependencies mocked)', () =>
{
  /** @type {typeof import('../../../../../../src/plugins/hud/ext/party/windows/Window_PartyFrame.js').default} */
  let Window_PartyFrame;

  beforeAll(async () =>
  {
    vi.resetModules();

    // the base class only has to exist for the frame to be defined; no test here constructs one.
    globalThis.Window_Base = class {};

    ({ default: Window_PartyFrame } = await import(
      '../../../../../../src/plugins/hud/ext/party/windows/Window_PartyFrame.js'));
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
   * Builds a party frame whose open, close and sprite handling only record that they happened.
   * @param {boolean} closed Whether the frame has already finished closing.
   * @returns {Window_PartyFrame}
   */
  const buildFrame = closed =>
  {
    const frame = Object.create(Window_PartyFrame.prototype);
    frame.isClosed = () => closed;
    frame.hideSprites = vi.fn();
    frame.close = vi.fn();
    frame.open = vi.fn();
    return frame;
  };

  it('hides its sprites and closes while something is in the way', () =>
  {
    // Arrange
    interfering = true;
    const frame = buildFrame(false);

    // Act
    frame.handleMessageWindowInterference();

    // Assert
    expect(frame.hideSprites).toHaveBeenCalled();
    expect(frame.close).toHaveBeenCalled();
    expect(frame.open).not.toHaveBeenCalled();
  });

  it('leaves an already closed frame be while something is still in the way', () =>
  {
    // Arrange
    interfering = true;
    const frame = buildFrame(true);

    // Act
    frame.handleMessageWindowInterference();

    // Assert- closing again would hide sprites every frame for nothing; opening would undo the step aside.
    expect(frame.hideSprites).not.toHaveBeenCalled();
    expect(frame.close).not.toHaveBeenCalled();
    expect(frame.open).not.toHaveBeenCalled();
  });

  it('opens once nothing is in the way', () =>
  {
    // Arrange- left closed from earlier, which must not stop it coming back.
    interfering = false;
    const frame = buildFrame(true);

    // Act
    frame.handleMessageWindowInterference();

    // Assert
    expect(frame.open).toHaveBeenCalled();
    expect(frame.close).not.toHaveBeenCalled();
  });
});
//endregion plugins/hud/ext/party/windows/window-party-frame.test.js