//region JABS_RepositionStall
/**
 * Tracks whether the steps a battler asks for while getting into position for its decided action are landing, so
 * a position it cannot reach is given up on instead of chased forever.
 *
 * Phase 2 of the AI asks for one step toward position on every frame until the battler is in position, and nothing
 * in that loop notices when the steps stop landing. A battler pressed against its target's own body, or asking for a
 * step something else refuses, is handed the same step again on every frame and never arrives. Because a move command
 * faces its character whether or not the move succeeds, the result reads as a battler standing still with its
 * action ready rather than as one that is stuck.
 *
 * **Movement is measured, not distance to the target.** A battler chasing a target that walks away, or walking the
 * long way around an obstacle, can spend a long time getting no closer while doing exactly the right thing, and
 * must never be stopped for it. What is tracked instead is the spot the battler last stood on, and how many frames
 * have passed without a step carrying it clear of that spot. Any real walk clears it within a few frames and
 * starts the count over; a battler walking in place, or shuffling a step back and forth against whatever blocks
 * it, never does.
 */
class JABS_RepositionStall
{
  /**
   * The decided action the current attempt belongs to, or `null` before this battler has made an attempt at all.
   *
   * An attempt belongs to one decision rather than being cleared by whoever makes the next one, because more than
   * one thing decides actions for a battler, and a reset missed by any of them would hand the new decision a stall
   * it never earned. Comparing the decision itself catches every one of them.
   * @type {JABS_Action|null}
   */
  #action = null;

  /**
   * The x coordinate of the spot this battler last stood on.
   * @type {number}
   */
  #anchorX = 0;

  /**
   * The y coordinate of the spot this battler last stood on.
   * @type {number}
   */
  #anchorY = 0;

  /**
   * How many consecutive repositioning frames have passed without a step carrying this battler clear of
   * {@link #anchorX}, {@link #anchorY}.
   * @type {number}
   */
  #framesWithoutProgress = 0;

  /**
   * Records how this frame's repositioning went.
   *
   * A decision other than the one the attempt belongs to starts a fresh attempt. The next action may want a
   * different spot entirely, and even when it wants the same one, the frames spent failing at the last action are
   * not this one's to inherit.
   * @param {JABS_Action} action The decided action the battler is getting into position for.
   * @param {number} x The battler's x coordinate this frame.
   * @param {number} y The battler's y coordinate this frame.
   * @param {number} progressDistance How far a step must carry the battler from where it last stood to count.
   */
  observe(action, x, y, progressDistance)
  {
    // a different decision, or a first look at one, is a new problem entirely.
    if (action !== this.#action)
    {
      this.#beginAttempt(action, x, y);

      return;
    }

    // a step that carried the battler clear of where it last stood means it is still getting somewhere.
    if (this.#hasLeftAnchor(x, y, progressDistance))
    {
      this.#anchorAt(x, y);

      return;
    }

    // otherwise this frame bought nothing.
    this.#framesWithoutProgress += 1;
  }

  /**
   * Whether the battler has moved far enough from the spot it last stood on for the step to count.
   * @param {number} x The battler's x coordinate this frame.
   * @param {number} y The battler's y coordinate this frame.
   * @param {number} progressDistance How far a step must carry the battler from where it last stood to count.
   * @returns {boolean} True if the battler has left the spot, false if it is still standing on it.
   */
  #hasLeftAnchor(x, y, progressDistance)
  {
    // measure in a straight line, so a diagonal walk counts the same as a straight one.
    const distance = Math.hypot(x - this.#anchorX, y - this.#anchorY);

    // only clearing the distance counts; a step that lands exactly on its edge is still the same spot.
    return distance > progressDistance;
  }

  /**
   * Starts a fresh attempt for the given decision, measured from wherever the battler happens to be standing.
   * @param {JABS_Action} action The decided action the attempt belongs to.
   * @param {number} x The battler's x coordinate this frame.
   * @param {number} y The battler's y coordinate this frame.
   */
  #beginAttempt(action, x, y)
  {
    this.#action = action;
    this.#anchorAt(x, y);
  }

  /**
   * Takes the given spot as the one the battler last stood on, and starts the count of frames without progress
   * over from it.
   * @param {number} x The x coordinate of the spot.
   * @param {number} y The y coordinate of the spot.
   */
  #anchorAt(x, y)
  {
    this.#anchorX = x;
    this.#anchorY = y;
    this.#framesWithoutProgress = 0;
  }

  /**
   * Whether the battler has gone long enough without a step landing to stop asking for them.
   * @param {number} stallFrames How many repositioning frames without progress are tolerated.
   * @returns {boolean} True if the battler should stop asking for steps, false otherwise.
   */
  isStalled(stallFrames)
  {
    // give up only once the patience has actually run out.
    return this.#framesWithoutProgress >= stallFrames;
  }
}

export default JABS_RepositionStall;
//endregion JABS_RepositionStall