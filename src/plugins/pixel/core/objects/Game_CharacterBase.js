//region Game_CharacterBase
import PIXEL_CollisionManager from './../managers/PIXEL_CollisionManager.js';
import PixelDebugSampler from './../_models/PixelDebugSampler.js';

//region init
/**
 * Extends {@link Game_CharacterBase.initMembers}.<br/>
 * Includes this plugin's extra properties as well.
 */
J.PIXEL.Aliased.Game_CharacterBase.set('initMembers', Game_CharacterBase.prototype.initMembers);
Game_CharacterBase.prototype.initMembers = function()
{
  // perform original logic.
  J.PIXEL.Aliased.Game_CharacterBase.get('initMembers')
    .call(this);

  // initialize the additional members.
  this.initPixelMovementMembers();
};

/**
 * Initializes the new members related to this plugin.
 * Uses ??= so that pre-existing values on a loaded save are never overwritten,
 * making this method safe to call defensively at any point.
 */
Game_CharacterBase.prototype.initPixelMovementMembers = function()
{
  /**
   * The shared root namespace for all of J's plugin data.
   */
  this._j ||= {};

  /**
   * The pixel movement namespace, scoped under _j to avoid collisions
   * with properties introduced by other plugins.
   */
  this._j._pixel ||= {};

  /**
   * The collection for tracking the {@link Point} coordinates for all members.
   * This is managed in a first-in-first-out (FIFO) style.
   * @type {Point[]}
   */
  this._j._pixel._positionalRecords ??= [];

  /**
   * Whether or not one of the directional inputs are being held down.
   * @type {boolean} True if at least one direction is being held, false otherwise.
   */
  this._j._pixel._movePressing ??= false;

  /**
   * The move distance for tracking steps.
   * @type {number}
   */
  this._j._pixel._moveDistance ??= 0;

  /**
   * The number of steps this character has taken.
   * @type {number}
   */
  this._j._pixel._steps ??= 0;

  /**
   * Cooldown frames after a pixel move before another can be issued.
   * Prevents AllyAI from pushing every single frame.
   * @type {number}
   */
  this._j._pixel._moveCooldown ??= 0;

  /**
   * Whether a pixel-route repeat is currently active for this character.
   * Used to repeat a single move-route command multiple times to cover the intended distance.
   * @type {boolean}
   */
  this._j._pixel._repeatMoveActive ??= false;

  /**
   * How many remaining repeat-ticks are left for the current route command.
   * @type {number}
   */
  this._j._pixel._repeatMoveCount ??= 0;

  /**
   * Whether the move this character is making right now is a step of its move route.
   * Raised only while the route's own movement command runs, and lowered the moment it returns, so a move from
   * anywhere else- the player's input, AI, a script- never travels a route step's distances.
   * @type {boolean}
   */
  this._j._pixel._takingRouteStep ??= false;

  /**
   * Flag indicating whether a pixel step occurred this frame.
   * Used to preserve walk animation even when render coords snap each update.
   * @type {boolean}
   */
  this._j._pixel._movedThisFrame ??= false;

  /**
   * The cached direction for the micro-route (if any).
   * @type {number}
   */
  this._j._pixel._mrDir ??= 0;

  /**
   * The remaining frames to apply the cached micro-route direction.
   * @type {number}
   */
  this._j._pixel._mrFrames ??= 0;
};
//endregion init

/**
 * Returns the pixel movement state namespace for this character.
 * `initMembers` is aliased to seed this namespace, so it is always present.
 * @returns {object} The `this._j._pixel` state object.
 */
Game_CharacterBase.prototype._pixelState = function()
{
  // hand back the namespace every pixel accessor reads through.
  return this._j._pixel;
};

//region properties
/**
 * Gets the remaining cooldown frames before another pixel move can be issued.
 * @returns {number} The remaining cooldown frames.
 */
Game_CharacterBase.prototype.getPixelMoveCooldown = function()
{
  // Return the remaining cooldown frames for pixel movement.
  return this._pixelState()._moveCooldown;
};

/**
 * Sets the remaining cooldown frames for pixel movement.
 * @param {number} frames The number of frames to set for cooldown.
 */
Game_CharacterBase.prototype.setPixelMoveCooldown = function(frames)
{
  // Assign the new cooldown frame count for pixel movement.
  this._pixelState()._moveCooldown = frames;
};

/**
 * Gets whether or not a pixel-route command repeat is currently active.
 * @returns {boolean} True if a repeat is ongoing, false otherwise.
 */
Game_CharacterBase.prototype.isRepeatMoveActive = function()
{
  return this._pixelState()._repeatMoveActive === true;
};

/**
 * Begins a pixel-route command repeat cycle.
 */
Game_CharacterBase.prototype.beginRepeatMove = function()
{
  // activate the repeat flag.
  this._pixelState()._repeatMoveActive = true;
};

/**
 * Ends the current pixel-route command repeat cycle.
 */
Game_CharacterBase.prototype.stopRepeatMove = function()
{
  // deactivate the repeat flag.
  this._pixelState()._repeatMoveActive = false;
};

/**
 * Gets how many repeat-ticks remain for the current route command.
 * @returns {number} The remaining repeat count.
 */
Game_CharacterBase.prototype.getRepeatMoveCount = function()
{
  return this._pixelState()._repeatMoveCount;
};

/**
 * Sets the repeat-tick counter to a given number.
 * @param {number} count The number of ticks to hold the current command.
 */
Game_CharacterBase.prototype.setRepeatMoveCount = function(count)
{
  // assign the new repeat count.
  this._pixelState()._repeatMoveCount = count;
};

/**
 * Decrements the repeat-tick counter by one.
 */
Game_CharacterBase.prototype.decrementRepeatMoveCount = function()
{
  // only decrement if there is a remaining count.
  if (this.getRepeatMoveCount() > 0)
  {
    // reduce by one tick.
    this.setRepeatMoveCount(this.getRepeatMoveCount() - 1);
  }
};

/**
 * Gets whether the move this character is making right now is a step of its move route.<br/>
 * True only while the route's own movement command runs ({@link Game_Character#handlePixelRoutineMove}), so it is
 * false for every move made between a route step's frames, as well as for moves with no route at all.
 * @returns {boolean} True while a route's movement command is running, false otherwise.
 */
Game_CharacterBase.prototype.isTakingRouteStep = function()
{
  return this._pixelState()._takingRouteStep === true;
};

/**
 * Raises or lowers the flag marking the move this character is making as a step of its move route.
 * @param {boolean} takingRouteStep Whether the move about to be made is a route step's.
 */
Game_CharacterBase.prototype.flagTakingRouteStep = function(takingRouteStep)
{
  // record whether this move belongs to a route step.
  this._pixelState()._takingRouteStep = takingRouteStep;
};

/**
 * Gets the default repeat count for a single route command based on collision density.
 * This ensures that scripted movement commands cover the full intended tile distance.
 * @returns {number} The collision step count.
 */
Game_CharacterBase.prototype.pixelRepeatCountForRoute = function()
{
  // repeat enough frames to cover exactly one full tile at this character's speed.
  return Math.ceil(1.0 / this.distancePerFrame());
};

/**
 * Gets how far one frame of a move route's step travels, along each axis the step moves on.<br/>
 * A route step always ends exactly one tile on, whatever this character's speed: speed decides only how many frames
 * the step takes ({@link Game_CharacterBase#pixelRepeatCountForRoute}), never how far it goes. Every frame but the
 * last covers the full per-frame distance, and the last covers only what is left of the tile, which is how the
 * engine's own movement comes to rest on its target tile. A speed that divides a tile evenly, as every engine speed
 * does, makes the last frame a full one too.
 * @returns {number} The distance in tiles that this frame of the step travels.
 */
Game_CharacterBase.prototype.pixelRouteFrameDistance = function()
{
  // the full distance a frame covers at this character's speed.
  const perFrame = this.distancePerFrame();

  // every frame of the step but its last covers the full distance.
  if (this.getRepeatMoveCount() > 1) return perFrame;

  // the frames of the step before this one have covered all but the last piece of the tile.
  const framesBefore = this.pixelRepeatCountForRoute() - 1;
  const coveredBefore = framesBefore * perFrame;

  // so the last frame covers only what is left, and the step lands exactly one tile on.
  return 1 - coveredBefore;
};

/**
 * Decrements the pixel-move cooldown by one frame if applicable.
 */
Game_CharacterBase.prototype.decrementPixelMoveCooldown = function()
{
  // Only decrement if we actually have a cooldown remaining.
  if (this.getPixelMoveCooldown() > 0)
  {
    // Reduce the cooldown by a single frame.
    this.setPixelMoveCooldown(this.getPixelMoveCooldown() - 1);
  }
};

/**
 * Determines whether or not we are currently on a cooldown for pixel movement.
 * @returns {boolean}
 */
Game_CharacterBase.prototype.isPixelOnCooldown = function()
{
  // if we have any current cooldown value, we are on cooldown.
  return this.getPixelMoveCooldown() > 0;
};

/**
 * Flags whether or not this character performed a pixel step this frame.
 * @param {boolean=} moved Whether or not we moved this frame; defaults to true.
 */
Game_CharacterBase.prototype.setMovedThisFrame = function(moved = true)
{
  // Flag whether or not we moved this frame.
  this._pixelState()._movedThisFrame = moved;
};

/**
 * Gets whether or not this character performed a pixel step this frame.
 * @returns {boolean} True if we moved this frame, false otherwise.
 */
Game_CharacterBase.prototype.didMoveThisFrame = function()
{
  // Return whether or not we moved this frame.
  return this._pixelState()._movedThisFrame === true;
};

/**
 * Clears the per-frame pixel movement flag.
 */
Game_CharacterBase.prototype.clearMovedThisFrame = function()
{
  // Reset the frame-based movement flag.
  this._pixelState()._movedThisFrame = false;
};

/**
 * Gets the cached micro-route direction.
 * @returns {number} The cached 8-dir code, or 0 if unset.
 */
Game_CharacterBase.prototype.getMicroRouteDirection = function()
{
  // Return the cached micro-route direction.
  return this._pixelState()._mrDir;
};

/**
 * Sets the cached micro-route direction.
 * @param {number} newDirection The 8-dir code to cache.
 */
Game_CharacterBase.prototype.setMicroRouteDirection = function(newDirection)
{
  // Assign the new cached micro-route direction.
  this._pixelState()._mrDir = newDirection;
};

/**
 * Gets the remaining micro-route frames.
 * @returns {number} The remaining frames for the cached direction.
 */
Game_CharacterBase.prototype.getMicroRouteFrames = function()
{
  // Return how many frames remain for the cached micro-route.
  return this._pixelState()._mrFrames;
};

/**
 * Sets the remaining micro-route frames to apply the cached direction.
 * @param {number} frames The number of frames to hold the cached direction.
 */
Game_CharacterBase.prototype.setMicroRouteFrames = function(frames)
{
  // Assign the remaining frames to apply the cached micro-route.
  this._pixelState()._mrFrames = frames;
};

/**
 * Decrements the remaining micro-route frames by one if applicable.
 */
Game_CharacterBase.prototype.decrementMicroRouteFrames = function()
{
  // Only decrement if there are frames remaining.
  if (this.getMicroRouteFrames() > 0)
  {
    // Reduce the frames by one.
    this.setMicroRouteFrames(this.getMicroRouteFrames() - 1);
  }
};

/**
 * Clears the cached micro-route direction and remaining frames.
 */
Game_CharacterBase.prototype.clearMicroRoute = function()
{
  // Reset the cached direction to none.
  this.setMicroRouteDirection(0);

  // Reset the remaining frames to zero.
  this.setMicroRouteFrames(0);
};

/**
 * Gets whether or not this character is currently following a cached micro-route.
 * @returns {boolean} True if there are frames remaining, false otherwise.
 */
Game_CharacterBase.prototype.isMicroRouting = function()
{
  // Determine if we are still following a micro-route.
  return this.getMicroRouteFrames() > 0;
};

/**
 * Gets the collection of positional records for this character.
 * @returns {Point[]}
 */
Game_CharacterBase.prototype.positionalRecords = function()
{
  return this._pixelState()._positionalRecords;
};

/**
 * Clears the positional cache for characters on the map.
 */
Game_CharacterBase.prototype.clearPositionalRecords = function()
{
  this._pixelState()._positionalRecords = [];
};

/**
 * Adds a positional record to the collection and maintains the max collection size.
 * @param {Point} positionalRecord A single positional record as a point.
 */
Game_CharacterBase.prototype.addPositionalRecord = function(positionalRecord)
{
  // grab the records.
  const records = this.positionalRecords();

  // add the new record to the collection.
  records.push(positionalRecord);

  // only keep the top ten tracking records for positioning.
  while (records.length > 10)
  {
    records.shift();
  }
};

