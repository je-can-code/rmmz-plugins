//region plugins/class/ext/apt/managers/class-aptitude-manager-buying.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { installClassAptRealm } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * Buying from a class: what each skill costs, whether it can be bought, and what buying it does, against real
 * actors under J-Aptitude.
 *
 * Brawler sells Wide Swing for 50 and Stomp for 750, and Scholar sells Ponder for 100. The sword teaches Wide
 * Swing too, as gear always does: by earning. Every test starts with classes selling their skills, and turns
 * that off itself when the switch is what it is about.
 */
describe('ClassAptitudeManager (buying)', () =>
{
  let ClassAptitudeManager;

  /**
   * Reads one of a class's teachables off its ladder, the way the class scene hands them over.
   * @param {number} classId The class teaching the skill.
   * @param {number} skillId The skill taught.
   * @returns {AptitudeTeachable} The teachable.
   */
  const teachableOf = (classId, skillId) => globalThis.$dataClasses[classId].aptitudeTeachings
    .find(teachable => teachable.skillId === skillId);

  /**
   * The key the realm's sword is known by as an aptitude source.
   * @returns {string} The sword's source key.
   */
  const swordKey = () => globalThis.ApManager.deriveKey(globalThis.$dataWeapons[1]);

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
    // every test starts with classes selling their skills, and with nothing learned, unlocked or banked.
    globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = true;
    const actor = globalThis.$gameActors.actor(1);
    actor.initAptitudeMembers();
    actor.initClassMembers();
    actor.changeClass(1, true);
    actor.forgetSkill(1);
    actor.forgetSkill(2);
    actor.forgetSkill(3);
  });

  afterEach(() =>
  {
    // the realm boots with classes teaching as AP is earned, and is left that way.
    globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
  });

  describe('isBuyingClassSkills()', () =>
  {
    it('reads whether classes sell their skills off the switch', () =>
    {
      // Arrange- the switch is on for every test.
      // Act
      const isBuying = ClassAptitudeManager.isBuyingClassSkills();

      // Assert
      expect(isBuying)
        .toBe(true);
    });
  });

  describe('isClassSourceKey()', () =>
  {
    it('recognizes the key of a class', () =>
    {
      // Arrange
      const sourceKey = ClassAptitudeManager.classSourceKey(2);

      // Act
      const isClass = ClassAptitudeManager.isClassSourceKey(sourceKey);

      // Assert
      expect(isClass)
        .toBe(true);
    });

    it('does not mistake the key of gear for a class\'s', () =>
    {
      // Arrange- the sword shares Brawler's id and teaches one of its skills.
      const sourceKey = swordKey();

      // Act
      const isClass = ClassAptitudeManager.isClassSourceKey(sourceKey);

      // Assert
      expect(isClass)
        .toBe(false);
    });
  });

  describe('isClaimedForBuying()', () =>
  {
    it('claims a class while classes sell their skills', () =>
    {
      // Arrange
      const sourceKey = ClassAptitudeManager.classSourceKey(2);

      // Act
      const isClaimed = ClassAptitudeManager.isClaimedForBuying(sourceKey);

      // Assert
      expect(isClaimed)
        .toBe(true);
    });

    it('leaves a class teaching as AP is earned while the switch is off', () =>
    {
      // Arrange
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
      const sourceKey = ClassAptitudeManager.classSourceKey(2);

      // Act
      const isClaimed = ClassAptitudeManager.isClaimedForBuying(sourceKey);

      // Assert
      expect(isClaimed)
        .toBe(false);
    });

    it('never claims gear, which keeps teaching as AP is earned', () =>
    {
      // Arrange- classes sell their skills, but the sword is not a class.
      const sourceKey = swordKey();

      // Act
      const isClaimed = ClassAptitudeManager.isClaimedForBuying(sourceKey);

      // Assert
      expect(isClaimed)
        .toBe(false);
    });
  });

  describe('isBoughtClassSource()', () =>
  {
    it('counts a class bought from by J-Aptitude\'s own answer', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      const sourceKey = ClassAptitudeManager.classSourceKey(2);

      // Act
      const isBought = ClassAptitudeManager.isBoughtClassSource(actor, sourceKey);

      // Assert
      expect(isBought)
        .toBe(true);
    });

    it('does not count a class that teaches as AP is earned', () =>
    {
      // Arrange
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
      const actor = globalThis.$gameActors.actor(1);
      const sourceKey = ClassAptitudeManager.classSourceKey(2);

      // Act
      const isBought = ClassAptitudeManager.isBoughtClassSource(actor, sourceKey);

      // Assert
      expect(isBought)
        .toBe(false);
    });

    it('does not count gear, even one some other extension claimed for buying', () =>
    {
      // Arrange- the sword answers that it is bought from, the way an extension selling gear would make it.
      const actor = globalThis.$gameActors.actor(1);
      const sourceKey = swordKey();
      const original = globalThis.ApManager.acquisitionMethod;
      globalThis.ApManager.acquisitionMethod = () => 'buy';

      // Act
      const isBought = ClassAptitudeManager.isBoughtClassSource(actor, sourceKey);

      // Assert- there is no class bank for gear to pay into.
      expect(isBought)
        .toBe(false);

      globalThis.ApManager.acquisitionMethod = original;
    });
  });

  describe('classSourceKey()', () =>
  {
    it('names a class the way J-Aptitude keys it as a source', () =>
    {
      // Arrange
      // Act
      const sourceKey = ClassAptitudeManager.classSourceKey(2);

      // Assert
      expect(sourceKey)
        .toBe('@base:traited:class:2');
    });
  });

  describe('canBrowseSkills()', () =>
  {
    it('lets the player into the ladder of a class that is showing and teaches something', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(2);

      // Act
      const canBrowse = ClassAptitudeManager.canBrowseSkills(actor, 2);

      // Assert
      expect(canBrowse)
        .toBe(true);
    });

    it('keeps the player out of a class still to unlock, which shows no ladder', () =>
    {
      // Arrange- Brawler teaches two skills, but is still "???".
      const actor = globalThis.$gameActors.actor(1);

      // Act
      const canBrowse = ClassAptitudeManager.canBrowseSkills(actor, 2);

      // Assert
      expect(canBrowse)
        .toBe(false);
    });

    it('keeps the player out of a class that teaches nothing, whose ladder has no rows', () =>
    {
      // Arrange- Hermit is unlocked and showing, but teaches nothing.
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(4);

      // Act
      const canBrowse = ClassAptitudeManager.canBrowseSkills(actor, 4);

      // Assert
      expect(canBrowse)
        .toBe(false);
    });
  });

  describe('isStillToLearn()', () =>
  {
    it('counts a skill the actor only has on loan as still to learn', () =>
    {
      // Arrange- the starting class lends Wide Swing, so actor 1 can use it without having learned it.
      const actor = globalThis.$gameActors.actor(1);

      // Act
      const isStillToLearn = ClassAptitudeManager.isStillToLearn(actor, 1);

      // Assert
      expect(isStillToLearn)
        .toBe(true);
    });

    it('does not count a skill learned through an aptitude', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(1, swordKey());

      // Act
      const isStillToLearn = ClassAptitudeManager.isStillToLearn(actor, 1);

      // Assert
      expect(isStillToLearn)
        .toBe(false);
    });

    it('does not count a skill known for good some other way', () =>
    {
      // Arrange- an event taught Ponder outright.
      const actor = globalThis.$gameActors.actor(1);
      actor.learnSkill(3);

      // Act
      const isStillToLearn = ClassAptitudeManager.isStillToLearn(actor, 3);

      // Assert
      expect(isStillToLearn)
        .toBe(false);
    });
  });

  describe('hasSkillsToBuy()', () =>
  {
    it('still has something to sell while any of the class\'s skills is still to learn', () =>
    {
      // Arrange- one of Brawler's two skills learned, beside one that is not.
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(1, swordKey());

      // Act
      const hasSkills = ClassAptitudeManager.hasSkillsToBuy(actor, 2);

      // Assert
      expect(hasSkills)
        .toBe(true);
    });

    it('has nothing left once every skill it teaches is learned', () =>
    {
      // Arrange- Scholar teaches only Ponder.
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(3, ClassAptitudeManager.classSourceKey(3));

      // Act
      const hasSkills = ClassAptitudeManager.hasSkillsToBuy(actor, 3);

      // Assert
      expect(hasSkills)
        .toBe(false);
    });
  });

  describe('isLearnedFromClass()', () =>
  {
    it('credits the class a skill was learned from', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(1, ClassAptitudeManager.classSourceKey(2));

      // Act
      const isLearnedHere = ClassAptitudeManager.isLearnedFromClass(actor, 2, 1);

      // Assert
      expect(isLearnedHere)
        .toBe(true);
    });

    it('does not credit the class with a skill another source taught', () =>
    {
      // Arrange- the sword got Wide Swing there first.
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(1, swordKey());

      // Act
      const isLearnedHere = ClassAptitudeManager.isLearnedFromClass(actor, 2, 1);

      // Assert
      expect(isLearnedHere)
        .toBe(false);
    });

    it('does not credit the class with a skill never learned through an aptitude at all', () =>
    {
      // Arrange- Wide Swing is only on loan.
      const actor = globalThis.$gameActors.actor(1);

      // Act
      const isLearnedHere = ClassAptitudeManager.isLearnedFromClass(actor, 2, 1);

      // Assert
      expect(isLearnedHere)
        .toBe(false);
    });
  });

  describe('purchaseStatus()', () =>
  {
    it('reads a skill learned from this class as learned', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(1, ClassAptitudeManager.classSourceKey(2));

      // Act
      const status = ClassAptitudeManager.purchaseStatus(actor, 2, teachableOf(2, 1));

      // Assert
      expect(status)
        .toBe('learned');
    });

    it('reads a skill another source taught as known', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(1, swordKey());

      // Act
      const status = ClassAptitudeManager.purchaseStatus(actor, 2, teachableOf(2, 1));

      // Assert
      expect(status)
        .toBe('known');
    });

    it('reads a skill as affordable once the class has banked exactly its price', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 750);

      // Act
      const status = ClassAptitudeManager.purchaseStatus(actor, 2, teachableOf(2, 2));

      // Assert
      expect(status)
        .toBe('affordable');
    });

    it('reads a skill as unaffordable while the class is a point short of its price', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 749);

      // Act
      const status = ClassAptitudeManager.purchaseStatus(actor, 2, teachableOf(2, 2));

      // Assert
      expect(status)
        .toBe('unaffordable');
    });
  });

  describe('purchaseStatusText()', () =>
  {
    it('marks a skill learned from the class DONE', () =>
    {
      // Arrange
      // Act
      const text = ClassAptitudeManager.purchaseStatusText('learned', teachableOf(2, 2));

      // Assert
      expect(text)
        .toBe('DONE');
    });

    it('marks a skill known some other way KNOWN', () =>
    {
      // Arrange
      // Act
      const text = ClassAptitudeManager.purchaseStatusText('known', teachableOf(2, 2));

      // Assert
      expect(text)
        .toBe('KNOWN');
    });

    it('shows a skill still for sale by its price alone', () =>
    {
      // Arrange
      // Act
      const text = ClassAptitudeManager.purchaseStatusText('unaffordable', teachableOf(2, 2));

      // Assert
      expect(text)
        .toBe('750');
    });
  });

  describe('purchaseStatusColorIndex()', () =>
  {
    it('draws a skill learned from the class in the mastered green', () =>
    {
      // Arrange
      // Act
      const colorIndex = ClassAptitudeManager.purchaseStatusColorIndex('learned');

      // Assert
      expect(colorIndex)
        .toBe(11);
    });

    it('draws a skill the class can afford in the normal color', () =>
    {
      // Arrange
      // Act
      const colorIndex = ClassAptitudeManager.purchaseStatusColorIndex('affordable');

      // Assert
      expect(colorIndex)
        .toBe(0);
    });

    it('dims a skill that cannot be picked', () =>
    {
      // Arrange
      // Act
      const colorIndex = ClassAptitudeManager.purchaseStatusColorIndex('known');

      // Assert
      expect(colorIndex)
        .toBe(7);
    });
  });

  describe('bankedApText()', () =>
  {
    it('reads the class\'s bank in AP', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 300);

      // Act
      const text = ClassAptitudeManager.bankedApText(actor, 2);

      // Assert
      expect(text)
        .toBe('300 AP');
    });
  });

  describe('canBuyTeachable()', () =>
  {
    it('lets a skill be bought once the class has banked its price', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 750);

      // Act
      const canBuy = ClassAptitudeManager.canBuyTeachable(actor, 2, teachableOf(2, 2));

      // Assert
      expect(canBuy)
        .toBe(true);
    });

    it('refuses a skill the class cannot yet afford', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 749);

      // Act
      const canBuy = ClassAptitudeManager.canBuyTeachable(actor, 2, teachableOf(2, 2));

      // Assert
      expect(canBuy)
        .toBe(false);
    });

    it('refuses everything while classes teach as AP is earned, however much is banked', () =>
    {
      // Arrange- banked well past the price, with the skill still to learn, so only the switch stands in the way.
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 5000);

      // Act
      const canBuy = ClassAptitudeManager.canBuyTeachable(actor, 2, teachableOf(2, 2));

      // Assert
      expect(canBuy)
        .toBe(false);
    });
  });

  describe('purchaseSummary()', () =>
  {
    it('lays out the class, the skill, the bank, the price and what the bank is left with', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 900);

      // Act
      const summary = ClassAptitudeManager.purchaseSummary(actor, 2, teachableOf(2, 2));

      // Assert
      expect(summary.className)
        .toBe('Brawler');
      expect(summary.skill.name)
        .toBe('Stomp');
      expect(summary.balance)
        .toBe(900);
      expect(summary.price)
        .toBe(750);
      expect(summary.remaining)
        .toBe(150);
    });
  });

  describe('buyTeachable()', () =>
  {
    it('pays for the skill out of the class\'s bank, and teaches it for good, credited to the class', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 900);

      // Act
      ClassAptitudeManager.buyTeachable(actor, 2, teachableOf(2, 2));

      // Assert
      expect(actor.classAp(2))
        .toBe(150);
      expect(actor.isLearnedSkill(2))
        .toBe(true);
      expect(actor.getAptitudeSkill(2)
        .learnedFrom())
        .toBe('@base:traited:class:2');
    });

    it('sells a skill from a class the actor is not wearing', () =>
    {
      // Arrange- actor 1 wears the starting class, while Scholar has AP banked from before.
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(3, 100);

      // Act
      ClassAptitudeManager.buyTeachable(actor, 3, teachableOf(3, 3));

      // Assert
      expect(actor.classAp(3))
        .toBe(0);
      expect(actor.isLearnedSkill(3))
        .toBe(true);
    });

    it('leaves the bank and the skill alone when the class cannot afford it', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 749);

      // Act
      ClassAptitudeManager.buyTeachable(actor, 2, teachableOf(2, 2));

      // Assert
      expect(actor.classAp(2))
        .toBe(749);
      expect(actor.isLearnedSkill(2))
        .toBe(false);
    });
  });

  describe('bankAp()', () =>
  {
    it('banks what the class collected', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 100);

      // Act
      ClassAptitudeManager.bankAp(actor, ClassAptitudeManager.classSourceKey(2), 30);

      // Assert
      expect(actor.classAp(2))
        .toBe(130);
    });

    it('lets AP taken away empty the bank, but never leave the class owing', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 20);

      // Act
      ClassAptitudeManager.bankAp(actor, ClassAptitudeManager.classSourceKey(2), -50);

      // Assert
      expect(actor.classAp(2))
        .toBe(0);
    });

    it('banks nothing more once the class has nothing left to sell', () =>
    {
      // Arrange- Scholar's one skill is learned.
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(3, ClassAptitudeManager.classSourceKey(3));
      actor.setClassAp(3, 40);

      // Act
      ClassAptitudeManager.bankAp(actor, ClassAptitudeManager.classSourceKey(3), 30);

      // Assert
      expect(actor.classAp(3))
        .toBe(40);
    });
  });
});
//endregion plugins/class/ext/apt/managers/class-aptitude-manager-buying.test.js