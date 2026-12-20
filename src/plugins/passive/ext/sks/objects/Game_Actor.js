//region Game_Actor
/**
 * Extends {@link #getPassiveStateSourcedSkills}.<br/>
 * Narrows the passive-state-sourced skill list down to skills that are exempt from SKS
 * gating (tagged <unslotted>, ineligible for slotting, or exempted for this battler
 * specifically via <unslottedSkills:[...]>) or currently equipped via SKS. This is
 * actor-only- SKS equip state does not exist for enemies, so enemies keep deriving
 * passives from every learned skill via the unmodified base implementation.
 */
J.PASSIVE.EXT.SKS.Aliased.Game_Actor.set('getPassiveStateSourcedSkills', Game_Actor.prototype.getPassiveStateSourcedSkills);
Game_Actor.prototype.getPassiveStateSourcedSkills = function()
{
  // perform original logic.
  const learnedSkills = J.PASSIVE.EXT.SKS.Aliased.Game_Actor.get('getPassiveStateSourcedSkills')
    .call(this);

  // build a lookup of every skill id currently sitting in an SKS slot.
  const equippedSkillIds = this.equippedSkills()
    .map(skill => skill.id);

  const equippedIds = new Set(equippedSkillIds);

  // grab this battler's own per-actor slot-requirement exemptions.
  const forcedUnslottedIds = this.forcedUnslottedSkillIds();

  // keep skills that are exempt from slotting (globally or for this battler), or equipped.
  return learnedSkills.filter(skill => skill.unslotted === true
    || forcedUnslottedIds.has(skill.id)
    || equippedIds.has(skill.id));
};

/**
 * Extends {@link #equipSkillToSlot}.<br/>
 * Also rebuilds this actor's passive states once the equip has landed, because the narrowing above reads
 * the slots and nothing else rebuilds passives when a slot changes. Without this, a skill just slotted
 * would contribute nothing until some unrelated refresh (a state, a piece of gear) happened to come along.
 *
 * This hangs off the action rather than J-SkillSlots' change hooks on purpose. Moving a skill from one
 * slot to another fires the unequip hook partway through, while the skill sits in no slot at all, and a
 * rebuild at that instant would drop its passive for a moment. Everything watching the battler's data
 * sees that moment too: JABS, for one, clears any button holding a skill the actor no longer knows, so
 * every skill the passive grants would come off its button and stay off after the move finished. By the
 * time the action returns, the slots are final.
 * @param {number} slotIndex The index of the slot to equip into.
 * @param {number} skillId The id of the skill to equip.
 */
J.PASSIVE.EXT.SKS.Aliased.Game_Actor.set('equipSkillToSlot', Game_Actor.prototype.equipSkillToSlot);
Game_Actor.prototype.equipSkillToSlot = function(slotIndex, skillId)
{
  // note what the slot held going in, to tell afterward whether the equip changed anything.
  const previousSkillId = this.getSkillIdInSlot(slotIndex);

  // perform original logic.
  J.PASSIVE.EXT.SKS.Aliased.Game_Actor.get('equipSkillToSlot')
    .call(this, slotIndex, skillId);

  // the slots are final now, so rebuild the passives against them if this slot changed.
  this.refreshPassiveStatesIfSlotChanged(slotIndex, previousSkillId);
};

/**
 * Extends {@link #unequipSkillFromSlot}.<br/>
 * Also rebuilds this actor's passive states once the skill is out of its slot, so its passive stops
 * counting at once rather than lingering until some unrelated refresh happened to come along.
 * @param {number} slotIndex The index of the slot to clear.
 */
J.PASSIVE.EXT.SKS.Aliased.Game_Actor.set('unequipSkillFromSlot', Game_Actor.prototype.unequipSkillFromSlot);
Game_Actor.prototype.unequipSkillFromSlot = function(slotIndex)
{
  // note what the slot held going in, to tell afterward whether the unequip changed anything.
  const previousSkillId = this.getSkillIdInSlot(slotIndex);

  // perform original logic.
  J.PASSIVE.EXT.SKS.Aliased.Game_Actor.get('unequipSkillFromSlot')
    .call(this, slotIndex);

  // the slot is final now, so rebuild the passives against it if it changed.
  this.refreshPassiveStatesIfSlotChanged(slotIndex, previousSkillId);
};

/**
 * Rebuilds this actor's passive states, but only when the given slot holds a different skill than it did
 * before a slot action ran. An action that changed nothing leaves the passives exactly as they were: an
 * equip the actor could not afford, a skill confirmed back into the slot it already held, or an unequip of
 * a slot that was already empty. That last one does happen. J-SkillSlots prunes stale slots from inside
 * the very battler-data cascade a rebuild sets off, so when several slots go stale at once, the outer
 * prune revisits slots that a nested one has already emptied. Skipping those keeps one rebuild per change.
 *
 * Comparing this one slot is enough. The only other slot an equip ever touches is the one a moving skill
 * left, and that only happens when the skill lands in this slot, which changes this slot too.
 * @param {number} slotIndex The index of the slot the action targeted.
 * @param {number} previousSkillId The id of the skill the slot held before the action, or 0 if it was empty.
 */
Game_Actor.prototype.refreshPassiveStatesIfSlotChanged = function(slotIndex, previousSkillId)
{
  // the slot holds what it held going in, so no passive can have changed.
  if (this.getSkillIdInSlot(slotIndex) === previousSkillId) return;

  // something moved in or out of this slot- rebuild the passives against the slots as they stand now.
  this.refreshPassiveStates();
};
//endregion Game_Actor
