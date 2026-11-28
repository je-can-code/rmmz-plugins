//region plugins/class/ext/apt/windows/window-aptitude-source-details.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearDrawnText, drawnText } from '../../../../../setup/rmmz-view-harness.js';
import { installClassAptRealm, loadSkillSlotsNamespace } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * How J-Classes-Aptitude extends J-Aptitude's own ladder window: a class bought from reads as a shop, its columns
 * titled Skill and Cost, every row priced, and the rows the class can't afford yet faded.
 *
 * Extended on J-Aptitude's window rather than the class scene's, so these build the class scene's window and
 * J-Aptitude's own alike. Brawler sells Wide Swing for 50 and Stomp for 750, and has 300 banked.
 */
describe('Window_AptitudeSourceDetails (J-Classes-Aptitude)', () =>
{
  let Window_ClassLearnings;
  let skillSlotsNamespace;

  /**
   * Builds the class scene's ladder at the size the scene gives it, without showing anything yet.
   * @returns {Window_ClassLearnings} The built window.
   */
  const buildPage = () => new Window_ClassLearnings(new globalThis.Rectangle(0, 0, 749, 960));

  /**
   * Builds the class scene's ladder, showing Brawler for actor 1.
   * @returns {Window_ClassLearnings} The built window.
   */
  const buildBrawlerPage = () =>
  {
    const page = buildPage();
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

    // every test that installed J-SkillSlots takes it away again.
    delete globalThis.J.SKS;
  });

  describe('drawTeachable()', () =>
  {
    it('fades the whole row of a skill the class is still short of, and only that row', () =>
    {
      // Arrange
      const page = buildPage();
      const changePaintOpacity = vi.spyOn(page, 'changePaintOpacity');

      // Act
      page.showClass(globalThis.$gameActors.actor(1), 2);

      // Assert- Wide Swing (50) drawn opaque, Stomp (750) faded, and opaque again after each.
      expect(changePaintOpacity.mock.calls.map(([ isOpaque ]) => isOpaque))
        .toEqual([ true, true, false, true ]);
    });
  });

  describe('drawTeachableProgress()', () =>
  {
    it('prices every skill of a class bought from, padded with its zeros dimmed, and with no gauge beside it', () =>
    {
      // Arrange
      const page = buildPage();
      const drawPrice = vi.spyOn(page, 'drawStyledPaddedValue');
      const drawGauge = vi.spyOn(page, 'drawTeachableGauge');

      // Act
      page.showClass(globalThis.$gameActors.actor(1), 2);

      // Assert- the prices, right-aligned under the Cost column, and not how far along anything is.
      expect(drawPrice.mock.calls.map(([ , , text, width ]) => [ text, width ]))
        .toEqual([ [ '000050', 653 ], [ '000750', 653 ] ]);
      expect(drawnText)
        .not
        .toContain('0/750');
      expect(drawGauge)
        .not
        .toHaveBeenCalled();
    });

    it('prices a skill the class lends while worn like any other, since buying it is what keeps it', () =>
    {
      // Arrange- Brawler lends Wide Swing while worn, which takes J-SkillSlots to mean anything.
      globalThis.J.SKS = skillSlotsNamespace;
      const page = buildPage();
      const drawPrice = vi.spyOn(page, 'drawStyledPaddedValue');

      // Act
      page.showClass(globalThis.$gameActors.actor(1), 2);

      // Assert- Wide Swing is priced on the ladder, beneath its own line in what Brawler keeps known.
      expect(drawPrice.mock.calls.map(([ , , text ]) => text))
        .toEqual([ '000050', '000750' ]);
      const wideSwingLines = drawnText.filter(text => text === 'Wide Swing');
      expect(wideSwingLines)
        .toHaveLength(2);
    });

    it('marks a skill learned from the class DONE, in place of its price', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(2, globalThis.ApManager.deriveKey(globalThis.$dataClasses[2]));
      const page = buildPage();
      const drawPrice = vi.spyOn(page, 'drawStyledPaddedValue');

      // Act
      page.showClass(actor, 2);

      // Assert- only Wide Swing is still priced.
      expect(drawnText)
        .toContain('DONE');
      expect(drawPrice.mock.calls.map(([ , , text ]) => text))
        .toEqual([ '000050' ]);
    });

    it('draws a class that teaches as AP is earned the way J-Aptitude always has', () =>
    {
      // Arrange
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
      const page = buildPage();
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
      const drawPrice = vi.spyOn(window, 'drawStyledPaddedValue');

      // Act
      window.setSource(globalThis.$dataClasses[2]);

      // Assert
      expect(drawPrice.mock.calls.map(([ , , text ]) => text))
        .toEqual([ '000050', '000750' ]);
      expect(drawnText)
        .not
        .toContain('0/750');
    });
  });

  describe('drawSkillsTitle()', () =>
  {
    it('titles a class bought from as a shop, AP\'s icon beside Cost, ruled off from its rows across the ladder', () =>
    {
      // Arrange
      const page = buildPage();
      const drawRule = vi.spyOn(page, 'drawHorizontalLine');
      const drawIcon = vi.spyOn(page, 'drawIcon');

      // Act
      page.showClass(globalThis.$gameActors.actor(1), 2);

      // Assert- Skill and Cost in place of J-Aptitude's own title, AP's icon just before Cost, over a rule three
      // pixels tall.
      expect(drawnText)
        .toEqual(expect.arrayContaining([ 'Skill', 'Cost' ]));
      expect(drawnText)
        .not
        .toContain('Skills');
      const apIconCalls = drawIcon.mock.calls.filter(([ iconIndex ]) => iconIndex === 86);
      expect(apIconCalls)
        .toEqual([ [ 86, 577, 42 ] ]);
      expect(drawRule.mock.calls)
        .toEqual([ [ 72, 69, 581, 3 ] ]);
    });

    it('titles a class that teaches as AP is earned the way J-Aptitude always has, with no rule', () =>
    {
      // Arrange
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
      const page = buildPage();
      const drawRule = vi.spyOn(page, 'drawHorizontalLine');
      const drawIcon = vi.spyOn(page, 'drawIcon');

      // Act
      page.showClass(globalThis.$gameActors.actor(1), 2);

      // Assert- no Cost column, so no AP icon to head it either.
      expect(drawnText)
        .toContain('Skills');
      expect(drawnText)
        .not
        .toContain('Cost');
      const apIconCalls = drawIcon.mock.calls.filter(([ iconIndex ]) => iconIndex === 86);
      expect(apIconCalls)
        .toEqual([]);
      expect(drawRule)
        .not
        .toHaveBeenCalled();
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