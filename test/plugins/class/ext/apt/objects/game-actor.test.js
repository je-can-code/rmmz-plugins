//region plugins/class/ext/apt/objects/game-actor.test.js
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { installClassAptRealm } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * What J-Classes-Aptitude keeps on every actor, and the questions events ask by script, on real actors under
 * J-Aptitude.
 */
describe('Game_Actor (J-Classes-Aptitude)', () =>
{
  beforeAll(async () =>
  {
    await installClassAptRealm();

    await import('../../../../../../src/plugins/class/ext/apt/objects/Game_Actor.js');
  });

  beforeEach(() =>
  {
    // the actors were built before this extension loaded, so their members are seeded again with it in place.
    const actor = globalThis.$gameActors.actor(1);
    actor.initAptitudeMembers();
    actor.initClassMembers();
  });

  describe('initClassMembers()', () =>
  {
    it('starts every class with nothing banked', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 300);

      // Act
      actor.initClassMembers();

      // Assert- the bank is cleared, and J-Classes' own members still come through the chain.
      expect(actor.classAp(2))
        .toBe(0);
      expect(actor.unlockedClassIds())
        .toEqual([]);
    });
  });

  describe('classAp()', () =>
  {
    it('reads nothing banked for a class that has never banked anything', () =>
    {
      // Arrange- Brawler has banked AP, which Scholar must not read as its own.
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 300);

      // Act
      const scholarAp = actor.classAp(3);

      // Assert
      expect(scholarAp)
        .toBe(0);
    });
  });

  describe('setClassAp()', () =>
  {
    it('banks AP with one class, leaving every other class\'s bank alone', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(3, 40);

      // Act
      actor.setClassAp(2, 300);

      // Assert
      expect(actor.classAp(2))
        .toBe(300);
      expect(actor.classAp(3))
        .toBe(40);
    });
  });

  describe('isClassMastered()', () =>
  {
    it('answers yes once everything the class teaches is learned', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setAptitudeSkill(3, actor.createAptitudeSkill(3, true));

      // Act
      const isMastered = actor.isClassMastered(3);

      // Assert
      expect(isMastered)
        .toBe(true);
    });

    it('answers no while something the class teaches is still unlearned', () =>
    {
      // Arrange- one of Brawler's two skills learned.
      const actor = globalThis.$gameActors.actor(1);
      actor.setAptitudeSkill(1, actor.createAptitudeSkill(1, true));

      // Act
      const isMastered = actor.isClassMastered(2);

      // Assert
      expect(isMastered)
        .toBe(false);
    });
  });
});
//endregion plugins/class/ext/apt/objects/game-actor.test.js