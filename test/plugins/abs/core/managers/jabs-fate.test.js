//region plugins/abs/core/managers/jabs-fate.test.js
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  installAbsHostGlobals,
  setPluginContextToJAbs,
  setPluginContextToJBase,
} from '../../_component/fixtures/install-abs-host-globals.js';
import { buildFateBattlerStub } from '../../../_base/core/_component/fixtures/install-jabs-fate.js';

const NEGATIVE_STATE_ID = 30;
const CC_STATE_ID = 32;
const NEGATIVE_CC_STATE_ID = 34;

/**
 * Builds a note-source row carrying the given tag string, backed by the real RPG_Skill prototype so its tags parse.
 * @param {string} note The note text.
 * @returns {object}
 */
function buildNoteRow(note)
{
  const row = Object.create(globalThis.RPG_Skill.prototype);
  row.id = 1;
  row.note = note;
  row.meta = {};
  row._original = function() { return this; };
  return row;
}

/**
 * Registers a real RPG_State row whose note carries the given tags.
 * @param {number} stateId The id to register the row under.
 * @param {string} note The note text.
 * @returns {object}
 */
function registerStateRow(stateId, note)
{
  const row = Object.create(globalThis.RPG_State.prototype);
  row.id = stateId;
  row.note = note;
  row.meta = {};
  row.name = `State ${stateId}`;
  row.iconIndex = 0;
  row._original = function() { return this; };

  globalThis.$dataStates[stateId] = row;

  return row;
}

/**
 * Builds a real Game_Battler-backed battler, so its type resistances read real `<stateTypeResist>` tags. Vanilla's
 * State Rate and LUK are not loaded in this realm, so those two are given outright.
 * @param {object} [options]
 * @param {number} [options.luk] The battler's LUK.
 * @param {number} [options.stateRate] What State Rate traits answer for any state.
 * @param {string[]} [options.notes] The notes of every source the battler carries.
 * @returns {object}
 */
function buildRealBattler({ luk = 0, stateRate = 1, notes = [] } = {})
{
  const battler = Object.create(globalThis.Game_Battler.prototype);
  battler.initMembers();
  battler.luk = luk;
  battler.stateRate = () => stateRate;
  battler.getAllNotes = () => notes.map(note => buildNoteRow(note));
  return battler;
}

/**
 * A recipient resisting every state by half through State Rate and by a quarter through its type, trailing a roller
 * of 110 LUK by 60, and reading every state as harm so that luck gap weighs in: a 40% chance becomes
 * 40 x 0.5 x 0.75 x 1.06 = 15.9, which rounds to 16.
 * @param {object} [overrides] Members to replace on the stand-in.
 * @returns {object}
 */
function buildResistantRecipient(overrides = {})
{
  return buildFateBattlerStub({
    luk: 50,
    stateRate: () => 0.5,
    stateTypeResistRate: () => 0.75,
    state: () => ({ isNegativeType: () => true, isImmuneToFate: () => false }),
    ...overrides,
  });
}

/**
 * A positive roller that is nothing but the four members the count reads: no LUK, and no lucky or cursed rolls, so
 * anything that reads either from it instead of from the roller shows up in the result.
 * @returns {object}
 */
function buildSubstitutePositiveRoller()
{
  return {
    isVeryLucky: () => true,
    isVeryCursed: () => false,
    isAccumulating: () => false,
    getEncoreRepeats: () => 0,
  };
}

/**
 * Stubs Math.randomInt so the dice land on the given faces, in order. Each face is what the roll reads, from 1 to 100.
 * @param {number[]} faces The faces to land on.
 * @returns {object} The spy, for the test to restore.
 */
function stubDice(faces)
{
  const spy = vi.spyOn(Math, 'randomInt');
  faces.forEach(face => spy.mockReturnValueOnce(face - 1));
  return spy;
}

