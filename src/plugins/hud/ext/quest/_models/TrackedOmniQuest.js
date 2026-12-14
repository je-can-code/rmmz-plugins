//region TrackedOmniQuest
/**
 * Extends {@link refreshState}.<br/>
 * Also flags the HUD for refreshment.
 */
J.HUD.EXT.QUEST.Aliased.TrackedOmniQuest.set('refreshState', TrackedOmniQuest.prototype.refreshState);
TrackedOmniQuest.prototype.refreshState = function()
{
  // perform original logic.
  J.HUD.EXT.QUEST.Aliased.TrackedOmniQuest.get('refreshState')
    .call(this);

  // also refresh the quest HUD with a progression of objectives.
  $hudManager.requestQuestRefresh();
};

/**
 * Extends {@link #unlock}.<br/>
 * Also starts tracking the quest it unlocked when the HUD has no other quest to show.
 */
J.HUD.EXT.QUEST.Aliased.TrackedOmniQuest.set('unlock', TrackedOmniQuest.prototype.unlock);
TrackedOmniQuest.prototype.unlock = function()
{
  // perform original logic.
  J.HUD.EXT.QUEST.Aliased.TrackedOmniQuest.get('unlock')
    .call(this);

  // check if we have any tracked quests.
  const hasNoTrackedQuests = QuestManager.trackedQuests().length === 0;

  // check if there is nothing else tracked, and this quest is now active.
  if (hasNoTrackedQuests && this.state === OmniQuest.States.Active)
  {
    // start tracking it!
    this.toggleTracked();

    // and also refresh the HUD.
    $hudManager.requestQuestRefresh();
  }
};

//endregion TrackedOmniQuest