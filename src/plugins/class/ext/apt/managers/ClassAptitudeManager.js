//region ClassAptitudeManager
/**
 * Answers what the class scene asks about a class's aptitude learnings: how many an actor has learned, whether
 * they have learned them all and, once classes sell their skills, what each one costs and whether it can be
 * bought.
 *
 * Progress is read per skill rather than per source, the same way J-Aptitude grants it. A skill learned
 * from one class counts for every other class that teaches it too, which is also why a class stops handing
 * out AP for a skill the moment it is learned anywhere.
 */
class ClassAptitudeManager
{
  /**
   * The color a mastered class's progress is drawn in: the same green the aptitude ladder marks a learned
   * skill DONE in.
   * @type {number}
   */
  static MASTERED_COLOR_INDEX = 11;

  /**
   * The color a skill known some other way is drawn in: dimmed, like anything else in the menus that cannot be
   * picked.
   * @type {number}
   */
  static DIMMED_COLOR_INDEX = 7;

  /**
   * The color a price is drawn in: the menus' own normal color. A skill the class cannot yet afford fades as a
   * whole row instead, so its price keeps this color too.
   * @type {number}
   */
  static PRICE_COLOR_INDEX = 0;

  /**
   * The digits every amount of AP is padded to, wherever a class's bank or a skill's price is drawn: the class
   * list, the shop, and the purchase confirmation. One width everywhere is what lets them line up as one sum.
   * @type {number}
   */
  static AP_DIGITS = 6;

  /**
   * The acquisition method every class teaches by once classes sell their skills: bought. The AP a class
   * collects while worn is banked with it, and spent on whichever of its skills the actor chooses.
   * @type {string}
   */
  static BUY_METHOD = 'buy';

  /**
   * The standings an actor can have with a skill a class sells, each read off at the right of its row.
   * - Learned: learned from this class already, however it was paid for.
   * - Known: learned from another source, or known for good some other way, leaving nothing to buy.
   * - Affordable: still for sale, and the class has the AP banked to pay for it.
   * - Unaffordable: still for sale, but the class has yet to bank enough to pay for it.
   * @type {{Learned: string, Known: string, Affordable: string, Unaffordable: string}}
   */
  static PurchaseStatus = {
    Learned: 'learned',
    Known: 'known',
    Affordable: 'affordable',
    Unaffordable: 'unaffordable',
  };

  /**
   * The constructor is not designed to be called.
   * This is a static class.
   */
  constructor()
  {
    throw new Error('This is a static class.');
  }

  /**
   * Counts how many of a class's teachables an actor has learned.
   * @param {Game_Actor} actor The actor whose learnings are counted.
   * @param {number} classId The id of the class whose teachables are counted.
   * @returns {number}
   */
  static learnedCount(actor, classId)
  {
    // everything the class teaches.
    const teachables = $dataClasses[classId].aptitudeTeachings;

    // only the ones this actor has already learned, from this class or any other.
    const learned = teachables.filter(teachable => actor.hasLearnedAptitudeSkill(teachable.skillId));

    return learned.length;
  }

  /**
   * Determines whether an actor has learned everything a class teaches.
   *
   * A class that teaches nothing is mastered from the start: mastery means nothing is left to learn, and a class
   * with nothing to learn already has nothing left. So a class waiting on it through `<needsClasses>` is never
   * held back by it.
   * @param {Game_Actor} actor The actor being asked about.
   * @param {number} classId The id of the class being asked about.
   * @returns {boolean}
   */
  static isMastered(actor, classId)
  {
    // everything the class teaches, however much or little that is.
    const total = $dataClasses[classId].aptitudeTeachings.length;

    // mastered means every last teachable has been learned, which a class teaching none already has.
    return this.learnedCount(actor, classId) === total;
  }

