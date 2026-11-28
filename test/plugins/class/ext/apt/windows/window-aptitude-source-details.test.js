//region plugins/class/ext/apt/windows/window-aptitude-source-details.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearDrawnText, drawnText } from '../../../../../setup/rmmz-view-harness.js';
import { installClassAptRealm } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * How J-Classes-Aptitude extends J-Aptitude's own ladder window: a class bought from reads as a shop, with its
 * bank at the head of the ladder and a price on every row.
 *
 * Extended on J-Aptitude's window rather than the class scene's, so these build the class scene's window and
 * J-Aptitude's own alike. Brawler sells Wide Swing for 50 and Stomp for 750.
 */
describe('Window_AptitudeSourceDetails (J-Classes-Aptitude)', () =>
{
  let Window_ClassLearnings;

  /**
   * Builds the class scene's ladder at the size the scene gives it, showing Brawler for actor 1.
   * @returns {Window_ClassLearnings} The built window.
   */
  const buildBrawlerPage = () =>
  {
    const page = new Window_ClassLearnings(new globalThis.Rectangle(0, 0, 749, 960));
    page.showClass(globalThis.$gameActors.actor(1), 2);

    return page;
  };

  beforeAll(async () =>
  {
    await installClassAptRealm();

    await import('../../../../../../src/plugins/class/ext/apt/managers/ApManager.js');
    await import('../../../../../../src/plugins/class/ext/apt/objects/Game_Actor.js');
    await import('../../../../../../src/plugins/class/ext/apt/windows/Window_AptitudeSourceDetails.js');
    ({ default: Window_ClassLearnings } = await import(
      '../../../../../../src/plugins/class/ext/apt/windows/Window_ClassLearnings.js'));
  });

  beforeEach(() =>
  {
    // every test starts with classes selling their skills, and Brawler holding 300 AP for actor 1.
    globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = true;
    const actor = globalThis.$gameActors.actor(1);
    actor.initAptitudeMembers();
    actor.initClassMembers();
    actor.setClassAp(2, 300);
    clearDrawnText();
  });

  afterEach(() =>
  {
    // the realm boots with classes teaching as AP is earned, and is left that way.
    globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
  });

  describe('drawTeachableProgress()', () =>
  {
    it('prices every skill of a class bought from, with no gauge beside it', () =>
    {
      // Arrange
      const page = new Window_ClassLearnings(new globalThis.Rectangle(0, 0, 749, 960));
      const drawGauge = vi.spyOn(page, 'drawTeachableGauge');

      // Act
      page.showClass(globalThis.$gameActors.actor(1), 2);

      // Assert- the prices, not how far along anything is.
      expect(drawnText)
        .toContain('50');
      expect(drawnText)
        .toContain('750');
      expect(drawnText)
        .not
        .toContain('0/750');
      expect(drawGauge)
        .not
        .toHaveBeenCalled();
    });

    it('marks a skill learned from the class DONE', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(2, globalThis.ApManager.deriveKey(globalThis.$dataClasses[2]));

      // Act
      buildBrawlerPage();

      // Assert- Stomp's price is gone, its row done.
      expect(drawnText)
        .toContain('DONE');
      expect(drawnText)
        .not
        .toContain('750');
    });

    it('draws a class that teaches as AP is earned the way J-Aptitude always has', () =>
    {
      // Arrange
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
      const page = new Window_ClassLearnings(new globalThis.Rectangle(0, 0, 749, 960));
      const drawGauge = vi.spyOn(page, 'drawTeachableGauge');

      // Act
      page.showClass(globalThis.$gameActors.actor(1), 2);

      // Assert- how far along each skill is, beside its gauge.
      expect(drawnText)
        .toContain('0/750');
      expect(drawGauge)
        .toHaveBeenCalled();
    });

    it('prices a class bought from in J-Aptitude\'s own window too, the way the aptitude scene shows it', () =>
    {
      // Arrange
      const window = new globalThis.Window_AptitudeSourceDetails(new globalThis.Rectangle(0, 0, 1000, 960));
      window.setActor(globalThis.$gameActors.actor(1));

      // Act
      window.setSource(globalThis.$dataClasses[2]);

      // Assert
      expect(drawnText)
        .toContain('750');
      expect(drawnText)
        .not
        .toContain('0/750');
    });
  });

  describe('drawSkillsExtensionData()', () =>
  {
    it('heads the ladder of a class bought from with what it has banked', () =>
    {
      // Arrange
      // Act
      buildBrawlerPage();

      // Assert
      expect(drawnText)
        .toContain('300 AP');
    });

    it('heads the ladder of a class that teaches as AP is earned with nothing more than its title', () =>
    {
      // Arrange- Brawler still has 300 AP banked, which an earned class has no use for.
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;

      // Act
      buildBrawlerPage();

      // Assert
      expect(drawnText)
        .not
        .toContain('300 AP');
    });
  });

  describe('purchaseStatusRight()', () =>
  {
    it('ends a price where the earned ladder\'s gauge ends: the class scene\'s inset in from the right', () =>
    {
      // Arrange
      const page = buildBrawlerPage();

      // Act
      const right = page.purchaseStatusRight();

      // Assert- the gauge's own start plus its width, which here is the right edge less the shared inset.
      expect(right)
        .toBe(653);
    });
  });
});
//endregion plugins/class/ext/apt/windows/window-aptitude-source-details.test.js