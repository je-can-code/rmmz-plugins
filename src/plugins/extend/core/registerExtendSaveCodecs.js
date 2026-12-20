//region registerExtendSaveCodecs
/**
 * Keeps whatever a {@link Game_Item} carries out of every savefile.<br/>
 * An item only ever carries something the database does not hold- almost always a skill an extension has merged,
 * built from whatever its caster has learned (see {@link Game_Item#carryWhenSynthetic}). That is derived data, and a
 * save stores what something was derived from rather than the result: the item's data class and id are written as
 * always, while a merged copy frozen into the file would never see its caster learn or forget an extension, nor a
 * rebalance of the skill beneath it. The encoder refuses to write one anyway, so a save made while any item carried a
 * merged skill would throw before anything reached the disk.
 *
 * The cold value is null, which is exactly what {@link Game_Item#object} reads as nothing carried, so a loaded item
 * answers with the database row its id names. The engine's skill menu, for one, remembers the last skill used through
 * one of these; that memory only ever places the cursor, and after a load it names the skill's plain row instead.
 *
 * J-Base-Save is the plugin that registers `Game_Item`, and it is genuinely optional, so the declaration waits on the
 * same namespace check every other save declaration does.
 */
if (J.BASE.EXT.SAVE)
{
  SerializableRegistry.extend(Game_Item, {
    transients: {
      _item: () => null,
    },
  });
}
//endregion registerExtendSaveCodecs