  /**
   * What a class's row in the class list shows at its right edge.
   *
   * Once classes sell their skills, that is the AP the class has banked, padded the way every amount of AP is.
   * The list then reads like a job list, every class's bank in view at once. A mastered class reads MASTERED
   * instead, since it banks nothing more and has nothing left to spend on, and a class that teaches nothing is
   * mastered from the start. Until classes sell their skills it is how far along the actor is with learning the
   * class. Either way a class still to unlock shows nothing at all.
   * @param {Game_Actor} actor The actor whose classes are listed.
   * @param {number} classId The id of the class the row names.
   * @returns {string}
   */
  static listRightText(actor, classId)
  {
    // classes teaching as AP is earned summarize how far along the actor is.
    if (this.isBuyingClassSkills() === false) return this.progressText(actor, classId);

    // a class still banking toward its skills shows what it has banked.
    if (this.isBankedApShown(actor, classId) === true) return this.formatAp(actor.classAp(classId));

    // a class still to unlock gives nothing about itself away, however much of it was learned elsewhere.
    if (ClassManager.isClassRevealed(actor, classId) === false) return String.empty;

    // what is left has nothing left to sell, so it reads MASTERED, a class that teaches nothing included.
    return this.masteryText(actor, classId);
  }

  /**
   * An amount of AP as it is drawn: padded with zeros to the width every amount shares.
   * @param {number} ap The amount of AP.
   * @returns {string}
   */
  static formatAp(ap)
  {
    return ap.padZero(this.AP_DIGITS);
  }

  /**
   * Determines whether a class's row in the class list shows the AP it has banked: once classes sell their skills,
   * for a class that is showing and still has something left to sell. That is the same rule that decides whether
   * the class banks at all, so a bank is in view exactly while it can still grow and still be spent. A class with
   * nothing left to sell reads MASTERED in its place.
   * @param {Game_Actor} actor The actor whose classes are listed.
   * @param {number} classId The id of the class the row names.
   * @returns {boolean}
   */
  static isBankedApShown(actor, classId)
  {
    // until classes sell their skills, there are no banks to show.
    if (this.isBuyingClassSkills() === false) return false;

    // a class still to unlock gives nothing about itself away.
    if (ClassManager.isClassRevealed(actor, classId) === false) return false;

    // a bank shows for as long as there is anything left to spend it on.
    return this.hasSkillsToBuy(actor, classId);
  }

  /**
   * What the class's title in the class scene says beside its name, and what its row in the class list says once
   * classes sell their skills and it has nothing left to sell: MASTERED once the class is mastered, and nothing
   * before then. Mastery is only ever marked here, never counted toward.
   * @param {Game_Actor} actor The actor being shown.
   * @param {number} classId The id of the class being shown.
   * @returns {string}
   */
  static masteryText(actor, classId)
  {
    // a class still being learned says nothing about it.
    if (this.isMastered(actor, classId) === false) return String.empty;

    return 'MASTERED';
  }

  /**
   * The progress drawn at the right edge of a class's row: learned over total while there is still something
   * to learn, MASTERED once there is not, which a class that teaches nothing never had, and nothing at all for a
   * class the actor has yet to unlock.
   * @param {Game_Actor} actor The actor whose progress is shown.
   * @param {number} classId The id of the class whose progress is shown.
   * @returns {string}
   */
  static progressText(actor, classId)
  {
    // a class still to unlock gives nothing about itself away.
    if (ClassManager.isClassRevealed(actor, classId) === false) return String.empty;

    // everything learned reads as the achievement it is, a class teaching nothing included.
    const total = $dataClasses[classId].aptitudeTeachings.length;
    const learned = this.learnedCount(actor, classId);
    if (learned === total) return 'MASTERED';

    // otherwise, how far along the actor is.
    return `${learned}/${total}`;
  }

  /**
   * The skills a class keeps known and active for as long as it is worn: its `<unslottedSkills>`, each skill
   * once, in database order.
   *
   * The tag belongs to J-SkillSlots, which frees the skills it lists from needing a slot for whoever carries
   * it. On a class, that is everything the class hands out for free- in Chef Adventure, the weapon and armor
   * types it can equip. Without J-SkillSlots there is no such thing as an unslotted skill, so nothing is.
   * @param {number} classId The id of the class being read.
   * @returns {number[]}
   */
  static alwaysKnownSkillIds(classId)
  {
    // only J-SkillSlots knows what an unslotted skill is.
    if (!J.SKS) return [];

    // every tag on the class, merged, with each skill listed once.
    const skillIdArrays = RPGManager.getArraysFromNotesByRegex($dataClasses[classId], J.SKS.RegExp.UnslottedSkills);
    const skillIds = new Set(skillIdArrays.flat());

    // in database order, the way every other list of skills reads.
    return [ ...skillIds ].sort((left, right) => left - right);
  }

