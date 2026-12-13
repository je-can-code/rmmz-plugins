//region plugins/omni/ext/quest/objects/_component/game-event.test.js
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('Game_Event ext/quest augments (direct src import)', () =>
{
  let OmniQuest;
  let OmniConditional;
  let FakeQuestManager;

  beforeEach(async () =>
  {
    vi.resetModules();

    String.empty = '';

    FakeQuestManager = { quest: vi.fn() };
    vi.doMock('../../../../../../../src/plugins/omni/ext/quest/managers/QuestManager.js', () => ({ default: FakeQuestManager }));

    // the patterns below are the ship's own, copied from _metadata/initialization.js (where metadata.test.js pins
    // them): the conditional is built from their capture groups, so their shapes are part of what is under test.
    globalThis.J = {
      OMNI: {
        EXT: {
          QUEST: {
            Aliased: { Game_Event: new Map() },
            RegExp: {
              EventQuest: /<pageQuestCondition: ?\[([\w.-]+)]>/i,
              EventQuestState: /<pageQuestCondition: ?\[([\w.-]+), ?(inactive|active|completed|failed|missed)]>/i,
              EventQuestObjective: /<pageQuestCondition: ?\[([\w.-]+), ?([\w.-]+)]>/i,
              EventQuestObjectiveForState: /<pageQuestCondition: ?\[([\w.-]+), ?([\w.-]+), ?(inactive|active|completed|failed|missed)]>/i,
              ChoiceQuest: /<choiceQuestCondition: ?\[([\w.-]+)]>/i,
              ChoiceQuestState: /<choiceQuestCondition: ?\[([\w.-]+), ?(inactive|active|completed|failed|missed)]>/i,
              ChoiceQuestObjective: /<choiceQuestCondition: ?\[([\w.-]+), ?([\w.-]+)]>/i,
              ChoiceQuestObjectiveForState: /<choiceQuestCondition: ?\[([\w.-]+), ?([\w.-]+), ?(inactive|active|completed|failed|missed)]>/i,
            },
          },
        },
      },
    };

    function StubGameEvent()
    {
    }

    StubGameEvent.prototype.meetsConditions = vi.fn();
    StubGameEvent.getValidCommentCommandsFromPage = vi.fn().mockReturnValue([]);
    StubGameEvent.filterInvalidEventCommand = vi.fn().mockReturnValue(true);
    globalThis.Game_Event = StubGameEvent;

    ({ default: OmniQuest } = await import('../../../../../../../src/plugins/omni/ext/quest/__models/OmniQuest.js'));
    ({ default: OmniConditional } = await import('../../../../../../../src/plugins/omni/ext/quest/__models/OmniConditional.js'));

    await import('../../../../../../../src/plugins/omni/ext/quest/objects/Game_Event.js');
  });

  function makeComment(text)
  {
    return { parameters: [ text ] };
  }

  describe('meetsConditions', () =>
  {
    it('returns false immediately when the original conditions are not met', () =>
    {
      // Arrange
      const event = new globalThis.Game_Event();
      globalThis.J.OMNI.EXT.QUEST.Aliased.Game_Event.get('meetsConditions').mockReturnValue(false);

      // Act
      const result = event.meetsConditions({});

      // Assert
      expect(result).toEqual(false);
      expect(globalThis.Game_Event.getValidCommentCommandsFromPage).not.toHaveBeenCalled();
    });

    it('returns true when there are no comment commands at all', () =>
    {
      // Arrange
      const event = new globalThis.Game_Event();
      globalThis.J.OMNI.EXT.QUEST.Aliased.Game_Event.get('meetsConditions').mockReturnValue(true);
      globalThis.Game_Event.getValidCommentCommandsFromPage.mockReturnValue([]);

      // Act
      const result = event.meetsConditions({});

      // Assert
      expect(result).toEqual(true);
    });

    it('returns true when comments exist but none are quest conditionals', () =>
    {
      // Arrange
      const event = new globalThis.Game_Event();
      globalThis.J.OMNI.EXT.QUEST.Aliased.Game_Event.get('meetsConditions').mockReturnValue(true);
      globalThis.Game_Event.getValidCommentCommandsFromPage.mockReturnValue([ makeComment('unrelated comment') ]);

      // Act
      const result = event.meetsConditions({});

      // Assert
      expect(result).toEqual(true);
      expect(FakeQuestManager.quest).not.toHaveBeenCalled();
    });

    it('returns true when every quest conditional on the page is satisfied', () =>
    {
      // Arrange
      const event = new globalThis.Game_Event();
      globalThis.J.OMNI.EXT.QUEST.Aliased.Game_Event.get('meetsConditions').mockReturnValue(true);
      globalThis.Game_Event.getValidCommentCommandsFromPage.mockReturnValue([ makeComment('<pageQuestCondition:[quest-1]>') ]);
      FakeQuestManager.quest.mockReturnValue({ state: OmniQuest.States.Active });

      // Act
      const result = event.meetsConditions({});

      // Assert
      expect(result).toEqual(true);
      expect(FakeQuestManager.quest).toHaveBeenCalledWith('quest-1');
    });

    it('returns false when any quest conditional on the page is not satisfied', () =>
    {
      // Arrange
      const event = new globalThis.Game_Event();
      globalThis.J.OMNI.EXT.QUEST.Aliased.Game_Event.get('meetsConditions').mockReturnValue(true);
      globalThis.Game_Event.getValidCommentCommandsFromPage.mockReturnValue([ makeComment('<pageQuestCondition:[quest-1]>') ]);
      FakeQuestManager.quest.mockReturnValue({ state: OmniQuest.States.Inactive });

      // Act
      const result = event.meetsConditions({});

      // Assert
      expect(result).toEqual(false);
    });
  });

  describe('toQuestConditionals', () =>
  {
    it('returns an empty array when there are no quest comment commands', () =>
    {
      // Arrange/Act
      const result = globalThis.Game_Event.toQuestConditionals([ makeComment('unrelated') ]);

      // Assert
      expect(result).toEqual([]);
    });

    it('maps each quest comment command into an OmniConditional', () =>
    {
      // Arrange/Act
      const result = globalThis.Game_Event.toQuestConditionals([
        makeComment('unrelated'),
        makeComment('<pageQuestCondition:[quest-1]>'),
      ]);

      // Assert
      expect(result).toHaveLength(1);
      expect(result[0]).toBeInstanceOf(OmniConditional);
      expect(result[0].questKey).toEqual('quest-1');
    });
  });

  describe('toQuestConditional', () =>
  {
    // every shape is read on an event page and in a choice: the page pattern is asked first and the choice
    // pattern second, so each shape is one tag of each kind, or a choice tag would never be proven to parse.
    [
      [
        'a page gated on an objective in a named state',
        '<pageQuestCondition:[quest-1, pick-herbs, completed]>',
        'pick-herbs',
        'Completed',
      ],
      [
        'a choice gated on an objective in a named state',
        '<choiceQuestCondition:[quest-1,pick-herbs,failed]>',
        'pick-herbs',
        'Failed',
      ],
      [ 'a page gated on the quest in a named state', '<pageQuestCondition:[quest-1, completed]>', '', 'Completed' ],
      [ 'a choice gated on the quest in a named state', '<choiceQuestCondition:[quest-1, missed]>', '', 'Missed' ],
      [ 'a page gated on an active objective', '<pageQuestCondition:[quest-1, pick-herbs]>', 'pick-herbs', 'Active' ],
      [ 'a choice gated on an active objective', '<choiceQuestCondition:[quest-1, pick-herbs]>', 'pick-herbs', 'Active' ],
      [ 'a page gated on the active quest', '<pageQuestCondition:[quest-1]>', '', 'Active' ],
      [ 'a choice gated on the active quest', '<choiceQuestCondition:[quest-1]>', '', 'Active' ],
    ].forEach(([ label, tag, expectedObjectiveKey, expectedStateName ]) =>
    {
      it(`reads ${label}`, () =>
      {
        // Arrange/Act
        const result = globalThis.Game_Event.toQuestConditional(makeComment(tag));

        // Assert
        expect(result).toBeInstanceOf(OmniConditional);
        expect(result.questKey).toEqual('quest-1');
        expect(result.objectiveKey).toEqual(expectedObjectiveKey);
        expect(result.state).toEqual(OmniQuest.States[expectedStateName]);
      });
    });

    it('reads a key that only starts with a state word as an objective, not as the quest state', () =>
    {
      // Arrange- only the whole word is a state; the quest-state shape is tried first, and must not take this.
      const comment = makeComment('<pageQuestCondition:[quest-1, completed-intro]>');

      // Act
      const result = globalThis.Game_Event.toQuestConditional(comment);

      // Assert
      expect(result.objectiveKey).toEqual('completed-intro');
      expect(result.state).toEqual(OmniQuest.States.Active);
    });

    it('throws for a comment carrying no quest conditional', () =>
    {
      // Arrange
      const comment = makeComment('<pageQuestCondition:[quest-1, pick-herbs, abandoned]>');

      // Act/Assert
      expect(() => globalThis.Game_Event.toQuestConditional(comment))
        .toThrow('unknown quest conditional tag: <pageQuestCondition:[quest-1, pick-herbs, abandoned]>');
    });
  });

  describe('filterCommentCommandsByEventQuestConditional', () =>
  {
    it('returns false for a command with no comment text', () =>
    {
      // Arrange/Act
      const result = globalThis.Game_Event.filterCommentCommandsByEventQuestConditional(makeComment(undefined));

      // Assert
      expect(result).toEqual(false);
    });

    // a shape missing from the list would leave its tag silently ignored, so every shape is asked for.
    [
      '<pageQuestCondition:[quest-1]>',
      '<pageQuestCondition:[quest-1, completed]>',
      '<pageQuestCondition:[quest-1, pick-herbs]>',
      '<pageQuestCondition:[quest-1, pick-herbs, completed]>',
    ].forEach(tag =>
    {
      it(`returns true for ${tag}`, () =>
      {
        // Arrange/Act
        const result = globalThis.Game_Event.filterCommentCommandsByEventQuestConditional(makeComment(tag));

        // Assert
        expect(result).toEqual(true);
      });
    });

    it('returns false when the comment matches none of the event quest regexes', () =>
    {
      // Arrange- a choice tag is a quest conditional, but not one that gates a page.
      const comment = makeComment('<choiceQuestCondition:[quest-1]>');

      // Act
      const result = globalThis.Game_Event.filterCommentCommandsByEventQuestConditional(comment);

      // Assert
      expect(result).toEqual(false);
    });
  });

  describe('filterCommentCommandsByChoiceQuestConditional', () =>
  {
    it('returns false for a command with no comment text', () =>
    {
      // Arrange/Act
      const result = globalThis.Game_Event.filterCommentCommandsByChoiceQuestConditional(makeComment(undefined));

      // Assert
      expect(result).toEqual(false);
    });

    // a shape missing from the list would leave its tag silently ignored, so every shape is asked for.
    [
      '<choiceQuestCondition:[quest-1]>',
      '<choiceQuestCondition:[quest-1, completed]>',
      '<choiceQuestCondition:[quest-1, pick-herbs]>',
      '<choiceQuestCondition:[quest-1, pick-herbs, completed]>',
    ].forEach(tag =>
    {
      it(`returns true for ${tag}`, () =>
      {
        // Arrange/Act
        const result = globalThis.Game_Event.filterCommentCommandsByChoiceQuestConditional(makeComment(tag));

        // Assert
        expect(result).toEqual(true);
      });
    });

    it('returns false when the comment matches none of the choice quest regexes', () =>
    {
      // Arrange- a page tag is a quest conditional, but not one that gates a choice.
      const comment = makeComment('<pageQuestCondition:[quest-1]>');

      // Act
      const result = globalThis.Game_Event.filterCommentCommandsByChoiceQuestConditional(comment);

      // Assert
      expect(result).toEqual(false);
    });
  });

  describe('questConditionalMet', () =>
  {
    it('checks the named objective when the conditional names one', () =>
    {
      // Arrange- the quest itself is not in the asked-for state, so reading the quest instead of the
      // objective would answer false.
      const quest = { state: OmniQuest.States.Inactive, isObjectiveInState: vi.fn().mockReturnValue(true) };
      FakeQuestManager.quest.mockReturnValue(quest);
      const conditional = new OmniConditional('quest-1', 'pick-herbs', OmniQuest.States.Active);

      // Act
      const result = globalThis.Game_Event.questConditionalMet(conditional);

      // Assert
      expect(FakeQuestManager.quest).toHaveBeenCalledWith('quest-1');
      expect(quest.isObjectiveInState).toHaveBeenCalledWith(OmniQuest.States.Active, 'pick-herbs');
      expect(result).toEqual(true);
    });

    it('checks the quest itself when the conditional names no objective', () =>
    {
      // Arrange- the objective check would answer false, so asking it instead of the quest would show.
      const quest = { state: OmniQuest.States.Completed, isObjectiveInState: vi.fn().mockReturnValue(false) };
      FakeQuestManager.quest.mockReturnValue(quest);
      const completed = new OmniConditional('quest-1', '', OmniQuest.States.Completed);
      const active = new OmniConditional('quest-1', '', OmniQuest.States.Active);

      // Act
      const completedMet = globalThis.Game_Event.questConditionalMet(completed);
      const activeMet = globalThis.Game_Event.questConditionalMet(active);

      // Assert
      expect(completedMet).toEqual(true);
      expect(activeMet).toEqual(false);
      expect(quest.isObjectiveInState).not.toHaveBeenCalled();
    });
  });
});
//endregion plugins/omni/ext/quest/objects/_component/game-event.test.js
