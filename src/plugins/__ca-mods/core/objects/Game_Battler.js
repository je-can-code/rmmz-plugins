//region Game_Battler
/**
 * Whether or not this battler carries a lure for the named.<br/>
 * Read from every source the battler carries, gear, states, passives and all, so an accessory, a buff or anything
 * else can grant it without any of them needing to know about the others. One source carrying it is enough.
 * @returns {boolean}
 */
Game_Battler.prototype.hasNamedLure = function()
{
  // every source this battler carries, wherever it comes from.
  const notes = this.getAllNotes();

  // any one of them carrying the lure is enough.
  return RPGManager.checkForBooleanFromAllNotesByRegex(notes, J.CAMods.RegExp.NamedLure);
};
//endregion Game_Battler