  //region unlocking
  /**
   * The classes a class waits on before it unlocks on its own: every id its `<needsClasses>` tags name, or none at
   * all for a class without the tag.
   * @param {number} classId The id of the class being read.
   * @returns {number[]}
   */
  static neededClassIds(classId)
  {
    // every tag on the class, merged, since a class carrying several waits on all of them.
    const tagStructure = J.CLASS.EXT.APT.RegExp.NeedsClasses;
    const classIdArrays = RPGManager.getArraysFromNotesByRegex($dataClasses[classId], tagStructure);

    return classIdArrays.flat();
  }

  /**
   * Determines whether a class unlocks by mastery: whether it names any classes to master before it opens.
   * @param {number} classId The id of the class being asked about.
   * @returns {boolean}
   */
  static isUnlockedByMastery(classId)
  {
    return this.neededClassIds(classId).length > 0;
  }

  /**
   * Determines whether a class is ready to unlock for an actor by mastery: it names classes to master, the actor
   * may unlock it and has yet to, and every class it names is one the actor has mastered.
   *
   * The actor whose mastery counts is always the one the class would unlock for, so a class set aside through
   * `<unlockableForActors>` only ever waits on what that actor has learned.
   * @param {Game_Actor} actor The actor the class would unlock for.
   * @param {number} classId The id of the class being asked about.
   * @returns {boolean}
   */
  static isReadyToUnlock(actor, classId)
  {
    // a class naming nothing to master never unlocks this way.
    if (this.isUnlockedByMastery(classId) === false) return false;

    // an unlock that already happened has nothing left to do.
    if (actor.isClassUnlocked(classId) === true) return false;

    // a class set aside for other actors is not this one's to unlock.
    if (ClassManager.canUnlockClass(actor, classId) === false) return false;

    // and it opens only once every class it names has been mastered.
    return this.neededClassIds(classId)
      .every(neededClassId => this.isMastered(actor, neededClassId));
  }

  /**
   * The ids of every class ready to unlock for an actor by mastery, in database order.
   * @param {Game_Actor} actor The actor the classes would unlock for.
   * @returns {number[]}
   */
  static classIdsReadyToUnlock(actor)
  {
    return $dataClasses
      .filter(dataClass => this.isReadyClassRow(actor, dataClass))
      .map(dataClass => dataClass.id);
  }

  /**
   * Determines whether a row of the class table is a class ready to unlock for an actor by mastery.
   * @param {Game_Actor} actor The actor the class would unlock for.
   * @param {RPG_Class|null} dataClass The row being asked about, which is empty at index zero.
   * @returns {boolean}
   */
  static isReadyClassRow(actor, dataClass)
  {
    // the engine leaves index zero of every database table empty.
    if (dataClass === null) return false;

    return this.isReadyToUnlock(actor, dataClass.id);
  }

  /**
   * Unlocks every class an actor's mastery has just opened, and tells the player about each one.
   *
   * Run whenever the actor learns a skill, the one moment mastery can change. Each unlock is recorded exactly the
   * way an event's `unlock-classes` command records one, so it lasts for good.
   * @param {Game_Actor} actor The actor whose classes may have opened.
   */
  static unlockMasteredClasses(actor)
  {
    // every class whose needs the actor has now mastered.
    const classIds = this.classIdsReadyToUnlock(actor);

    // unlock each in database order, announcing it as it opens.
    classIds.forEach(classId =>
    {
      actor.unlockClass(classId);
      this.announceUnlock(actor, classId);
    });
  }

  /**
   * Announces in the dia log that a class unlocked for an actor, wearing the actor's face.
   *
   * A class bought into mastery opens while the class scene is up, so the log is waiting on the map once the
   * player steps back out of the menu.
   * @param {Game_Actor} actor The actor the class unlocked for.
   * @param {number} classId The id of the class that unlocked.
   */
  static announceUnlock(actor, classId)
  {
    // the dia log is optional- when J-Log is absent there is simply nowhere to announce this.
    if (!J.LOG) return;

    // name the actor and the class, in the colors a learned skill is announced in.
    const className = $dataClasses[classId].name;
    const line = `\\C[1]${actor.name()}\\C[0] unlocked the \\C[1]${className}\\C[0] class.`;

    // build the one-line log wearing the actor's face, so the player knows whose class opened.
    const log = new DiaLogBuilder().addLine(line)
      .setFaceName(actor.faceName())
      .setFaceIndex(actor.faceIndex())
      .build();

    // push it into the dialog channel for display.
    $mapLogs.dialog.addLog(log);
  }

