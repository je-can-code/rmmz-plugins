//region JABS_FlushLanding
/**
 * Works out where one body can come to rest flush against another: where a gap close lands "in front of"
 * or "behind" its target, and how far a pull can drag something before it touches its caster.
 *
 * Both bodies are measured as the boxes pixel movement collides them with, in tiles. A target with a
 * custom hitbox is therefore the rectangle it actually occupies, standing up from its feet, rather than a
 * radius around its tile; a radius sized by a big body's longest side puts its "edge" tiles away from where
 * the body really ends.
 *
 * The mover's center can rest anywhere on the outline of the target's box grown by half the mover's own
 * size plus a thin gap, because every point of that outline is a spot where the two bodies touch without
 * overlapping. "In front" is the first point of the outline the mover reaches heading straight for the
 * target's center, which is the closest edge between them. "Behind" is where that same line leaves the
 * outline on the far side. A mover whose center is already on or inside the outline is already touching,
 * and has no closer spot to reach.
 *
 * When the ideal spot cannot be stood on, the spots around it are offered nearest first, walking the
 * outline in both directions, so the mover slides around the target's edge rather than giving up.
 */
class JABS_FlushLanding
{
  /**
   * The breathing room left between two bodies resting against each other, in tiles.
   *
   * Touching edges never count as overlapping, but a hair of space keeps rounding from deciding otherwise
   * on the next frame.
   * @type {number}
   */
  static GAP = 0.05;

  /**
   * How far apart, along the target's outline, consecutive resting spots are offered, in tiles.
   *
   * A quarter of a tile is finer than any gap a body could fit through, and coarse enough that walking a
   * boss-sized outline stays a few dozen checks.
   * @type {number}
   */
  static SLIDE_STEP = 0.25;

  /**
   * How close a point has to be to a side of the outline to count as lying on it, in tiles.
   * @type {number}
   */
  static ON_SIDE_TOLERANCE = 1e-6;

  /**
   * The x coordinate of the mover's center where it stands now, in tiles.
   * @type {number}
   */
  #fromX = 0;

  /**
   * The y coordinate of the mover's center where it stands now, in tiles.
   * @type {number}
   */
  #fromY = 0;

  /**
   * The x coordinate of the target's center, which the mover heads for, in tiles.
   * @type {number}
   */
  #towardX = 0;

  /**
   * The y coordinate of the target's center, which the mover heads for, in tiles.
   * @type {number}
   */
  #towardY = 0;

  /**
   * Half the mover's width, which it keeps wherever it lands, in tiles.
   * @type {number}
   */
  #halfWidth = 0;

  /**
   * Half the mover's height, which it keeps wherever it lands, in tiles.
   * @type {number}
   */
  #halfHeight = 0;

  /**
   * The left side of the outline the mover's center rests on, in tiles.
   * @type {number}
   */
  #left = 0;

  /**
   * The top side of the outline the mover's center rests on, in tiles.
   * @type {number}
   */
  #top = 0;

  /**
   * The right side of the outline the mover's center rests on, in tiles.
   * @type {number}
   */
  #right = 0;

  /**
   * The bottom side of the outline the mover's center rests on, in tiles.
   * @type {number}
   */
  #bottom = 0;

  /**
   * Measures a mover against a target, both where they currently stand.
   * @param {{left: number, top: number, right: number, bottom: number}} moverBody The mover's body, in tiles.
   * @param {{left: number, top: number, right: number, bottom: number}} targetBody The target's body, in tiles.
   */
  constructor(moverBody, targetBody)
  {
    // the mover steers by the middle of its own body.
    this.#fromX = (moverBody.left + moverBody.right) / 2;
    this.#fromY = (moverBody.top + moverBody.bottom) / 2;

    // and heads for the middle of the target's.
    this.#towardX = (targetBody.left + targetBody.right) / 2;
    this.#towardY = (targetBody.top + targetBody.bottom) / 2;

    // the mover keeps its own size wherever it lands.
    this.#halfWidth = (moverBody.right - moverBody.left) / 2;
    this.#halfHeight = (moverBody.bottom - moverBody.top) / 2;

    // its center rests on the target's box grown by half of the mover, plus the gap between them.
    const reachX = this.#halfWidth + JABS_FlushLanding.GAP;
    const reachY = this.#halfHeight + JABS_FlushLanding.GAP;
    this.#left = targetBody.left - reachX;
    this.#top = targetBody.top - reachY;
    this.#right = targetBody.right + reachX;
    this.#bottom = targetBody.bottom + reachY;
  }

