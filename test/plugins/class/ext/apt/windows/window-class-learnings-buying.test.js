//region plugins/class/ext/apt/windows/window-class-learnings-buying.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { installClassAptRealm, loadSkillSlotsNamespace } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * The class scene's ladder once classes sell their skills: a list the player moves a cursor down, confirming only
 * what the class can sell right now.
 *
 * Brawler sells Wide Swing for 50 and Stomp for 750, in that order, since a class bought from keeps its ladder
 * in the order its tags are written. With J-SkillSlots installed, it lends Wide Swing while worn as well.
 */
describe('Window_ClassLearnings (buying)', () =>
{
  let Window_ClassLearnings;
  let skillSlotsNamespace;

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
    skillSlotsNamespace = await loadSkillSlotsNamespace();

    await import('../../../../../../src/plugins/class/ext/apt/managers/ApManager.js');
    await import('../../../../../../src/plugins/class/ext/apt/objects/Game_Actor.js');
    await import('../../../../../../src/plugins/class/ext/apt/windows/Window_AptitudeSourceDetails.js');
    ({ default: Window_ClassLearnings } = await import(
      '../../../../../../src/plugins/class/ext/apt/windows/Window_ClassLearnings.js'));
  });

  beforeEach(() =>
  {
    // every test starts with classes selling their skills, and nothing learned or banked.
    globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = true;
    const actor = globalThis.$gameActors.actor(1);
    actor.initAptitudeMembers();
    actor.initClassMembers();
  });

  afterEach(() =>
  {
    // the realm boots with classes teaching as AP is earned, and is left that way.
    globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;

    // every test that installed J-SkillSlots takes it away again.
    delete globalThis.J.SKS;
  });

  describe('isCurrentItemEnabled()', () =>
  {
    it('lets the player confirm a skill the class has banked enough for', () =>
    {
      // Arrange- the cursor on Stomp, with exactly its price banked.
      globalThis.$gameActors.actor(1)
        .setClassAp(2, 750);
      const page = buildBrawlerPage();
      page.select(1);

      // Act
      const isEnabled = page.isCurrentItemEnabled();

      // Assert
      expect(isEnabled)
        .toBe(true);
    });

    it('refuses a skill the class is still short of', () =>
    {
      // Arrange- a point short, while Wide Swing above it is affordable.
      globalThis.$gameActors.actor(1)
        .setClassAp(2, 749);
      const page = buildBrawlerPage();
      page.select(1);

      // Act
      const isEnabled = page.isCurrentItemEnabled();

      // Assert
      expect(isEnabled)
        .toBe(false);
    });
  });

  describe('the cursor', () =>
  {
    it('rests on each row exactly where the row was drawn, beneath the line titling the skills', () =>
    {
      // Arrange- every row's y, as it is drawn.
      const page = new Window_ClassLearnings(new globalThis.Rectangle(0, 0, 749, 960));
      const drawnRowYs = [];
      const drawProgress = page.drawTeachableProgress.bind(page);
      vi.spyOn(page, 'drawTeachableProgress')
        .mockImplementation((teachable, sourceKey) =>
        {
          drawnRowYs.push(page.nextY());
          drawProgress(teachable, sourceKey);
        });
      page.showClass(globalThis.$gameActors.actor(1), 2);

      // Act
      const cursorYs = [ page.itemRect(0).y, page.itemRect(1).y ];

      // Assert- each cursor sits within its row, inset by half the spacing between rows, the class's title and
      // the shop's column titles above them both.
      expect(drawnRowYs)
        .toEqual([ 72, 104 ]);
      expect(cursorYs)
        .toEqual([ 74, 106 ]);
    });

    it('offers one row to rest on per skill on the ladder, a skill the class lends while worn included', () =>
    {
      // Arrange- Brawler lends Wide Swing, and sells it too.
      globalThis.J.SKS = skillSlotsNamespace;
      const page = buildBrawlerPage();

      // Act
      const rows = page.maxItems();

      // Assert
      expect(rows)
        .toBe(2);
    });

    it('spans the ladder\'s columns rather than the whole window, with a little air either side', () =>
    {
      // Arrange
      const page = buildBrawlerPage();

      // Act
      const { x, width } = page.itemRect(0);

      // Assert- from 4 short of the first icon, at 72, to 4 past the end of the Cost column, at 653.
      expect([ x, width ])
        .toEqual([ 68, 589 ]);
    });
  });
});
//endregion plugins/class/ext/apt/windows/window-class-learnings-buying.test.js