  //endregion unlocking

  //region buying
  /**
   * Determines whether classes sell their skills, rather than teaching each one as AP fills it.
   * @returns {boolean}
   */
  static isBuyingClassSkills()
  {
    return J.CLASS.EXT.APT.Metadata.buyClassSkills;
  }

  /**
   * Determines whether an aptitude source's key names a class.
   * @param {string} sourceKey The stable key of an aptitude source.
   * @returns {boolean}
   */
  static isClassSourceKey(sourceKey)
  {
    // the last link in a key's type chain names what kind of source it is.
    const { types } = ApManager.parseKey(sourceKey);

    return types[types.length - 1] === 'class';
  }

  /**
   * Determines whether this plugin claims an aptitude source for buying- which, once classes sell their skills,
   * is every class, and nothing else.
   * @param {string} sourceKey The stable key of an aptitude source.
   * @returns {boolean}
   */
  static isClaimedForBuying(sourceKey)
  {
    // with buying off, every class teaches as AP is earned.
    if (this.isBuyingClassSkills() === false) return false;

    // otherwise every class sells its skills, and every other kind of source still teaches as it always has.
    return this.isClassSourceKey(sourceKey);
  }

  /**
   * Determines whether an aptitude source is a class the actor buys from: a class whose acquisition method, once
   * every extension has had its say, is buying.
   *
   * This is what banking and drawing go by, rather than the claim alone. An extension that claims a class for some
   * method of its own after this one is respected, and a source another extension sells has no class bank to pay
   * into.
   * @param {Game_Actor} actor The actor the source teaches.
   * @param {string} sourceKey The stable key of an aptitude source.
   * @returns {boolean}
   */
  static isBoughtClassSource(actor, sourceKey)
  {
    // only a class has a bank to pay into.
    if (this.isClassSourceKey(sourceKey) === false) return false;

    // and only one bought from, by the answer every extension had its say in.
    return ApManager.acquisitionMethod(actor, sourceKey) === this.BUY_METHOD;
  }

  /**
   * The stable key J-Aptitude knows a class by, as an aptitude source.
   * @param {number} classId The id of the class.
   * @returns {string}
   */
  static classSourceKey(classId)
  {
    return ApManager.deriveKey($dataClasses[classId]);
  }

  /**
   * Determines whether the player can move across into a class's ladder to buy from it. That takes a class
   * whose details are showing at all, and one that teaches something to rest the cursor on.
   * @param {Game_Actor} actor The actor whose classes are shown.
   * @param {number} classId The id of the highlighted class.
   * @returns {boolean}
   */
  static canBrowseSkills(actor, classId)
  {
    // a class still to unlock shows nothing beyond its row, so there is no ladder to move into.
    if (ClassManager.isClassRevealed(actor, classId) === false) return false;

    // a class that teaches nothing has a ladder with no rows on it.
    return $dataClasses[classId].aptitudeTeachings.length > 0;
  }

  /**
   * Determines whether an actor still has a skill to learn: one they have neither learned through any aptitude
   * nor come to know for good some other way.
   * @param {Game_Actor} actor The actor being asked about.
   * @param {number} skillId The id of the skill being asked about.
   * @returns {boolean}
   */
  static isStillToLearn(actor, skillId)
  {
    // learned through an aptitude, from any source at all, it is learned.
    if (actor.hasLearnedAptitudeSkill(skillId) === true) return false;

    // known for good some other way, there is nothing left to learn either.
    return ApManager.isSkillKnownForGood(actor, skillId) === false;
  }

  /**
   * Determines whether a class still has anything to sell an actor. A class with nothing left stops banking AP,
   * the same way an earned source stops collecting once its whole ladder is learned.
   *
   * Always read from everything the class teaches, never from whatever subset an award happened to be handed-
   * typed AP's own routing hands a source only the skills of one kind.
   * @param {Game_Actor} actor The actor whose standing is read.
   * @param {number} classId The id of the class being asked about.
   * @returns {boolean}
   */
  static hasSkillsToBuy(actor, classId)
  {
    return $dataClasses[classId].aptitudeTeachings
      .some(teachable => this.isStillToLearn(actor, teachable.skillId));
  }