/**
 * Gets the first-added record from the collection of coordinate tracking.
 * @returns {Point|null} The oldest tracked point, or null if no records exist yet.
 */
Game_CharacterBase.prototype.oldestPositionalRecord = function()
{
  // grab the records.
  const records = this.positionalRecords();

  // make sure we have records.
  if (records.length > 0)
  {
    // return the first record, aka the first one added in there.
    return records.at(0);
  }

  // there are no records to retrieve.
  return null;
};

/**
 * Gets the last-added record from the collection of coordinate tracking.
 * @returns {Point|null} The most recently tracked point, or null if no records exist yet.
 */
Game_CharacterBase.prototype.mostRecentPositionalRecord = function()
{
  // grab the records.
  const records = this.positionalRecords();

  // make sure we have records.
  if (records.length > 0)
  {
    // return the last record, aka the most recent one added in there.
    return records.at(-1);
  }

  // there are no records to retrieve.
  return null;
};
//endregion properties

/**
 * Extends {@link Game_CharacterBase.update}.<br/>
 * Ensures render coordinates match logical coordinates and clears per-frame flags.
 */
J.PIXEL.Aliased.Game_CharacterBase.set("update", Game_CharacterBase.prototype.update);
Game_CharacterBase.prototype.update = function()
{
  // Perform original logic.
  // perform original logic.
  J.PIXEL.Aliased.Game_CharacterBase.get("update")
    .call(this);

  // Always synchronize render/smoothing coordinates to the logical coordinates,
  // but not during a jump — updateJump handles _realX/_realY interpolation and
  // snapping here would teleport the character to the destination on frame one.
  if ((this.realX() !== this.x || this.realY() !== this.y) && !this.isJumping())
  {
    // Snap the render coordinates to the logical coordinates.
    this.setRealX(this.x)
    this.setRealY(this.y)
  }

  // Tick down the pixel-move cooldown, if any.
  if (this.isPixelOnCooldown())
  {
    // Reduce the cooldown by one frame.
    this.decrementPixelMoveCooldown();
  }

  // Clear the "moved this frame" flag after all engine logic has run.
  if (this.didMoveThisFrame())
  {
    // Reset the frame-based movement flag.
    this.clearMovedThisFrame();
  }
};

/**
 * Gets the move distance this character has moved.
 * @returns {number}
 */
Game_CharacterBase.prototype.moveDistance = function()
{
  return this._pixelState()._moveDistance;
};

/**
 * Modifies the move distance by a given amount.
 * @param {number} distance The distance in pixels.
 */
Game_CharacterBase.prototype.modMoveDistance = function(distance)
{
  // modify the move distance by the given amount.
  this._pixelState()._moveDistance += distance;
};

/**
 * Gets how many pixel steps this character has taken.
 * @returns {number}
 */
Game_CharacterBase.prototype.pixelSteps = function()
{
  return this._pixelState()._steps;
};

/**
 * Modifies the pixel step counter.
 * @param {number=} steps The number of steps to take; defaults to 1.
 */
Game_CharacterBase.prototype.takePixelSteps = function(steps = 1)
{
  this._pixelState()._steps += steps;
};

/**
 * Clears the number of pixel steps taken by this character.
 */
Game_CharacterBase.prototype.clearPixelSteps = function()
{
  this._pixelState()._steps = 0;
};

/**
 * Checks if this character has moved far enough to be considered a "step".
 */
Game_CharacterBase.prototype.updatePixelStepping = function()
{
  // determine if we have crossed the threshold for moving one step.
  const tookStep = this.moveDistance() >= this.stepDistance();

  // check if we took a step.
  if (tookStep)
  {
    // take a step.
    this.onStep();

    // reset the move distance.
    this.clearMoveDistance();
  }
};

/**
 * Resets the move distance for this character.
 */
Game_CharacterBase.prototype.clearMoveDistance = function()
{
  this._pixelState()._moveDistance = 0;
};

/**
 * Extends {@link Game_CharacterBase.isMoving}.<br/>
 * Includes whether or not a pixel movement occurred this frame.
 * @returns {boolean}
 */
J.PIXEL.Aliased.Game_CharacterBase.set("isMoving", Game_CharacterBase.prototype.isMoving);
Game_CharacterBase.prototype.isMoving = function()
{
  // Determine movement per the original engine behavior.
  // perform original logic.
  const original = J.PIXEL.Aliased.Game_CharacterBase.get("isMoving")
    .call(this);

  // Include pixel-step movement that occurred this frame.
  const movedThisFrame = this.didMoveThisFrame();

  // Return whether we are moving per engine or because of a pixel step.
  return original || movedThisFrame;
};

/**
 * Gets whether or not the move input is being pressed.
 * @returns {boolean}
 */
Game_CharacterBase.prototype.isMovePressed = function()
{
  return this._pixelState()._movePressing;
};

/**
 * Sets whether or not the move input is being held down.
 * @param {boolean} pressed The new value of whether or not the button is being pressed.
 */
Game_CharacterBase.prototype.setMovePressed = function(pressed)
{
  this._pixelState()._movePressing = pressed;
};

/**
 * Adds a hook for performing actions when this character takes a step.
 */
Game_CharacterBase.prototype.onStep = function()
{
  this.takePixelSteps(1);
};

/**
 * Gets the distance that it takes to travel to achieve one step.
 * @returns {number}
 */
Game_CharacterBase.prototype.stepDistance = function()
{
  // Consider one full tile of travel as a single step for step-based effects.
  return 1.0;
};

/**
 * Records this character's current fractional position into the breadcrumb trail.
 * Keeps a rolling window of the last 10 positions for follower-train chasing.
 * Flushes the cache when the player teleports (delta > 2 tiles).
 */
Game_CharacterBase.prototype.recordPixelPosition = function()
{
  // grab the most recently added point from the collection.
  const last = this.mostRecentPositionalRecord();

  // compute distance from the last recorded point to the current position.
  const deltaDistance = (last === null)
    ? 0
    : $gameMap.distance(last.x, last.y, this.x, this.y);

  // check if the character teleported; if so, flush the stale cache.
  if (deltaDistance > 2)
  {
    // clear the cache.
    this.clearPositionalRecords();
  }
  // check if we are missing any records, or have moved enough to warrant a new one.
  else if (last === null || deltaDistance > 0.1)
  {
    // record the current fractional position.
    const point = { x: this.x, y: this.y };

    // add the point to the tracking.
    this.addPositionalRecord(point);
  }
};

/**
 * Forcefully relocates this character to a different set of coordinates.
 * @param {number} x The x coordinate.
 * @param {number} y The y coordinate.
 */
Game_CharacterBase.prototype.relocate = function(x, y)
{
  // Update the logical coordinates of this character.
  this.setX(x);
  this.setY(y);

  // Synchronize the render/smoothing coordinates to prevent post-teleport sliding.
  this.setRealX(x);
  this.setRealY(y);

  // Reset the stop counter so the engine considers us stationary immediately.
  this.setStopCount(0);
};

/**
 * Enables the "pixel moving" state and updates pixel position.
 */
Game_CharacterBase.prototype.startPixelMoving = function()
{
  // this character is moving.
  this.setMovePressed(true);

  // update the position for this character.
  this.recordPixelPosition();
};

/**
 * Disables the "pixel moving" state and updates pixel position.
 */
Game_CharacterBase.prototype.stopPixelMoving = function()
{
  // this character isn't moving.
  this.setMovePressed(false);

  // Synchronize the render/smoothing coordinates to the logical position.
  // This prevents any residual tween drift once we intentionally stop.
  this.setRealX(this.x)
  this.setRealY(this.y)

  // update the position for this character.
  this.recordPixelPosition();
};

/**
 * Determine the distance per frame when moving diagonally.
 * It is reduced thanks to the power of math.
 * @returns {number} The distance in pixels to move.
 */
Game_CharacterBase.prototype.diagonalDistancePerFrame = function()
{
  return this.distancePerFrame() * Math.SQRT1_2;
};

/**
 * Gets how far a straight move travels this frame.<br/>
 * A move route's step walks its tile in exact pieces ({@link Game_CharacterBase#pixelRouteFrameDistance}). Any other
 * straight move- the player's input, AI, a script- covers this character's full per-frame distance, as always.
 * @returns {number} The distance in tiles to move.
 */
Game_CharacterBase.prototype.straightMoveDistance = function()
{
  // a route step walks its tile in exact pieces.
  if (this.isTakingRouteStep()) return this.pixelRouteFrameDistance();

  // anything else covers the full distance a frame covers.
  return this.distancePerFrame();
};

/**
 * Gets how far a diagonal move travels this frame, along each of its two axes.<br/>
 * A move route's diagonal step lands on the corner tile, one tile along each axis, in the same frames a straight step
 * takes, just as the engine's own diagonal steps do- so along each axis it moves a route step's full piece. Any other
 * diagonal- the player's input, AI, a script- keeps the reduced distance, so that walking diagonally is no faster than
 * walking straight.
 * @returns {number} The distance in tiles to move along each axis.
 */
Game_CharacterBase.prototype.diagonalMoveDistance = function()
{
  // a route step heads for the corner tile, covering its full piece along both axes.
  if (this.isTakingRouteStep()) return this.pixelRouteFrameDistance();

  // anything else moves the reduced diagonal distance.
  return this.diagonalDistancePerFrame();
};

/**
 * Moves this character in the given direction a given distance in pixels.
 *
 * This is used in tandem with movement control and not intended to move characters otherwise.
 * @param {1|2|3|4|6|7|8|9} direction The direction to move.
 * @param {number} distance The number of pixels to move.
 */
Game_CharacterBase.prototype.movePixelDistance = function(direction, distance)
{
  // Cache previous logical coordinates before applying movement.
  const prevX = this.x;
  const prevY = this.y;

  // Determine whether the direction is straight or diagonal.
  const isStraight = this.isStraightDirection(direction);
  const isDiagonal = this.isDiagonalDirection(direction);

  // If straight, then move straight.
  if (isStraight)
  {
    // Move straight by the given distance.
    this.moveStraightDistance(direction, distance);
  }
  // If diagonal, then move diagonally.
  else if (isDiagonal)
  {
    // Move diagonally by the given distance.
    this.moveDiagonalDistance(direction, distance);
  }

  // Acquire the collision radius in tile units for AABB evaluation.
  const radius = this.getEffectiveRadius();

  // If we ended up overlapping solid tiles after this step, revert the move.
  // Through or playtest debug-through bypass this check entirely.
  if (this.isThrough() === false && this.isDebugThrough() === false && this.isOverlappingSolidTiles(
    this.x + this.getCollisionPivotX(),
    this.y + this.getCollisionPivotY(),
    radius))
  {
    // Restore the previous logical position.
    this.setX(prevX);
    this.setY(prevY);

    // Synchronize the display coordinates with the restored logical position.
    this.setRealX(this.x)
    this.setRealY(this.y)

    // Mark this movement as unsuccessful so upstream callers don’t keep pushing.
    this.setMovementSuccess(false);

    // Do not proceed with step bookkeeping after a failed move.
    return;
  }

  // Indicate we moved this frame to preserve walk animation.
  this.setMovedThisFrame(true);

  // Synchronize the display coordinates with the logical position to avoid engine tween drift.
  this.setRealX(this.x)
  this.setRealY(this.y)

  // Also modify the move distance by how far we've moved.
  this.modMoveDistance(distance);

  // Updates the pixel step counter if applicable.
  this.updatePixelStepping();
};

/**
 * Moves this character one of the four cardinal directions a given distance in pixels.
 * @param {2|4|6|8} direction The straight direction to move.
 * @param {number} pixelDistance The number of pixels to move in that direction.
 */
Game_CharacterBase.prototype.moveStraightDistance = function(direction, pixelDistance)
{
  switch (direction)
  {
    case J.PIXEL.Directions.DOWN:
      this.moveStraight2Down(pixelDistance);
      break;
    case J.PIXEL.Directions.LEFT:
      this.moveStraight4Left(pixelDistance);
      break;
    case J.PIXEL.Directions.RIGHT:
      this.moveStraight6Right(pixelDistance);
      break;
    case J.PIXEL.Directions.UP:
      this.moveStraight8Up(pixelDistance);
      break;
  }
};

/**
 * Moves this character one one of the four cardinal directions.
 * @param {1|3|7|9} direction The straight direction to move.
 * @param {number} pixelDistance The number of pixels to move in that direction.
 */
Game_CharacterBase.prototype.moveDiagonalDistance = function(direction, pixelDistance)
{
  switch (direction)
  {
    case J.PIXEL.Directions.LOWERLEFT:
      this.moveDiagonal1DownLeft(pixelDistance);
      break;
    case J.PIXEL.Directions.LOWERRIGHT:
      this.moveDiagonal3DownRight(pixelDistance);
      break;
    case J.PIXEL.Directions.UPPERLEFT:
      this.moveDiagonal7UpLeft(pixelDistance);
      break;
    case J.PIXEL.Directions.UPPERRIGHT:
      this.moveDiagonal9UpRight(pixelDistance);
      break;
  }
};

