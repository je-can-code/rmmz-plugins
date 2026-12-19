//region plugins/class/ext/apt/managers/class-aptitude-manager.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { installClassAptRealm, loadSkillSlotsNamespace } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * What the class scene asks about a class's learnings, against real actors under J-Aptitude.
 */
describe('ClassAptitudeManager', () =>
{
  let ClassAptitudeManager;
  let skillSlotsNamespace;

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

  beforeAll(async () =>
  {
    await installClassAptRealm();
    skillSlotsNamespace = await loadSkillSlotsNamespace();

    ({ default: ClassAptitudeManager } = await import(
      '../../../../../../src/plugins/class/ext/apt/managers/ClassAptitudeManager.js'));
  });

  beforeEach(() =>
  {
    // every test starts with nothing learned and nothing unlocked.
    const actor = globalThis.$gameActors.actor(1);
    actor.initAptitudeMembers();
    actor.initClassMembers();
  });

  afterEach(() =>
  {
    // every test that installed J-SkillSlots takes it away again.
    delete globalThis.J.SKS;
  });

  it('refuses to be constructed, since everything it knows is static', () =>
  {
    // Arrange
    // Act
    const construct = () => new ClassAptitudeManager();

    // Assert
    expect(construct)
      .toThrow('This is a static class.');
  });

  describe('learnedCount()', () =>
  {
    it('counts only the teachables the actor has learned', () =>
    {
      // Arrange- one of Brawler's two skills learned, beside one that is not.
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);

      // Act
      const count = ClassAptitudeManager.learnedCount(actor, 2);

      // Assert
      expect(count)
        .toBe(1);
    });

    it('counts a skill learned from another class that teaches it too', () =>
    {
      // Arrange- Ponder is learned, which only Scholar teaches, so it counts for Scholar and not Brawler.
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 3);

      // Act
      const scholarCount = ClassAptitudeManager.learnedCount(actor, 3);
      const brawlerCount = ClassAptitudeManager.learnedCount(actor, 2);

      // Assert
      expect(scholarCount)
        .toBe(1);
      expect(brawlerCount)
        .toBe(0);
    });
  });

  describe('isMastered()', () =>
  {
    it('masters a class that teaches nothing from the start, since nothing in it is left to learn', () =>
    {
      // Arrange- Hermit teaches nothing, and the actor has learned nothing anywhere.
      const actor = globalThis.$gameActors.actor(1);

      // Act
      const isMastered = ClassAptitudeManager.isMastered(actor, 4);

      // Assert
      expect(isMastered)
        .toBe(true);
    });

    it('masters a class once every teachable is learned', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);
      learn(actor, 2);

      // Act
      const isMastered = ClassAptitudeManager.isMastered(actor, 2);

      // Assert
      expect(isMastered)
        .toBe(true);
    });

    it('does not master a class with a teachable still unlearned', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);

      // Act
      const isMastered = ClassAptitudeManager.isMastered(actor, 2);

      // Assert
      expect(isMastered)
        .toBe(false);
    });
  });

  describe('progressText()', () =>
  {
    it('shows nothing for a class the actor has yet to unlock, whatever they have learned', () =>
    {
      // Arrange- one of Brawler's two skills learned, which would read 1/2 were Brawler unlocked.
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 2);

      // Act
      const text = ClassAptitudeManager.progressText(actor, 2);

      // Assert
      expect(text)
        .toBe('');
    });

    it('shows MASTERED for a class that teaches nothing, since nothing in it is left to learn', () =>
    {
      // Arrange- Hermit is unlocked, and teaches nothing.
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(4);

      // Act
      const text = ClassAptitudeManager.progressText(actor, 4);

      // Assert
      expect(text)
        .toBe('MASTERED');
    });

    it('shows MASTERED once everything the class teaches is learned', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(2);
      learn(actor, 1);
      learn(actor, 2);

      // Act
      const text = ClassAptitudeManager.progressText(actor, 2);

      // Assert
      expect(text)
        .toBe('MASTERED');
    });

    it('shows learned over total while the class still has something to teach', () =>
    {
      // Arrange
      const actor = globalThis.$gameActors.actor(1);
      actor.unlockClass(2);
      learn(actor, 2);

      // Act
      const text = ClassAptitudeManager.progressText(actor, 2);

      // Assert
      expect(text)
        .toBe('1/2');
    });
  });

  describe('alwaysKnownSkillIds()', () =>
  {
    it('lists nothing without J-SkillSlots, whatever the class carries', () =>
    {
      // Arrange- Brawler carries two <unslottedSkills> tags, which mean nothing without J-SkillSlots.
      // Act
      const skillIds = ClassAptitudeManager.alwaysKnownSkillIds(2);

      // Assert
      expect(skillIds)
        .toEqual([]);
    });

    it('lists each skill the class keeps unslotted once, in database order, and only for that class', () =>
    {
      // Arrange- Brawler's two tags share Wide Swing, and list Ponder first; Scholar keeps Stomp.
      globalThis.J.SKS = skillSlotsNamespace;

      // Act
      const brawler = ClassAptitudeManager.alwaysKnownSkillIds(2);
      const scholar = ClassAptitudeManager.alwaysKnownSkillIds(3);
      const hermit = ClassAptitudeManager.alwaysKnownSkillIds(4);

      // Assert
      expect(brawler)
        .toEqual([ 1, 3 ]);
      expect(scholar)
        .toEqual([ 2 ]);
      expect(hermit)
        .toEqual([]);
    });
  });

  describe('neededClassIds()', () =>
  {
    it('merges every <needsClasses> tag a class carries, and lists nothing for a class without one', () =>
    {
      // Arrange- Pathfinder names Brawler and Scholar across two tags, Warden names Scholar, and Hermit names nothing.
      // Act
      const pathfinder = ClassAptitudeManager.neededClassIds(6);
      const warden = ClassAptitudeManager.neededClassIds(7);
      const hermit = ClassAptitudeManager.neededClassIds(4);

      // Assert
      expect(pathfinder)
        .toEqual([ 2, 3 ]);
      expect(warden)
        .toEqual([ 3 ]);
      expect(hermit)
        .toEqual([]);
    });
  });

  describe('isUnlockedByMastery()', () =>
  {
    it('answers for a class naming classes to master, and against one naming none', () =>
    {
      // Arrange
      // Act
      const pathfinder = ClassAptitudeManager.isUnlockedByMastery(6);
      const hermit = ClassAptitudeManager.isUnlockedByMastery(4);

      // Assert
      expect(pathfinder)
        .toBe(true);
      expect(hermit)
        .toBe(false);
    });
  });

  describe('isReadyToUnlock()', () =>
  {
    it('readies a class once the actor has mastered every class it names', () =>
    {
      // Arrange- Brawler's two skills and Scholar's one, everything Pathfinder waits on.
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);
      learn(actor, 2);
      learn(actor, 3);

      // Act
      const isReady = ClassAptitudeManager.isReadyToUnlock(actor, 6);

      // Assert
      expect(isReady)
        .toBe(true);
    });

    it('holds a class back while one class it names is still short of mastery', () =>
    {
      // Arrange- Brawler mastered, but Scholar's one skill is still to learn.
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);
      learn(actor, 2);

      // Act
      const isReady = ClassAptitudeManager.isReadyToUnlock(actor, 6);

      // Assert
      expect(isReady)
        .toBe(false);
    });

    it('never readies a class that names nothing to master', () =>
    {
      // Arrange- Hermit is open to anyone and still locked, so only its naming nothing can hold it back.
      const actor = globalThis.$gameActors.actor(1);

      // Act
      const isReady = ClassAptitudeManager.isReadyToUnlock(actor, 4);

      // Assert
      expect(isReady)
        .toBe(false);
    });

    it('never readies a class the actor already unlocked', () =>
    {
      // Arrange- everything Pathfinder waits on is mastered, and Pathfinder is already open.
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);
      learn(actor, 2);
      learn(actor, 3);
      actor.unlockClass(6);

      // Act
      const isReady = ClassAptitudeManager.isReadyToUnlock(actor, 6);

      // Assert
      expect(isReady)
        .toBe(false);
    });

    it('never readies a class set aside for another actor, whatever this one has mastered', () =>
    {
      // Arrange- actor 1 masters Scholar, all Warden waits on, but Warden is set aside for actor 2.
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 3);

      // Act
      const isReady = ClassAptitudeManager.isReadyToUnlock(actor, 7);

      // Assert
      expect(isReady)
        .toBe(false);
    });
  });

  describe('classIdsReadyToUnlock()', () =>
  {
    it('lists only the classes this actor\'s mastery has opened', () =>
    {
      // Arrange- Brawler and Scholar mastered: Pathfinder is ready, Warden is actor 2's, and Hermit names nothing.
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);
      learn(actor, 2);
      learn(actor, 3);

      // Act
      const classIds = ClassAptitudeManager.classIdsReadyToUnlock(actor);

      // Assert
      expect(classIds)
        .toEqual([ 6 ]);
    });
  });

  describe('unlockMasteredClasses()', () =>
  {
    let addLog;

    beforeEach(async () =>
    {
      // J-Log being present is what lets an unlock be announced, into a dialog channel that records it.
      const { default: DiaLogBuilder } = await import(
        '../../../../../../src/plugins/log/core/_models/DiaLogBuilder.js');
      globalThis.DiaLogBuilder = DiaLogBuilder;
      addLog = vi.fn();
      globalThis.$mapLogs = { dialog: { addLog } };
      globalThis.J.LOG = {};
    });

    afterEach(() =>
    {
      // the realm runs without J-Log, and is left that way.
      delete globalThis.J.LOG;
      delete globalThis.$mapLogs;
      delete globalThis.DiaLogBuilder;
    });

    it('unlocks each class the actor\'s mastery opened, and announces it wearing the actor\'s face', () =>
    {
      // Arrange- Brawler and Scholar mastered, which opens Pathfinder and nothing else for actor 1, who wears a
      // face the log's own defaults could never stand in for.
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);
      learn(actor, 2);
      learn(actor, 3);
      actor.setFaceImage('Harness Face', 3);

      // Act
      ClassAptitudeManager.unlockMasteredClasses(actor);
      const [ [ log ] ] = addLog.mock.calls;
      actor.setFaceImage('', 0);

      // Assert- Pathfinder is open and Warden is not, and the one announcement names the actor and the class.
      expect(actor.isClassUnlocked(6))
        .toBe(true);
      expect(actor.isClassUnlocked(7))
        .toBe(false);
      expect(addLog)
        .toHaveBeenCalledTimes(1);
      expect(log.lines())
        .toEqual([ '\\C[1]Harness Actor\\C[0] unlocked the \\C[1]Pathfinder\\C[0] class.' ]);
      expect(log.faceName())
        .toBe('Harness Face');
      expect(log.faceIndex())
        .toBe(3);
    });

    it('unlocks and announces nothing while no class has been opened', () =>
    {
      // Arrange- Brawler mastered, but Pathfinder still waits on Scholar.
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);
      learn(actor, 2);

      // Act
      ClassAptitudeManager.unlockMasteredClasses(actor);

      // Assert
      expect(actor.isClassUnlocked(6))
        .toBe(false);
      expect(addLog)
        .not
        .toHaveBeenCalled();
    });

    it('still unlocks without J-Log, with nowhere to announce it', () =>
    {
      // Arrange- everything Pathfinder waits on is mastered, and J-Log is gone.
      delete globalThis.J.LOG;
      const actor = globalThis.$gameActors.actor(1);
      learn(actor, 1);
      learn(actor, 2);
      learn(actor, 3);

      // Act
      ClassAptitudeManager.unlockMasteredClasses(actor);

      // Assert
      expect(actor.isClassUnlocked(6))
        .toBe(true);
      expect(addLog)
        .not
        .toHaveBeenCalled();
    });
  });
});
//endregion plugins/class/ext/apt/managers/class-aptitude-manager.test.js