  /**
   * Determines whether an actor learned a skill from this very class- bought from it, or earned in it before
   * classes sold their skills.
   * @param {Game_Actor} actor The actor being asked about.
   * @param {number} classId The id of the class being asked about.
   * @param {number} skillId The id of the skill being asked about.
   * @returns {boolean}
   */
  static isLearnedFromClass(actor, classId, skillId)
  {
    // a skill never learned through an aptitude was learned from no class at all.
    if (actor.hasLearnedAptitudeSkill(skillId) === false) return false;

    // otherwise it was learned from whichever source its record credits.
    const learnedFrom = actor.getAptitudeSkill(skillId)
      .learnedFrom();

    return learnedFrom === this.classSourceKey(classId);
  }

  /**
   * An actor's standing with one skill a class sells: learned from it already, known some other way, or still
   * for sale- and if so, whether the class has banked enough to pay for it.
   *
   * A skill the class lends while worn, through `<unslottedSkills>`, is for sale like any other. The lend lasts
   * only as long as the class is worn, so buying the skill is what keeps it once the class is set aside- the very
   * reason a class teaches a skill it already lends. A lend never counts as knowing a skill for good, so it never
   * reads as KNOWN either.
   * @param {Game_Actor} actor The actor whose standing is read.
   * @param {number} classId The id of the class selling the skill.
   * @param {AptitudeTeachable} teachable The skill on the class's ladder.
   * @returns {string} One of {@link ClassAptitudeManager.PurchaseStatus}.
   */
  static purchaseStatus(actor, classId, teachable)
  {
    // destructure the teachable for readability.
    const {
      skillId,
      requiredAp
    } = teachable;

    // learned from this class reads as done, however it was paid for.
    if (this.isLearnedFromClass(actor, classId, skillId) === true) return this.PurchaseStatus.Learned;

    // learned anywhere else, or known for good some other way, leaves nothing here to buy.
    if (this.isStillToLearn(actor, skillId) === false) return this.PurchaseStatus.Known;

    // otherwise it is for sale, at the AP its tag names.
    if (actor.classAp(classId) >= requiredAp) return this.PurchaseStatus.Affordable;

    // and the class has yet to bank enough for it.
    return this.PurchaseStatus.Unaffordable;
  }

  /**
   * What a skill's row reads at its right edge in a class that sells its skills: DONE once it was learned there,
   * KNOWN once it is known some other way, and otherwise its price, under the Cost column.
   * @param {string} status The actor's standing with the skill, one of {@link ClassAptitudeManager.PurchaseStatus}.
   * @param {AptitudeTeachable} teachable The skill on the class's ladder.
   * @returns {string}
   */
  static purchaseStatusText(status, teachable)
  {
    switch (status)
    {
      case this.PurchaseStatus.Learned:
        return 'DONE';
      case this.PurchaseStatus.Known:
        return 'KNOWN';
      default:
        return this.formatAp(teachable.requiredAp);
    }
  }

  /**
   * The color a skill's row reads in at its right edge: green once it was learned there, dimmed once it is known
   * some other way, and otherwise the price's own color.
   * @param {string} status The actor's standing with the skill, one of {@link ClassAptitudeManager.PurchaseStatus}.
   * @returns {number}
   */
  static purchaseStatusColorIndex(status)
  {
    switch (status)
    {
      case this.PurchaseStatus.Learned:
        return this.MASTERED_COLOR_INDEX;
      case this.PurchaseStatus.Known:
        return this.DIMMED_COLOR_INDEX;
      default:
        return this.PRICE_COLOR_INDEX;
    }
  }

  /**
   * Determines whether a standing is read off as a price: a skill still for sale, affordable or not. A price is
   * drawn like every other amount of AP, with its padding's zeros dimmed.
   * @param {string} status The actor's standing with the skill, one of {@link ClassAptitudeManager.PurchaseStatus}.
   * @returns {boolean}
   */
  static isPriceStatus(status)
  {
    return status === this.PurchaseStatus.Affordable || status === this.PurchaseStatus.Unaffordable;
  }

