//region Game_CharacterBase
/**
 * Extends {@link Game_CharacterBase.initMembers}.<br/>
 * Also initializes our new members.
 */
J.ABS.EXT.TOOLS.Aliased.Game_CharacterBase.set('initMembers', Game_CharacterBase.prototype.initMembers);
Game_CharacterBase.prototype.initMembers = function()
{
  // perform original logic.
  J.ABS.EXT.TOOLS.Aliased.Game_CharacterBase.get('initMembers')
    .call(this);

  // initialize our class members.
  this.initToolsMembers();
};

Game_CharacterBase.prototype.initToolsMembers = function()
{
  /**
   * The over-arching object that contains all properties for this plugin.
   */
  this._j ||= {};

  /**
   * A grouping of all properties associated with the tools extension.
   */
  this._j._tools ||= {};

  /**
   * A grouping of all properties associated with the grab and throw tool functionality.
   */
  this._j._tools._grabThrow ||= {};

  this._j._tools._grabThrow._grab ||= {};

  this._j._tools._grabThrow._grab._enabled = false;

  this._j._tools._grabThrow._grab._wait = new JABS_Timer(0);

  this._j._tools._grabThrow._grab._check = false;

  this._j._tools._grabThrow._throw ||= {};

  this._j._tools._grabThrow._throw._enabled = false;

  this._j._tools._grabThrow._throw._through = false;

  this._j._tools._grabThrow._throw._directionFixAlways = J.ABS.EXT.TOOLS.Metadata.DirectionFixAlways;

  this._j._tools._grabThrow._throw._directionFix = false;

  this._j._tools._grabThrow._throw._range = 0;

  this._j._tools._grabThrow._throw._wait = new JABS_Timer(0);
};

/**
 * Gets this character's body where it stands now: the footprint pixel movement collides it with, in tiles.
 * <br/>
 * A character with a custom hitbox is the rectangle it describes, standing up from its feet; anyone else is
 * the square around their own pivot.
 * @returns {{left: number, top: number, right: number, bottom: number, width: number, height: number}}
 */
Game_CharacterBase.prototype.getBodyBox = function()
{
  // the radius only shapes a body that has no hitbox of its own.
  const radius = this.getEffectiveRadius();

  return this.getCollisionAabbAt(this.x, this.y, radius);
};

/**
 * Determines whether this character could come to rest at a spot a forced move would put it down on.<br/>
 * The trip there is not checked, only the landing: the body has to fit clear of solid walls and of anyone
 * else's body, and no wall may run through the ground it shares with whatever it was moving toward. That
 * last check is what keeps a landing off the far side of a thin wall, where the body would fit perfectly well
 * and still never walk back.
 * @param {number} x The x coordinate this character would stand at.
 * @param {number} y The y coordinate this character would stand at.
 * @param {{left: number, top: number, right: number, bottom: number}} reach The ground this character would
 *   share with whatever it moved toward, in tiles: its body there, stretched to reach it.
 * @returns {boolean} True if this character can land there, false otherwise.
 */
Game_CharacterBase.prototype.canLandAt = function(x, y, reach)
{
  const radius = this.getEffectiveRadius();

  // the body has to fit clear of solid walls, which are measured from its pivot.
  const pivotX = x + this.getCollisionPivotX();
  const pivotY = y + this.getCollisionPivotY();
  if (this.isOverlappingSolidTiles(pivotX, pivotY, radius)) return false;

  // and clear of anyone else's body.
  if (this.isCharacterCollisionAt(x, y, radius)) return false;

  // and no wall may cut through the body, or between it and what it reached for.
  return this.isTerrainOpenWithin(reach);
};

/**
 * Determines whether every tile an area covers can be walked between, with no wall separating any two
 * neighbors.<br/>
 * Thin walls sit on the edges between tiles rather than filling them, so an area can lie entirely on open
 * floor and still be split in two; this is the check that notices.
 * @param {{left: number, top: number, right: number, bottom: number}} area The area to check, in tiles.
 * @returns {boolean} True if no wall runs through the area, false otherwise.
 */
Game_CharacterBase.prototype.isTerrainOpenWithin = function(area)
{
  // the columns and rows of tiles the area covers.
  const columns = this.tileSpanOf(area.left, area.right);
  const rows = this.tileSpanOf(area.top, area.bottom);

  // no wall may stand between two covered tiles side by side.
  const openAcross = rows.every(row => this.isRowOpenAcross(row, columns));
  if (openAcross === false) return false;

  // nor between two covered tiles stacked one on the other.
  return columns.every(column => this.isColumnOpenDown(column, rows));
};

/**
 * Gets every tile index a stretch along one axis covers.
 * @param {number} low Where the stretch begins, in tiles.
 * @param {number} high Where the stretch ends, in tiles.
 * @returns {number[]} The tile indices, lowest first.
 */
Game_CharacterBase.prototype.tileSpanOf = function(low, high)
{
  // a hair inward at both ends, so a stretch ending exactly on a tile's edge does not claim the tile beyond it.
  const first = Math.floor(low + 1e-6);
  const last = Math.floor(high - 1e-6);

  // every index from the first to the last.
  return Array.from({ length: (last - first) + 1 }, (_, offset) => first + offset);
};

/**
 * Determines whether a row of covered tiles can be walked across, each into its right-hand neighbor.
 * @param {number} row The row the tiles sit in.
 * @param {number[]} columns The covered columns, lowest first.
 * @returns {boolean} True if no wall stands between any two of them, false otherwise.
 */
Game_CharacterBase.prototype.isRowOpenAcross = function(row, columns)
{
  // the last covered tile has no covered neighbor to its right.
  const leftHandTiles = columns.slice(0, -1);

  // every other one must be walkable into the next.
  return leftHandTiles.every(column => this.canPassTerrainOnly(column, row, J.ABS.Directions.RIGHT));
};

/**
 * Determines whether a column of covered tiles can be walked down, each into the one below it.
 * @param {number} column The column the tiles sit in.
 * @param {number[]} rows The covered rows, highest first.
 * @returns {boolean} True if no wall stands between any two of them, false otherwise.
 */
Game_CharacterBase.prototype.isColumnOpenDown = function(column, rows)
{
  // the lowest covered tile has no covered neighbor below it.
  const upperTiles = rows.slice(0, -1);

  // every other one must be walkable into the next.
  return upperTiles.every(row => this.canPassTerrainOnly(column, row, J.ABS.Directions.DOWN));
};
//endregion Game_CharacterBase