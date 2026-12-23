//region Game_Action
/**
 * Overwrites {@link #applyItemUserEffect}.<br/>
 * Pays the user the full TP its skill or item grants on use.
 *
 * The engine scales this gain by the user's {@link Game_BattlerBase#tcr}, the parameter it calls the TP
 * Charge Rate. This plugin makes that parameter a price instead: it scales what skills cost in TP (see
 * {@link Game_BattlerBase#skillTpCost}), the same way MCR scales what they cost in MP. A price has no say
 * in what a battler earns, so gear that makes skills cheaper never also shrinks the TP they give back.
 *
 * Overwritten rather than aliased because the original body is that one gain with the rate folded in, so
 * calling it as well would pay the gain twice.
 * @param {Game_Battler} _target The battler the action landed on, unused because the gain is the user's.
 */
Game_Action.prototype.applyItemUserEffect = function(_target)
{
  // the TP this skill or item grants its user on use, as the database writes it.
  const { tpGain } = this.item();

  // pay all of it to the user, quietly, the same way the engine always has.
  this.subject()
    .gainSilentTp(tpGain);
};
//endregion Game_Action