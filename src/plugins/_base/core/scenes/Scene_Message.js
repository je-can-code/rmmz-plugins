//region Scene_Message
/**
 * Gets the window this scene shows its messages in.
 *
 * It is the first window the message system creates: the scroll text, the gold, the name box, the
 * choices, the number input and the event item all come after it. So anything that has to draw beneath
 * every one of them can anchor on this window, and go in just below it.
 * @returns {Window_Message} The messageWindow.
 */
Scene_Message.prototype.messageWindow = function()
{
  // hand back the window this scene shows its messages in.
  return this._messageWindow;
};
//endregion Scene_Message