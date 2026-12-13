//region TrackedOmniQuest
import TrackedOmniObjective from './TrackedOmniObjective.js';
import QuestManager from './../managers/QuestManager.js';
import OmniTag from './OmniTag.js';
import OmniObjective from './OmniObjective.js';
import OmniQuest from './OmniQuest.js';

/**
 * A class representing the tracking for a single quest.
 * Serialized into party save data via {@link JsonEx}; registered so bundled restores keep prototype methods.
 */
class TrackedOmniQuest
{

  /**
   * Initialize a tracker for a quest.
   * @param {string} key The primary key of this quest.
   * @param {string} categoryKey The category key of this quest.
   * @param {TrackedOmniObjective[]} objectives The objectives of this quest, in the order its config lists them.
   */
  constructor(key, categoryKey, objectives)
  {
    /**
     * The primary key of the quest. This is a unique representation used for managing the quest.
     * @type {string}
     */
    this.key = key;

    /**
     * The category key of the quest. This is used for organizing where in the UI the quest will show up.
     * @type {string}
     */
    this.categoryKey = categoryKey;

    /**
     * The various objectives that can/must be fulfilled in order to complete the quest, in the order the quest's config
     * lists them. That order is the sequence the quest resolves in: the next objective is always the first one from the
     * top that has not started yet. Each objective's key only names it, so nothing here is sorted.
     * @type {TrackedOmniObjective[]}
     */
    this.objectives = objectives;
  
    this.initMembers();
  }
  
  /**
   * Initialize all members of this quest.
   */
  initMembers()
  {
    /**
     * The current state of this quest.
     * @type {number}
     */
    this.state = OmniQuest.States.Inactive;
  
    /**
     * Whether or not this quest is being tracked.
     * @type {boolean}
     */
    this.tracked = false;
  }
  
  /**
   * Determines whether or not this quest can be tracked.
   * @returns {boolean}
   */
  canBeTracked()
  {
    // quests that are currently active can always be tracked.
    if (this.isActive()) return true;
  
    // quests that are inactive, but have hidden objectives can be tracked.
    return this.objectives.some(objective => !objective.isHidden());
  }
  
  /**
   * Whether or not this quest is being tracked.
   * @returns {boolean}
   */
  isTracked()
  {
    return this.tracked === true || this.tracked === "true";
  }
  
  /**
   * Toggles whether or not the quest is being tracked.
   * @param {?boolean} forcedState If provided, then will force tracking to the designated boolean.
   */
  toggleTracked(forcedState = null)
  {
    // check if providing a forced value to track.
    if (forcedState !== null)
    {
      // set the quest to the forced state.
      this.tracked = forcedState;
  
      // stop processing.
      return;
    }
  
    // toggle the quest's tracking state.
    this.tracked = !this.tracked;
  }
  
  //region metadata
  /**
   * Gets the metadata for this {@link TrackedOmniQuest}.
   * @returns {OmniQuest}
   */
  questMetadata()
  {
    return J.OMNI.EXT.QUEST.Metadata.questsMap.get(this.key);
  }
  
  /**
   * The name of the quest- but its computed since its just read from the data file.
   * @returns {string} The name of the quest from the data source.
   */
  name()
  {
    const { name } = this.questMetadata();
    return name;
  }
  
  /**
   * The recommended level for the quest- but its computed since its just read from the data file.
   * @returns {number} The recommended level to complete the quest.
   */
  recommendedLevel()
  {
    const { recommendedLevel } = this.questMetadata();
    return recommendedLevel;
  }
  
  /**
   * The tag keys on the quest- but its computed since its just read from the data file.
   * @returns {string[]} The tag keys associated with the quest.
   */
  tagKeys()
  {
    const { tagKeys } = this.questMetadata();
    return tagKeys ?? [];
  }
  
  /**
   * Gets the {@link OmniTag}s that correspond with the tag keys on the quest.
   * @returns {OmniTag[]}
   */
  tags()
  {
    return this.tagKeys()
      .map(tagKey => J.OMNI.EXT.QUEST.Metadata.tagsMap.get(tagKey));
  }
  
  /**
   * Gets the hint provided when a quest has yet to be discovered.
   * @returns {string}
   */
  unknownHint()
  {
    const { unknownHint } = this.questMetadata();
    return unknownHint;
  }
  
  /**
   * The journaling of the quest- but its computed since its a combination of all started objectives' descriptions that
   * are just read from the data file.
   * @returns {string[]}
   */
  overview()
  {
    const { overview } = this.questMetadata();
    return overview;
  }
  //endregion metadata
  
