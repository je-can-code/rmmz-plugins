//region Game_Interpreter
/**
 * Gets the conditional branch results by indent depth.
 * @returns {Object<number, number|boolean>} The branch.
 */
Game_Interpreter.prototype.branch = function()
{
  // hand back the conditional branch results by indent depth.
  return this._branch;
};

/**
 * Gets the indent depth of the command being executed.
 * @returns {number} The indent.
 */
Game_Interpreter.prototype.indent = function()
{
  // hand back the indent depth of the command being executed.
  return this._indent;
};

/**
 * Gets the list of event commands this interpreter is currently executing.<br/>
 * This is the only trustworthy source for the surrounding commands of whatever is being executed right now. An
 * interpreter's list can originate from a map event page, a common event, or a troop page, and a child interpreter
 * inherits the event id of whoever spawned it- so re-deriving the list from {@link eventId} lands on the parent's
 * commands rather than the ones actually running.
 * @returns {RPG_EventListCommand[]} The list.
 */
Game_Interpreter.prototype.list = function()
{
  // hand back the list of event commands this interpreter is currently executing.
  return this._list;
};

/**
 * Gets the index of the command being executed.
 * @returns {number} The index.
 */
Game_Interpreter.prototype.index = function()
{
  // hand back the index of the command being executed.
  return this._index;
};

/**
 * Sets the index of the command being executed.
 * @param {number} newIndex The new index.
 */
Game_Interpreter.prototype.setIndex = function(newIndex)
{
  // assign the index of the command being executed.
  this._index = newIndex;
};

/**
 * Gets the interpreter running the common event this one called, if it is running one.<br/>
 * A Call Common Event never runs the common event's commands itself. It hands them to a brand new child interpreter
 * and waits on it, so every command inside the called common event executes on that child rather than here, and
 * the child is dropped the moment it finishes.
 * @returns {Game_Interpreter|null} The child interpreter, or null while no called common event is running.
 */
Game_Interpreter.prototype.childInterpreter = function()
{
  // hand back the interpreter running whatever common event this one called.
  return this._childInterpreter;
};

/**
 * Whether the given interpreter is this one, or one running a common event this one called- however deeply those
 * calls nest.<br/>
 * This is how a plugin command learns whose run it belongs to. The engine hands every plugin command the interpreter
 * that executed it, and inside a called common event that is a child interpreter knowing nothing of its caller. So
 * the question can only be answered from the top, by walking down the chain of calls.
 * @param {Game_Interpreter} interpreter The interpreter to look for.
 * @returns {boolean}
 */
Game_Interpreter.prototype.ownsInterpreter = function(interpreter)
{
  // this is the very interpreter in question.
  if (this === interpreter) return true;

  // grab whatever common event this interpreter is waiting on, if any.
  const child = this.childInterpreter();

  // nothing is running beneath this one, so the chain ends without finding it.
  if (child === null) return false;

  // keep looking further down the chain of calls.
  return child.ownsInterpreter(interpreter);
};
//endregion Game_Interpreter