/**
 * Move straight down the given distance.
 * @param {number} pixelDistance The distance in pixels.
 */
Game_CharacterBase.prototype.moveStraight2Down = function(pixelDistance)
{
  this.setY(this.y + pixelDistance);
};

/**
 * Move straight left the given distance.
 * @param {number} pixelDistance The distance in pixels.
 */
Game_CharacterBase.prototype.moveStraight4Left = function(pixelDistance)
{
  this.setX(this.x - pixelDistance);
};

/**
 * Move straight right the given distance.
 * @param {number} pixelDistance The distance in pixels.
 */
Game_CharacterBase.prototype.moveStraight6Right = function(pixelDistance)
{
  this.setX(this.x + pixelDistance);
};

/**
 * Move straight up the given distance.
 * @param {number} pixelDistance The distance in pixels.
 */
Game_CharacterBase.prototype.moveStraight8Up = function(pixelDistance)
{
  this.setY(this.y - pixelDistance);
};

/**
 * Move diagonally down-left the given distance.
 * @param {number} pixelDistance The distance in pixels.
 */
Game_CharacterBase.prototype.moveDiagonal1DownLeft = function(pixelDistance)
{
  this.setX(this.x - pixelDistance);
  this.setY(this.y + pixelDistance);
};

/**
 * Move diagonally down-right the given distance.
 * @param {number} pixelDistance The distance in pixels.
 */
Game_CharacterBase.prototype.moveDiagonal3DownRight = function(pixelDistance)
{
  this.setX(this.x + pixelDistance);
  this.setY(this.y + pixelDistance);
};

/**
 * Move diagonally up-left the given distance.
 * @param {number} pixelDistance The distance in pixels.
 */
Game_CharacterBase.prototype.moveDiagonal7UpLeft = function(pixelDistance)
{
  this.setX(this.x - pixelDistance);
  this.setY(this.y - pixelDistance);
};

/**
 * Move diagonally up-right the given distance.
 * @param {number} pixelDistance The distance in pixels.
 */
Game_CharacterBase.prototype.moveDiagonal9UpRight = function(pixelDistance)
{
  this.setX(this.x + pixelDistance);
  this.setY(this.y - pixelDistance);
};

/**
 * Determines whether or not this character can pass in the given straight direction.
 * Substeps the probe at collision subgrid resolution to avoid skipping edges, then
 * uses your edge-subgrid checks per substep. Character AABB collisions are checked
 * only at the final landing point.
 *
 * @param {2|4|6|8} direction The cardinal direction being moved.
 * @param {number} distance The distance to move (in tiles, fractional).
 * @returns {boolean} True if movement is permitted this frame, false otherwise.
 */
// eslint-disable-next-line complexity
Game_CharacterBase.prototype.canPassStraight = function(direction, distance = this.distancePerFrame())
{
  // TODO: reduce complexity (collision kernel); extract pure helpers without changing semantics.
  // Acquire the current fractional center.
  const x0 = this.x;

  // Acquire the current fractional center.
  const y0 = this.y;

  // Approve immediately if we are pass-through (debug or through).
  if (this.isThrough() || this.isDebugThrough())
  {
    // Always allow movement when through.
    return true;
  }

  // Determine the collision subgrid resolution; avoid skipping edges at high speeds.
  const subCount = this._pixelCollisionSubCount();

  // Update cached radius-based hitbox.
  const radius = this.getEffectiveRadius();

  // Compute hitbox metrics relative to center.
  const hitbox = this._pixelHitbox(radius);

  // Compute the subcell size for substepping.
  const subStepSize = 1 / subCount;

  // Determine the signed unit direction components.
  let dx = 0;
  let dy = 0;
  if (direction === J.PIXEL.Directions.RIGHT)
  {
    // Moving to the right.
    dx = 1;
  }
  else if (direction === J.PIXEL.Directions.LEFT)
  {
    // Moving to the left.
    dx = -1;
  }
  else if (direction === J.PIXEL.Directions.DOWN)
  {
    // Moving downward.
    dy = 1;
  }
  else if (direction === J.PIXEL.Directions.UP)
  {
    // Moving upward.
    dy = -1;
  }
  else
  {
    // Unsupported direction; reject.
    return false;
  }

  // Compute the maximum substep size that won’t skip a subcell edge.
  const maxStep = subStepSize;

  // Compute how many substeps are required for this distance (at least one).
  const steps = Math.max(1, Math.ceil(distance / maxStep));

  // Compute the per-substep distance.
  const stepSize = distance / steps;

  // Initialize the rolling probe position.
  let probeX = x0;
  let probeY = y0;

  // Process each substep sequentially.
  for (let i = 0; i < steps; i++)
  {
    // Compute the proposed landing center for this substep.
    const x1 = probeX + dx * stepSize;

    // Compute the proposed landing center for this substep.
    const y1 = probeY + dy * stepSize;

    // Horizontal movement edge checks.
    if (dx !== 0)
    {
      // If moving left, validate left edge; if moving right, validate right edge.
      if (dx < 0)
      {
        // Validate origin out-direction on the current left edge columns.
        if (this._pixelCheckLeftPassage(probeX, probeY, x1, hitbox, subCount) === false) return false;

        // Validate destination in-direction on the new left edge columns.
        if (this._pixelCheckRightPassage(x1, probeY, probeX, hitbox, subCount) === false) return false;

        // Validate vertical lanes at the new entered LEFT column.
        if (this._pixelCheckVerticalAtNewXColumn(probeX, x1, probeY, hitbox, subCount) === false) return false;
      }
      else
      {
        // Validate origin out-direction on the current right edge columns.
        if (this._pixelCheckRightPassage(probeX, probeY, x1, hitbox, subCount) === false) return false;

        // Validate destination in-direction on the new right edge columns.
        if (this._pixelCheckLeftPassage(x1, probeY, probeX, hitbox, subCount) === false) return false;

        // Validate vertical lanes at the new entered RIGHT column.
        if (this._pixelCheckVerticalAtNewXColumn(probeX, x1, probeY, hitbox, subCount) === false) return false;
      }
    }

    // Vertical movement edge checks.
    if (dy !== 0)
    {
      // If moving up, validate top edge; if moving down, validate bottom edge.
      if (dy < 0)
      {
        // Validate origin out-direction on the current top edge rows.
        if (this._pixelCheckUpPassage(probeX, probeY, y1, hitbox, subCount) === false) return false;

        // Validate destination in-direction on the new top edge rows.
        if (this._pixelCheckDownPassage(probeX, y1, probeY, hitbox, subCount) === false) return false;

        // Validate horizontal lanes at the new entered TOP row.
        if (this._pixelCheckHorizontalAtNewYRow(probeY, y1, probeX, hitbox, subCount) === false) return false;
      }
      else
      {
        // Validate origin out-direction on the current bottom edge rows.
        if (this._pixelCheckDownPassage(probeX, probeY, y1, hitbox, subCount) === false) return false;

        // Validate destination in-direction on the new bottom edge rows.
        if (this._pixelCheckUpPassage(probeX, y1, probeY, hitbox, subCount) === false) return false;

        // Validate horizontal lanes at the new entered BOTTOM row.
        if (this._pixelCheckHorizontalAtNewYRow(probeY, y1, probeX, hitbox, subCount) === false) return false;
      }
    }

    // Advance the probe to the approved substep landing.
    probeX = x1;
    probeY = y1;
  }

  // AABB consistency guard: even when no subcell seam was crossed (player is very close
  // to a wall), ensure the final probe AABB does not overlap a solid tile. This matches
  // the post-move check in movePixelDistance and prevents canPassStraight from returning
  // true when the step destination physically overlaps impassable terrain.
  if (this.isThrough() === false && this.isDebugThrough() === false && this.isOverlappingSolidTiles(
    probeX + this.getCollisionPivotX(),
    probeY + this.getCollisionPivotY(),
    radius))
  {
    return false;
  }

  // Finally, apply character-vs-character collision at the final landing point.
  const characterBlocked = this.isCharacterCollisionAt(probeX, probeY, radius);

  // Approve only if no character collision would occur.
  return characterBlocked === false;
};

/**
 * Checks if the character's AABB at the given position would overlap any "solid wall" tiles.
 * A "solid wall" tile is defined here as out-of-bounds or a tile that is not passable in
 * any cardinal direction (2/4/6/8). This prevents slipping into impassable terrain corners
 * while allowing wall sliding that the edge-lane rule enables.
 * @param {number} px The proposed x center in tile units (fractional).
 * @param {number} py The proposed y center in tile units (fractional).
 * @param {number} radius The half-size of the square AABB in tiles.
 * @returns {boolean} True if any overlapped tile is solid, false otherwise.
 */
Game_CharacterBase.prototype.isOverlappingSolidTiles = function(px, py, radius)
{
  // Define tiny epsilon to bias away from seams when flooring.
  const eps = 1e-6;

  // Compute the inclusive bounds of tiles overlapped by the AABB at (px, py).
  const minCol = Math.floor(px - radius + eps);
  const maxCol = Math.floor(px + radius - eps);
  const minRow = Math.floor(py - radius + eps);
  const maxRow = Math.floor(py + radius - eps);

  // Iterate all overlapped tiles.
  for (let ty = minRow; ty <= maxRow; ty++)
  {
    for (let tx = minCol; tx <= maxCol; tx++)
    {
      // Treat out-of-bounds as solid.
      if ($gameMap.isValid(tx, ty) === false)
      {
        // Out-of-bounds overlaps are never allowed.
        return true;
      }

      // Determine if this tile has any passable cardinal direction at all.
      const anyPass =
        $gameMap.isPassable(tx, ty, J.PIXEL.Directions.DOWN) ||
        $gameMap.isPassable(tx, ty, J.PIXEL.Directions.LEFT) ||
        $gameMap.isPassable(tx, ty, J.PIXEL.Directions.RIGHT) ||
        $gameMap.isPassable(tx, ty, J.PIXEL.Directions.UP);

      // If a tile is not passable in any cardinal direction, it's a solid wall tile.
      if (anyPass === false)
      {
        // Overlapping a solid wall tile is not allowed.
        return true;
      }
    }
  }

  // No overlapped tiles were solid; overlap is acceptable.
  return false;
};

/**
 * Extends {@link Game_CharacterBase.canPass}.<br/>
 * Rounds fractional pixel coordinates to the nearest tile integer before delegating
 * to the tile-based passability check. With pixel movement, `_x`/`_y` are fractional;
 * the base RMMZ method uses them as array indices, so non-integer inputs produce
 * incorrect results without this normalization.
 * @param {number} x The x tile coordinate (may be fractional with pixel movement).
 * @param {number} y The y tile coordinate (may be fractional with pixel movement).
 * @param {2|4|6|8} d The direction to check passage toward.
 * @returns {boolean} Whether passage is allowed from the nearest tile in direction d.
 */
J.PIXEL.Aliased.Game_CharacterBase.set('canPass', Game_CharacterBase.prototype.canPass);
Game_CharacterBase.prototype.canPass = function(x, y, d)
{
  // perform original logic.
  return J.PIXEL.Aliased.Game_CharacterBase.get('canPass').call(this, Math.round(x), Math.round(y), d);
};

/**
 * Gets the x tile coordinate this character's body actually occupies.
 * Derives from the collision pivot so triggers, lookups, and collision all agree on a single
 * definition of "the tile I am on" — see {@link Game_CharacterBase#occupiedTileY} for why this
 * matters. The pivot is clamped below 1.0 because the JABS pixel extension anchors custom-hitbox
 * enemies at pivotY 1.0 ("feet on the tile's bottom edge"); unclamped, an at-rest enemy sitting on
 * an exact integer tile would report the tile below itself instead of its own.
 * @returns {number} The x tile coordinate containing this character's pivot.
 */
Game_CharacterBase.prototype.occupiedTileX = function()
{
  return Math.floor(this.x + Math.min(this.getCollisionPivotX(), 1 - 1e-6));
};

/**
 * Gets the y tile coordinate this character's body actually occupies.
 * Collision (`canPassStraight`, `isOverlappingSolidTiles`, etc.) decides where a character
 * physically stops using `floor(_y + getCollisionPivotY())` — the feet-anchored body tile. Event-
 * trigger lookups used to decide "which tile is this character on" via `Math.round(_y)` instead —
 * the logical-center tile. For any pivot other than 0.5 those two conventions disagree whenever
 * `frac(_y)` falls in `[1 - pivotY, 0.5)`, and pixel movement's feet-anchored physics parks
 * characters in that band constantly. This is the single authority both sides must use instead.
 * See {@link Game_CharacterBase#occupiedTileX} for the clamp rationale.
 * @returns {number} The y tile coordinate containing this character's pivot.
 */
