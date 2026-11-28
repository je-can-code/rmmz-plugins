//region plugins/class/core/windows/window-class-actor-ribbon.test.js
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { installClassCoreRealm } from '../_component/fixtures/install-class-core-realm.js';

/**
 * The ribbon across the top of the class scene: whoever's classes are listed, by face and by name.
 */
describe('Window_ClassActorRibbon', () =>
{
  let Window_ClassActorRibbon;

  /**
   * Builds the ribbon one line tall, the height the scene gives it.
   * @returns {Window_ClassActorRibbon} The built window.
   */
  const buildRibbon = () => new Window_ClassActorRibbon(new globalThis.Rectangle(0, 0, 422, 60));

  beforeAll(async () =>
  {
    await installClassCoreRealm();

    ({ default: Window_ClassActorRibbon } = await import(
      '../../../../../src/plugins/class/core/windows/Window_ClassActorRibbon.js'));
  });

  describe('drawContent()', () =>
  {
    it('names the actor just past their face, centered on the ribbon\'s one line', () =>
    {
      // Arrange
      const ribbon = buildRibbon();
      const drawFace = vi.spyOn(ribbon, 'drawFace');
      const drawText = vi.spyOn(ribbon, 'drawText');

      // Act
      ribbon.setActor(globalThis.$gameActors.actor(1));

      // Assert- the face first, then the name 8 past its 128, running the rest of the 398 inside the frame.
      expect(drawFace)
        .toHaveBeenCalledTimes(1);
      expect(drawText.mock.calls)
        .toEqual([ [ 'Harness Actor', 136, 0, 262, 'left' ] ]);
    });

    it('names nobody while the ribbon has no actor to show', () =>
    {
      // Arrange
      const ribbon = buildRibbon();
      const drawActorName = vi.spyOn(ribbon, 'drawActorName');
      const drawText = vi.spyOn(ribbon, 'drawText');

      // Act
      ribbon.refresh();

      // Assert- asked to name the actor, and finding nobody to name.
      expect(drawActorName)
        .toHaveBeenCalledTimes(1);
      expect(drawText)
        .not
        .toHaveBeenCalled();
    });
  });
});
//endregion plugins/class/core/windows/window-class-actor-ribbon.test.js