describe('JABS_Fate (direct src import)', () =>
{
  /** @type {typeof import('../../../../../src/plugins/abs/core/managers/JABS_Fate.js').default} */
  let JABS_Fate;

  beforeAll(async () =>
  {
    vi.resetModules();

    installAbsHostGlobals();

    setPluginContextToJBase();
    await import('../../../../../src/plugins/_base/core/_metadata/initialization.js');

    ({ default: globalThis.RPGManager } = await import('../../../../../src/plugins/_base/core/managers/RPGManager.js'));
    ({ default: globalThis.RPG_Skill } = await import('../../../../../src/plugins/_base/core/database/implementations/RPG_Skill.js'));
    ({ default: globalThis.RPG_State } = await import('../../../../../src/plugins/_base/core/database/implementations/RPG_State.js'));

    // J-Base's Game_Battler.js lays down the state() accessor a real battler reads its states through.
    await import('../../../../../src/plugins/_base/core/objects/Game_Battler.js');

    setPluginContextToJAbs();
    await import('../../../../../src/plugins/abs/core/_metadata/initialization.js');

    // J-ABS's Game_Battler.js lays down stateTypeResistRate and the lucky and cursed roll totals.
    await import('../../../../../src/plugins/abs/core/objects/Game_Battler.js');

    // J-ABS's RPG_State.js lays down the isNegativeType classifier the roll reads for harm or help.
    await import('../../../../../src/plugins/abs/core/database/RPG_State.js');

    ({ default: JABS_Fate } = await import('../../../../../src/plugins/abs/core/managers/JABS_Fate.js'));
  });

  beforeEach(() =>
  {
    globalThis.RPGManager.clearCache();
    globalThis.$dataStates = [ null ];

    registerStateRow(NEGATIVE_STATE_ID, '<type:negative>');
    registerStateRow(CC_STATE_ID, '<type:cc>');
    registerStateRow(NEGATIVE_CC_STATE_ID, '<type:negative>\n<type:cc>');
  });

  describe('lukEffectRate', () =>
  {
    it('adds a tenth of a percent for every point of LUK the roller holds over the recipient', () =>
    {
      // Arrange
      const roller = buildFateBattlerStub({ luk: 110 });
      const recipient = buildFateBattlerStub({ luk: 50 });

      // Act
      const rate = JABS_Fate.lukEffectRate(roller, recipient);

      // Assert
      expect(rate).toBe(1.06);
    });

    it('never falls below nothing, however far the roller trails', () =>
    {
      // Arrange- 2000 points behind would be 1 - 2 = -1 without the floor.
      const roller = buildFateBattlerStub({ luk: 0 });
      const recipient = buildFateBattlerStub({ luk: 2000 });

      // Act
      const rate = JABS_Fate.lukEffectRate(roller, recipient);

      // Assert
      expect(rate).toBe(0);
    });
  });

  describe('ownRolls', () =>
  {
    /**
     * A roller whose battler-wide rolls and skill-scoped rolls all differ, so the pair read is never ambiguous.
     * @returns {object}
     */
    function buildRoller()
    {
      return buildFateBattlerStub({
        getPositiveRolls: () => 2,
        getNegativeRolls: () => 1,
        getPositiveRollsForSkill: () => 5,
        getNegativeRollsForSkill: () => 4,
      });
    }

    it('reads the skill\'s own lucky and cursed rolls on top of the battler-wide totals when there is a skill', () =>
    {
      // Arrange
      const roller = buildRoller();

      // Act
      const rolls = JABS_Fate.ownRolls(roller, buildNoteRow(''));

      // Assert- the baseline chance plus 5 lucky rolls, then 4 cursed ones.
      expect(rolls).toEqual([ 6, 4 ]);
    });

    it('reads the battler-wide totals alone when there is no skill', () =>
    {
      // Arrange
      const roller = buildRoller();

      // Act
      const rolls = JABS_Fate.ownRolls(roller, null);

      // Assert- the baseline chance plus 2 lucky rolls, then 1 cursed one.
      expect(rolls).toEqual([ 3, 1 ]);
    });
  });

  describe('rollsAgainst', () =>
  {
    /**
     * A roller bringing 5 lucky and 4 cursed rolls with its skill, and 1 battler-wide curse of its own.
     * @returns {object}
     */
    function buildRoller()
    {
      return buildFateBattlerStub({
        getNegativeRolls: () => 1,
        getPositiveRollsForSkill: () => 5,
        getNegativeRollsForSkill: () => 4,
      });
    }

    it('brings a battler\'s fate once when it aims at itself', () =>
    {
      // Arrange- aimed as harm, so counting its own curse again as the recipient's would add a chance.
      const roller = buildRoller();

      // Act
      const rolls = JABS_Fate.rollsAgainst(roller, roller, buildNoteRow(''), true);

      // Assert
      expect(rolls).toEqual([ 6, 4 ]);
    });

    it('gives harm aimed at a cursed recipient one more chance to land per curse it carries', () =>
    {
      // Arrange
      const roller = buildRoller();
      const recipient = buildFateBattlerStub({ getNegativeRolls: () => 3 });

      // Act
      const rolls = JABS_Fate.rollsAgainst(roller, recipient, buildNoteRow(''), true);

      // Assert- the recipient's 3 curses join the roller's 6 chances; the roller's own 4 curses stay hurdles.
      expect(rolls).toEqual([ 9, 4 ]);
    });

    it('makes help aimed at a cursed recipient clear every curse it carries', () =>
    {
      // Arrange
      const roller = buildRoller();
      const recipient = buildFateBattlerStub({ getNegativeRolls: () => 3 });

      // Act
      const rolls = JABS_Fate.rollsAgainst(roller, recipient, buildNoteRow(''), false);

      // Assert- the recipient's 3 curses join the roller's own 4 as hurdles.
      expect(rolls).toEqual([ 6, 7 ]);
    });

    it('treats a different battler with the very same rolls as a recipient, not as the roller itself', () =>
    {
      // Arrange- a lookalike of the roller, so only identity tells the two apart.
      const roller = buildRoller();
      const lookalike = buildRoller();

      // Act
      const rolls = JABS_Fate.rollsAgainst(roller, lookalike, buildNoteRow(''), true);

      // Assert- the lookalike's one battler-wide curse counts, which it would not for the roller aiming at itself.
      expect(rolls).toEqual([ 7, 4 ]);
    });
  });

  describe('actionRollsAgainst', () =>
  {
    /**
     * Builds an action whose subject reads luck from one skill alone, so the item it hands over shows in the rolls.
     * @param {boolean} isForOpponent Whether the action is aimed at the subject's opponents.
     * @returns {{action: object, target: object}}
     */
    function buildContext(isForOpponent)
    {
      const skill = buildNoteRow('');
      const subject = buildFateBattlerStub({
        getPositiveRollsForSkill: usedSkill => (usedSkill === skill ? 5 : 0),
        getNegativeRollsForSkill: usedSkill => (usedSkill === skill ? 4 : 0),
      });
      const action = {
        subject: () => subject,
        item: () => skill,
        isForOpponent: () => isForOpponent,
      };
      const target = buildFateBattlerStub({ getNegativeRolls: () => 3 });
      return { action, target };
    }

    it('aims an action at the subject\'s opponents as harm, with the item it is using', () =>
    {
      // Arrange
      const { action, target } = buildContext(true);

      // Act
      const rolls = JABS_Fate.actionRollsAgainst(action, target);

      // Assert
      expect(rolls).toEqual([ 9, 4 ]);
    });

    it('aims an action at anyone else as help, with the item it is using', () =>
    {
      // Arrange
      const { action, target } = buildContext(false);

      // Act
      const rolls = JABS_Fate.actionRollsAgainst(action, target);

      // Assert
      expect(rolls).toEqual([ 6, 7 ]);
    });
  });

  describe('stateLuckRate', () =>
  {
    it('weighs the luck between the two battlers on a state carrying the negative classifier', () =>
    {
      // Arrange
      const roller = buildRealBattler({ luk: 110 });
      const recipient = buildRealBattler({ luk: 50 });

      // Act
      const rate = JABS_Fate.stateLuckRate(roller, recipient, NEGATIVE_STATE_ID);

      // Assert- the roller's 60 points of LUK over the recipient.
      expect(rate).toBeCloseTo(1.06, 10);
    });

    it('weighs no luck at all on a state without the negative classifier, however wide the gap', () =>
    {
      // Arrange- typed, but not negative, with a gap that would take a harmful state's chance to nothing.
      const roller = buildRealBattler({ luk: 0 });
      const recipient = buildRealBattler({ luk: 5000 });

      // Act
      const rate = JABS_Fate.stateLuckRate(roller, recipient, CC_STATE_ID);

      // Assert
      expect(rate).toBe(1);
    });
  });

  describe('stateApplicationD100', () =>
  {
    it('rolls 40% against half State Rate, a quarter type resistance and a LUK gap to an exact whole percent', () =>
    {
      // Arrange- a real <stateTypeResist> tag, beside a sibling for another type that must not weigh in.
      const roller = buildRealBattler({ luk: 110 });
      const recipient = buildRealBattler({
        luk: 50,
        stateRate: 0.5,
        notes: [ '<stateTypeResist:[cc, 25]>', '<stateTypeResist:[poison, 50]>' ],
      });

      // Act
      const d100 = JABS_Fate.stateApplicationD100(roller, recipient, NEGATIVE_CC_STATE_ID, 40);

      // Assert- 40 x 0.5 x 0.75 x 1.06 = 15.9; the poison resistance would make it 5, a lost luck gap 15.
      expect(d100).toBe(16);
    });

    it('rolls a blessing against the same resistances with no luck gap', () =>
    {
      // Arrange- the same battlers and resistances, aimed with a state that is not harm.
      const roller = buildRealBattler({ luk: 110 });
      const recipient = buildRealBattler({
        luk: 50,
        stateRate: 0.5,
        notes: [ '<stateTypeResist:[cc, 25]>' ],
      });

      // Act
      const d100 = JABS_Fate.stateApplicationD100(roller, recipient, CC_STATE_ID, 40);

      // Assert- 40 x 0.5 x 0.75 = 15, with no luck to weigh in.
      expect(d100).toBe(15);
    });
  });

  describe('resolveStateProcCountWithRolls', () =>
  {
    it('counts the landings by the roller when no other positive roller is handed over', () =>
    {
      // Arrange
      const procSpy = vi.spyOn(globalThis.RPGManager, 'resolveProcCount')
        .mockReturnValue(2);
      const roller = buildFateBattlerStub({ luk: 110 });
      const recipient = buildResistantRecipient();

      // Act
      const procCount = JABS_Fate.resolveStateProcCountWithRolls(roller, recipient, CC_STATE_ID, 40, [ 6, 4 ]);

      // Assert
      expect(procCount).toBe(2);
      expect(procSpy).toHaveBeenCalledWith(roller, 16, 6, 4);
      procSpy.mockRestore();
    });

    it('counts the landings by a substituted positive roller, while the roller still brings its luck', () =>
    {
      // Arrange
      const procSpy = vi.spyOn(globalThis.RPGManager, 'resolveProcCount')
        .mockReturnValue(1);
      const roller = buildFateBattlerStub({ luk: 110 });
      const recipient = buildResistantRecipient();
      const positiveRoller = buildSubstitutePositiveRoller();

      // Act
      JABS_Fate.resolveStateProcCountWithRolls(roller, recipient, CC_STATE_ID, 40, [ 6, 4 ], positiveRoller);

      // Assert- 16 is the roller's luck gap at work; reading the substitute's missing LUK would have made it NaN.
      expect(procSpy).toHaveBeenCalledWith(positiveRoller, 16, 6, 4);
      procSpy.mockRestore();
    });
  });

  describe('resolveStateProcCount (no action to aim it)', () =>
  {
    /**
     * A roller bringing 2 battler-wide lucky rolls and 1 curse, and 5 lucky and 4 cursed rolls with a skill.
     * @returns {object}
     */
    function buildRoller()
    {
      return buildFateBattlerStub({
        luk: 110,
        getPositiveRolls: () => 2,
        getNegativeRolls: () => 1,
        getPositiveRollsForSkill: () => 5,
        getNegativeRollsForSkill: () => 4,
      });
    }

    /**
     * A resistant recipient carrying 3 curses, which reads the registered state rows as its own states.
     * @returns {object}
     */
    function buildCursedRecipient()
    {
      return buildResistantRecipient({
        getNegativeRolls: () => 3,
        state: stateId => globalThis.$dataStates[stateId],
      });
    }

    it('aims a state carrying the negative classifier as harm', () =>
    {
      // Arrange
      const procSpy = vi.spyOn(globalThis.RPGManager, 'resolveProcCount')
        .mockReturnValue(1);
      const roller = buildRoller();

      // Act
      JABS_Fate.resolveStateProcCount(roller, buildCursedRecipient(), NEGATIVE_STATE_ID, 40);

      // Assert- the recipient's 3 curses are chances for the roll: 3 + 3, then the roller's 1.
      expect(procSpy).toHaveBeenCalledWith(roller, 16, 6, 1);
      procSpy.mockRestore();
    });

    it('aims a state carrying any other classifier as help', () =>
    {
      // Arrange- typed, but not negative.
      const procSpy = vi.spyOn(globalThis.RPGManager, 'resolveProcCount')
        .mockReturnValue(1);
      const roller = buildRoller();

      // Act
      JABS_Fate.resolveStateProcCount(roller, buildCursedRecipient(), CC_STATE_ID, 40);

      // Assert- a blessing meets no luck, so 15; the recipient's 3 curses are hurdles: 3, then 1 + 3.
      expect(procSpy).toHaveBeenCalledWith(roller, 15, 3, 4);
      procSpy.mockRestore();
    });

    it('reads the skill\'s own lucky and cursed rolls when a skill is handed over', () =>
    {
      // Arrange
      const procSpy = vi.spyOn(globalThis.RPGManager, 'resolveProcCount')
        .mockReturnValue(1);
      const roller = buildRoller();

      // Act
      JABS_Fate.resolveStateProcCount(roller, buildCursedRecipient(), CC_STATE_ID, 40, buildNoteRow(''));

      // Assert- a blessing meets no luck, so 15; 1 + 5 chances, then the skill's 4 curses and the recipient's 3.
      expect(procSpy).toHaveBeenCalledWith(roller, 15, 6, 7);
      procSpy.mockRestore();
    });

    it('brings a battler\'s fate once when it gives itself a state, against its own resistances and no luck edge', () =>
    {
      // Arrange- aimed as harm, so its own curse counted again as the recipient's would add a chance.
      const procSpy = vi.spyOn(globalThis.RPGManager, 'resolveProcCount')
        .mockReturnValue(1);
      const holder = buildCursedRecipient();
      holder.luk = 999;

      // Act
      JABS_Fate.resolveStateProcCount(holder, holder, NEGATIVE_STATE_ID, 40);

      // Assert- 40 x 0.5 x 0.75 = 15 with no luck edge over itself, and its fate once: 1 chance, then 3 curses.
      expect(procSpy).toHaveBeenCalledWith(holder, 15, 1, 3);
      procSpy.mockRestore();
    });

    it('lands a state for a very lucky roller even when the recipient resists its chance to nothing', () =>
    {
      // Arrange- the real count, with no dice stubbed: only the fate override can land it.
      const roller = buildFateBattlerStub({ isVeryLucky: () => true });
      const recipient = buildFateBattlerStub({ stateRate: () => 0 });

      // Act
      const procCount = JABS_Fate.resolveStateProcCount(roller, recipient, CC_STATE_ID, 40);

      // Assert
      expect(procCount).toBe(1);
    });
  });

  describe('resolveActionStateProcCount (an action aims it)', () =>
  {
    /**
     * Builds an action whose fate answers only for one target, so a roll aimed at the wrong battler shows as zeros.
     * @param {object} subject The action's subject.
     * @param {object} target The only battler the action's fate answers for.
     * @returns {object}
     */
    function buildAction(subject, target)
    {
      return {
        subject: () => subject,
        fateRollsAgainst: aimedAt => (aimedAt === target ? [ 5, 2 ] : [ 0, 0 ]),
      };
    }

    it('rolls with the action\'s fate against its target, its subject rolling and counting the landings', () =>
    {
      // Arrange
      const procSpy = vi.spyOn(globalThis.RPGManager, 'resolveProcCount')
        .mockReturnValue(3);
      const subject = buildFateBattlerStub({ luk: 110 });
      const target = buildResistantRecipient();

      // Act
      const procCount = JABS_Fate.resolveActionStateProcCount(buildAction(subject, target), target, CC_STATE_ID, 40);

      // Assert
      expect(procCount).toBe(3);
      expect(procSpy).toHaveBeenCalledWith(subject, 16, 5, 2);
      procSpy.mockRestore();
    });

    it('counts the landings by a substituted positive roller, while the subject still brings its luck', () =>
    {
      // Arrange
      const procSpy = vi.spyOn(globalThis.RPGManager, 'resolveProcCount')
        .mockReturnValue(1);
      const subject = buildFateBattlerStub({ luk: 110 });
      const target = buildResistantRecipient();
      const positiveRoller = buildSubstitutePositiveRoller();

      // Act
      JABS_Fate.resolveActionStateProcCount(buildAction(subject, target), target, CC_STATE_ID, 40, positiveRoller);

      // Assert
      expect(procSpy).toHaveBeenCalledWith(positiveRoller, 16, 5, 2);
      procSpy.mockRestore();
    });
  });

  describe('states immune to fate', () =>
  {
    /**
     * A roller carrying every kind of fate there is: lucky and cursed rolls, Accumulate Mode, two Encore repeats, and
     * a <veryCursed> that would sink any roll it made.
     * @returns {object}
     */
    function buildFatefulRoller()
    {
      return buildFateBattlerStub({
        luk: 110,
        getPositiveRolls: () => 3,
        getNegativeRolls: () => 2,
        isAccumulating: () => true,
        getEncoreRepeats: () => 2,
        isVeryCursed: () => true,
      });
    }

    /**
     * A resistant, cursed recipient that reads the given state as harm immune to fate.
     * @param {boolean} immune Whether it reads the state as immune to fate.
     * @returns {object}
     */
    function buildRecipient(immune)
    {
      return buildResistantRecipient({
        getNegativeRolls: () => 4,
        state: () => ({ isNegativeType: () => true, isImmuneToFate: () => immune }),
      });
    }

    it('reads whether a state is immune to fate the way its recipient sees it', () =>
    {
      // Arrange- the recipient answers for state 9 only.
      const recipient = buildFateBattlerStub({
        state: stateId => ({ isNegativeType: () => false, isImmuneToFate: () => stateId === 9 }),
      });

      // Act
      const immune = JABS_Fate.isImmuneToFateState(recipient, 9);
      const sibling = JABS_Fate.isImmuneToFateState(recipient, 10);

      // Assert
      expect(immune).toBe(true);
      expect(sibling).toBe(false);
    });

    it('lands a state immune to fate once on one plain roll against its resisted chance, whatever fate either side brings', () =>
    {
      // Arrange- the die lands on 16, the chance the resistances and luck leave; Accumulate, Encore, the curses and
      // the roller's <veryCursed> would all have changed the answer.
      const chanceSpy = vi.spyOn(globalThis.RPGManager, 'chanceIn100');
      const diceSpy = stubDice([ 16 ]);

      // Act
      const procCount = JABS_Fate.resolveStateProcCount(buildFatefulRoller(), buildRecipient(true), CC_STATE_ID, 40);

      // Assert- one roll at 16, with no extra chances or hurdles, and one landing.
      expect(chanceSpy).toHaveBeenCalledWith(16);
      expect(procCount).toBe(1);
      chanceSpy.mockRestore();
      diceSpy.mockRestore();
    });

    it('lands nothing when the one plain roll misses', () =>
    {
      // Arrange- the die lands one past the 16 the resistances and luck leave.
      const diceSpy = stubDice([ 17 ]);

      // Act
      const procCount = JABS_Fate.resolveStateProcCount(buildFatefulRoller(), buildRecipient(true), CC_STATE_ID, 40);

      // Assert
      expect(procCount).toBe(0);
      diceSpy.mockRestore();
    });

    it('sets a positive roller handed over aside for a state immune to fate', () =>
    {
      // Arrange- a stand-in that always lands, against a state immune to fate the die misses.
      const diceSpy = stubDice([ 17 ]);
      const roller = buildFatefulRoller();
      const standIn = buildSubstitutePositiveRoller();

      // Act
      const procCount = JABS_Fate.resolveStateProcCountWithRolls(
        roller, buildRecipient(true), CC_STATE_ID, 40, [ 9, 0 ], standIn);

      // Assert- the stand-in's <veryLucky> never spoke.
      expect(procCount).toBe(0);
      diceSpy.mockRestore();
    });

    it('lets fate weigh on the same state when it is not immune to fate', () =>
    {
      // Arrange- the very same roll, but the recipient reads the state as fateful.
      const procSpy = vi.spyOn(globalThis.RPGManager, 'resolveProcCount')
        .mockReturnValue(0);
      const roller = buildFatefulRoller();

      // Act
      JABS_Fate.resolveStateProcCount(roller, buildRecipient(false), CC_STATE_ID, 40);

      // Assert- the roller's 1 + 3 chances and the recipient's 4 curses as harm, then the roller's 2 curses.
      expect(procSpy).toHaveBeenCalledWith(roller, 16, 8, 2);
      procSpy.mockRestore();
    });
  });

  describe('Accumulate Mode and Encore through the shared roll', () =>
  {
    it('counts every positive roll that lands under Accumulate Mode, then repeats each landing under Encore', () =>
    {
      // Arrange- three chances at 16%: the dice land 10, 40 and 5, so two of them land.
      const diceSpy = stubDice([ 10, 40, 5 ]);
      const roller = buildFateBattlerStub({
        luk: 110,
        getPositiveRolls: () => 2,
        isAccumulating: () => true,
        getEncoreRepeats: () => 1,
      });

      // Act
      const procCount = JABS_Fate.resolveStateProcCount(roller, buildResistantRecipient(), CC_STATE_ID, 40);

      // Assert- 2 landings, each repeated once.
      expect(procCount).toBe(4);
      diceSpy.mockRestore();
    });

    it('stops at the first landing without Accumulate Mode, then repeats it under Encore', () =>
    {
      // Arrange- three chances at 16%: the dice land 40 and then 10, and the roll stops there.
      const diceSpy = stubDice([ 40, 10, 5 ]);
      const roller = buildFateBattlerStub({
        luk: 110,
        getPositiveRolls: () => 2,
        getEncoreRepeats: () => 2,
      });

      // Act
      const procCount = JABS_Fate.resolveStateProcCount(roller, buildResistantRecipient(), CC_STATE_ID, 40);

      // Assert- 1 landing, repeated twice.
      expect(procCount).toBe(3);
      diceSpy.mockRestore();
    });
  });

  describe('ground rolls', () =>
  {
    /**
     * A battler standing on the ground with 2 battler-wide lucky rolls and 3 curses, and skill-scoped totals that differ
     * from both, so a ground roll that read the skill-scoped pair shows in what reaches the dice.
     * @param {object} [overrides] Members to replace on the stand-in.
     * @returns {object}
     */
    function buildWalker(overrides = {})
    {
      return buildFateBattlerStub({
        getPositiveRolls: () => 2,
        getNegativeRolls: () => 3,
        getPositiveRollsForSkill: () => 7,
        getNegativeRollsForSkill: () => 9,
        ...overrides,
      });
    }

    /**
     * A battler standing on a region who resists every state by half through State Rate and by a quarter through its
     * type, so a 40% chance becomes 40 x 0.5 x 0.75 = 15 with no luck held over itself. It carries 2 lucky rolls and 3
     * curses, and reads every state the way it is told to.
     * @param {boolean} isNegativeType Whether it reads the state as harm.
     * @param {boolean} isImmuneToFate Whether it reads the state as immune to fate.
     * @param {object} [overrides] Members to replace on the stand-in.
     * @returns {object}
     */
    function buildResistantWalker(isNegativeType, isImmuneToFate, overrides = {})
    {
      return buildResistantRecipient({
        getPositiveRolls: () => 2,
        getNegativeRolls: () => 3,
        state: () => ({ isNegativeType: () => isNegativeType, isImmuneToFate: () => isImmuneToFate }),
        ...overrides,
      });
    }

    describe('groundHarmRolls', () =>
    {
      it('turns every curse into a chance for the harm to land and every lucky roll into a roll it has to pass', () =>
      {
        // Arrange
        const walker = buildWalker();

        // Act
        const rolls = JABS_Fate.groundHarmRolls(walker);

        // Assert- 1 + 3 curses, then 2 lucky rolls, from the battler-wide totals alone.
        expect(rolls).toEqual([ 4, 2 ]);
      });
    });

    describe('resolveGroundHarmProcCount', () =>
    {
      it('lands nothing at a chance of nothing, however cursed the battler', () =>
      {
        // Arrange- an absolute curse lands anything with a chance at all.
        const walker = buildWalker({ isVeryCursed: () => true });

        // Act
        const procCount = JABS_Fate.resolveGroundHarmProcCount(walker, 0);

        // Assert
        expect(procCount).toBe(0);
      });

      it('lands a certainty with no roll, however lucky the battler', () =>
      {
        // Arrange- an absolute blessing shakes off anything short of certain.
        const chanceSpy = vi.spyOn(globalThis.RPGManager, 'chanceIn100');
        const walker = buildWalker({ isVeryLucky: () => true });

        // Act
        const procCount = JABS_Fate.resolveGroundHarmProcCount(walker, 100);

        // Assert
        expect(procCount).toBe(1);
        expect(chanceSpy).not.toHaveBeenCalled();
        chanceSpy.mockRestore();
      });

      it('lets a very lucky battler shake off anything short of certain, even while very cursed', () =>
      {
        // Arrange- 99 is one short of certain, and luck wins over a curse carried beside it.
        const walker = buildWalker({
          isVeryLucky: () => true,
          isVeryCursed: () => true,
        });

        // Act
        const procCount = JABS_Fate.resolveGroundHarmProcCount(walker, 99);

        // Assert
        expect(procCount).toBe(0);
      });

      it('lands anything with a chance at all on a very cursed battler', () =>
      {
        // Arrange- 1 is the smallest chance there is.
        const chanceSpy = vi.spyOn(globalThis.RPGManager, 'chanceIn100');
        const walker = buildWalker({ isVeryCursed: () => true });

        // Act
        const procCount = JABS_Fate.resolveGroundHarmProcCount(walker, 1);

        // Assert
        expect(procCount).toBe(1);
        expect(chanceSpy).not.toHaveBeenCalled();
        chanceSpy.mockRestore();
      });

      it('rolls once with the battler\'s fate as its resistance, landing once when the roll lands', () =>
      {
        // Arrange- Accumulate Mode and Encore would each have counted more than one landing.
        const chanceSpy = vi.spyOn(globalThis.RPGManager, 'chanceIn100')
          .mockReturnValue(true);
        const walker = buildWalker({
          isAccumulating: () => true,
          getEncoreRepeats: () => 2,
        });

        // Act
        const procCount = JABS_Fate.resolveGroundHarmProcCount(walker, 40);

        // Assert- 1 + 3 curses as chances, then 2 lucky rolls as hurdles.
        expect(chanceSpy).toHaveBeenCalledWith(40, 4, 2);
        expect(procCount).toBe(1);
        chanceSpy.mockRestore();
      });

      it('lands nothing when the roll misses', () =>
      {
        // Arrange
        const chanceSpy = vi.spyOn(globalThis.RPGManager, 'chanceIn100')
          .mockReturnValue(false);
        const walker = buildWalker();

        // Act
        const procCount = JABS_Fate.resolveGroundHarmProcCount(walker, 40);

        // Assert
        expect(chanceSpy).toHaveBeenCalledTimes(1);
        expect(procCount).toBe(0);
        chanceSpy.mockRestore();
      });
    });

    describe('resolveGroundStateProcCount', () =>
    {
      it('rolls a helpful state as one the battler gives itself, its fate counted once', () =>
      {
        // Arrange
        const procSpy = vi.spyOn(globalThis.RPGManager, 'resolveProcCount')
          .mockReturnValue(2);
        const walker = buildResistantWalker(false, false);

        // Act
        const procCount = JABS_Fate.resolveGroundStateProcCount(walker, CC_STATE_ID, 40);

        // Assert- 15 after its resistances; 1 + 2 lucky rolls as chances, then its 3 curses; it counts the landings.
        expect(procSpy).toHaveBeenCalledWith(walker, 15, 3, 3);
        expect(procCount).toBe(2);
        procSpy.mockRestore();
      });

      it('rolls a harmful state immune to fate on one plain roll, whatever fate the battler carries', () =>
      {
        // Arrange- the battler's <veryCursed> would land any harm from the ground with a chance at all, were fate to
        // weigh; the die lands one past the 15 its resistances leave.
        const chanceSpy = vi.spyOn(globalThis.RPGManager, 'chanceIn100');
        const diceSpy = stubDice([ 16 ]);
        const walker = buildResistantWalker(true, true, { isVeryCursed: () => true });

        // Act
        const procCount = JABS_Fate.resolveGroundStateProcCount(walker, NEGATIVE_STATE_ID, 40);

        // Assert- one plain roll at 15, with no chances or hurdles, which the 16 misses.
        expect(chanceSpy).toHaveBeenCalledWith(15);
        expect(procCount).toBe(0);
        chanceSpy.mockRestore();
        diceSpy.mockRestore();
      });

      it('rolls any other harmful state as harm from the ground, against the battler\'s resisted chance', () =>
      {
        // Arrange
        const chanceSpy = vi.spyOn(globalThis.RPGManager, 'chanceIn100')
          .mockReturnValue(true);
        const walker = buildResistantWalker(true, false);

        // Act
        const procCount = JABS_Fate.resolveGroundStateProcCount(walker, NEGATIVE_STATE_ID, 40);

        // Assert- 15 with no luck held over itself; 1 + 3 curses as chances, then 2 lucky rolls as hurdles.
        expect(chanceSpy).toHaveBeenCalledWith(15, 4, 2);
        expect(procCount).toBe(1);
        chanceSpy.mockRestore();
      });

      it('lands no harmful state the battler resists to nothing, however cursed', () =>
      {
        // Arrange- a State Rate of nothing leaves a 0% chance, which even an absolute curse cannot land.
        const walker = buildResistantWalker(true, false, {
          stateRate: () => 0,
          isVeryCursed: () => true,
        });

        // Act
        const procCount = JABS_Fate.resolveGroundStateProcCount(walker, NEGATIVE_STATE_ID, 40);

        // Assert
        expect(procCount).toBe(0);
      });
    });
  });
});
//endregion plugins/abs/core/managers/jabs-fate.test.js