Game_CharacterBase.prototype.occupiedTileY = function()
{
  return Math.floor(this.y + Math.min(this.getCollisionPivotY(), 1 - 1e-6));
};

/**
 * Overwrites {@link Game_CharacterBase.setPosition}.<br/>
 * Places a character at a continuous position instead of snapping its logical coordinates onto the
 * tile grid.
 *
 * Vanilla rounds `_x`/`_y` here because a tile-based character only ever stands on a whole tile, and
 * `_realX`/`_realY` are the pair that carry the in-between while a step animates. Pixel movement
 * inverts that relationship: `_x` is itself the continuous position, and every frame of movement
 * writes `_realX` to match it exactly. Rounding one of the pair and not the other therefore leaves
 * them disagreeing by up to half a tile with nothing still in flight to reconcile them, and nothing
 * closes the gap until the character walks far enough to be placed by movement again.
 *
 * A standing disagreement between the two is read as motion by anything measuring how far a
 * character travelled this frame, and as a body trailing its own sprite by anything drawing from the
 * collision pivot. Both are wrong the instant a character is placed anywhere other than a whole tile
 * - which under pixel movement is almost everywhere.
 * @param {number} x The x coordinate to place this character at, in tiles.
 * @param {number} y The y coordinate to place this character at, in tiles.
 */
Game_CharacterBase.prototype.setPosition = function(x, y)
{
  // the logical position is the continuous one here, so it is kept as given.
  this.setX(x);
  this.setY(y);

  // and the render position is written to match, exactly as movement does every frame.
  this.setRealX(x);
  this.setRealY(y);
};

/**
 * Overwrites {@link Game_CharacterBase.pos}.<br/>
 * Compares against this character's occupied tile (the collision pivot's tile) rather than
 * vanilla's exact fractional equality or a naive round-to-nearest. Vanilla `pos` assumes integer
 * `_x`/`_y`, which pixel movement violates almost all the time; rounding alone "fixed" the
 * fractional-vs-integer mismatch but kept the wrong convention, disagreeing with the physics that
 * decide where a character's body actually stands whenever the collision pivot isn't 0.5. For
 * pivot-0.5 characters (vanilla defaults) this is identical to `Math.round`.
 * @param {number} x The x tile coordinate to compare against (expected to be an integer).
 * @param {number} y The y tile coordinate to compare against (expected to be an integer).
 * @returns {boolean} True if this character's occupied tile matches (x, y).
 */
Game_CharacterBase.prototype.pos = function(x, y)
{
  return this.occupiedTileX() === x && this.occupiedTileY() === y;
};

/**
 * Extends {@link Game_CharacterBase#regionId}.<br/>
 * Samples the map region at the character's collision pivot tile. With pixel movement,
 * `_x`/`_y` are fractional; vanilla forwards them into {@link Game_Map#tileId}, which
 * indexes `$dataMap.data` and returns wrong regions when coordinates are not integers.
 * @returns {number} The region id at the pivot tile.
 */
J.PIXEL.Aliased.Game_CharacterBase.set('regionId', Game_CharacterBase.prototype.regionId);
Game_CharacterBase.prototype.regionId = function()
{
  // resolve the tile under the body, not the fractional anchor corner.
  const tileX = this.occupiedTileX();
  const tileY = this.occupiedTileY();

  return $gameMap.regionId(tileX, tileY);
};

/**
 * Moves straight in a given direction.
 * If there is an underlying diagonal direction, then move diagonally.
 * How far it moves comes from {@link Game_CharacterBase#straightMoveDistance}: a move route's step walks its tile in
 * exact pieces, and any other move covers the full per-frame distance. Passability is checked over that same
 * distance, so a route step's short last piece can still come to rest flush against a wall.
 * @param {number} direction The direction being moved.
 */
J.PIXEL.Aliased.Game_CharacterBase.set('moveStraight', Game_CharacterBase.prototype.moveStraight);
Game_CharacterBase.prototype.moveStraight = function(direction)
{
  // how far this move goes: a route step's exact piece of its tile, or the full distance a frame covers.
  const distance = this.straightMoveDistance();

  // Evaluate pixel-aware straight passability including character collision, over the distance actually moved.
  this.setMovementSuccess(this.canPassStraight(direction, distance));

  // Always face the attempted direction, matching rmmz default behavior.
  // Enemies that are blocked must still update their facing so the projectile
  // direction baked at decision-time reflects where they were trying to go.
  this.setDirection(direction);

  // If passable, perform a pixel-distance straight move.
  if (this.isMovementSucceeded())
  {
    this.movePixelDistance(direction, distance);
  }
  else
  {
    // notify any adjacent event triggers, matching rmmz default behavior.
    this.checkEventTriggerTouchFront(direction);
  }
};

/**
 * Extends {@link Game_CharacterBase.moveDiagonally}.<br/>
 * Evaluates pixel-aware diagonal passability and executes pixel-distance movement.
 * Faces the vertical component (down/up) on a successful diagonal step rather than the raw
 * 8-dir composite code (1/3/7/9): {@link Sprite_Character#characterPatternY} only understands
 * cardinals 2/4/6/8 and produces a fractional, corrupted sprite-sheet row for anything else.
 * This mirrors the facing convention this plugin already uses for its other diagonal-movement
 * path in {@link Game_CharacterBase#pixelMoveByInput}'s `tryDiagonal` helper.
 * How far it moves along each axis comes from {@link Game_CharacterBase#diagonalMoveDistance}: a move route's step
 * heads for the corner tile, and any other diagonal keeps the reduced distance. Passability is checked over the
 * distances actually moved, legs and landing both.
 * @param {4|6} horz The horizontal component direction (4=left, 6=right).
 * @param {2|8} vert The vertical component direction (2=down, 8=up).
 */
J.PIXEL.Aliased.Game_CharacterBase.set('moveDiagonally', Game_CharacterBase.prototype.moveDiagonally);
Game_CharacterBase.prototype.moveDiagonally = function(horz, vert)
{
  // how far each leg is probed, and how far along each axis the diagonal itself lands.
  const legDistance = this.straightMoveDistance();
  const diagonalDistance = this.diagonalMoveDistance();

  // check passability over exactly the distances this move covers.
  this.setMovementSuccess(this.canPassDiagonally(this.x, this.y, horz, vert, legDistance, diagonalDistance));

  if (this.isMovementSucceeded())
  {
    const direction = this.directionFromHorzVert(horz, vert);
    this.movePixelDistance(direction, diagonalDistance);

    // face the vertical component instead of the raw diagonal code; keeps _direction a
    // valid cardinal at all times for sprite rendering and for anything downstream that
    // reads facing (e.g. Game_Map.roundXWithDirection, which has no diagonal branch either).
    this.setDirection(vert);
  }

  // if blocked while facing directly away from a component, rotate toward that component
  // so the character visually turns toward the wall instead of staying reversed.
  if (this.direction() === this.reverseDir(horz))
  {
    this.setDirection(horz);
  }
  if (this.direction() === this.reverseDir(vert))
  {
    this.setDirection(vert);
  }
};

/**
 * Executes pixel movement in the given direction if possible.
 * This also returns the cardinal-normalized direction that should be faced.
 *
 * Notes:
 * - This version removes all “offset lane” probes. canPassStraight no longer
 *   accepts a perpendicular offset, so legacy offset-driven logic has been
 *   eliminated to prevent biased early/late decisions that felt like “+0.5”.
 * - Snapping is now epsilon-based around the orthogonal axis after a straight
 *   move to avoid jitter without over-snapping.
 * @param {2|4|6|8|1|3|7|9} direction The desired direction to be moved.
 * @returns {number} The cardinal-normalized direction to face while moving.
 */
