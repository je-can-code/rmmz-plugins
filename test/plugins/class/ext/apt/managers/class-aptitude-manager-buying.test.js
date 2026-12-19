//region plugins/class/ext/apt/managers/class-aptitude-manager-buying.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { installClassAptRealm, loadSkillSlotsNamespace } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * Buying from a class: what each skill costs, whether it can be bought, and what buying it does, against real
 * actors under J-Aptitude.
 *
 * Brawler sells Wide Swing for 50 and Stomp for 750, and Scholar sells Ponder for 100. The sword teaches Wide
 * Swing too, as gear always does: by earning. Every test starts with classes selling their skills, and turns
 * that off itself when the switch is what it is about.
 *
 * With J-SkillSlots installed, Brawler also lends Wide Swing while worn, alongside Ponder, which it never sells,
 * and Scholar lends Stomp. A test about lending installs J-SkillSlots itself.
 */
describe('ClassAptitudeManager (buying)', () =>
{
  let ClassAptitudeManager;
  let skillSlotsNamespace;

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
    skillSlotsNamespace = await loadSkillSlotsNamespace();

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

    // every test that installed J-SkillSlots takes it away again.
    delete globalThis.J.SKS;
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

    it('still has something to sell while a skill it lends while worn is still to be bought for good', () =>
    {
      // Arrange- Stomp bought, while Wide Swing, which Brawler lends, has only ever been on loan.
      globalThis.J.SKS = skillSlotsNamespace;
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(2, ClassAptitudeManager.classSourceKey(2));

      // Act
      const hasSkills = ClassAptitudeManager.hasSkillsToBuy(actor, 2);

      // Assert
      expect(hasSkills)
        .toBe(true);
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

    it('sells a skill the class lends while worn like any other, since buying it is what keeps it', () =>
    {
      // Arrange- Brawler lends Wide Swing while worn, and has banked its price.
      globalThis.J.SKS = skillSlotsNamespace;
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 50);

      // Act
      const status = ClassAptitudeManager.purchaseStatus(actor, 2, teachableOf(2, 1));

      // Assert
      expect(status)
        .toBe('affordable');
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

    it('shows a skill still for sale by its price, padded the way every amount of AP is', () =>
    {
      // Arrange
      // Act
      const text = ClassAptitudeManager.purchaseStatusText('unaffordable', teachableOf(2, 2));

      // Assert
      expect(text)
        .toBe('000750');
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

    it('dims a skill known some other way', () =>
    {
      // Arrange
      // Act
      const colorIndex = ClassAptitudeManager.purchaseStatusColorIndex('known');

      // Assert
      expect(colorIndex)
        .toBe(7);
    });

    it('draws a price in the normal color, leaving a row it can\'t afford to fade as a whole', () =>
    {
      // Arrange
      // Act
      const colorIndex = ClassAptitudeManager.purchaseStatusColorIndex('unaffordable');

      // Assert
      expect(colorIndex)
        .toBe(0);
    });
  });

  describe('isPriceStatus()', () =>
  {
    it('reads a skill the class can afford as a price', () =>
    {
      // Arrange
      // Act
      const isPrice = ClassAptitudeManager.isPriceStatus('affordable');

      // Assert
      expect(isPrice)
        .toBe(true);
    });

    it('reads a skill the class is still short of as a price too', () =>
    {
      // Arrange
      // Act
      const isPrice = ClassAptitudeManager.isPriceStatus('unaffordable');

      // Assert
      expect(isPrice)
        .toBe(true);
    });

    it('reads a skill no longer for sale as no price at all', () =>
    {
      // Arrange
      // Act
      const isPrice = ClassAptitudeManager.isPriceStatus('learned');

      // Assert
      expect(isPrice)
        .toBe(false);
    });
  });

  describe('isFadedTeachable()', () =>
  {
    it('fades a skill the class is still short of', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 749);
      const sourceKey = ClassAptitudeManager.classSourceKey(2);

      // Act
      const isFaded = ClassAptitudeManager.isFadedTeachable(actor, sourceKey, teachableOf(2, 2));

      // Assert
      expect(isFaded)
        .toBe(true);
    });

    it('leaves a skill the class can afford as it is', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 750);
      const sourceKey = ClassAptitudeManager.classSourceKey(2);

      // Act
      const isFaded = ClassAptitudeManager.isFadedTeachable(actor, sourceKey, teachableOf(2, 2));

      // Assert
      expect(isFaded)
        .toBe(false);
    });

    it('never fades a class that teaches as AP is earned, which has nothing to afford', () =>
    {
      // Arrange- nothing banked, so only the switch keeps Stomp from fading.
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
      const actor = globalThis.$gameActors.actor(1);
      const sourceKey = ClassAptitudeManager.classSourceKey(2);

      // Act
      const isFaded = ClassAptitudeManager.isFadedTeachable(actor, sourceKey, teachableOf(2, 2));

      // Assert
      expect(isFaded)
        .toBe(false);
    });
  });

  describe('formatAp()', () =>
  {
    it('pads an amount of AP to six digits', () =>
    {
      // Arrange
      // Act
      const text = ClassAptitudeManager.formatAp(1250);

      // Assert
      expect(text)
        .toBe('001250');
    });
  });

  describe('listRightText()', () =>
  {
    it('lists a class with what it has banked once classes sell their skills', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(2);
      actor.setClassAp(2, 1250);

      // Act
      const text = ClassAptitudeManager.listRightText(actor, 2);

      // Assert
      expect(text)
        .toBe('001250');
    });

    it('gives nothing away about a class still to unlock', () =>
    {
      // Arrange- Brawler has AP banked, but is still "???".
      const actor = globalThis.$gameActors.actor(1);
      actor.setClassAp(2, 1250);

      // Act
      const text = ClassAptitudeManager.listRightText(actor, 2);

      // Assert
      expect(text)
        .toBe('');
    });

    it('gives nothing away about a class still to unlock, even one with everything it sells learned', () =>
    {
      // Arrange- Brawler is still "???", though both of its skills are learned.
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(1, ClassAptitudeManager.classSourceKey(2));
      actor.learnAptitudeSkill(2, ClassAptitudeManager.classSourceKey(2));

      // Act
      const text = ClassAptitudeManager.listRightText(actor, 2);

      // Assert
      expect(text)
        .toBe('');
    });

    it('lists a class with nothing left to sell as MASTERED, in place of a bank it has no use for', () =>
    {
      // Arrange- Scholar unlocked, its one skill learned, with AP still banked from before.
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(3);
      actor.learnAptitudeSkill(3, ClassAptitudeManager.classSourceKey(3));
      actor.setClassAp(3, 40);

      // Act
      const text = ClassAptitudeManager.listRightText(actor, 3);

      // Assert
      expect(text)
        .toBe('MASTERED');
    });

    it('lists a class that teaches nothing as MASTERED, since it never had anything to sell', () =>
    {
      // Arrange- Hermit is unlocked and showing, with nothing learned anywhere.
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(4);

      // Act
      const text = ClassAptitudeManager.listRightText(actor, 4);

      // Assert
      expect(text)
        .toBe('MASTERED');
    });

    it('lists how far along the actor is while classes teach as AP is earned', () =>
    {
      // Arrange- Brawler unlocked, with AP banked that an earned class has no use for.
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(2);
      actor.setClassAp(2, 1250);

      // Act
      const text = ClassAptitudeManager.listRightText(actor, 2);

      // Assert
      expect(text)
        .toBe('0/2');
    });
  });

  describe('isBankedApShown()', () =>
  {
    it('shows the bank of a class with something still to sell', () =>
    {
      // Arrange- Scholar unlocked, with Ponder still to learn.
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(3);

      // Act
      const isShown = ClassAptitudeManager.isBankedApShown(actor, 3);

      // Assert
      expect(isShown)
        .toBe(true);
    });

    it('shows no bank for a class with nothing left to sell, which reads MASTERED in its place', () =>
    {
      // Arrange- Scholar unlocked, and Ponder learned.
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(3);
      actor.learnAptitudeSkill(3, ClassAptitudeManager.classSourceKey(3));

      // Act
      const isShown = ClassAptitudeManager.isBankedApShown(actor, 3);

      // Assert
      expect(isShown)
        .toBe(false);
    });

    it('gives away no bank for a class still to unlock', () =>
    {
      // Arrange- Scholar still has Ponder to sell, but is still "???".
      const actor = globalThis.$gameActors.actor(1);

      // Act
      const isShown = ClassAptitudeManager.isBankedApShown(actor, 3);

      // Assert
      expect(isShown)
        .toBe(false);
    });

    it('shows no banks while classes teach as AP is earned', () =>
    {
      // Arrange- Scholar unlocked, with Ponder still to learn, so only the switch hides its bank.
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(3);

      // Act
      const isShown = ClassAptitudeManager.isBankedApShown(actor, 3);

      // Assert
      expect(isShown)
        .toBe(false);
    });
  });

  describe('masteryText()', () =>
  {
    it('marks a class MASTERED once everything it teaches is learned', () =>
    {
      // Arrange- Scholar teaches only Ponder.
      const actor = globalThis.$gameActors.actor(1);
      actor.learnAptitudeSkill(3, ClassAptitudeManager.classSourceKey(3));

      // Act
      const text = ClassAptitudeManager.masteryText(actor, 3);

      // Assert
      expect(text)
        .toBe('MASTERED');
    });

    it('says nothing while the class is still being learned', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);

      // Act
      const text = ClassAptitudeManager.masteryText(actor, 3);

      // Assert
      expect(text)
        .toBe('');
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