  //region state check
  /**
   * Gets the objective of this quest named by the given key.<br/>
   * A key this quest has no objective for is a mistake in whatever named it, an event or a script or a tag, so it stops
   * the game loudly rather than quietly answering as though the objective were simply not there yet.
   * @param {string} objectiveKey The key of the objective to find.
   * @returns {TrackedOmniObjective}
   */
  objectiveByKey(objectiveKey)
  {
    // find the objective carrying the given key.
    const objective = this.objectives.find(trackedObjective => trackedObjective.key === objectiveKey);

    // a key this quest does not have names nothing, and carrying on would only hide the mistake.
    if (objective === undefined)
    {
      // stop processing.
      Diagnostics.error(__PLUGIN_NAME__, `the quest ${this.key} has no objective with the key of ${objectiveKey}.`);
      throw new Error(`Attempted to leverage a non-existent objective of the quest ${this.key}: ${objectiveKey}.`);
    }

    // return the objective.
    return objective;
  }

  /**
   * Check if the objective named by the given key is completed already.
   * @param {string} objectiveKey The key of the objective to check for completion.
   * @returns {boolean}
   */
  isObjectiveCompleted(objectiveKey)
  {
    return this.isObjectiveInState(OmniObjective.States.Completed, objectiveKey);
  }

  /**
   * Check if the objective named by the given key is in the specified state.
   * @param {number} targetState The state from {@link OmniObjective.States} to check if the objective is in.
   * @param {string} objectiveKey The key of the objective to check the state of.
   * @returns {boolean} True if the objective is in the specified state, false otherwise.
   */
  isObjectiveInState(targetState, objectiveKey)
  {
    // grab the named objective.
    const objective = this.objectiveByKey(objectiveKey);

    // return whether or not the state of this objective matches.
    return objective.state === targetState;
  }

  /**
   * Determines whether or not the objective named by the given key is able to be executed, which is to say the player
   * is working on it right now. This does not consider the state of the quest itself, only the objective.
   * @param {string} objectiveKey The key of the objective to interrogate.
   * @returns {boolean}
   */
  canExecuteObjective(objectiveKey)
  {
    // grab the named objective.
    const objective = this.objectiveByKey(objectiveKey);

    // only an objective in progress can be acted on, regardless of the quest.
    return objective.isActive();
  }
  
  /**
   * A "known" quest is one that is no longer undiscovered/inactive. This includes completed/failed/missed quests.
   * @returns {boolean}
   */
  isKnown()
  {
    return !this.isInactive();
  }
  
  /**
   * An {@link OmniQuest.States.Inactive} quest is one that has yet to be unlocked/discovered by the player.
   * @returns {boolean}
   */
  isInactive()
  {
    return this.isInState(OmniQuest.States.Inactive);
  }
  
  /**
   * An {@link OmniQuest.States.Active} quest is one that has already been unlocked/discovered by the player.
   * @returns {boolean}
   */
  isActive()
  {
    return this.isInState(OmniQuest.States.Active);
  }
  
  /**
   * A {@link OmniQuest.States.Completed} quest is one that had all of its objectives completed with some possibly missed.
   * This is considered a finalized state.
   * @returns {boolean}
   */
  isCompleted()
  {
    return this.isInState(OmniQuest.States.Completed);
  }
  
  /**
   * A {@link OmniQuest.States.Failed} quest is one that had one or more of its objectives placed into a failed state.
   * This is considered a finalized state.
   * @returns {boolean}
   */
  isFailed()
  {
    return this.isInState(OmniQuest.States.Failed);
  }
  
  /**
   * A {@link OmniQuest.States.Missed} quest is one the world closed off before it could finish: every objective still
   * open was placed into a missed state, either because nothing was ever completed (a quest the player walked past) or
   * because it was finalized as missed outright (a questgiver gone for good). Objectives the player had already
   * completed stay completed in the journal; the verdict on the quest is missed regardless.
   * @returns {boolean}
   */
  isMissed()
  {
    return this.isInState(OmniQuest.States.Missed);
  }
  
  /**
   * A "Finalized" quest is one that has been completed/failed/missed.
   * @returns {boolean}
   */
  isFinalized()
  {
    // completed/failed/missed are all forms of finalization.
    if (this.isCompleted()) return true;
    if (this.isFailed()) return true;
    if (this.isMissed()) return true;
  
    // active/inactive are not considered finalized.
    return false;
  }
  
  /**
   * Checks if the quest is in a particular {@link OmniQuest.States}.
   * @param {number} targetState The {@link OmniQuest.States} to compare the current state against.
   * @returns {boolean}
   */
  isInState(targetState)
  {
    return this.state === targetState;
  }
  //endregion state check
  
