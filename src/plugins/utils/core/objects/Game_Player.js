import PlaytestStart from '../services/PlaytestStart.js';

/**
 * Extends {@link #setupForNewGame}.<br/>
 * Also starts a playtest launched from a chosen tile on that tile instead.
 *
 * The engine reserves the transfer to System.json's start, and a requested tile replaces that reservation with
 * one made exactly the same way- facing down, with no fade- so the party arrives just as though System.json had
 * named the tile itself. Every new game passes through here, from the title or straight from boot alike, so
 * every new game in that playtest starts on the tile.
 */
J.UTILS.Aliased.Game_Player.set('setupForNewGame', Game_Player.prototype.setupForNewGame);
Game_Player.prototype.setupForNewGame = function()
{
  // perform original logic.
  J.UTILS.Aliased.Game_Player.get('setupForNewGame')
    .call(this);

  // a normal start keeps the reservation the engine just made.
  if (PlaytestStart.isRequested() === false) return;

  // face down and skip the fade, the same as the engine does for System.json's start.
  this.reserveTransfer(PlaytestStart.startMapId(), PlaytestStart.startX(), PlaytestStart.startY(), 2, 0);
};

/**
 * Now you can retrieve the player's battler from the player.
 * This is synonymous with {@link Game_Party.leader}.<br>
 * @returns {Game_Actor|null}
 */
Game_Player.prototype.battler = function()
{
  // the leader is synonymous for the player.
  const battler = $gameParty.leader();

  // check if we have a leader battler.
  if (!battler)
  {
    console.warn("There is currently no leader.");
    return null;
  }

  // return the found battler.
  return battler;
};