  /**
   * Determines whether the mover has any line toward the target at all.<br/>
   * Two bodies centered on the same point have no "toward", so there is no edge between them to find.
   * @returns {boolean} True if the two centers differ, false if they coincide.
   */
  hasHeading()
  {
    // any separation on either axis gives the mover a line to follow.
    return this.#fromX !== this.#towardX || this.#fromY !== this.#towardY;
  }

  /**
   * Determines whether the mover already rests against the target, or overlaps it.
   * @returns {boolean} True if the mover's center is on or inside the outline, false otherwise.
   */
  isTouching()
  {
    // inside the outline's span on the horizontal axis.
    const withinX = this.#fromX >= this.#left && this.#fromX <= this.#right;

    // and on the vertical one.
    const withinY = this.#fromY >= this.#top && this.#fromY <= this.#bottom;

    // only both at once puts the mover's center inside the outline.
    return withinX && withinY;
  }

  /**
   * Gets the resting spot in front of the target: the first point of its outline the mover reaches heading
   * straight for it, which is the closest edge between the two.
   * @returns {[number, number]} The mover's center at that spot.
   */
  infront()
  {
    // the line enters the outline on the mover's side.
    const { enter } = this.#crossings();

    return this.#pointAlong(enter);
  }

  /**
   * Gets the resting spot behind the target: where the line from the mover through the target's center
   * leaves the outline on the far side.
   * @returns {[number, number]} The mover's center at that spot.
   */
  behind()
  {
    // the line leaves the outline on the far side.
    const { exit } = this.#crossings();

    return this.#pointAlong(exit);
  }

  /**
   * Gets the direction from the mover toward the target, one tile long.
   * @returns {[number, number]} The unit direction, or `[0, 0]` when the two share a center.
   */
  heading()
  {
    // two bodies sharing a center have no direction between them.
    if (this.hasHeading() === false) return [ 0, 0 ];

    // the full line from the mover to the target's center.
    const [ runX, runY ] = this.#run();

    // scaled down to a single tile.
    const length = Math.hypot(runX, runY);
    return [ runX / length, runY / length ];
  }

  /**
   * Gets how far the mover can travel toward the target before the two touch, in tiles.<br/>
   * Two bodies sharing a center are touching by definition, since the target's center always lies inside the
   * outline, so they have nowhere to travel either.
   * @returns {number} The distance, or 0 when they already touch.
   */
  distanceToContact()
  {
    // a mover already resting against the target has no closer to get.
    if (this.isTouching()) return 0;

    // the line enters the outline this far along it.
    const { enter } = this.#crossings();

    // so that fraction of the full line is how far the mover travels.
    const [ runX, runY ] = this.#run();
    return enter * Math.hypot(runX, runY);
  }