  //region actions
  /**
   * Unlocks this quest by opening the first objective in its list that has not been done yet, the same walk the quest
   * takes whenever the objective in progress is finished. An objective already done before the quest was unlocked stays
   * done, and the walk passes over it rather than opening it again.
   */
  unlock()
  {
    // validate this quest can be unlocked.
    if (!this.canBeUnlocked())
    {
      const attempt = `attempted to unlock quest with key ${this.key}`;
      Diagnostics.warn(__PLUGIN_NAME__, `${attempt}, but it cannot be unlocked from state ${this.state}.`);
      return;
    }

    // walk the list to the first objective not yet done and open it, which refreshes the quest along the way.
    this._fastForwardToNextObjective();
  }
  
  /**
   * Resets this quest back to being completely unknown.<br/>
   * Note that objectives that are still not-hidden will be visible.
   */
  reset()
  {
    // revert the quest to inactive.
    this.setState(OmniQuest.States.Inactive);
  
    // revert all the objectives to inactive.
    this.objectives.forEach(objective => objective.state = OmniObjective.States.Inactive);
  }
  
  /**
   * Determines whether or not the quest can be unlocked.
   * @returns {boolean}
   */
  canBeUnlocked()
  {
    // only not-yet-unlocked quests can be unlocked.
    if (this.isKnown()) return false;
  
    // the quest can be unlocked.
    return true;
  }
  
  /**
   * Completes the objective named by the given key, then moves the quest along. This is the one way an objective gets
   * completed: the plugin command, scripts, and the slay, fetch, destination and quest-completion checks all come
   * through here, so they all agree on what completing a step does.
   * <pre>
   * 1. An objective already done (completed, failed or missed) stays as it is, and nothing else happens.
   * 2. Otherwise the objective is completed, wherever it sits in the list.
   * 3. If another objective is still in progress, the quest stays on that one and nothing new opens.
   * 4. If the quest was still locked, it unlocks, which opens the first objective not yet done.
   * 5. Otherwise the quest walks on to the first objective not yet done, or completes if none is left.
   * </pre>
   * Completing an objective twice is therefore harmless, which is what lets an event complete its step without first
   * asking whether it already has.
   * @param {string} objectiveKey The key of the objective to complete.
   */
  completeObjective(objectiveKey)
  {
    // grab the named objective; a key this quest does not have stops here, loudly.
    const objective = this.objectiveByKey(objectiveKey);

    // an objective already done stays done, and completing it again moves nothing along.
    if (objective.isFinalized()) return;

    // complete the objective, wherever it sits in the list.
    objective.setState(OmniObjective.States.Completed);

    // an objective finished early, while another is still in progress, leaves the quest on that other one; walking
    // here would open a second objective beside it.
    if (this.activeObjectives().length > 0)
    {
      // the quest stays where it is, but its state still has to reflect the objective just finished.
      this.refreshState();

      // stop processing.
      return;
    }

    // a quest still locked is unlocked by finishing one of its objectives, just as it was before this one finished.
    if (this.canBeUnlocked())
    {
      // unlocking does the walking.
      this.unlock();

      // stop processing.
      return;
    }

    // nothing is in progress anymore, so walk on to the next objective, or finish the quest if none is left.
    this._fastForwardToNextObjective();
  }
  
  /**
   * Fast-forwards to the next objective in the list and changes it from inactive to active. If the newly activated
   * objective is completable immediately, complete it and keep taking one more inactive objective sequentially until we
   * stop immediately completing them and leave the player with an active objective on the quest, or by running out of
   * inactive objectives to activate translating to the quest being officially complete.
   */
  _fastForwardToNextObjective()
  {
    let needsNextObjective;
    do
    {
      // identify the sequentially-next inactive objective in the quest.
      const nextObjective = this.objectives.find(objective => objective.state === OmniObjective.States.Inactive);
  
      // validate there was a next objective.
      if (nextObjective)
      {
        // check if the objective is fulfilled already.
        if (nextObjective.isFulfilled())
        {
          // flag it as completed and cycle to the next one; this is the walk itself, so it takes the raw change
          // rather than going back through completeObjective.
          this._changeObjectiveState(nextObjective, OmniObjective.States.Completed);
          needsNextObjective = true;
        }
        // the objective hasn't already been fulfilled, so lets activate it.
        else
        {
          // flag it as active and stop looking for a next objective.
          this._changeObjectiveState(nextObjective, OmniObjective.States.Active);
          needsNextObjective = false;
        }
      }
      // we have no available next inactive objective.
      else
      {
        // stop looping.
        needsNextObjective = false;
      }
    }
    // keep taking one objective while we have them- one must be active!
    while (needsNextObjective);
  
    // check if there are any additional active objectives.
    const hasAnymoreActiveObjectives = this.objectives.some(objective => objective.isActive());
  
    // if there are still active objectives, then we are done processing for now.
    if (hasAnymoreActiveObjectives) return;
  
    // then there were no more inactive objectives to activate, nor are there any active objectives- quest complete!
    this.flagAsCompleted();
  }
  //endregion actions
  
