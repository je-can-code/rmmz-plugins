//region Scene_Boot
import PlaytestStart from '../services/PlaytestStart.js';

/**
 * Extends `startNormalGame()` to accommodate plugin parameters.
 * If the "auto-newgame" parameter is true, then we skip straight into a new game,
 * bypassing the title screen altogether.
 *
 * A playtest launched from a chosen tile skips the title the same way, whatever the parameter says: starting
 * "from here" means starting there, and a title screen in between would only stand in the way of it.
 */
J.UTILS.Aliased.Scene_Boot.set('startNormalGame', Scene_Boot.prototype.startNormalGame);
Scene_Boot.prototype.startNormalGame = function()
{
  // if using the "autostart-newgame" feature, or launched from a chosen tile, then skip straight to a new game.
  if (J.UTILS.Metadata.autostartNewgame || PlaytestStart.isRequested())
  {
    this.checkPlayerLocation();
    DataManager.setupNewGame();
    SceneManager.goto(Scene_Map);
  }
  // otherwise, perform original logic.
  else
  {
    // perform original logic.
    J.UTILS.Aliased.Scene_Boot.get('startNormalGame')
      .call(this);
  }
};

/**
 * Extends {@link #checkPlayerLocation}.<br/>
 * Also lets a playtest launched from a chosen tile start without a start position in System.json.
 *
 * The engine refuses to start a new game while System.json names no start map. A requested tile is a start
 * position in its own right, so with one in hand there is nothing to refuse.
 */
J.UTILS.Aliased.Scene_Boot.set('checkPlayerLocation', Scene_Boot.prototype.checkPlayerLocation);
Scene_Boot.prototype.checkPlayerLocation = function()
{
  // a requested tile is where the party starts, whatever System.json says.
  if (PlaytestStart.isRequested()) return;

  // perform original logic.
  J.UTILS.Aliased.Scene_Boot.get('checkPlayerLocation')
    .call(this);
};

/**
 * Extends {@link #start}.<br/>
 * Also shows the devtools window because I need that to do dev things.
 */
J.UTILS.Aliased.Scene_Boot.set('start', Scene_Boot.prototype.start);
Scene_Boot.prototype.start = function()
{
  // perform original logic.
  J.UTILS.Aliased.Scene_Boot.get('start')
    .call(this);

  // if using the "autoload-devtools" feature, then also load this up.
  if (J.UTILS.Metadata.autoloadDevtools)
  {
    // show the dev tools automatically.
    SceneManager.showDevTools();

    // set a timer for after the devtools has loaded to focus the game window.
    setTimeout(() => nw.Window.get()
      .focus(), 1000);
  }
};
//endregion Scene_Boot