Game_CharacterBase.prototype.pixelMoveByInput = function(direction)
{
  // Establish a local variable for the direction.
  let innerDirection = direction;

  // Calculate distance to move.
  const straightDistance = this.distancePerFrame();
  const diagonalDistance = this.diagonalDistancePerFrame();

  // Local probe helpers using the unified straight passability (no offset lanes).
  const canDown = () => this.canPassStraight(J.PIXEL.Directions.DOWN, straightDistance);
  const canUp = () => this.canPassStraight(J.PIXEL.Directions.UP, straightDistance);
  const canLeft = () => this.canPassStraight(J.PIXEL.Directions.LEFT, straightDistance);
  const canRight = () => this.canPassStraight(J.PIXEL.Directions.RIGHT, straightDistance);

  // Precompute rounded axes for light orthogonal re-centering after straight moves.
  const roundX = Math.round(this.x);
  const roundY = Math.round(this.y);

  // A small snap tolerance to gently re-center on the orthogonal axis after straight motion.
  const SNAP_EPSILON = 0.1;

  // Attempts a diagonal step if valid; returns a cardinal facing if moved, or 0 if not.
  const tryDiagonal = (diagDir) =>
  {
    // Validate diagonal acceptance including character collision.
    if (this.canPassDiagonalByDirection(diagDir) === false)
    {
      // Not a valid diagonal.
      return 0;
    }

    // Execute the movement.
    this.setMovementSuccess(true);
    this.movePixelDistance(diagDir, diagonalDistance);

    // When moving diagonally, face a cardinal; prefer vertical for down/up vs up/down.
    switch (diagDir)
    {
      case J.PIXEL.Directions.LOWERLEFT:
      case J.PIXEL.Directions.LOWERRIGHT:
      {
        // Face down when going to a lower row.
        this.setDirection(J.PIXEL.Directions.DOWN);
        return J.PIXEL.Directions.DOWN;
      }
      case J.PIXEL.Directions.UPPERLEFT:
      case J.PIXEL.Directions.UPPERRIGHT:
      {
        // Face up when going to an upper row.
        this.setDirection(J.PIXEL.Directions.UP);
        return J.PIXEL.Directions.UP;
      }
    }
  };

  // Chooses a fallback between two cardinals by comparing residuals to the rounded axes.
  const diagonalFallback = (preferHorzDir, preferVertDir, chooseHorizontalPredicate) =>
  {
    // If residual X is smaller than residual Y, prefer horizontal; else prefer vertical.
    if (chooseHorizontalPredicate())
    {
      // Prefer the horizontal.
      return this.pixelMoveByInput(preferHorzDir);
    }
    else
    {
      // Prefer the vertical.
      return this.pixelMoveByInput(preferVertDir);
    }
  };

  // Lightly re-center X after a vertical move.
  const recenterXAfterVertical = () =>
  {
    // If we are close enough to tile center, snap to eliminate drift.
    if (Math.abs(this.x - roundX) <= SNAP_EPSILON)
    {
      // Assign the rounded X.
      this.setX(roundX);
    }
  };

  // Lightly re-center Y after a horizontal move.
  const recenterYAfterHorizontal = () =>
  {
    // If we are close enough to tile center, snap to eliminate drift.
    if (Math.abs(this.y - roundY) <= SNAP_EPSILON)
    {
      // Assign the rounded Y.
      this.setY(roundY);
    }
  };

  // Performs the straight move and gently re-centers the orthogonal axis if close enough.
  const doStraightMove = (cardinalDir) =>
  {
    // Flag success and perform the movement.
    this.setMovementSuccess(true);
    this.movePixelDistance(cardinalDir, straightDistance);

    // Re-center the orthogonal axis with a small tolerance to avoid jitter.
    switch (cardinalDir)
    {
      case J.PIXEL.Directions.DOWN:
      case J.PIXEL.Directions.UP:
      {
        // Re-center X after vertical motion.
        recenterXAfterVertical();
        break;
      }
      case J.PIXEL.Directions.LEFT:
      case J.PIXEL.Directions.RIGHT:
      {
        // Re-center Y after horizontal motion.
        recenterYAfterHorizontal();
        break;
      }
    }

    // Face the direction of travel.
    this.setDirection(cardinalDir);

    // Return the cardinal direction we are facing.
    return cardinalDir;
  };

  // Handles diagonal inputs collectively with a single switch.
  // eslint-disable-next-line complexity
  const handleDiagonal = (diagDir) =>
  {
    // Handle each diagonal independently using a switch.
    switch (diagDir)
    {
      case J.PIXEL.Directions.LOWERLEFT:
      {
        // If both component legs are passable, try the diagonal.
        if (canLeft() && canDown())
        {
          // Attempt diagonal; return cardinal-facing or 0.
          const faced = tryDiagonal(J.PIXEL.Directions.LOWERLEFT);
          if (faced > 0) return faced;

          // If diagonal landing blocked, split by residuals.
          return diagonalFallback(
            J.PIXEL.Directions.LEFT,
            J.PIXEL.Directions.DOWN,
            () => (this.x - roundX) < (roundY - this.y));
        }

        // If only one leg is passable, recurse to that cardinal.
        if (canLeft()) return this.pixelMoveByInput(J.PIXEL.Directions.LEFT);
        if (canDown()) return this.pixelMoveByInput(J.PIXEL.Directions.DOWN);

        // Otherwise, bias facing to down for consistency.
        innerDirection = J.PIXEL.Directions.DOWN;
        return innerDirection;
      }
      case J.PIXEL.Directions.LOWERRIGHT:
      {
        // If both component legs are passable, try the diagonal.
        if (canRight() && canDown())
        {
          // Attempt diagonal; return cardinal-facing or 0.
          const faced = tryDiagonal(J.PIXEL.Directions.LOWERRIGHT);
          if (faced > 0) return faced;

          // If diagonal landing blocked, split by residuals.
          return diagonalFallback(
            J.PIXEL.Directions.RIGHT,
            J.PIXEL.Directions.DOWN,
            () => (roundX - this.x) < (roundY - this.y));
        }

        // If only one leg is passable, recurse to that cardinal.
        if (canRight()) return this.pixelMoveByInput(J.PIXEL.Directions.RIGHT);
        if (canDown()) return this.pixelMoveByInput(J.PIXEL.Directions.DOWN);

        // Otherwise, bias facing to down for consistency.
        innerDirection = J.PIXEL.Directions.DOWN;
        return innerDirection;
      }
      case J.PIXEL.Directions.UPPERLEFT:
      {
        // If both component legs are passable, try the diagonal.
        if (canLeft() && canUp())
        {
          // Attempt diagonal; return cardinal-facing or 0.
          const faced = tryDiagonal(J.PIXEL.Directions.UPPERLEFT);
          if (faced > 0) return faced;

          // If diagonal landing blocked, split by residuals.
          return diagonalFallback(
            J.PIXEL.Directions.LEFT,
            J.PIXEL.Directions.UP,
            () => (this.x - roundX) < (this.y - roundY));
        }

        // If only one leg is passable, recurse to that cardinal.
        if (canLeft()) return this.pixelMoveByInput(J.PIXEL.Directions.LEFT);
        if (canUp()) return this.pixelMoveByInput(J.PIXEL.Directions.UP);

        // Otherwise, bias facing to up for consistency.
        innerDirection = J.PIXEL.Directions.UP;
        return innerDirection;
      }
      case J.PIXEL.Directions.UPPERRIGHT:
      {
        // If both component legs are passable, try the diagonal.
        if (canRight() && canUp())
        {
          // Attempt diagonal; return cardinal-facing or 0.
          const faced = tryDiagonal(J.PIXEL.Directions.UPPERRIGHT);
          if (faced > 0) return faced;

          // If diagonal landing blocked, split by residuals.
          return diagonalFallback(
            J.PIXEL.Directions.RIGHT,
            J.PIXEL.Directions.UP,
            () => (roundX - this.x) < (this.y - roundY));
        }

        // If only one leg is passable, recurse to that cardinal.
        if (canRight()) return this.pixelMoveByInput(J.PIXEL.Directions.RIGHT);
        if (canUp()) return this.pixelMoveByInput(J.PIXEL.Directions.UP);

        // Otherwise, bias facing to up for consistency.
        innerDirection = J.PIXEL.Directions.UP;
        return innerDirection;
      }
    }
  };

  // When pressing a cardinal into a blocked wall while slightly off the tile grid,
  // nudge the perpendicular axis toward the nearest tile center by up to one frame's
  // distance and always commit the nudge. Over multiple frames the character drifts
  // into alignment with the nearest passable corridor ("wall-slide"). The horizontal
  // or vertical move in the blocked direction is only attempted once the nudged
  // position actually passes the straight-passability check.
  const tryWallSlide = (blockedDir) =>
  {
    const isHorizontal = (
      blockedDir === J.PIXEL.Directions.LEFT ||
      blockedDir === J.PIXEL.Directions.RIGHT
    );

    const radius = this.getEffectiveRadius();

    if (isHorizontal)
    {
      // Nudge Y toward the nearest tile-center row.
      const targetY = Math.round(this.y);
      const residual = targetY - this.y;

      // Already centered; nothing to nudge.
      if (Math.abs(residual) < 0.001) return 0;

      const nudge = Math.sign(residual) * Math.min(Math.abs(residual), straightDistance);
      const nudgedY = this.y + nudge;

      // Reject the nudge if the new Y position would overlap a solid tile.
      if (this.isOverlappingSolidTiles(
        this.x + this.getCollisionPivotX(),
        nudgedY + this.getCollisionPivotY(),
        radius))
      {
        return 0;
      }

      // Commit the nudge so it accumulates across frames.
      this.setY(nudgedY);
      this.setRealY(this.y)

      // Re-check horizontal passability from the nudged position.
      if (this.canPassStraight(blockedDir, straightDistance))
      {
        // Nudge opened a corridor; execute the horizontal move.
        return doStraightMove(blockedDir);
      }

      // Corridor still blocked; nudge was kept for next frame's drift.
      // Signal that we moved (the Y drift) so the walk animation plays.
      this.setMovedThisFrame(true);
      return 0;
    }
    else
    {
      // Nudge X toward the nearest tile-center column.
      const targetX = Math.round(this.x);
      const residual = targetX - this.x;

      if (Math.abs(residual) < 0.001) return 0;

      const nudge = Math.sign(residual) * Math.min(Math.abs(residual), straightDistance);
      const nudgedX = this.x + nudge;

      // Reject the nudge if the new X position would overlap a solid tile.
      if (this.isOverlappingSolidTiles(
        nudgedX + this.getCollisionPivotX(),
        this.y + this.getCollisionPivotY(),
        radius))
      {
        return 0;
      }

      // Commit the nudge.
      this.setX(nudgedX);
      this.setRealX(this.x)

      if (this.canPassStraight(blockedDir, straightDistance))
      {
        return doStraightMove(blockedDir);
      }

      this.setMovedThisFrame(true);
      return 0;
    }
  };

  // Handles straight inputs using a switch with shared execution and gentle re-centering.
  const handleStraight = (cardinalDir) =>
  {
    // Handle the straight direction selection with a switch.
    switch (cardinalDir)
    {
      case J.PIXEL.Directions.DOWN:
      {
        if (canDown()) return doStraightMove(J.PIXEL.Directions.DOWN);
        return tryWallSlide(J.PIXEL.Directions.DOWN);
      }
      case J.PIXEL.Directions.UP:
      {
        if (canUp()) return doStraightMove(J.PIXEL.Directions.UP);
        return tryWallSlide(J.PIXEL.Directions.UP);
      }
      case J.PIXEL.Directions.LEFT:
      {
        if (canLeft()) return doStraightMove(J.PIXEL.Directions.LEFT);
        return tryWallSlide(J.PIXEL.Directions.LEFT);
      }
      case J.PIXEL.Directions.RIGHT:
      {
        if (canRight()) return doStraightMove(J.PIXEL.Directions.RIGHT);
        return tryWallSlide(J.PIXEL.Directions.RIGHT);
      }
    }
  };

  // Diagonal input is fully resolved by its own pipeline, which always answers with a cardinal
  // facing - either the diagonal it committed to, or the single axis it fell back to.
  if (this.isDiagonalDirection(direction))
  {
    return handleDiagonal(direction);
  }

  // Anything not diagonal is a cardinal. A wall-slide that finds no room answers 0, which falls
  // through to leaving the facing unchanged.
  const faced = handleStraight(direction);
  if (faced > 0) return faced;

  // Fall back to returning the inner direction unchanged.
  return innerDirection;
};

/**
 * Overwrites {@link Game_CharacterBase.canPassDiagonally} with Cyclone-like semantics.
 * Requires both legs at current, re-validates at new X and at new Y, validates reverse
 * at destination, and rejects if a character occupies the diagonal landing point.
 * The two probe distances default to one frame of ordinary movement; a move route's diagonal step passes its own,
 * since it moves farther along each axis and its last piece is shorter.
 * @param {number} x The current x.
 * @param {number} y The current y.
 * @param {4|6} horz The horizontal leg.
 * @param {2|8} vert The vertical leg.
 * @param {number=} straightStep How far each leg is probed, in tiles; defaults to one frame's straight distance.
 * @param {number=} diagStep How far the landing point lies along each axis, in tiles; defaults to one frame's
 *   diagonal distance.
 * @returns {boolean} True if diagonal is permitted.
 */