  //region state management
  /**
   * Gets all objectives currently tracked as {@link OmniObjective.States.Active}.
   * @returns {TrackedOmniObjective[]}
   */
  activeObjectives()
  {
    return this.objectives
      .filter(objective => objective.state === OmniObjective.States.Active);
  }
  
  /**
   * Gets the first-most objective that is currently tracked as {@link OmniObjective.States.Active}.
   * @returns {TrackedOmniObjective}
   */
  immediateObjective()
  {
    return this.activeObjectives()
      .at(0);
  }
  
  /**
   * Flags the objective named by the given key as {@link OmniObjective.States.Missed}, and refreshes the quest's state
   * to match. Nothing moves along: missing an objective opens no other one.
   * @param {string} objectiveKey The key of the objective to flag as missed.
   */
  flagObjectiveAsMissed(objectiveKey)
  {
    // grab the named objective; a key this quest does not have stops here, loudly.
    const objective = this.objectiveByKey(objectiveKey);

    // miss it.
    this._changeObjectiveState(objective, OmniObjective.States.Missed);
  }

  /**
   * Changes one of this quest's objectives to a new state and refreshes the quest's state to match. This is the raw
   * change, with none of the moving along that {@link #completeObjective} does, which is why only this quest's own
   * walk and its manual flags use it.
   * @param {TrackedOmniObjective} objective The objective of this quest to change.
   * @param {number} newState The new {@link OmniObjective.States} to change the objective to.
   */
  _changeObjectiveState(objective, newState)
  {
    // an objective already in the given state has nothing to change.
    if (objective.state === newState) return;

    // flag the objective as the new state.
    objective.setState(newState);

    // refresh the state of the quest.
    this.refreshState();
  }
  
  /**
   * Flags this quest as missed, which automatically miss all active and inactive objectives and miss the quest.
   */
  flagAsMissed()
  {
    // flag all the objectives as missed.
    this.objectives.forEach(objective =>
    {
      // currently-active and yet-to-be active objectives are updated.
      if (objective.isActive() || objective.isInactive())
      {
        // flag the objective as missed.
        objective.setState(OmniObjective.States.Missed);
      }
    });

    // missing a quest is a verdict rather than a derivation: objectives the player already completed stay completed
    // in the journal, and reading the state back off them would call a half-finished quest completed instead of
    // missed. the caller has already decided, so the state is set directly.
    this.setState(OmniQuest.States.Missed);
  }
  
  /**
   * Flags this quest as failed, which automatically fail all active and inactive objectives and fail the quest.
   */
  flagAsFailed()
  {
    // flag all the objectives as missed.
    this.objectives.forEach(objective =>
    {
      // currently-active and yet-to-be active objectives are updated.
      if (objective.isActive() || objective.isInactive())
      {
        // flag the objective as failed.
        objective.setState(OmniObjective.States.Failed);
      }
    });
  
    // refresh the state resulting in the quest becoming failed.
    this.refreshState();
  }
  
  /**
   * Flags this quest as completed, which automatically complete all active objectives, and misses all inactive ones.
   */
  flagAsCompleted()
  {
    // forcefully flag all the objectives as missed and at once.
    this.objectives.forEach(objective =>
    {
      // all remaining active objectives will be flagged as completed.
      if (objective.isActive())
      {
        objective.setState(OmniObjective.States.Completed);
      }
  
      // all remaining inactive objectives will be flagged as missed- but this doesn't prevent a quest from completing.
      if (objective.isInactive())
      {
        objective.setState(OmniObjective.States.Missed);
      }
    });
  
    // refresh the state resulting in the quest becoming completed.
    this.refreshState();
  
    // evaluate if the quest quest being completed checked any boxes.
    this._processQuestCompletionQuestsCheck();
  }
  
