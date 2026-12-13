//region plugins/omni/ext/quest/__models/_component/tracked-omni-quest.test.js
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// TrackedOmniQuest statically imports QuestManager for _processQuestCompletionQuestsCheck(); mock it so
// the hoisted static import resolves to a spyable double instead of the real manager.
vi.mock('../../../../../../../src/plugins/omni/ext/quest/managers/QuestManager.js', () => ({
  default: { getValidQuestCompletionObjectives: vi.fn(() => []), quest: vi.fn() },
}));

import QuestManager from '../../../../../../../src/plugins/omni/ext/quest/managers/QuestManager.js';
import OmniObjective from '../../../../../../../src/plugins/omni/ext/quest/__models/OmniObjective.js';
import OmniQuest from '../../../../../../../src/plugins/omni/ext/quest/__models/OmniQuest.js';

describe('TrackedOmniQuest (omni ext/quest, direct src import)', () =>
{
  /** @type {typeof import('../../../../../../../src/plugins/omni/ext/quest/__models/TrackedOmniQuest.js').default} */
  let TrackedOmniQuest;

  beforeAll(async () =>
  {
    // TrackedOmniQuest.js calls SerializableRegistry.register(...) as an import-time side effect.
    globalThis.SerializableRegistry = { register: vi.fn() };

    ({ default: TrackedOmniQuest } =
      await import('../../../../../../../src/plugins/omni/ext/quest/__models/TrackedOmniQuest.js'));
  });

  afterAll(() =>
  {
    delete globalThis.SerializableRegistry;
  });

  beforeEach(() =>
  {
    globalThis.J = {
      OMNI: {
        EXT: {
          QUEST: {
            Metadata: {
              questsMap: new Map([
                [ 'quest-key', {
                  name: 'Quest Name',
                  recommendedLevel: 5,
                  tagKeys: [ 'combat' ],
                  unknownHint: 'unknown hint',
                  overview: 'overview text',
                } ],
              ]),
              tagsMap: new Map([ [ 'combat', { key: 'combat', name: 'Combat' } ] ]),
            },
          },
        },
      },
    };

    globalThis.$mapLogs = undefined;
  });

  afterEach(() =>
  {
    delete globalThis.J;
    delete globalThis.$mapLogs;
    delete globalThis.DiaLogBuilder;
    vi.clearAllMocks();
  });

  /**
   * Builds a minimal fake {@link TrackedOmniObjective} stand-in exposing just the duck-typed surface
   * TrackedOmniQuest relies on, so these tests exercise quest-level orchestration without depending on
   * TrackedOmniObjective's own implementation.
   * @param {string} key
   * @param {number} state
   * @param {boolean=} hidden
   * @returns {object}
   */
  function fakeObjective(key, state, hidden = false)
  {
    return {
      key,
      state,
      hidden,
      // these read `this.state` (not the factory's `state` parameter) so that mutating `.state` via
      // setState()- or by direct assignment in a test- is reflected on every subsequent call.
      isActive()
      {
        return this.state === OmniObjective.States.Active;
      },
      isInactive()
      {
        return this.state === OmniObjective.States.Inactive;
      },
      isCompleted()
      {
        return this.state === OmniObjective.States.Completed;
      },
      isFailed()
      {
        return this.state === OmniObjective.States.Failed;
      },
      isMissed()
      {
        return this.state === OmniObjective.States.Missed;
      },
      isFinalized()
      {
        return this.isCompleted() || this.isFailed() || this.isMissed();
      },
      isHidden()
      {
        return this.hidden;
      },
      isFulfilled: () => false,
      setState(newState)
      {
        this.state = newState;
      },
    };
  }

  describe('constructor', () =>
  {
    it('keeps the objectives in the order they were given and starts Inactive/untracked', () =>
    {
      // Arrange- the keys run against alphabetical order on purpose, so any sort at all would show:
      // the order the config lists the objectives in is the order the quest resolves them in.
      const objectives = [
        fakeObjective('step-c', OmniObjective.States.Inactive),
        fakeObjective('step-a', OmniObjective.States.Inactive),
        fakeObjective('step-b', OmniObjective.States.Inactive),
      ];

      // Act
      const quest = new TrackedOmniQuest('quest-key', 'main', objectives);

      // Assert
      expect(quest.objectives.map(objective => objective.key)).toEqual([ 'step-c', 'step-a', 'step-b' ]);
      expect(quest.state).toBe(OmniQuest.States.Inactive);
      expect(quest.tracked).toBe(false);
    });
  });

  describe('metadata accessors', () =>
  {
    let quest;

    beforeEach(() =>
    {
      quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);
    });

    it('name/recommendedLevel/unknownHint/overview read straight from the metadata map', () =>
    {
      expect(quest.name()).toBe('Quest Name');
      expect(quest.recommendedLevel()).toBe(5);
      expect(quest.unknownHint()).toBe('unknown hint');
      expect(quest.overview()).toBe('overview text');
    });

    it('tagKeys defaults to an empty array when the metadata omits tagKeys', () =>
    {
      globalThis.J.OMNI.EXT.QUEST.Metadata.questsMap.get('quest-key').tagKeys = undefined;

      expect(quest.tagKeys()).toEqual([]);
    });

    it('tags maps tagKeys through the tagsMap', () =>
    {
      expect(quest.tags()).toEqual([ { key: 'combat', name: 'Combat' } ]);
    });
  });

  describe('canBeTracked / isTracked / toggleTracked', () =>
  {
    it('active quests can always be tracked', () =>
    {
      // the lone objective is hidden on purpose- the visible-objective fallback would otherwise
      // answer true on its own, and the quest being active would prove nothing.
      const quest = new TrackedOmniQuest('quest-key', 'main', [
        fakeObjective('step-a', OmniObjective.States.Active, true),
      ]);
      quest.state = OmniQuest.States.Active;

      expect(quest.canBeTracked()).toBe(true);
    });

    it('inactive quests can be tracked only if some objective is not hidden', () =>
    {
      const hiddenOnly = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive, true) ]);
      expect(hiddenOnly.canBeTracked()).toBe(false);

      const withVisible = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive, false) ]);
      expect(withVisible.canBeTracked()).toBe(true);
    });

    it('isTracked treats both boolean true and the string "true" as tracked', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);

      quest.tracked = true;
      expect(quest.isTracked()).toBe(true);

      quest.tracked = 'true';
      expect(quest.isTracked()).toBe(true);

      quest.tracked = false;
      expect(quest.isTracked()).toBe(false);
    });

    it('toggleTracked flips the flag when no forced state is given', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);

      quest.toggleTracked();
      expect(quest.tracked).toBe(true);

      quest.toggleTracked();
      expect(quest.tracked).toBe(false);
    });

    it('toggleTracked sets the exact forced state when provided', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);

      quest.toggleTracked(true);
      expect(quest.tracked).toBe(true);

      quest.toggleTracked(true);
      expect(quest.tracked).toBe(true);
    });
  });

  describe('state check predicates', () =>
  {
    it('isInactive/isActive/isCompleted/isFailed/isMissed reflect the current state', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);

      expect(quest.isInactive()).toBe(true);
      expect(quest.isKnown()).toBe(false);

      quest.state = OmniQuest.States.Active;
      expect(quest.isActive()).toBe(true);
      expect(quest.isKnown()).toBe(true);

      quest.state = OmniQuest.States.Completed;
      expect(quest.isCompleted()).toBe(true);

      quest.state = OmniQuest.States.Failed;
      expect(quest.isFailed()).toBe(true);

      quest.state = OmniQuest.States.Missed;
      expect(quest.isMissed()).toBe(true);
    });

    it('isFinalized is true only for completed/failed/missed', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);

      quest.state = OmniQuest.States.Active;
      expect(quest.isFinalized()).toBe(false);

      quest.state = OmniQuest.States.Completed;
      expect(quest.isFinalized()).toBe(true);
    });
  });

  describe('objectiveByKey / isObjectiveInState / isObjectiveCompleted / canExecuteObjective', () =>
  {
    it('finds the objective carrying the given key, not a sibling whose key merely starts the same', () =>
    {
      // Arrange- the near miss sits first, so a lookup that matched loosely, or just took the first
      // objective, would hand it back instead.
      const nearMiss = fakeObjective('ask-millie-again', OmniObjective.States.Active);
      const target = fakeObjective('ask-millie', OmniObjective.States.Inactive);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ nearMiss, target ]);

      // Act
      const found = quest.objectiveByKey('ask-millie');

      // Assert
      expect(found).toBe(target);
    });

    it('stops loudly on a key the quest has no objective for', () =>
    {
      // Arrange- an old numbered reference is exactly the mistake this has to surface, rather than
      // quietly answering false as though the step simply had not started.
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Active) ]);
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      // Act & Assert
      expect(() => quest.objectiveByKey('2')).toThrow('Attempted to leverage a non-existent objective of the quest quest-key: 2.');
      expect(errorSpy).toHaveBeenCalled();

      errorSpy.mockRestore();
    });

    it('isObjectiveInState answers for the named objective', () =>
    {
      // Arrange- the sibling is in the asked-about state too, so answering for the wrong objective
      // would read true for the one that is not.
      const quest = new TrackedOmniQuest('quest-key', 'main', [
        fakeObjective('step-a', OmniObjective.States.Active),
        fakeObjective('step-b', OmniObjective.States.Inactive),
      ]);

      // Act & Assert
      expect(quest.isObjectiveInState(OmniObjective.States.Active, 'step-a')).toBe(true);
      expect(quest.isObjectiveInState(OmniObjective.States.Active, 'step-b')).toBe(false);
    });

    it('isObjectiveCompleted answers for the named objective', () =>
    {
      // Arrange
      const quest = new TrackedOmniQuest('quest-key', 'main', [
        fakeObjective('step-a', OmniObjective.States.Completed),
        fakeObjective('step-b', OmniObjective.States.Active),
      ]);

      // Act & Assert
      expect(quest.isObjectiveCompleted('step-a')).toBe(true);
      expect(quest.isObjectiveCompleted('step-b')).toBe(false);
    });

    it('canExecuteObjective allows the objective in progress and refuses one that is not', () =>
    {
      // Arrange- a completed step is found, but it is not one the player can act on again.
      const quest = new TrackedOmniQuest('quest-key', 'main', [
        fakeObjective('step-a', OmniObjective.States.Completed),
        fakeObjective('step-b', OmniObjective.States.Active),
      ]);

      // Act & Assert
      expect(quest.canExecuteObjective('step-b')).toBe(true);
      expect(quest.canExecuteObjective('step-a')).toBe(false);
    });
  });

  describe('unlock / canBeUnlocked / reset', () =>
  {
    it('canBeUnlocked is true only while the quest is still unknown (inactive)', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);

      expect(quest.canBeUnlocked()).toBe(true);

      quest.state = OmniQuest.States.Active;
      expect(quest.canBeUnlocked()).toBe(false);
    });

    it('unlock opens the first objective and refreshes state to Active', () =>
    {
      // Arrange
      const first = fakeObjective('step-a', OmniObjective.States.Inactive);
      const second = fakeObjective('step-b', OmniObjective.States.Inactive);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ first, second ]);

      // Act
      quest.unlock();

      // Assert
      expect(first.state).toBe(OmniObjective.States.Active);
      expect(second.state).toBe(OmniObjective.States.Inactive);
      expect(quest.state).toBe(OmniQuest.States.Active);
    });

    it('unlock passes over an objective already done rather than opening it again', () =>
    {
      // Arrange- the first step was finished before the quest was ever unlocked, which a slay or a
      // fetch on a visible step can do; reopening it would put a done step back in front of the player.
      const doneEarly = fakeObjective('step-a', OmniObjective.States.Completed);
      const next = fakeObjective('step-b', OmniObjective.States.Inactive);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ doneEarly, next ]);

      // Act
      quest.unlock();

      // Assert
      expect(doneEarly.state).toBe(OmniObjective.States.Completed);
      expect(next.state).toBe(OmniObjective.States.Active);
      expect(quest.state).toBe(OmniQuest.States.Active);
    });

    it('unlock is a no-op with a console warning when the quest cannot be unlocked', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);
      quest.state = OmniQuest.States.Completed;
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      quest.unlock();

      expect(quest.objectives[0].state).toBe(OmniObjective.States.Inactive);
      expect(warnSpy).toHaveBeenCalled();
      warnSpy.mockRestore();
    });

    it('reset reverts the quest and every objective back to Inactive', () =>
    {
      const objective = fakeObjective('step-a', OmniObjective.States.Active);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ objective ]);
      quest.state = OmniQuest.States.Active;

      quest.reset();

      expect(quest.state).toBe(OmniQuest.States.Inactive);
      expect(objective.state).toBe(OmniObjective.States.Inactive);
    });
  });

  describe('completeObjective / _fastForwardToNextObjective', () =>
  {
    it('completes the named objective and walks on to the next once nothing else is in progress', () =>
    {
      // Arrange
      const first = fakeObjective('step-a', OmniObjective.States.Active);
      const second = fakeObjective('step-b', OmniObjective.States.Inactive);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ first, second ]);
      quest.state = OmniQuest.States.Active;

      // Act
      quest.completeObjective('step-a');

      // Assert
      expect(first.state).toBe(OmniObjective.States.Completed);
      expect(second.state).toBe(OmniObjective.States.Active);
      expect(quest.state).toBe(OmniQuest.States.Active);
    });

    it('leaves an objective already done exactly as it is, and moves nothing along', () =>
    {
      // Arrange- a missed step rather than a completed one: completing a missed step would flip it to
      // completed, so this tells "already done" apart from "already completed". nothing is in progress
      // and a step still waits, so anything past the guard would also walk onto it.
      const missed = fakeObjective('step-a', OmniObjective.States.Missed);
      const waiting = fakeObjective('step-b', OmniObjective.States.Inactive);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ missed, waiting ]);
      quest.state = OmniQuest.States.Active;

      // Act
      quest.completeObjective('step-a');

      // Assert
      expect(missed.state).toBe(OmniObjective.States.Missed);
      expect(waiting.state).toBe(OmniObjective.States.Inactive);
    });

    it('finishing an objective early, while another is in progress, leaves the quest on that other one', () =>
    {
      // Arrange- the visible second step is finished before the first; walking now would open the
      // third beside the first, leaving two steps in progress.
      const inProgress = fakeObjective('step-a', OmniObjective.States.Active);
      const finishedEarly = fakeObjective('step-b', OmniObjective.States.Inactive);
      const later = fakeObjective('step-c', OmniObjective.States.Inactive);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ inProgress, finishedEarly, later ]);
      quest.state = OmniQuest.States.Active;
      const refreshSpy = vi.spyOn(quest, 'refreshState');

      // Act
      quest.completeObjective('step-b');

      // Assert
      expect(finishedEarly.state).toBe(OmniObjective.States.Completed);
      expect(inProgress.state).toBe(OmniObjective.States.Active);
      expect(later.state).toBe(OmniObjective.States.Inactive);
      expect(refreshSpy).toHaveBeenCalled();

      refreshSpy.mockRestore();
    });

    it('finishing an objective of a locked quest unlocks it, closing the quest through to its dependents', () =>
    {
      // Arrange- a one-step locked quest. unlocking is what walks it, and with nothing left to open the
      // walk has to close the quest properly, sweeping the quests waiting on it.
      const only = fakeObjective('step-a', OmniObjective.States.Inactive);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ only ]);
      const unlockSpy = vi.spyOn(quest, 'unlock');

      // Act
      quest.completeObjective('step-a');

      // Assert
      expect(unlockSpy).toHaveBeenCalled();
      expect(only.state).toBe(OmniObjective.States.Completed);
      expect(quest.state).toBe(OmniQuest.States.Completed);
      expect(QuestManager.getValidQuestCompletionObjectives).toHaveBeenCalled();

      unlockSpy.mockRestore();
    });

    it('completes the quest once there are no more objectives to activate', () =>
    {
      // Arrange
      const done = fakeObjective('step-a', OmniObjective.States.Completed);
      const last = fakeObjective('step-b', OmniObjective.States.Active);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ done, last ]);
      quest.state = OmniQuest.States.Active;

      // Act
      quest.completeObjective('step-b');

      // Assert
      expect(last.state).toBe(OmniObjective.States.Completed);
      expect(quest.state).toBe(OmniQuest.States.Completed);
      // closing the quest is what sweeps other quests waiting on this one; refreshing the state off
      // the last objective reaches Completed on its own, so only this proves the closure ran.
      expect(QuestManager.getValidQuestCompletionObjectives).toHaveBeenCalled();
    });

    it('keeps taking objectives until it lands on one the player still has to do', () =>
    {
      // Arrange- the middle step is already satisfied the moment it activates, so the cursor has to
      // walk past it rather than stopping there or falling off the end of the quest.
      const first = fakeObjective('step-a', OmniObjective.States.Active);
      const alreadyFulfilled = fakeObjective('step-b', OmniObjective.States.Inactive);
      alreadyFulfilled.isFulfilled = () => true;
      const remaining = fakeObjective('step-c', OmniObjective.States.Inactive);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ first, alreadyFulfilled, remaining ]);
      quest.state = OmniQuest.States.Active;

      // Act
      quest.completeObjective('step-a');

      // Assert
      expect(alreadyFulfilled.state).toBe(OmniObjective.States.Completed);
      expect(remaining.state).toBe(OmniObjective.States.Active);
      expect(quest.state).toBe(OmniQuest.States.Active);
    });

    it('auto-completes a newly-activated objective that reports as already fulfilled', () =>
    {
      // Arrange
      const alreadyFulfilled = fakeObjective('step-b', OmniObjective.States.Inactive);
      alreadyFulfilled.isFulfilled = () => true;
      const quest = new TrackedOmniQuest('quest-key', 'main', [
        fakeObjective('step-a', OmniObjective.States.Active), alreadyFulfilled,
      ]);
      quest.state = OmniQuest.States.Active;

      // Act
      quest.completeObjective('step-a');

      // Assert
      expect(alreadyFulfilled.state).toBe(OmniObjective.States.Completed);
      expect(quest.state).toBe(OmniQuest.States.Completed);
    });
  });

  describe('activeObjectives / immediateObjective', () =>
  {
    it('returns all currently-active objectives, and the first as immediate', () =>
    {
      const a = fakeObjective('step-a', OmniObjective.States.Active);
      const b = fakeObjective('step-b', OmniObjective.States.Active);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ a, b ]);

      expect(quest.activeObjectives()).toEqual([ a, b ]);
      expect(quest.immediateObjective()).toBe(a);
    });

    it('immediateObjective is undefined when nothing is active', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);

      expect(quest.immediateObjective()).toBeUndefined();
    });
  });

  describe('flagObjectiveAsMissed / _changeObjectiveState', () =>
  {
    it('flagObjectiveAsMissed changes state and refreshes the quest', () =>
    {
      // Arrange- the quest's only objective gets missed, so the refresh reads the whole quest as missed.
      const objective = fakeObjective('step-a', OmniObjective.States.Active);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ objective ]);

      // Act
      quest.flagObjectiveAsMissed('step-a');

      // Assert
      expect(objective.state).toBe(OmniObjective.States.Missed);
      expect(quest.state).toBe(OmniQuest.States.Missed);
    });

    it('_changeObjectiveState is a no-op when the objective is already the target state', () =>
    {
      // Arrange
      const objective = fakeObjective('step-a', OmniObjective.States.Missed);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ objective ]);
      quest.state = OmniQuest.States.Missed;
      const refreshSpy = vi.spyOn(quest, 'refreshState');

      // Act
      quest.flagObjectiveAsMissed('step-a');

      // Assert
      expect(refreshSpy).not.toHaveBeenCalled();

      refreshSpy.mockRestore();
    });
  });

  describe('flagAsMissed / flagAsFailed / flagAsCompleted', () =>
  {
    it('flagAsMissed misses every active/inactive objective, leaving finalized ones untouched', () =>
    {
      // Arrange
      const active = fakeObjective('step-a', OmniObjective.States.Active);
      const inactive = fakeObjective('step-b', OmniObjective.States.Inactive);
      const completed = fakeObjective('step-c', OmniObjective.States.Completed);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ active, inactive, completed ]);

      // Act
      quest.flagAsMissed();

      // Assert
      expect(active.state).toBe(OmniObjective.States.Missed);
      expect(inactive.state).toBe(OmniObjective.States.Missed);
      expect(completed.state).toBe(OmniObjective.States.Completed);
    });

    it('flagAsMissed misses the quest even when the player had already completed part of it', () =>
    {
      // Arrange- a completed objective is the sibling that must survive: deriving the state from the
      // objectives would read completed-plus-missed as a finished quest, which is the bug this pins.
      const completed = fakeObjective('step-a', OmniObjective.States.Completed);
      const active = fakeObjective('step-b', OmniObjective.States.Active);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ completed, active ]);

      // Act
      quest.flagAsMissed();

      // Assert
      expect(quest.state).toBe(OmniQuest.States.Missed);
      expect(quest.isCompleted()).toBe(false);
    });

    it('flagAsFailed fails every active/inactive objective', () =>
    {
      const active = fakeObjective('step-a', OmniObjective.States.Active);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ active ]);

      quest.flagAsFailed();

      expect(active.state).toBe(OmniObjective.States.Failed);
      expect(quest.state).toBe(OmniQuest.States.Failed);
    });

    it('flagAsCompleted completes active objectives and misses inactive ones, then checks quest-completion chains', () =>
    {
      const active = fakeObjective('step-a', OmniObjective.States.Active);
      const inactive = fakeObjective('step-b', OmniObjective.States.Inactive);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ active, inactive ]);

      quest.flagAsCompleted();

      expect(active.state).toBe(OmniObjective.States.Completed);
      expect(inactive.state).toBe(OmniObjective.States.Missed);
      expect(quest.state).toBe(OmniQuest.States.Completed);
      expect(QuestManager.getValidQuestCompletionObjectives).toHaveBeenCalled();
    });

    it('_processQuestCompletionQuestsCheck progresses a dependent quest once all its required quests complete', () =>
    {
      const active = fakeObjective('step-a', OmniObjective.States.Active);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ active ]);

      const dependentObjective = { questKey: 'other-quest', key: 'finish-the-other', hasCompletedAllQuests: () => true };
      const dependentQuest = { completeObjective: vi.fn() };
      QuestManager.getValidQuestCompletionObjectives.mockReturnValue([ dependentObjective ]);
      QuestManager.quest.mockReturnValue(dependentQuest);

      quest.flagAsCompleted();

      expect(QuestManager.quest).toHaveBeenCalledWith('other-quest');
      expect(dependentQuest.completeObjective).toHaveBeenCalledWith('finish-the-other');
    });

    it('_processQuestCompletionQuestsCheck skips dependent objectives that are not yet fulfilled', () =>
    {
      const active = fakeObjective('step-a', OmniObjective.States.Active);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ active ]);

      const dependentObjective = { questKey: 'other-quest', key: 'finish-the-other', hasCompletedAllQuests: () => false };
      QuestManager.getValidQuestCompletionObjectives.mockReturnValue([ dependentObjective ]);

      quest.flagAsCompleted();

      expect(QuestManager.quest).not.toHaveBeenCalled();
    });
  });

  describe('refreshState', () =>
  {
    it('prioritizes Failed over any other objective combination', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [
        fakeObjective('step-a', OmniObjective.States.Failed),
        fakeObjective('step-b', OmniObjective.States.Completed),
      ]);

      quest.refreshState();

      expect(quest.state).toBe(OmniQuest.States.Failed);
    });

    it('is Inactive when every objective is still inactive', () =>
    {
      // the quest starts out already reading Inactive, so it is nudged to Active first; otherwise
      // the assertion would hold for a refresh that did nothing at all.
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);
      quest.state = OmniQuest.States.Active;

      quest.refreshState();

      expect(quest.state).toBe(OmniQuest.States.Inactive);
    });

    it('is Active when at least one objective is active', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [
        fakeObjective('step-a', OmniObjective.States.Completed),
        fakeObjective('step-b', OmniObjective.States.Active),
      ]);

      quest.refreshState();

      expect(quest.state).toBe(OmniQuest.States.Active);
    });

    it('is Missed when every objective was missed and nothing was ever completed', () =>
    {
      // Arrange- two missed objectives and no completed sibling. the completed-plus-missed case in the
      // next test is the near miss that has to land on Completed instead.
      const quest = new TrackedOmniQuest('quest-key', 'main', [
        fakeObjective('step-a', OmniObjective.States.Missed),
        fakeObjective('step-b', OmniObjective.States.Missed),
      ]);

      // Act
      quest.refreshState();

      // Assert
      expect(quest.state).toBe(OmniQuest.States.Missed);
    });

    it('is Completed when every objective is completed or missed', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [
        fakeObjective('step-a', OmniObjective.States.Completed),
        fakeObjective('step-b', OmniObjective.States.Missed),
      ]);

      quest.refreshState();

      expect(quest.state).toBe(OmniQuest.States.Completed);
    });

    it('leaves the state alone when a step is finished but another has not started', () =>
    {
      // Arrange- nothing failed, not everything is untouched, and nothing is active, so the run
      // reaches the completion check with a step still waiting: the quest is not over.
      const quest = new TrackedOmniQuest('quest-key', 'main', [
        fakeObjective('step-a', OmniObjective.States.Completed),
        fakeObjective('step-b', OmniObjective.States.Inactive),
      ]);
      quest.state = OmniQuest.States.Active;

      // every earlier arm of refreshState reaches its outcome by calling setState, and falling all
      // the way through is the only path that never does. asserting the state is still Active
      // cannot tell those apart - the Arrange set it to Active - so the spy is what carries this.
      const setStateSpy = vi.spyOn(quest, 'setState');

      // Act
      quest.refreshState();

      // Assert
      expect(setStateSpy).not.toHaveBeenCalled();
      expect(quest.state).toBe(OmniQuest.States.Active);

      setStateSpy.mockRestore();
    });
  });

  describe('setState', () =>
  {
    it('throws for an out-of-range state', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);

      expect(() => quest.setState(-1)).toThrow('Invalid quest state provided for setting of state.');
      expect(() => quest.setState(5)).toThrow('Invalid quest state provided for setting of state.');
    });

    it('is a no-op when the state does not change', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);
      const onChangeSpy = vi.spyOn(quest, 'onQuestStateChange');

      quest.setState(OmniQuest.States.Inactive);

      expect(onChangeSpy).not.toHaveBeenCalled();
    });

    it('logs via the dialog channel when transitioning to a new, non-inactive state', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);

      const builtLog = {};
      const builder = { setLines: vi.fn().mockReturnThis(), build: vi.fn(() => builtLog) };
      globalThis.DiaLogBuilder = function()
      {
        return builder;
      };
      // J-Log must be present for the announcement path to run at all.
      globalThis.J.LOG = {};
      globalThis.$mapLogs = { dialog: { addLog: vi.fn() } };

      quest.setState(OmniQuest.States.Active);

      expect(builder.setLines).toHaveBeenCalledWith([ '\\C[1][Quest Name]\\C[0]', 'Quest unlocked.' ]);
      expect(globalThis.$mapLogs.dialog.addLog).toHaveBeenCalledWith(builtLog);
    });

    it('does not log when transitioning back to Inactive', () =>
    {
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);
      quest.state = OmniQuest.States.Active;

      // J-Log must be present for the announcement path to run at all.
      globalThis.J.LOG = {};
      globalThis.$mapLogs = { dialog: { addLog: vi.fn() } };
      const warnSpy = vi.spyOn(console, 'warn')
        .mockImplementation(() => {});

      quest.setState(OmniQuest.States.Inactive);

      expect(globalThis.$mapLogs.dialog.addLog).not.toHaveBeenCalled();
      // resetting a quest is a deliberate act, so it has to bow out quietly rather than falling
      // through to the unknown-state complaint the way a genuine surprise would.
      expect(warnSpy).not.toHaveBeenCalled();

      warnSpy.mockRestore();
    });

    /**
     * Stands up the announcement path and hands back the builder it will run through.
     * @returns {object} The stubbed builder.
     */
    function installLogBuilder()
    {
      const builder = {
        setLines: vi.fn()
          .mockReturnThis(),
        build: vi.fn(() => ({})),
      };

      globalThis.DiaLogBuilder = function()
      {
        return builder;
      };

      globalThis.J.LOG = {};
      globalThis.$mapLogs = { dialog: { addLog: vi.fn() } };

      return builder;
    }

    [
      [ 'Active', 'Quest unlocked.' ],
      [ 'Completed', 'Quest completed.' ],
      [ 'Failed', 'Quest failed.' ],
      [ 'Missed', 'Quest missed.' ],
    ].forEach(([ stateName, expectedLine ]) =>
    {
      it(`announces the ${stateName.toLowerCase()} transition in the player's own words`, () =>
      {
        // Arrange- the journal is the only place a quest state change is visible, so a state with no
        // sentence is a change the player never learns about.
        const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);
        const builder = installLogBuilder();

        // Act
        quest.setState(OmniQuest.States[stateName]);

        // Assert
        expect(builder.setLines).toHaveBeenCalledWith([ '\\C[1][Quest Name]\\C[0]', expectedLine ]);
      });
    });

    it('announces nothing for a state it has no sentence for', () =>
    {
      // Arrange- `setState` refuses an out-of-range state outright, so the only way to arrive here
      // is a state that got onto the instance without going through it: a savefile carrying a value
      // this build no longer recognizes. It warns rather than throwing, because a journal line is
      // not worth taking a load down over.
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);
      installLogBuilder();
      quest.state = 999;
      const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Act
      quest.handleQuestUpdateLog();

      // Assert
      expect(globalThis.$mapLogs.dialog.addLog).not.toHaveBeenCalled();
      expect(warned).toHaveBeenCalled();

      warned.mockRestore();
    });
  });

  describe('isFinalized', () =>
  {
    it('is finalized once the quest has failed', () =>
    {
      // Arrange- failed and missed are distinct endings but both are endings, and a quest that
      // reported either as unfinished would keep re-evaluating its objectives forever.
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);
      quest.state = OmniQuest.States.Failed;

      // Act & Assert
      expect(quest.isFinalized()).toBe(true);
    });

    it('is finalized once the quest has been missed', () =>
    {
      // Arrange
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);
      quest.state = OmniQuest.States.Missed;

      // Act & Assert
      expect(quest.isFinalized()).toBe(true);
    });

    it('is not finalized while the quest is still active', () =>
    {
      // Arrange
      const quest = new TrackedOmniQuest('quest-key', 'main', [ fakeObjective('step-a', OmniObjective.States.Inactive) ]);
      quest.state = OmniQuest.States.Active;

      // Act & Assert
      expect(quest.isFinalized()).toBe(false);
    });
  });

  describe('flagAsFailed', () =>
  {
    it('fails the objectives that had not resolved yet, and leaves the resolved ones alone', () =>
    {
      // Arrange- an objective the player already completed stays completed; failing the quest must
      // not rewrite history it already showed them in the journal.
      const completed = fakeObjective('step-a', OmniObjective.States.Completed);
      const active = fakeObjective('step-b', OmniObjective.States.Active);
      const inactive = fakeObjective('step-c', OmniObjective.States.Inactive);
      const quest = new TrackedOmniQuest('quest-key', 'main', [ completed, active, inactive ]);

      // Act
      quest.flagAsFailed();

      // Assert
      expect(completed.state).toBe(OmniObjective.States.Completed);
      expect(active.state).toBe(OmniObjective.States.Failed);
      expect(inactive.state).toBe(OmniObjective.States.Failed);
    });
  });
});
//endregion plugins/omni/ext/quest/__models/_component/tracked-omni-quest.test.js