// eslint-disable-next-line complexity
Game_CharacterBase.prototype.canPassDiagonally = function(
  x,
  y,
  horz,
  vert,
  straightStep = this.distancePerFrame(),
  diagStep = this.diagonalDistancePerFrame())
{
  // TODO: reduce complexity (collision kernel); extract pure helpers without changing semantics.
  // Snapshot current to restore after checks.
  const oldX = this.x;

  // Snapshot current to restore after checks.
  const oldY = this.y;

  // Align to provided coordinates for symmetry.
  this.setX(x);
  this.setY(y);

  // If through/debug-through, approve.
  if (this.isThrough() || this.isDebugThrough())
  {
    // Restore and approve.
    this.setX(oldX);
    this.setY(oldY);
    return true;
  }

  // Update radius and hitbox metrics.
  const radius = this.getEffectiveRadius();

  // Build the hitbox for collision sampling.
  const hitbox = this._pixelHitbox(radius);

  // Determine the subgrid resolution.
  const subCount = this._pixelCollisionSubCount();

  // Initialize destination center X with current X.
  let nx = this.x;

  // Initialize destination center Y with current Y.
  let ny = this.y;

  // If the horizontal leg is right, add the diagonal step to X.
  if (horz === J.PIXEL.Directions.RIGHT)
  {
    nx = this.x + diagStep;
  }
  // Otherwise the horizontal leg is left, so subtract the diagonal step from X.
  else
  {
    nx = this.x - diagStep;
  }

  // If the vertical leg is down, add the diagonal step to Y.
  if (vert === J.PIXEL.Directions.DOWN)
  {
    ny = this.y + diagStep;
  }
  // Otherwise the vertical leg is up, so subtract the diagonal step from Y.
  else
  {
    ny = this.y - diagStep;
  }

  // Bounds check destination.
  if ($gameMap.isValid(nx, ny) === false)
  {
    // Restore original coordinates.
    this.setX(oldX);
    this.setY(oldY);

    // Destination is invalid.
    return false;
  }

  // Leg 1 at current center for horizontal movement.
  if (horz === J.PIXEL.Directions.LEFT)
  {
    // Validate leftward passage from the current center.
    if (this._pixelCheckLeftPassage(this.x, this.y, this.x - straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }
  else
  {
    // Validate rightward passage from the current center.
    if (this._pixelCheckRightPassage(this.x, this.y, this.x + straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }

  // Leg 2 at current center for vertical movement.
  if (vert === J.PIXEL.Directions.UP)
  {
    // Validate upward passage from the current center.
    if (this._pixelCheckUpPassage(this.x, this.y, this.y - straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }
  else
  {
    // Validate downward passage from the current center.
    if (this._pixelCheckDownPassage(this.x, this.y, this.y + straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }

  // Revalidate at new Y (horizontal at y2).
  let y2 = this.y;

  // If moving down on the vertical leg, add straight step to y2.
  if (vert === J.PIXEL.Directions.DOWN)
  {
    y2 = this.y + straightStep;
  }
  // Otherwise moving up, so subtract straight step from y2.
  else
  {
    y2 = this.y - straightStep;
  }

  // Validate the horizontal leg at the displaced Y.
  if (horz === J.PIXEL.Directions.LEFT)
  {
    // Validate leftward passage at y2.
    if (this._pixelCheckLeftPassage(this.x, y2, this.x - straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }
  else
  {
    // Validate rightward passage at y2.
    if (this._pixelCheckRightPassage(this.x, y2, this.x + straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }

  // Revalidate at new X (vertical at x2).
  let x2 = this.x;

  // If moving right on the horizontal leg, add straight step to x2.
  if (horz === J.PIXEL.Directions.RIGHT)
  {
    x2 = this.x + straightStep;
  }
  // Otherwise moving left, so subtract straight step from x2.
  else
  {
    x2 = this.x - straightStep;
  }

  // Validate the vertical leg at the displaced X.
  if (vert === J.PIXEL.Directions.UP)
  {
    // Validate upward passage at x2.
    if (this._pixelCheckUpPassage(x2, this.y, this.y - straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }
  else
  {
    // Validate downward passage at x2.
    if (this._pixelCheckDownPassage(x2, this.y, this.y + straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }

  // Validate horizontal reverse at destination center.
  if (horz === J.PIXEL.Directions.LEFT)
  {
    // Check the reverse (rightward) at the final destination.
    if (this._pixelCheckRightPassage(nx, ny, nx + straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }
  else
  {
    // Check the reverse (leftward) at the final destination.
    if (this._pixelCheckLeftPassage(nx, ny, nx - straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }

  // Validate vertical reverse at destination center.
  if (vert === J.PIXEL.Directions.UP)
  {
    // Check the reverse (downward) at the final destination.
    if (this._pixelCheckDownPassage(nx, ny, ny + straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }
  else
  {
    // Check the reverse (upward) at the final destination.
    if (this._pixelCheckUpPassage(nx, ny, ny - straightStep, hitbox, subCount) === false)
    {
      // Restore original coordinates and reject.
      this.setX(oldX);
      this.setY(oldY);
      return false;
    }
  }

  // Character-vs-character check at diagonal landing.
  const blocked = this.isCharacterCollisionAt(nx, ny, radius);

  // Restore original coordinates.
  this.setX(oldX);
  this.setY(oldY);

  // Approve if no character is colliding at destination.
  return blocked === false;
};

/**
 * Determines whether or not a diagonal by its 8-dir code is passable for the next frame.
 * Requires both component straight legs to be passable using the tile-centered straight check,
 * then rejects if a character-vs-character AABB would collide at the diagonal landing point.
 * No lateral offset columns or lane sampling.
 * @param {1|3|7|9} diagonalDir The diagonal direction (1,3,7,9).
 * @param {number=} straightDistance Optional straight distance per frame to probe with.
 * @returns {boolean} True if the diagonal can be taken this frame, false otherwise.
 */
Game_CharacterBase.prototype.canPassDiagonalByDirection = function(
  diagonalDir,
  straightDistance = this.distancePerFrame())
{
  // Leg testers using the simplified, tile-centered straight acceptance.
  const canDown = () => this.canPassStraight(J.PIXEL.Directions.DOWN, straightDistance);
  const canUp = () => this.canPassStraight(J.PIXEL.Directions.UP, straightDistance);
  const canLeft = () => this.canPassStraight(J.PIXEL.Directions.LEFT, straightDistance);
  const canRight = () => this.canPassStraight(J.PIXEL.Directions.RIGHT, straightDistance);

  // Require both legs of the diagonal to be passable.
  let legsOk = false;
  if (diagonalDir === J.PIXEL.Directions.LOWERLEFT) legsOk = (canLeft() && canDown());
  if (diagonalDir === J.PIXEL.Directions.LOWERRIGHT) legsOk = (canRight() && canDown());
  if (diagonalDir === J.PIXEL.Directions.UPPERLEFT) legsOk = (canLeft() && canUp());
  if (diagonalDir === J.PIXEL.Directions.UPPERRIGHT) legsOk = (canRight() && canUp());
  if (legsOk === false) return false;

  // Simulate the diagonal landing point (same step length you execute with).
  const step = this.diagonalDistancePerFrame();
  let nx = this.x;
  let ny = this.y;
  if (diagonalDir === J.PIXEL.Directions.LOWERLEFT)
  {
    nx -= step;
    ny += step;
  }
  if (diagonalDir === J.PIXEL.Directions.LOWERRIGHT)
  {
    nx += step;
    ny += step;
  }
  if (diagonalDir === J.PIXEL.Directions.UPPERLEFT)
  {
    nx -= step;
    ny -= step;
  }
  if (diagonalDir === J.PIXEL.Directions.UPPERRIGHT)
  {
    nx += step;
    ny -= step;
  }

  // Reject if a character occupies the diagonal landing point.
  const radius = this.getEffectiveRadius();
  return this.isCharacterCollisionAt(nx, ny, radius) === false;
};

/**
 * Checks for a collision against other solid characters at a fractional point.
 * Uses simple AABB (square) overlap in tile space for stable, flat boundaries.
 * Party members (player and followers) never block each other.
 * Only events with normal priority ("Same as characters") are considered blockers.
 * @param {number} px Proposed x (fractional tiles).
 * @param {number} py Proposed y (fractional tiles).
 * @param {number=} radius Optional collision half-size in tiles (default 0.35).
 * @returns {boolean} True if any solid character would collide at (px, py).
 */
Game_CharacterBase.prototype.isCharacterCollisionAt = function(px, py, radius = 0.35)
{
  // Build this character's footprint at the proposed position.
  const selfAabb = this.getCollisionAabbAt(px, py, radius);

  // Collide against the first candidate whose footprint shares any area.
  return this.getCollisionCandidates()
    .some(candidate =>
    {
      // Extra defense: skip JABS action sprites even if accidentally included above.
      if (J.ABS && candidate.isJabsAction()) return false;

      // Measure each candidate on its own pivot and radius.
      const candidateAabb = candidate.getCollisionAabbAt(candidate.x, candidate.y, candidate.getEffectiveRadius());

      return collisionAabbsOverlap(selfAabb, candidateAabb);
    });
};

/**
 * Collects every character that could block this one from moving.
 * Party members never block each other, so they only count when the mover is an outsider.
 * @returns {Game_CharacterBase[]} The characters worth testing for overlap.
 */
Game_CharacterBase.prototype.getCollisionCandidates = function()
{
  // Acquire the player and its followers.
  const player = $gamePlayer;
  const followers = player._followers._data;

  // Determine if this character is part of the party.
  const selfIsParty = [ player ].concat(followers)
    .includes(this);

  // Gather the map events solid enough to matter.
  const candidates = $gameMap.events()
    .filter(event =>
    {
      // Exclude self.
      if (event === this) return false;

      // Exclude erased events.
      if (event.isErased()) return false;

      // Exclude events flagged as through.
      if (event.isThrough()) return false;

      // Exclude events that are not normal priority.
      if (event.isNormalPriority() === false) return false;

      // Exclude JABS action sprites so they do not block physical movement.
      if (J.ABS && event.isJabsAction()) return false;

      return true;
    });

  // Party members are transparent to one another.
  if (selfIsParty) return candidates;

  // Add the player as a candidate when not through.
  if (player.isThrough() === false)
  {
    candidates.push(player);
  }

  // Add followers that can collide.
  followers.forEach(follower =>
  {
    // Exclude through followers.
    if (follower.isThrough()) return;

    candidates.push(follower);
  });

  return candidates;
};

/**
 * Builds this character's collision footprint in tile space at a proposed position.
 * Anchored on this character's own pivot and shaped by its own hitbox, so feet-anchored and
 * rectangular hitboxes are measured correctly rather than as a square around the logical coordinate.
 * @param {number} logicalX The x coordinate to measure from, in fractional tiles.
 * @param {number} logicalY The y coordinate to measure from, in fractional tiles.
 * @param {number} halfRadius The compatibility radius for square footprints.
 * @returns {{left: number, top: number, right: number, bottom: number, width: number, height: number}}
 */
Game_CharacterBase.prototype.getCollisionAabbAt = function(logicalX, logicalY, halfRadius)
{
  // Shift the origin onto this character's pivot.
  const pivotX = logicalX + this.getCollisionPivotX();
  const pivotY = logicalY + this.getCollisionPivotY();

  // Acquire the hitbox shape, which subclasses may widen into a rectangle.
  const hitbox = this._pixelHitbox(halfRadius);

  // The hitbox offsets are relative to the pivot.
  const left = pivotX + hitbox.hx;
  const top = pivotY + hitbox.hy;

  return {
    left,
    top,
    right: left + hitbox.w,
    bottom: top + hitbox.h,
    width: hitbox.w,
    height: hitbox.h,
  };
};

/**
 * Determines whether two tile-space collision footprints overlap.
 * Edge-touching is not overlap, matching the legacy scalar logic.
 * @param {{left: number, top: number, right: number, bottom: number}} a The first footprint.
 * @param {{left: number, top: number, right: number, bottom: number}} b The second footprint.
 * @returns {boolean} True if the two footprints share any area.
 */
function collisionAabbsOverlap(a, b)
{
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/**
 * Gets the collision radius for this character in tile units.
 * This radius is used for pixel-accurate character-vs-character collision checks.
 * @returns {number} The collision radius in tiles.
 */
Game_CharacterBase.prototype.getCollisionRadius = function()
{
  // Return a sensible default radius in tile units for this character.
  return 0.3;
};

/**
 * Gets the effective collision radius, clamped so the hitbox never extends past the
 * tile boundary below the character. Enforces the invariant:
 *   pivotY + effectiveRadius < 1.0
 * This prevents the hitbox from bleeding into the tile below, which would cause false
 * solid-overlap detections against deny-region tiles and similar boundary conditions.
 * @returns {number} The clamped collision radius in tile units.
 */
Game_CharacterBase.prototype.getEffectiveRadius = function()
{
  // The maximum downward extent before bleeding into the tile below.
  const maxRadius = 1.0 - this.getCollisionPivotY() - 1e-6;

  // Return the smaller of the configured radius and the safe maximum.
  return Math.min(this.getCollisionRadius(), maxRadius);
};

/**
 * Gets the collision pivot X in tile units for this character.
 * The pivot offsets the hitbox center from the character's logical `_x` coordinate.
 * A value of 0.5 places the hitbox at the horizontal center of the sprite tile.
 * @returns {number} The X pivot offset in tile units.
 */
Game_CharacterBase.prototype.getCollisionPivotX = function()
{
  // Place the hitbox at the horizontal center of the character sprite tile.
  return 0.5;
};

/**
 * Gets the collision pivot Y in tile units for this character.
 * The pivot offsets the hitbox center from the character's logical `_y` coordinate.
 * A value of 0.5 centers the hitbox on the character's tile, giving symmetric collision
 * margins on all four sides and eliminating the half-tile early-block from below/right.
 * @returns {number} The Y pivot offset in tile units.
 */
Game_CharacterBase.prototype.getCollisionPivotY = function()
{
  // Center the hitbox on the tile vertically, matching the horizontal pivot.
  return 0.5;
};

//region pixel helpers
/**
 * Computes a square hitbox derived from the configured collision radius.
 * The hitbox is centered on the collision pivot on both axes, matching the player’s
 * visual center to eliminate perceived half-tile skew.
 * @param {number} radius The collision half-size in tiles.
 * @returns {{w:number,h:number,hx:number,hy:number}}
 */
Game_CharacterBase.prototype._pixelHitbox = function(radius)
{
  // Half-width equals the radius.
  const half = radius;

  // Compute full width/height of the hitbox.
  const width = half * 2;
  const height = half * 2;

  // Place the box centered on the pivot in both axes.
  return {
    // Hitbox width.
    w: width,
    // Hitbox height.
    h: height,
    // Hitbox left offset from pivot X (centered on X pivot).
    hx: -half,
    // Hitbox top offset from pivot Y (centered on Y pivot).
    hy: -half,
  };
};

/**
 * Returns the collision subgrid resolution from the plugin metadata.
 * @returns {number} The collision subgrid count.
 */
Game_CharacterBase.prototype._pixelCollisionSubCount = function()
{
  if (PIXEL_CollisionManager.collisionStepCount === undefined)
  {
    // Initialize defaults if the manager has not been configured yet.
    PIXEL_CollisionManager.initConfig();
  }

  return PIXEL_CollisionManager.collisionStepCount;
};

/**
 * Determines passability at a fractional subcell against the PIXEL collision table.
 * Expects coordinates already in the collision-table’s integer-aligned space
 * (seam-aligned), which are produced by the first/last collision helpers.
 * @param {number} px The fractional x at the sampled subcell (tile units).
 * @param {number} py The fractional y at the sampled subcell (tile units).
 * @param {2|4|6|8} d The direction to test (entering direction).
 * @returns {boolean} True if passable, false otherwise.
 */
Game_CharacterBase.prototype._pixelIsPositionPassable = function(px, py, d)
{
  // Coordinates are already seam-aligned; delegate directly.
  return PIXEL_CollisionManager.isPositionPassable(px, py, d);
};

/**
 * Returns 180-degree reverse of a 4-dir direction.
 * @param {2|4|6|8} d The direction.
 * @returns {2|4|6|8} The reverse direction.
 */
Game_CharacterBase.prototype._pixelReverseDir = function(d)
{
  if (d === 2) return 8;
  if (d === 8) return 2;
  if (d === 4) return 6;
  if (d === 6) return 4;
  return d;
};

/**
 * First collision X for hitbox at center x with subgrid count.
 * Uses an inward-biased floor to pick the first overlapped subcolumn.
 * Applies the per-character pivot for alignment.
 * @param {number} x The character’s tile x.
 * @param {{hx:number,w:number}} hb Hitbox.
 * @param {number} count Subgrid count.
 * @returns {number} First subcell x.
 */
Game_CharacterBase.prototype._pixelFirstCollisionXAt = function(x, hb, count)
{
  // Translate into pivot-space for X.
  const px = x + this.getCollisionPivotX();

  // Compute the left edge of the hitbox in subgrid units.
  const raw = (px + hb.hx) * count;

  // Define a tiny inward epsilon to resolve exact-seam ties into the current subcell.
  const eps = 1e-7;

  // Compute the first overlapped subcolumn using inward-biased floor.
  return Math.floor(raw + eps) / count;
};

/**
 * Last collision X for hitbox at center x with subgrid count.
 * Uses an inward-biased floor on the right edge minus epsilon to include the last overlapped subcolumn.
 * Applies the per-character pivot for alignment.
 * @param {number} x The character’s tile x.
 * @param {{hx:number,w:number}} hb Hitbox.
 * @param {number} count Subgrid count.
 * @returns {number} Last subcell x.
 */
Game_CharacterBase.prototype._pixelLastCollisionXAt = function(x, hb, count)
{
  // Translate into pivot-space for X.
  const px = x + this.getCollisionPivotX();

  // Compute the right edge of the hitbox in subgrid units.
  const raw = (px + hb.hx + hb.w) * count;

  // Define a tiny inward epsilon to resolve exact-seam ties into the current subcell.
  const eps = 1e-7;

  // Compute the last overlapped subcolumn using inward-biased floor of (edge - eps).
  return Math.floor(raw - eps) / count;
};

/**
 * First collision Y for hitbox at center y with subgrid count.
 * Uses an inward-biased floor to pick the first overlapped subrow.
 * Applies the per-character pivot for alignment.
 * @param {number} y The character’s tile y.
 * @param {{hy:number,h:number}} hb Hitbox.
 * @param {number} count Subgrid count.
 * @returns {number} First subcell y.
 */
Game_CharacterBase.prototype._pixelFirstCollisionYAt = function(y, hb, count)
{
  // Translate into pivot-space for Y.
  const py = y + this.getCollisionPivotY();

  // Compute the top edge of the hitbox in subgrid units.
  const raw = (py + hb.hy) * count;

  // Define a tiny inward epsilon to resolve exact-seam ties into the current subcell.
  const eps = 1e-7;

  // Compute the first overlapped subrow using inward-biased floor.
  return Math.floor(raw + eps) / count;
};

/**
 * Last collision Y for hitbox at center y with subgrid count.
 * Uses an inward-biased floor on the bottom edge minus epsilon to include the last overlapped subrow.
 * Applies the per-character pivot for alignment.
 * @param {number} y The character’s tile y.
 * @param {{hy:number,h:number}} hb Hitbox.
 * @param {number} count Subgrid count.
 * @returns {number} Last subcell y.
 */
Game_CharacterBase.prototype._pixelLastCollisionYAt = function(y, hb, count)
{
  // Translate into pivot-space for Y.
  const py = y + this.getCollisionPivotY();

  // Compute the bottom edge of the hitbox in subgrid units.
  const raw = (py + hb.hy + hb.h) * count;

  // Define a tiny inward epsilon to resolve exact-seam ties into the current subcell.
  const eps = 1e-7;

  // Compute the last overlapped subrow using inward-biased floor of (edge - eps).
  return Math.floor(raw - eps) / count;
};

/**
 * Checks leftward passage from current center at y across edge subcells.
 * Uses integer subcell indices to detect true seam crossings and sample spans.
 * @param {number} x Current center x.
 * @param {number} y Current center y.
 * @param {number} xDest Destination center x.
 * @param {{hx:number,hy:number,w:number,h:number}} hb Hitbox.
 * @param {number} count Subgrid count.
 * @returns {boolean} True if passage allowed.
 */
Game_CharacterBase.prototype._pixelCheckLeftPassage = function(x, y, xDest, hb, count)
{
  // Acquire the feet-pivoted coordinates.
  const px0 = x + this.getCollisionPivotX();
  const px1 = xDest + this.getCollisionPivotX();
  const py = y + this.getCollisionPivotY();

  // Tiny epsilon for seam bias into box interior.
  const eps = 1e-7;

  // Current and destination left integer column indices (the leading edge when moving left).
  const curLeftIdx  = Math.floor((px0 + hb.hx) * count + eps);
  const destLeftIdx = Math.floor((px1 + hb.hx) * count + eps);

  // True leftward crossing: destination left edge exactly one column left of current left edge.
  const crossed = (destLeftIdx === curLeftIdx - 1);
  if (crossed === false)
  {
    // No seam entry; nothing to validate.
    return true;
  }

  // Compute vertical span in integer row indices at current y.
  const firstRowIdx = Math.floor((py + hb.hy) * count + eps);
  const lastRowIdx  = Math.floor((py + hb.hy + hb.h) * count - eps);

  // Convert seam columns back to fractional for sampling.
  const curColX  = curLeftIdx / count;
  const destColX = destLeftIdx / count;

  // Iterate all overlapped rows on that column transition.
  for (let row = firstRowIdx; row <= lastRowIdx; row++)
  {
    // Convert the current row index into a fractional y for sampling.
    const ny = row / count;

    // DEBUG markers.
    // yellow current.
    PixelDebugSampler.push(curColX,  ny, "rgba(255, 255, 0, 0.6)");
    // cyan dest.
    PixelDebugSampler.push(destColX, ny, "rgba(0, 255, 255, 0.6)");

    // Current left-most subcell must allow moving LEFT (exiting left).
    if (this._pixelIsPositionPassable(curColX, ny, J.PIXEL.Directions.LEFT) === false) return false;

    // Destination right-most subcell must allow moving RIGHT (entering from left).
    if (this._pixelIsPositionPassable(destColX, ny, J.PIXEL.Directions.RIGHT) === false) return false;
  }

  // All sampled rows permit left passage.
  return true;
};

/**
 * Checks rightward passage across edge subcells using integer indices.
 * Validates current-right vs destination-left along all overlapped rows.
 * @param {number} x Current center x.
 * @param {number} y Current center y.
 * @param {number} xDest Destination center x.
 * @param {{hx:number,hy:number,w:number,h:number}} hb Hitbox.
 * @param {number} count Subgrid count.
 * @returns {boolean} True if passage allowed.
 */
Game_CharacterBase.prototype._pixelCheckRightPassage = function(x, y, xDest, hb, count)
{
  // Pivoted positions.
  const px0 = x + this.getCollisionPivotX();
  const px1 = xDest + this.getCollisionPivotX();
  const py = y + this.getCollisionPivotY();

  // Epsilon for inward bias.
  const eps = 1e-7;

  // Current and destination right integer column indices (the leading edge when moving right).
  const curRightIdx  = Math.floor((px0 + hb.hx + hb.w) * count - eps);
  const destRightIdx = Math.floor((px1 + hb.hx + hb.w) * count + eps);

  // True rightward crossing: destination right edge exactly one column right of current right edge.
  const crossed = (destRightIdx === curRightIdx + 1);
  if (crossed === false)
  {
    // Did not enter a new subcolumn; nothing to validate.
    return true;
  }

  // Vertical span in integer rows.
  const firstRowIdx = Math.floor((py + hb.hy) * count + eps);
  const lastRowIdx  = Math.floor((py + hb.hy + hb.h) * count - eps);

  // Convert to fractional for sampling.
  const curColX  = curRightIdx / count;
  const destColX = destRightIdx / count;

  // Iterate all overlapped rows on that column transition.
  for (let row = firstRowIdx; row <= lastRowIdx; row++)
  {
    // Convert the row index into a fractional y for sampling.
    const ny = row / count;

    // DEBUG markers.
    // yellow current.
    PixelDebugSampler.push(curColX,  ny, "rgba(255, 255, 0, 0.6)");
    // cyan dest.
    PixelDebugSampler.push(destColX, ny, "rgba(0, 255, 255, 0.6)");

    // Current right-most must allow RIGHT (exiting right).
    if (this._pixelIsPositionPassable(curColX, ny, J.PIXEL.Directions.RIGHT) === false) return false;

    // Destination left-most must allow LEFT (entering from right).
    if (this._pixelIsPositionPassable(destColX, ny, J.PIXEL.Directions.LEFT) === false) return false;
  }

  // All sampled rows permit right passage.
  return true;
};

/**
 * Checks upward passage across edge subcells using integer indices.
 * Validates current-top vs destination-bottom along all overlapped columns.
 * @param {number} x Current center x.
 * @param {number} y Current center y.
 * @param {number} yDest Destination center y.
 * @param {{hx:number,hy:number,w:number,h:number}} hb Hitbox.
 * @param {number} count Subgrid count.
 * @returns {boolean} True if passage allowed.
 */
Game_CharacterBase.prototype._pixelCheckUpPassage = function(x, y, yDest, hb, count)
{
  // Pivoted positions.
  const py0 = y + this.getCollisionPivotY();
  const py1 = yDest + this.getCollisionPivotY();
  const px  = x + this.getCollisionPivotX();

  // Epsilon for inward bias.
  const eps = 1e-7;

  // Current and destination top integer row indices (the leading edge when moving up).
  const curTopIdx  = Math.floor((py0 + hb.hy) * count + eps);
  const destTopIdx = Math.floor((py1 + hb.hy) * count + eps);

  // True upward crossing: destination top edge exactly one row above current top edge.
  const crossed = (destTopIdx === curTopIdx - 1);
  if (crossed === false)
  {
    // No seam entry; nothing to validate.
    return true;
  }

  // Horizontal span in integer columns.
  const firstColIdx = Math.floor((px + hb.hx) * count + eps);
  const lastColIdx  = Math.floor((px + hb.hx + hb.w) * count - eps);

  // Convert seam rows to fractional for sampling.
  const curRowY  = curTopIdx / count;
  const destRowY = destTopIdx / count;

  // Iterate all overlapped columns on that row transition.
  for (let col = firstColIdx; col <= lastColIdx; col++)
  {
    // Convert the column index into a fractional x for sampling.
    const nx = col / count;

    // DEBUG markers.
    // yellow current.
    PixelDebugSampler.push(nx, curRowY,  "rgba(255, 255, 0, 0.6)");
    // cyan dest.
    PixelDebugSampler.push(nx, destRowY, "rgba(0, 255, 255, 0.6)");

    // Current top must allow UP (exiting upward).
    if (this._pixelIsPositionPassable(nx, curRowY,  J.PIXEL.Directions.UP)   === false) return false;

    // Destination bottom must allow DOWN (entering from below).
    if (this._pixelIsPositionPassable(nx, destRowY, J.PIXEL.Directions.DOWN) === false) return false;
  }

  // All sampled columns permit up passage.
  return true;
};

/**
 * Checks downward passage across edge subcells using integer indices.
 * Validates current-bottom vs destination-top along all overlapped columns.
 * @param {number} x Current center x.
 * @param {number} y Current center y.
 * @param {number} yDest Destination center y.
 * @param {{hx:number,hy:number,w:number,h:number}} hb Hitbox.
 * @param {number} count Subgrid count.
 * @returns {boolean} True if passage allowed.
 */
Game_CharacterBase.prototype._pixelCheckDownPassage = function(x, y, yDest, hb, count)
{
  // Pivoted positions.
  const py0 = y + this.getCollisionPivotY();
  const py1 = yDest + this.getCollisionPivotY();
  const px  = x + this.getCollisionPivotX();

  // Epsilon for inward bias.
  const eps = 1e-7;

  // Current and destination bottom integer row indices (the leading edge when moving down).
  const curBottomIdx  = Math.floor((py0 + hb.hy + hb.h) * count - eps);
  const destBottomIdx = Math.floor((py1 + hb.hy + hb.h) * count + eps);

  // True downward crossing: destination bottom edge exactly one row below current bottom edge.
  const crossed = (destBottomIdx === curBottomIdx + 1);
  if (crossed === false)
  {
    // No seam entry; nothing to validate.
    return true;
  }

  // Horizontal span in integer columns.
  const firstColIdx = Math.floor((px + hb.hx) * count + eps);
  const lastColIdx  = Math.floor((px + hb.hx + hb.w) * count - eps);

  // Convert seam rows to fractional for sampling.
  const curRowY  = curBottomIdx  / count;
  const destRowY = destBottomIdx / count;

  // Iterate all overlapped columns on that row transition.
  for (let col = firstColIdx; col <= lastColIdx; col++)
  {
    // Convert the column index into a fractional x for sampling.
    const nx = col / count;

    // DEBUG markers.
    // yellow current.
    PixelDebugSampler.push(nx, curRowY,  "rgba(255, 255, 0, 0.6)");
    // cyan dest.
    PixelDebugSampler.push(nx, destRowY, "rgba(0, 255, 255, 0.6)");

    // Current bottom must allow DOWN (exiting downward).
    if (this._pixelIsPositionPassable(nx, curRowY,  J.PIXEL.Directions.DOWN) === false) return false;

    // Destination top must allow UP (entering from above).
    if (this._pixelIsPositionPassable(nx, destRowY, J.PIXEL.Directions.UP)   === false) return false;
  }

  // All sampled columns permit down passage.
  return true;
};

/**
 * Validates vertical lanes (up/down) at the specific new X-edge column we are entering.
 * Now uses integer column indices and runs only when a seam was truly crossed.
 * @param {number} xCurrent The current center x before the step.
 * @param {number} xDest The destination center x after the step.
 * @param {number} y The current center y (for edge sampling across vertical lanes).
 * @param {{hx:number,hy:number,w:number,h:number}} hb The hitbox metrics.
 * @param {number} count The collision subgrid count.
 * @returns {boolean} True if lanes ok.
 */
Game_CharacterBase.prototype._pixelCheckVerticalAtNewXColumn = function(xCurrent, xDest, y, hb, count)
{
  // If no horizontal motion, nothing to do.
  if (xDest === xCurrent) return true;

  // Pivoted positions.
  const px0 = xCurrent + this.getCollisionPivotX();
  const px1 = xDest    + this.getCollisionPivotX();
  const py  = y        + this.getCollisionPivotY();

  // Epsilon for inward bias.
  const eps = 1e-7;

  // Current and destination seam columns as integer indices.
  const curRightIdx  = Math.floor((px0 + hb.hx + hb.w) * count - eps);
  const curLeftIdx   = Math.floor((px0 + hb.hx) * count + eps);
  const destLeftIdx  = Math.floor((px1 + hb.hx) * count + eps);
  const destRightIdx = Math.floor((px1 + hb.hx + hb.w) * count - eps);

  // Determine motion direction.
  const movingRight = xDest > xCurrent;

  // True seam entry test.
  const crossed = movingRight
    ? (destLeftIdx === curRightIdx + 1)
    : (destRightIdx === curLeftIdx - 1);

  // If no seam crossed, do not lane-check.
  if (crossed === false) return true;

  // Choose the destination seam column index.
  const columnIdx = movingRight ? destLeftIdx : destRightIdx;

  // Convert to fractional x for sampling.
  const columnX = columnIdx / count;

  // Vertical span.
  const firstRowIdx = Math.floor((py + hb.hy) * count + eps);
  const lastRowIdx  = Math.floor((py + hb.hy + hb.h) * count - eps);

  // Iterate the overlapped vertical subcells on that column.
  for (let row = firstRowIdx; row <= lastRowIdx; row++)
  {
    // Convert the row index into a fractional y for sampling.
    const ny = row / count;

    // DEBUG lane markers (blue).
    PixelDebugSampler.push(columnX, ny, "rgba(0, 128, 255, 0.6)");

    // Compute lane permissions.
    const upOk   = this._pixelIsPositionPassable(columnX, ny, J.PIXEL.Directions.UP);
    const downOk = this._pixelIsPositionPassable(columnX, ny, J.PIXEL.Directions.DOWN);

    // Require at least one lane open for sliding.
    if (upOk === false && downOk === false) return false;
  }

  // Lanes are open enough to permit passage.
  return true;
};

/**
 * Validates horizontal lanes (left/right) at the specific new Y-edge row we are entering.
 * Now uses integer row indices and runs only when a seam was truly crossed.
 * @param {number} yCurrent The current center y before the step.
 * @param {number} yDest The destination center y after the step.
 * @param {number} x The current center x (for edge sampling across horizontal lanes).
 * @param {{hx:number,hy:number,w:number,h:number}} hb The hitbox metrics.
 * @param {number} count The collision subgrid count.
 * @returns {boolean} True if lanes ok.
 */
Game_CharacterBase.prototype._pixelCheckHorizontalAtNewYRow = function(yCurrent, yDest, x, hb, count)
{
  // If no vertical motion, nothing to do.
  if (yDest === yCurrent) return true;

  // Pivoted positions.
  const py0 = yCurrent + this.getCollisionPivotY();
  const py1 = yDest    + this.getCollisionPivotY();
  const px  = x        + this.getCollisionPivotX();

  // Epsilon for inward bias.
  const eps = 1e-7;

  // Current and destination seam rows as integer indices.
  const curBottomIdx  = Math.floor((py0 + hb.hy + hb.h) * count - eps);
  const curTopIdx     = Math.floor((py0 + hb.hy) * count + eps);
  const destTopIdx    = Math.floor((py1 + hb.hy) * count + eps);
  const destBottomIdx = Math.floor((py1 + hb.hy + hb.h) * count - eps);

  // Determine motion direction.
  const movingDown = yDest > yCurrent;

  // True seam entry test.
  const crossed = movingDown
    ? (destTopIdx === curBottomIdx + 1)
    : (destBottomIdx === curTopIdx - 1);

  // If no seam crossed, do not lane-check.
  if (crossed === false) return true;

  // Choose the destination seam row index.
  const rowIdx = movingDown ? destTopIdx : destBottomIdx;

  // Convert to fractional y for sampling.
  const rowY = rowIdx / count;

  // Horizontal span.
  const firstColIdx = Math.floor((px + hb.hx) * count + eps);
  const lastColIdx  = Math.floor((px + hb.hx + hb.w) * count - eps);

  // Iterate the overlapped horizontal subcells on that row.
  for (let col = firstColIdx; col <= lastColIdx; col++)
  {
    // Convert the column index into a fractional x for sampling.
    const nx = col / count;

    // DEBUG lane markers (blue).
    PixelDebugSampler.push(nx, rowY, "rgba(0, 128, 255, 0.6)");

    // Compute lane permissions.
    const leftOk  = this._pixelIsPositionPassable(nx, rowY, J.PIXEL.Directions.LEFT);
    const rightOk = this._pixelIsPositionPassable(nx, rowY, J.PIXEL.Directions.RIGHT);

    // Require at least one lane open for sliding.
    if (leftOk === false && rightOk === false) return false;
  }

  // Lanes are open enough to permit passage.
  return true;
};
//endregion pixel helpers
//region vector movement
/**
 * Moves this character at an arbitrary angle in degrees.
 * The angle follows the RMMZ map convention: 0° = right, 90° = down, 180° = left, 270° = up.
 * Movement is blocked if pixel collision prevents passage in the chosen direction. Fires touch-
 * front triggers on contact with either blocked axis, even while wall-sliding continues
 * successfully along the other axis - see the wall-sliding comment inline for why "moved
 * successfully via sliding" and "touched a blocked axis" are independent outcomes, not mutually
 * exclusive ones.<br/>
 * Whether or not the character moves, it ends up facing the nearest cardinal toward the angle,
 * the same way the base engine turns a character whose straight step was refused. A push that
 * goes nowhere is how a player turns to face a person or a door they are already pressed against.
 * @param {number} angleDegrees The angle in degrees (0–360, clockwise from right).
 * @param {number=} speed The movement speed in tile units; defaults to distancePerFrame.
 * @returns {boolean} True if the character moved, false if blocked.
 */
// eslint-disable-next-line complexity
Game_CharacterBase.prototype.vectorMoveByAngle = function(angleDegrees, speed = this.distancePerFrame())
{
  // convert angle from degrees to radians.
  const radians = (angleDegrees * Math.PI) / 180;

  // Compute the signed unit vector components in tile space. Exact cardinal/diagonal angles
  // (0/45/90/.../315 - what keyboard/d-pad input always produces via dir8ToAngle) do not land on
  // an exactly-zero component here: Math.cos/sin of a multiple of 90deg leaves ~1e-17 floating-
  // point noise instead of a true 0. Left unclamped, a pure vertical push (dy blocked, dx "noise")
  // reads as a nonzero dx, which slips past the "fully blocked" check below and reports a
  // successful move via an imperceptible sideways drift - silently skipping the blocked-movement
  // branch that fires touch-front triggers (doors, NPC bumps) for every straight-line wall bump.
  const noiseEpsilon = 1e-9;
  let dx = Math.cos(radians) * speed;
  let dy = Math.sin(radians) * speed;
  if (Math.abs(dx) < noiseEpsilon) dx = 0;
  if (Math.abs(dy) < noiseEpsilon) dy = 0;

  // the nearest cardinal toward the angle is the way the character faces once this push is over,
  // however it turns out; every angle on the circle resolves to one, so there is no "no answer"
  // case to account for.
  const facing = this.angleToNearestDirection(angleDegrees);

  // cache the pre-move position for rollback on collision.
  const prevX = this.x;
  const prevY = this.y;

  // acquire the collision radius for AABB evaluation.
  const radius = this.getEffectiveRadius();

  // determine the nearest 8-direction for per-axis collision probing.
  let horzDir = 0;
  if (dx > 0)
  {
    horzDir = J.PIXEL.Directions.RIGHT;
  }
  else if (dx < 0)
  {
    horzDir = J.PIXEL.Directions.LEFT;
  }
  let vertDir = 0;
  if (dy > 0)
  {
    vertDir = J.PIXEL.Directions.DOWN;
  }
  else if (dy < 0)
  {
    vertDir = J.PIXEL.Directions.UP;
  }

  // probe horizontal component if non-zero.
  let canMoveX = (dx === 0);
  if (dx !== 0)
  {
    // check straight horizontal passage at the proposed X offset.
    canMoveX = this.canPassStraight(horzDir, Math.abs(dx));
  }

  // probe vertical component if non-zero.
  let canMoveY = (dy === 0);
  if (dy !== 0)
  {
    // check straight vertical passage at the proposed Y offset.
    canMoveY = this.canPassStraight(vertDir, Math.abs(dy));
  }

  // determine final displacement with wall-sliding: if one axis is blocked, zero it.
  const finalDx = canMoveX ? dx : 0;
  const finalDy = canMoveY ? dy : 0;

  // if neither axis allows movement, the character is fully blocked.
  if (finalDx === 0 && finalDy === 0)
  {
    // a blocked push still turns the character toward it. otherwise a player pressed up against a
    // person or a door while facing away could never turn to face it without stepping back first,
    // and the touch check that follows a block would keep looking the wrong way.
    this.setDirection(facing);

    // no movement occurred.
    return false;
  }

  // Wall-sliding lets movement continue along the open axis even when the other axis is
  // blocked, so a character can hug a wall/door for many frames without ever coming to a full
  // stop - especially with analog/fuzzy-angle input that's "mostly up but not exactly", which
  // almost never lands on a true full stop. Touch triggers (opening doors, bumping NPCs) fire on
  // CONTACT with the blocked axis here, rather than waiting for sliding to happen to dead-end.
  if (dx !== 0 && canMoveX === false)
  {
    this.setDirection(horzDir);
    this.checkEventTriggerTouchFront(horzDir);
  }

  if (dy !== 0 && canMoveY === false)
  {
    this.setDirection(vertDir);
    this.checkEventTriggerTouchFront(vertDir);
  }

  // apply displacement.
  this.setX(this.x + finalDx);
  this.setY(this.y + finalDy);

  // post-overlap guard: if we ended up inside a solid tile, roll back.
  if (this.isThrough() === false && this.isDebugThrough() === false && this.isOverlappingSolidTiles(
    this.x + this.getCollisionPivotX(),
    this.y + this.getCollisionPivotY(),
    radius))
  {
    // restore the previous position.
    this.setX(prevX);
    this.setY(prevY);

    // synchronize render coordinates.
    this.setRealX(this.x)
    this.setRealY(this.y)

    // the push went nowhere after all, so it turns the character the same as any blocked push.
    this.setDirection(facing);

    // no movement occurred.
    return false;
  }

  // flag that movement occurred this frame.
  this.setMovedThisFrame(true);

  // synchronize render/smoothing coordinates.
  this.setRealX(this.x)
  this.setRealY(this.y)

  // update move distance for step tracking.
  this.modMoveDistance(speed);

  // check for step threshold crossing.
  this.updatePixelStepping();

  // face the nearest cardinal toward the angle for sprite orientation.
  this.setDirection(facing);

  // movement succeeded.
  return true;
};

/**
 * Converts an angle in degrees to the nearest 4-direction code for sprite facing.
 * Uses cardinal-only snapping since RMMZ sprites only have 4 facing directions.
 * @param {number} angleDegrees The angle in degrees (0° = right, 90° = down).
 * @returns {2|4|6|8} The nearest cardinal direction code.
 */
Game_CharacterBase.prototype.angleToNearestDirection = function(angleDegrees)
{
  // normalize angle to 0–360 range.
  const normalized = ((angleDegrees % 360) + 360) % 360;

  // snap to the closest 90° quadrant.
  if (normalized >= 315 || normalized < 45)
  {
    // right: 315–360 and 0–45.
    return J.PIXEL.Directions.RIGHT;
  }

  if (normalized >= 45 && normalized < 135)
  {
    // down: 45–135.
    return J.PIXEL.Directions.DOWN;
  }

  if (normalized >= 135 && normalized < 225)
  {
    // left: 135–225.
    return J.PIXEL.Directions.LEFT;
  }

  // up: 225–315.
  return J.PIXEL.Directions.UP;
};
//endregion vector movement
//endregion Game_CharacterBase