  /**
   * Evaluate all active quest completion objectives that reside applicable to this quest.
   */
  _processQuestCompletionQuestsCheck()
  {
    // grab all the valid objectives.
    const activeQuestCompletionObjectives = QuestManager.getValidQuestCompletionObjectives();
  
    // if there are none, don't try to process this.
    if (activeQuestCompletionObjectives.length === 0) return;
  
    // iterate over each of the destination objectives.
    activeQuestCompletionObjectives.forEach(objective =>
    {
      // check if all quests have been completed for the target objective after this quest.
      if (!objective.hasCompletedAllQuests()) return;
  
      // grab the quest for reference.
      const questToProgress = QuestManager.quest(objective.questKey);

      // complete the objective, which moves its quest along; one already completed by an earlier pass stays put.
      questToProgress.completeObjective(objective.key);
    }, this);
  
  }
  
  /**
   * Refreshes the state of the quest based on the state of its objectives.
   */
  refreshState()
  {
    // first handle the possibility that any of the objectives are failed- which fail the quest.
    const anyFailed = this.objectives.some(objective => objective.isFailed());
    if (anyFailed)
    {
      this.setState(OmniObjective.States.Failed);
      return;
    }
  
    // second handle the possibility that all the objectives are unknown, aka this is an unknown quest still.
    const allUnknown = this.objectives.every(objective => objective.isInactive());
    if (allUnknown)
    {
      this.setState(OmniObjective.States.Inactive);
      return;
    }
  
    // third handle the possibility that the quest is ongoing because some objectives are still active.
    const someActive = this.objectives.some(objective => objective.isActive());
    if (someActive)
    {
      this.setState(OmniObjective.States.Active);
      return;
    }
  
    // fourth handle the possibility that the quest was missed outright: every objective was skipped and nothing was
    // ever completed, which is what a quest the player walked straight past looks like. this has to be judged before
    // the completion check below, because a missed objective also counts toward that.
    const allMissed = this.objectives.every(objective => objective.isMissed());
    if (allMissed)
    {
      this.setState(OmniQuest.States.Missed);
      return;
    }

    // fifth handle the possibility that the quest is completed because all objectives are complete, or missed.
    const enoughComplete = this.objectives
      .every(objective => objective.isCompleted() || objective.isMissed());
    if (enoughComplete)
    {
      this.setState(OmniObjective.States.Completed);
      return;
    }
  
    // falling through every branch above is the ordinary "nothing changed" outcome, not a fault.
  }
  
  /**
   * Sets the state of the quest to a designated state regardless of objectives' status.<br/>
   * It is normally recommended to use {@link #refreshState} if desiring to change state so that the objectives determine
   * the quest state when managing the state programmatically. Unexpected behavior may occur if this is executed from
   * outside of state refresh.
   * @param {number} newState The new state to set this quest to.
   */
  setState(newState)
  {
    // validate your inputs!
    if (newState < 0 || newState > 4)
    {
      Diagnostics.error(__PLUGIN_NAME__, `attempted to set invalid state for this quest: ${newState}.`);
      throw new Error('Invalid quest state provided for setting of state.');
    }
  
    // if it is already the given state, don't try to set it again.
    if (this.state === newState) return;
  
    // update the state.
    this.state = newState;
  
    // trigger on-state-change effects.
    this.onQuestStateChange();
  }
  
  /**
   * The hook for when the state of the quest changes.
   */
  onQuestStateChange()
  {
    // check if the log plugin is present to announce through. a bare $mapLogs reference would
    // throw a ReferenceError rather than read as falsy when J-Log is not loaded at all.
    if (J.LOG)
    {
      // handle logging.
      this.handleQuestUpdateLog();
    }
  }
  
  /**
   * Generate a dialog indicating the quest state has been updated.
   */
  handleQuestUpdateLog()
  {
    // don't log if we are resetting a quest.
    if (this.state === OmniQuest.States.Inactive) return;
  
    // start the message stating the quest is updated.
    const questUpdatedLines = [ `\\C[1][${this.name()}]\\C[0]` ];
  
    // determine by state.
    switch (this.state)
    {
      case OmniQuest.States.Active:
        questUpdatedLines.push('Quest unlocked.');
        break;
      case OmniQuest.States.Completed:
        questUpdatedLines.push('Quest completed.');
        break;
      case OmniQuest.States.Failed:
        questUpdatedLines.push('Quest failed.');
        break;
      case OmniQuest.States.Missed:
        questUpdatedLines.push('Quest missed.');
        break;
      default:
        // if somehow we got here without a known finalization, ignore.
        Diagnostics.warn(__PLUGIN_NAME__, `unexpected state change for logging: ${this.state}`);
        return;
    }
  
    // construct the message.
    const log = new DiaLogBuilder()
      .setLines(questUpdatedLines)
      .build();
  
    // display the log.
    $mapLogs.dialog.addLog(log);
  }
  //endregion state management
}

SerializableRegistry.register(TrackedOmniQuest);

export default TrackedOmniQuest;
//endregion TrackedOmniQuest
