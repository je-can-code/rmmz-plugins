//region plugins/class/ext/apt/windows/window-class-list.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { installClassAptRealm } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * The class list's right edge, where J-Classes-Aptitude shows each class's progress.
 */
describe('Window_ClassList (J-Classes-Aptitude)', () =>
{
  /**
   * Builds a list for actor 1.
   * @returns {Window_ClassList} The built window.
   */
  const buildList = () =>
  {
    const window = new globalThis.Window_ClassList(new globalThis.Rectangle(0, 0, 400, 400));
    window.setActor(globalThis.$gameActors.actor(1));

    return window;
  };

  /**
   * Marks a skill as learned through aptitude, the way J-Aptitude records it.
   * @param {Game_Actor} actor The actor who learned it.
   * @param {number} skillId The skill learned.
   */
  const learn = (actor, skillId) =>
  {
    const aptitudeSkill = actor.createAptitudeSkill(skillId, true);
    actor.setAptitudeSkill(skillId, aptitudeSkill);
  };

  /**
   * Answers for whatever sits beneath this extension in the alias chain, standing in for another extension
   * that already had something to say, so "left as it was" is a value that could not have come from here.
   * @param {string} methodName The aliased method to stand in beneath.
   * @param {function(): *} answer What the chain beneath answers.
   * @returns {function(): void} Puts the real chain back.
   */
  const standInBeneath = (methodName, answer) =>
  {
    const aliased = globalThis.J.CLASS.EXT.APT.Aliased.Window_ClassList;
    const original = aliased.get(methodName);
    aliased.set(methodName, answer);

    return () => aliased.set(methodName, original);
  };

  beforeAll(async () =>
  {
    await installClassAptRealm();

    await import('../../../../../../src/plugins/class/ext/apt/objects/Game_Actor.js');
    await import('../../../../../../src/plugins/class/ext/apt/windows/Window_ClassList.js');
  });

  beforeEach(() =>
  {
    // Brawler, which teaches two skills, and Hermit, which teaches none, are both unlocked.
    const actor = globalThis.$gameActors.actor(1);
    actor.initAptitudeMembers();
    actor.initClassMembers();
    actor.unlockClass(2);
    actor.unlockClass(4);
  });

  afterEach(() =>
  {
    // the realm boots with classes teaching as AP is earned, and is left that way.
    globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
  });

  describe('classRightText()', () =>
  {
    it('shows learned over total for a class that teaches something', () =>
    {
      // Arrange
      learn(globalThis.$gameActors.actor(1), 1);
      const window = buildList();

      // Act
      const rightText = window.classRightText(globalThis.$dataClasses[2]);

      // Assert
      expect(rightText)
        .toBe('1/2');
    });

    it('leaves the row as it was for a class with nothing to say, one still to unlock', () =>
    {
      // Arrange- Pathfinder is set aside for actor 1, but still "???".
      const window = buildList();
      const restore = standInBeneath('classRightText', () => 'from beneath');

      // Act
      const rightText = window.classRightText(globalThis.$dataClasses[6]);
      restore();

      // Assert
      expect(rightText)
        .toBe('from beneath');
    });

    it('shows what the class has banked once classes sell their skills', () =>
    {
      // Arrange
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = true;
      globalThis.$gameActors.actor(1)
        .setClassAp(2, 1250);
      const window = buildList();

      // Act
      const rightText = window.classRightText(globalThis.$dataClasses[2]);

      // Assert
      expect(rightText)
        .toBe('001250');
    });
  });

  describe('drawCommandRightText()', () =>
  {
    it('draws a class\'s bank the way the SDP draws its points once classes sell their skills', () =>
    {
      // Arrange- the list draws its rows as soon as it has an actor to list.
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = true;
      globalThis.$gameActors.actor(1)
        .setClassAp(2, 1250);
      const window = new globalThis.Window_ClassList(new globalThis.Rectangle(0, 0, 400, 400));
      const drawStyled = vi.spyOn(window, 'drawStyledPaddedValue');

      // Act
      window.setActor(globalThis.$gameActors.actor(1));

      // Assert- Brawler's bank, its padding dimmed and the amount in the row's own right color.
      const brawlerCall = drawStyled.mock.calls.find(([ , , text ]) => text === '001250');
      expect(brawlerCall.slice(4))
        .toEqual([ 8, 0 ]);
    });

    it('leaves a class teaching as AP is earned drawing its progress the way the rows beneath draw it', () =>
    {
      // Arrange
      const drawnBeneath = [];
      const restore = standInBeneath('drawCommandRightText', (index, rightText) => drawnBeneath.push(rightText));
      const window = new globalThis.Window_ClassList(new globalThis.Rectangle(0, 0, 400, 400));
      const drawStyled = vi.spyOn(window, 'drawStyledPaddedValue');

      // Act
      window.setActor(globalThis.$gameActors.actor(1));
      restore();

      // Assert- Brawler's progress went to the chain beneath, and nothing was drawn styled.
      expect(drawnBeneath)
        .toContain('0/2');
      expect(drawStyled)
        .not
        .toHaveBeenCalled();
    });

    it('leaves every row with no bank in view to the rows beneath, a mastered class reading MASTERED', () =>
    {
      // Arrange- classes sell their skills, and both of Brawler's are learned, with AP still banked from before.
      // Hermit sells nothing, and every other class is still to unlock, so no row has a bank in view.
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = true;
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);
      learn(actor, 2);
      actor.setClassAp(2, 1250);
      const drawnBeneath = [];
      const restore = standInBeneath('drawCommandRightText', (index, rightText) => drawnBeneath.push(rightText));
      const window = new globalThis.Window_ClassList(new globalThis.Rectangle(0, 0, 400, 400));
      const drawStyled = vi.spyOn(window, 'drawStyledPaddedValue');

      // Act
      window.setActor(actor);
      restore();

      // Assert- Brawler's mastery went to the chain beneath as words, and not a single row was drawn styled.
      expect(drawnBeneath)
        .toContain('MASTERED');
      expect(drawStyled)
        .not
        .toHaveBeenCalled();
    });
  });

  describe('classRightColorIndex()', () =>
  {
    it('marks a mastered class in the green the ladder marks a learned skill DONE in', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);
      learn(actor, 2);
      const window = buildList();

      // Act
      const rightColorIndex = window.classRightColorIndex(globalThis.$dataClasses[2]);

      // Assert
      expect(rightColorIndex)
        .toBe(11);
    });

    it('leaves the color as it was for a class short of mastery', () =>
    {
      // Arrange- one of Brawler's two skills learned.
      learn(globalThis.$gameActors.actor(1), 1);
      const window = buildList();
      const restore = standInBeneath('classRightColorIndex', () => 5);

      // Act
      const rightColorIndex = window.classRightColorIndex(globalThis.$dataClasses[2]);
      restore();

      // Assert
      expect(rightColorIndex)
        .toBe(5);
    });
  });
});
//endregion plugins/class/ext/apt/windows/window-class-list.test.js