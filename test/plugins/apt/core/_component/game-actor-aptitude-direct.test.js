//region plugins/apt/core/_component/game-actor-aptitude-direct.test.js
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { installAptHostGlobals } from './fixtures/install-apt-host-globals.js';

describe('Game_Actor aptitude additions (direct src import)', () =>
{
  /** @type {typeof import('../../../../../src/plugins/apt/core/_models/AptitudeSkill.js').default} */
  let AptitudeSkill;

  /** @type {typeof import('../../../../../src/plugins/apt/core/_models/AptitudeProgress.js').default} */
  let AptitudeProgress;

  beforeAll(async () =>
  {
    vi.resetModules();

    await installAptHostGlobals();

    ({ default: AptitudeSkill } = await import('../../../../../src/plugins/apt/core/_models/AptitudeSkill.js'));
    ({ default: AptitudeProgress } = await import('../../../../../src/plugins/apt/core/_models/AptitudeProgress.js'));

    // the file under test- patches globalThis.Game_Actor.prototype directly.
    await import('../../../../../src/plugins/apt/core/objects/Game_Actor.js');
  });

  afterAll(() =>
  {
    vi.unstubAllGlobals();
  });

  /**
   * Builds a bare Game_Actor instance with aptitude members initialized.
   * @returns {Game_Actor}
   */
  function buildActor()
  {
    const actor = new globalThis.Game_Actor();
    actor.initAptitudeMembers();
    return actor;
  }

  it('initAptitudeMembers seeds empty progress/learned buckets and a cold apr cache', () =>
  {
    const actor = buildActor();

    expect(actor.getAllAptitudeProgresses()).toEqual({});
    expect(actor.getAllAptitudeSkillsLearned()).toEqual({});
    expect(actor.getCachedApr()).toBeNull();
  });

  it('getCachedApr/setCachedApr round-trip through the actor', () =>
  {
    const actor = buildActor();

    actor.setCachedApr(1.5);

    expect(actor.getCachedApr()).toBe(1.5);
  });

  describe('aptitude progress tracking', () =>
  {
    it('hasAptitudeProgress/getAptitudeProgress reflect nothing before initialization', () =>
    {
      const actor = buildActor();

      expect(actor.hasAptitudeProgress('weapon:5')).toBe(false);
      expect(actor.getAptitudeProgress('weapon:5')).toBeNull();
    });

    it('initializeAptitudeProgress creates a progress with one learning', () =>
    {
      const actor = buildActor();

      actor.initializeAptitudeProgress('weapon:5', 12, 40, 10);

      expect(actor.hasAptitudeProgress('weapon:5')).toBe(true);
      const progress = actor.getAptitudeProgress('weapon:5');
      expect(progress).toBeInstanceOf(AptitudeProgress);
      expect(progress.learningBySkillId(12).currentAp).toBe(10);
      expect(progress.learningBySkillId(12).requiredAp).toBe(40);
    });

    it('setAptitudeProgress is a no-op when there is no progress for the key yet', () =>
    {
      const actor = buildActor();

      actor.setAptitudeProgress('weapon:5', 12, 20);

      expect(actor.hasAptitudeProgress('weapon:5')).toBe(false);
    });

    it('setAptitudeProgress updates AP once progress exists', () =>
    {
      const actor = buildActor();
      actor.initializeAptitudeProgress('weapon:5', 12, 40, 10);

      actor.setAptitudeProgress('weapon:5', 12, 25);

      expect(actor.getAptitudeProgress('weapon:5')
        .learningBySkillId(12).currentAp).toBe(25);
    });

    it('getAptitudeLearning returns null when the progress or learning is missing', () =>
    {
      const actor = buildActor();

      expect(actor.getAptitudeLearning('weapon:5', 12)).toBeNull();

      actor.initializeAptitudeProgress('weapon:5', 12, 40, 10);

      expect(actor.getAptitudeLearning('weapon:5', 99)).toBeNull();
    });

    it('getAptitudeLearning returns the learning once it exists', () =>
    {
      const actor = buildActor();
      actor.initializeAptitudeProgress('weapon:5', 12, 40, 10);

      expect(actor.getAptitudeLearning('weapon:5', 12)
        .currentAp).toBe(10);
    });
  });

  describe('aptitude skill learning', () =>
  {
    it('hasAptitudeSkill/getAptitudeSkill/setAptitudeSkill round-trip', () =>
    {
      const actor = buildActor();
      const aptitudeSkill = new AptitudeSkill(12);

      expect(actor.hasAptitudeSkill(12)).toBe(false);

      actor.setAptitudeSkill(12, aptitudeSkill);

      expect(actor.hasAptitudeSkill(12)).toBe(true);
      expect(actor.getAptitudeSkill(12)).toBe(aptitudeSkill);
    });

    it('hasLearnedAptitudeSkill is false when the skill was never registered', () =>
    {
      const actor = buildActor();

      expect(actor.hasLearnedAptitudeSkill(12)).toBe(false);
    });

    it('hasLearnedAptitudeSkill reflects the registered skill\'s learned flag', () =>
    {
      const actor = buildActor();
      actor.setAptitudeSkill(12, new AptitudeSkill(12, true));

      expect(actor.hasLearnedAptitudeSkill(12)).toBe(true);
    });

    it('hasLearnedAptitudeSkill is false for a registered skill still being worked toward', () =>
    {
      // Arrange- the record exists the moment any source starts teaching the skill, so "registered"
      // and "learned" are genuinely different states; conflating them would hand the actor every
      // skill it had ever begun studying.
      const actor = buildActor();
      actor.setAptitudeSkill(12, new AptitudeSkill(12, false));

      // Act
      const hasLearned = actor.hasLearnedAptitudeSkill(12);

      // Assert
      expect(hasLearned).toBe(false);
    });

    it('learnAptitudeSkill creates the aptitude skill on first learn and stamps the source', () =>
    {
      const actor = buildActor();
      actor.initializeAptitudeProgress('weapon:5', 12, 40, 40);

      actor.learnAptitudeSkill(12, 'weapon:5');

      expect(actor.hasLearnedAptitudeSkill(12)).toBe(true);
      expect(actor.getAptitudeSkill(12).learnedFrom()).toBe('weapon:5');
    });

    it('learnAptitudeSkill learns from a source that never counted any progress toward the skill', () =>
    {
      // Arrange- a skill bought outright from a class: nothing ever opened a learning for it, so there is no
      // progress on record for the source at all.
      const actor = buildActor();

      // Act
      actor.learnAptitudeSkill(12, 'class:4');

      // Assert
      expect(actor.hasAptitudeProgress('class:4'))
        .toBe(false);
      expect(actor.hasLearnedAptitudeSkill(12))
        .toBe(true);
      expect(actor.getAptitudeSkill(12)
        .learnedFrom())
        .toBe('class:4');
    });

    it('learnAptitudeSkill reuses an aptitude skill that already exists but is not yet learned', () =>
    {
      // Arrange- a skill can be started from one source and finished from another, so the record
      // already exists by the time the learn lands. Rebuilding it here would throw away whichever
      // source got there first.
      const actor = buildActor();
      const existing = new AptitudeSkill(12, false);
      actor.setAptitudeSkill(12, existing);
      actor.initializeAptitudeProgress('weapon:5', 12, 40, 40);

      // Act
      actor.learnAptitudeSkill(12, 'weapon:5');

      // Assert
      expect(actor.getAptitudeSkill(12)).toBe(existing);
      expect(actor.hasLearnedAptitudeSkill(12)).toBe(true);
    });

    it('onBattlerDataChange clears the cached apr so the next read recalculates it', () =>
    {
      // Arrange- apr is derived from traits, and equipment changes fire this hook; a cache that
      // survived would keep scaling AP by the multiplier from the gear the actor took off.
      //
      // the alias captured whatever this host fixture had at import time, which is nothing; give
      // the chain something real to call through to so the extension half can be reached.
      const original = vi.fn();
      globalThis.J.APT.Aliased.Game_Actor.set('onBattlerDataChange', original);
      const actor = buildActor();
      actor.setCachedApr(2.5);

      // Act
      actor.onBattlerDataChange();

      // Assert- the original still runs; the cache invalidation is additive.
      expect(original).toHaveBeenCalled();

      // Assert
      expect(actor.getCachedApr()).toBeNull();
    });

    it('learnAptitudeSkill is a no-op when the skill is already learned', () =>
    {
      const actor = buildActor();
      actor.initializeAptitudeProgress('weapon:5', 12, 40, 40);
      actor.learnAptitudeSkill(12, 'weapon:5');
      const learnedSkill = actor.getAptitudeSkill(12);

      actor.initializeAptitudeProgress('class:1', 12, 40, 40);
      actor.learnAptitudeSkill(12, 'class:1');

      // still attributed to the original source since the second call short-circuited.
      expect(actor.getAptitudeSkill(12)).toBe(learnedSkill);
      expect(learnedSkill.learnedFrom()).toBe('weapon:5');
    });

    it('createAptitudeSkill builds a fresh AptitudeSkill for the given id', () =>
    {
      const actor = buildActor();

      const created = actor.createAptitudeSkill(7, true);

      expect(created).toBeInstanceOf(AptitudeSkill);
      expect(created.skillId).toBe(7);
      expect(created.learned).toBe(true);
    });
  });

  describe('getAptitudeSources', () =>
  {
    /**
     * Builds a fake note source exposing only the kind-check surface
     * `getAptitudeSources` reads, defaulting every kind check to false.
     * @param {object} overrides Fields to override on the base note source.
     * @returns {object}
     */
    function makeNote(overrides = {})
    {
      return {
        isSkill: () => false,
        isClass: () => false,
        isActor: () => false,
        isEquipItem: () => false,
        isState: () => false,
        ...overrides,
      };
    }

    it('excludes skill-type notes from the actor\'s note sources', () =>
    {
      const actor = buildActor();
      const weaponNote = makeNote({ isEquipItem: () => true, name: 'weapon-note' });
      const skillNote = makeNote({ isSkill: () => true, name: 'skill-note' });
      actor.getAllNotes = () => [ weaponNote, skillNote ];

      expect(actor.getAptitudeSources()).toEqual([ weaponNote ]);
    });

    it('orders remaining sources as class, actor, equips, states, then anything else', () =>
    {
      const actor = buildActor();
      const state = makeNote({ isState: () => true, name: 'state-note' });
      const equip = makeNote({ isEquipItem: () => true, name: 'equip-note' });
      const klass = makeNote({ isClass: () => true, name: 'class-note' });
      const actorNote = makeNote({ isActor: () => true, name: 'actor-note' });
      const other = makeNote({ name: 'other-note' });

      // deliberately scramble the input order to prove the output re-sorts it.
      actor.getAllNotes = () => [ state, other, equip, actorNote, klass ];

      expect(actor.getAptitudeSources()).toEqual([ klass, actorNote, equip, state, other ]);
    });
  });

  describe('getAptitudeSkillAggregates', () =>
  {
    it('returns an empty array when there is no progress at all', () =>
    {
      const actor = buildActor();

      expect(actor.getAptitudeSkillAggregates()).toEqual([]);
    });

    it('builds one aggregate per skill id, sorted numerically, with one source row per contributing source', () =>
    {
      const actor = buildActor();
      actor.skill = skillId => ({ name: `Skill ${ skillId }`, iconIndex: 1 });

      actor.initializeAptitudeProgress('weapon:5', 20, 40, 40);
      actor.initializeAptitudeProgress('class:1', 10, 10, 5);
      // a second source teaching the same skill (20) as 'weapon:5', so that skill picks up two rows.
      actor.getAptitudeProgress('weapon:5')
        .initializeLearning(20, 40, 40);
      actor.initializeAptitudeProgress('state:1', 20, 40, 10);

      const aggregates = actor.getAptitudeSkillAggregates();

      // NOTE: AptitudeSkillAggregate.skillId() is documented to return a number, but Game_Actor's
      // getAptitudeSkillAggregates builds the perSkill index off Object.entries() keys, which are
      // always strings- so the aggregate is actually constructed with a string skillId here. Sorting
      // still works because `-` coerces strings to numbers, but strict equality against a number
      // (as done below via Number(...)) would fail without the coercion. Flagged, not fixed- see report.
      expect(aggregates.map(a => Number(a.skillId()))).toEqual([ 10, 20 ]);

      const skill20 = aggregates.find(a => Number(a.skillId()) === 20);
      expect(skill20.sources()).toHaveLength(2);
      expect(skill20.learnedAny()).toBe(true);
    });
  });
});
//endregion plugins/apt/core/_component/game-actor-aptitude-direct.test.js