  /**
   * Determines whether a skill's whole row fades: one a class sells but has yet to bank enough to pay for, the way
   * a shop shows what can't be bought yet.
   * @param {Game_Actor} actor The actor whose standing is read.
   * @param {string} sourceKey The stable key of the source whose ladder the row is on.
   * @param {AptitudeTeachable} teachable The skill on the ladder.
   * @returns {boolean}
   */
  static isFadedTeachable(actor, sourceKey, teachable)
  {
    // only a class bought from has anything to afford.
    if (this.isBoughtClassSource(actor, sourceKey) === false) return false;

    // and only a skill it is still short of fades.
    const { id: classId } = ApManager.parseKey(sourceKey);

    return this.purchaseStatus(actor, classId, teachable) === this.PurchaseStatus.Unaffordable;
  }

  /**
   * Determines whether an actor can buy a skill from a class right now. The class has to be bought from, the
   * skill has to still be for sale, and the class has to have banked enough to pay for it.
   * @param {Game_Actor} actor The actor buying.
   * @param {number} classId The id of the class selling the skill.
   * @param {AptitudeTeachable} teachable The skill on the class's ladder.
   * @returns {boolean}
   */
  static canBuyTeachable(actor, classId, teachable)
  {
    // a class only sells its skills while it is bought from.
    const sourceKey = this.classSourceKey(classId);
    if (this.isBoughtClassSource(actor, sourceKey) === false) return false;

    // and only a skill still for sale, at a price the class has banked.
    return this.purchaseStatus(actor, classId, teachable) === this.PurchaseStatus.Affordable;
  }

  /**
   * What the purchase confirmation lays out for a skill: the class and the skill, the AP the class has banked,
   * the skill's price, and what the bank is left with once it is paid.
   * @param {Game_Actor} actor The actor buying.
   * @param {number} classId The id of the class selling the skill.
   * @param {AptitudeTeachable} teachable The skill on the class's ladder.
   * @returns {{className: string, skill: RPG_Skill, balance: number, price: number, remaining: number}}
   */
  static purchaseSummary(actor, classId, teachable)
  {
    // the class's bank as it stands, and the price the skill's tag names.
    const balance = actor.classAp(classId);
    const price = teachable.requiredAp;

    return {
      className: $dataClasses[classId].name,
      skill: actor.skill(teachable.skillId),
      balance,
      price,
      remaining: balance - price,
    };
  }

  /**
   * Buys a skill from a class: the class's bank pays its price, and the actor learns it for good.
   *
   * A purchase the actor cannot make right now simply does not happen, so a bank can never be spent below
   * zero. Once paid for, the skill is learned through the very same call an earned skill is, so the class
   * counts toward mastery and anything watching for learned skills hears about it.
   * @param {Game_Actor} actor The actor buying.
   * @param {number} classId The id of the class selling the skill.
   * @param {AptitudeTeachable} teachable The skill on the class's ladder.
   */
  static buyTeachable(actor, classId, teachable)
  {
    // a purchase that cannot be made right now never happens.
    if (this.canBuyTeachable(actor, classId, teachable) === false) return;

    // the class's bank pays the price its tag names.
    const balance = actor.classAp(classId) - teachable.requiredAp;
    actor.setClassAp(classId, balance);

    // and the skill is learned for good, credited to the class that sold it.
    const sourceKey = this.classSourceKey(classId);
    ApManager.learnFromSource(actor, sourceKey, teachable.skillId);
  }

  /**
   * Banks AP a class collected while worn, toward buying its skills.
   *
   * A class with nothing left to sell banks nothing more, the way an earned source stops collecting once its
   * ladder is learned. AP taken away, through a plugin command removing AP, can empty a bank but never leave it
   * owing.
   * @param {Game_Actor} actor The actor wearing the class.
   * @param {string} sourceKey The stable key of the class, as an aptitude source.
   * @param {number} amount The AP collected, or taken away when negative.
   */
  static bankAp(actor, sourceKey, amount)
  {
    // the class the AP was collected in.
    const { id: classId } = ApManager.parseKey(sourceKey);

    // a class with nothing left to sell stops banking.
    if (this.hasSkillsToBuy(actor, classId) === false) return;

    // bank it, never letting AP taken away leave the class owing.
    const balance = Math.max(0, actor.classAp(classId) + amount);
    actor.setClassAp(classId, balance);
  }

  //endregion buying
}

export default ClassAptitudeManager;
//endregion ClassAptitudeManager