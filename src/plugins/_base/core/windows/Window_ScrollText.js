//region Window_ScrollText
/**
 * Gets the tallest contents bitmap this window will allocate for one message.
 *
 * The engine draws scrolling text into a bitmap no taller than this, and cuts the text into blocks of
 * this height less the window's own, redrawing once per block as the text climbs the screen.
 * @returns {number} The maxBitmapHeight.
 */
Window_ScrollText.prototype.maxBitmapHeight = function()
{
  // hand back the bitmap budget.
  return this._maxBitmapHeight;
};

/**
 * Sets the tallest contents bitmap this window will allocate for one message.
 * @param {number} maxBitmapHeight The new maxBitmapHeight.
 */
Window_ScrollText.prototype.setMaxBitmapHeight = function(maxBitmapHeight)
{
  // assign the bitmap budget.
  this._maxBitmapHeight = maxBitmapHeight;
};

/**
 * The smallest bitmap budget this window can scroll its text correctly with.
 *
 * Every message starts one whole window below the top, so the scroll position begins at the window's
 * height, negated, and the engine places everything it draws by that position modulo the block height.
 * The modulo only lands where it should while the block is taller than the window. Once it is not, the
 * very first draw lands a block below the top of a bitmap that is only as tall as the text, and nothing
 * of the message is ever seen- which, against the engine's own fixed budget of 2048, is every message in
 * a window 1024 or more pixels tall. A block equal to the window fails too, since the modulo of a number
 * by itself is zero.
 *
 * Twice the window and one pixel more is the least that keeps the block taller than the window.
 * @returns {number}
 */
Window_ScrollText.prototype.minimumMaxBitmapHeight = function()
{
  // one window of overlap, plus a block at least a pixel taller than the window.
  return (this.height * 2) + 1;
};

/**
 * Extends {@link #updatePlacement}.<br/>
 * Also grows the bitmap budget to fit the window just placed.
 *
 * Placement is the moment this window takes on its height, and {@link #startMessage} cuts the text into
 * blocks from the budget immediately afterward, so this is the one point where the budget can follow the
 * window it serves. It only ever grows: wherever the engine's own budget already works it is kept exactly,
 * so a screen short enough to scroll correctly without this scrolls exactly as it did.
 *
 * The ceiling that remains is the graphics card's. A long message's bitmap is as tall as the budget, and a
 * texture taller than the card's maximum texture size cannot be drawn at all, so a window more than half
 * that tall still shows nothing for text longer than that maximum.
 */
J.BASE.Aliased.Window_ScrollText.set('updatePlacement', Window_ScrollText.prototype.updatePlacement);
Window_ScrollText.prototype.updatePlacement = function()
{
  // perform original logic.
  J.BASE.Aliased.Window_ScrollText.get('updatePlacement')
    .call(this);

  // keep whichever is taller: the budget already in place, or the least this window needs.
  const budget = Math.max(this.maxBitmapHeight(), this.minimumMaxBitmapHeight());

  // and hand it over before the message is cut into blocks.
  this.setMaxBitmapHeight(budget);
};
//endregion Window_ScrollText