  /**
   * Gets how far the mover's center has to travel to reach a resting spot.<br/>
   * The mover's own coordinates move by the same amount, since its body rides along with them.
   * @param {[number, number]} spot The mover's center at the resting spot.
   * @returns {[number, number]} The offset along each axis, in tiles.
   */
  offsetTo(spot)
  {
    const [ spotX, spotY ] = spot;
    return [ spotX - this.#fromX, spotY - this.#fromY ];
  }

  /**
   * Lists resting spots around the target, starting with the given one and working outward around the
   * outline in both directions, nearest first.<br/>
   * Walking the outline rather than searching open floor keeps every spot flush against the target, so
   * sliding away from a wall never lands the mover somewhere it was not reaching for.
   * @param {[number, number]} spot The resting spot to start from, on the outline.
   * @returns {Array<[number, number]>} Every spot to try, in the order to try them.
   */
  spotsAround(spot)
  {
    // the outline is a loop; find how far around it the starting spot sits.
    const start = this.#positionOnOutline(spot);

    // half a lap in each direction covers the whole loop.
    const halfLap = this.#outlineLength() / 2;
    const stepsEachWay = Math.floor(halfLap / JABS_FlushLanding.SLIDE_STEP);

    // how far around the loop each step reaches.
    const distances = Array.from({ length: stepsEachWay }, (_, index) =>
    {
      return (index + 1) * JABS_FlushLanding.SLIDE_STEP;
    });

    // one step clockwise, then one step counterclockwise, at each distance.
    const around = distances.flatMap(distance =>
    {
      const clockwise = this.#pointOnOutline(start + distance);
      const counterclockwise = this.#pointOnOutline(start - distance);
      return [ clockwise, counterclockwise ];
    });

    // the starting spot itself is the first choice.
    return [ spot, ...around ];
  }

  /**
   * Gets the ground a mover resting at a spot has to share with the target: its own body there, stretched
   * across the gap to just inside the target's edge.<br/>
   * A wall running anywhere through that stretch either cuts through the mover's body or stands between it
   * and the target, and either way the spot is no place to land.
   * @param {[number, number]} spot The mover's center at the resting spot.
   * @returns {{left: number, top: number, right: number, bottom: number}} The ground, in tiles.
   */
  reachFrom(spot)
  {
    const [ x, y ] = spot;

    // stretching twice the gap carries the reach just past the target's edge, over a wall sitting right on it.
    const across = JABS_FlushLanding.GAP * 2;

    // start from the mover's own body at the spot.
    let left = x - this.#halfWidth;
    let top = y - this.#halfHeight;
    let right = x + this.#halfWidth;
    let bottom = y + this.#halfHeight;

    // resting along the outline's top, the mover is above the target and reaches down into it.
    if (this.#isOnSide(y, this.#top)) bottom += across;

    // along the bottom, it is below and reaches up.
    if (this.#isOnSide(y, this.#bottom)) top -= across;

    // along the left, it reaches right.
    if (this.#isOnSide(x, this.#left)) right += across;

    // and along the right, it reaches left.
    if (this.#isOnSide(x, this.#right)) left -= across;

    return { left, top, right, bottom };
  }

  /**
   * Gets the full line from the mover's center to the target's.
   * @returns {[number, number]} The distance to cover along each axis, in tiles.
   */
  #run()
  {
    return [ this.#towardX - this.#fromX, this.#towardY - this.#fromY ];
  }

  /**
   * Finds where the line from the mover toward the target's center enters and leaves the outline.<br/>
   * Measured in lengths of that line, so 0 is where the mover stands and 1 is the target's center. The
   * outline surrounds the target's center, so the line always passes through it.
   * @returns {{enter: number, exit: number}} How far along the line it enters and leaves.
   */
  #crossings()
  {
    const [ runX, runY ] = this.#run();

    // where the line is inside the outline's span on each axis on its own.
    const [ enterX, exitX ] = this.#crossingsOnAxis(this.#fromX, runX, this.#left, this.#right);
    const [ enterY, exitY ] = this.#crossingsOnAxis(this.#fromY, runY, this.#top, this.#bottom);

    // it is inside the outline only where it is inside on both axes at once.
    return {
      enter: Math.max(enterX, enterY),
      exit: Math.min(exitX, exitY),
    };
  }

  /**
   * Finds where a line enters and leaves a span along one axis.
   * @param {number} from Where the line starts along this axis.
   * @param {number} run How far the line travels along this axis over its whole length.
   * @param {number} low The near end of the span.
   * @param {number} high The far end of the span.
   * @returns {[number, number]} How far along the line it enters and leaves the span.
   */
  #crossingsOnAxis(from, run, low, high)
  {
    // a line that never moves along this axis aims at the target's center on it, so it stays in the span.
    if (run === 0) return [ -Infinity, Infinity ];

    // otherwise it meets one end and then the other.
    const towardLow = (low - from) / run;
    const towardHigh = (high - from) / run;

    // whichever it meets first is where it enters.
    return [ Math.min(towardLow, towardHigh), Math.max(towardLow, towardHigh) ];
  }

  /**
   * Gets the point a given fraction of the way along the line from the mover to the target's center.
   * @param {number} fraction How far along the line, where 1 is the whole line.
   * @returns {[number, number]} The point, in tiles.
   */
  #pointAlong(fraction)
  {
    const [ runX, runY ] = this.#run();
    return [ this.#fromX + (runX * fraction), this.#fromY + (runY * fraction) ];
  }

  /**
   * Determines whether a coordinate lies on one side of the outline.
   * @param {number} coordinate The coordinate to test.
   * @param {number} side The side's coordinate on the same axis.
   * @returns {boolean} True if the coordinate is on that side, false otherwise.
   */
  #isOnSide(coordinate, side)
  {
    return Math.abs(coordinate - side) < JABS_FlushLanding.ON_SIDE_TOLERANCE;
  }

  /**
   * Gets how wide the outline is, in tiles.
   * @returns {number}
   */
  #outlineWidth()
  {
    return this.#right - this.#left;
  }

  /**
   * Gets how tall the outline is, in tiles.
   * @returns {number}
   */
  #outlineHeight()
  {
    return this.#bottom - this.#top;
  }

  /**
   * Gets how far it is all the way around the outline, in tiles.
   * @returns {number}
   */
  #outlineLength()
  {
    return 2 * (this.#outlineWidth() + this.#outlineHeight());
  }

  /**
   * Finds how far around the outline a point on it lies, walking clockwise from the top-left corner.<br/>
   * The point is matched to whichever side it sits closest to, so a spot carrying a hair of rounding error
   * still lands on the side it belongs to.
   * @param {[number, number]} point A point on the outline.
   * @returns {number} The distance around the outline, in tiles.
   */
  #positionOnOutline(point)
  {
    const [ x, y ] = point;
    const width = this.#outlineWidth();
    const height = this.#outlineHeight();

    // how far the point sits from each side.
    const offTop = Math.abs(y - this.#top);
    const offRight = Math.abs(x - this.#right);
    const offBottom = Math.abs(y - this.#bottom);
    const offLeft = Math.abs(x - this.#left);
    const nearest = Math.min(offTop, offRight, offBottom, offLeft);

    // along the top, left to right.
    if (nearest === offTop) return x - this.#left;

    // down the right side.
    if (nearest === offRight) return width + (y - this.#top);

    // along the bottom, right to left.
    if (nearest === offBottom) return width + height + (this.#right - x);

    // and up the left side, back to the start.
    return (2 * width) + height + (this.#bottom - y);
  }

  /**
   * Gets the point a given distance around the outline, walking clockwise from the top-left corner.
   * @param {number} position The distance around the outline, in tiles; any number of laps either way.
   * @returns {[number, number]} The point, in tiles.
   */
  #pointOnOutline(position)
  {
    const width = this.#outlineWidth();
    const height = this.#outlineHeight();
    const length = this.#outlineLength();

    // the outline is a loop, so fold the position into a single lap.
    const lap = ((position % length) + length) % length;

    // along the top, left to right.
    if (lap < width) return [ this.#left + lap, this.#top ];

    // down the right side.
    if (lap < width + height) return [ this.#right, this.#top + (lap - width) ];

    // along the bottom, right to left.
    if (lap < (2 * width) + height) return [ this.#right - (lap - width - height), this.#bottom ];

    // and up the left side.
    return [ this.#left, this.#bottom - (lap - (2 * width) - height) ];
  }
}

export default JABS_FlushLanding;
//endregion JABS_FlushLanding