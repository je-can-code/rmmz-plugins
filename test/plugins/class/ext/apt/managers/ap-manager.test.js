//region plugins/class/ext/apt/managers/ap-manager.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { installClassAptRealm } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * How J-Classes-Aptitude extends J-Aptitude's own manager: claiming classes for buying, and banking what a class
 * bought from collects, against real actors under J-Aptitude.
 *
 * Brawler sells Wide Swing for 50 and Stomp for 750. The sword teaches Wide Swing for 40, by earning, the way
 * gear always does.
 */
describe('ApManager (J-Classes-Aptitude)', () =>
{
  let ClassAptitudeManager;

  /**
   * The key the realm's sword is known by as an aptitude source.
   * @returns {string} The sword's source key.
   */
  const swordKey = () => globalThis.ApManager.deriveKey(globalThis.$dataWeapons[1]);

  /**
   * Everything a source teaches, as J-Aptitude reads it off the source's tags.
   * @param {object[]} table The database table the source sits in.
   * @param {number} id The source's id.
   * @returns {AptitudeTeachable[]} Its teachables, in the order they were written.
   */
  const teachingsOf = (table, id) => table[id].aptitudeTeachings;

  beforeAll(async () =>
  {
    await installClassAptRealm();

    ({ default: ClassAptitudeManager } = await import(
      '../../../../../../src/plugins/class/ext/apt/managers/ClassAptitudeManager.js'));
    await import('../../../../../../src/plugins/class/ext/apt/managers/ApManager.js');
    await import('../../../../../../src/plugins/class/ext/apt/objects/Game_Actor.js');
  });

  beforeEach(() =>
  {
    // every test starts with classes selling their skills, and actor 1 in Brawler with the sword on.
    globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = true;
    const actor = globalThis.$gameActors.actor(1);
    actor.initAptitudeMembers();
    actor.initClassMembers();
    actor.changeClass(2, true);
    actor.forceChangeEquip(0, globalThis.$dataWeapons[1]);
    actor.forgetSkill(1);
    actor.forgetSkill(2);
  });

  afterEach(() =>
  {
    // the realm boots with classes teaching as AP is earned, and is left that way.
    globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
  });

  describe('acquisitionMethod()', () =>
  {
    it('answers that a class is bought from, once classes sell their skills', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      const sourceKey = ClassAptitudeManager.classSourceKey(2);

      // Act
      const method = globalThis.ApManager.acquisitionMethod(actor, sourceKey);

      // Assert
      expect(method)
        .toBe('buy');
    });

    it('leaves gear as J-Aptitude answers it: earned', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);

      // Act
      const method = globalThis.ApManager.acquisitionMethod(actor, swordKey());

      // Assert
      expect(method)
        .toBe('earn');
    });
  });

  describe('applyApToSource()', () =>
  {
    it('banks what a class bought from collects, and fills none of its skills', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      const sourceKey = ClassAptitudeManager.classSourceKey(2);
      const teachables = teachingsOf(globalThis.$dataClasses, 2);

      // Act
      globalThis.ApManager.applyApToSource(actor, sourceKey, teachables, 30, 'test');

      // Assert
      expect(actor.classAp(2))
        .toBe(30);
      expect(actor.hasAptitudeProgress(sourceKey))
        .toBe(false);
    });

    it('fills the skills of a class that teaches as AP is earned, banking nothing', () =>
    {
      // Arrange- buying is off, so Brawler is earned from, and still has skills to sell were it bought from.
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
      const actor = globalThis.$gameActors.actor(1);
      const sourceKey = ClassAptitudeManager.classSourceKey(2);
      const teachables = teachingsOf(globalThis.$dataClasses, 2);

      // Act
      globalThis.ApManager.applyApToSource(actor, sourceKey, teachables, 30, 'test');

      // Assert- Stomp filled, the way earning always has, and nothing banked.
      expect(actor.getAptitudeLearning(sourceKey, 2).currentAp)
        .toBe(30);
      expect(actor.classAp(2))
        .toBe(0);
    });

    it('fills the skills of gear the way J-Aptitude always has, banking nothing', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      const teachables = teachingsOf(globalThis.$dataWeapons, 1);

      // Act
      globalThis.ApManager.applyApToSource(actor, swordKey(), teachables, 30, 'test');

      // Assert- the sword's Wide Swing filled, and Brawler banked nothing from an award that was not its own.
      expect(actor.getAptitudeLearning(swordKey(), 1).currentAp)
        .toBe(30);
      expect(actor.classAp(2))
        .toBe(0);
    });
  });

  describe('gainAp()', () =>
  {
    it('banks an award with the class while the sword earns from the same award, and whichever teaches first wins', () =>
    {
      // Arrange- Brawler sells Wide Swing for 50, and the sword teaches it once 40 is earned.
      const actor = globalThis.$gameActors.actor(1);

      // Act
      globalThis.ApManager.gainAp(actor, 40, 'test');

      // Assert- the class banked the whole award, and the sword taught Wide Swing with it.
      expect(actor.classAp(2))
        .toBe(40);
      expect(actor.getAptitudeSkill(1)
        .learnedFrom())
        .toBe(swordKey());

      // so Wide Swing is no longer Brawler's to sell.
      const [ wideSwing ] = teachingsOf(globalThis.$dataClasses, 2);
      expect(ClassAptitudeManager.purchaseStatus(actor, 2, wideSwing))
        .toBe('known');
    });
  });

  describe('learnFromSource()', () =>
  {
    it('learns the skill, unlocks the class it opened, then asks the map to look at its event pages again', () =>
    {
      // Arrange- Brawler is already mastered, so Scholar is all Pathfinder still waits on.
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(1, ClassAptitudeManager.classSourceKey(2));
      actor.learnAptitudeSkill(2, ClassAptitudeManager.classSourceKey(2));
      const sourceKey = ClassAptitudeManager.classSourceKey(3);
      const requestRefresh = vi.spyOn(globalThis.$gameMap, 'requestRefresh');

      // Act
      globalThis.ApManager.learnFromSource(actor, sourceKey, 3);

      // Assert- Ponder is learned, so Scholar is mastered, Pathfinder opened, and the map was asked to refresh.
      expect(actor.isClassMastered(3))
        .toBe(true);
      expect(actor.isClassUnlocked(6))
        .toBe(true);
      expect(requestRefresh)
        .toHaveBeenCalledTimes(1);

      // a spy on a global outlives the test unless it is put back by hand.
      requestRefresh.mockRestore();
    });
  });
});
//endregion plugins/class/ext/apt/managers/ap-manager.test.js