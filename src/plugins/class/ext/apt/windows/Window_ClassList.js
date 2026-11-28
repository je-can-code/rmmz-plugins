//region Window_ClassList
import ClassAptitudeManager from '../managers/ClassAptitudeManager.js';

/**
 * Extends {@link #classRightText}.<br/>
 * Also shows each class's banked AP once classes sell their skills, and how much of each the actor has learned
 * until then.
 * @param {RPG_Class} dataClass The class the row names.
 * @returns {string}
 */
J.CLASS.EXT.APT.Aliased.Window_ClassList.set('classRightText', Window_ClassList.prototype.classRightText);
Window_ClassList.prototype.classRightText = function(dataClass)
{
  // perform original logic.
  const original = J.CLASS.EXT.APT.Aliased.Window_ClassList.get('classRightText')
    .call(this, dataClass);

  // the service decides what this class's row has to say.
  const rightText = ClassAptitudeManager.listRightText(this.actor(), dataClass.id);

  // a class with nothing to say leaves the row as it was.
  if (rightText === String.empty) return original;

  return rightText;
};

/**
 * Extends {@link #classRightColorIndex}.<br/>
 * Also marks a class the actor has learned everything from.
 * @param {RPG_Class} dataClass The class the row names.
 * @returns {number}
 */
J.CLASS.EXT.APT.Aliased.Window_ClassList.set('classRightColorIndex', Window_ClassList.prototype.classRightColorIndex);
Window_ClassList.prototype.classRightColorIndex = function(dataClass)
{
  // perform original logic.
  const original = J.CLASS.EXT.APT.Aliased.Window_ClassList.get('classRightColorIndex')
    .call(this, dataClass);

  // anything short of mastery keeps whatever was chosen before.
  if (ClassAptitudeManager.isMastered(this.actor(), dataClass.id) === false) return original;

  return ClassAptitudeManager.MASTERED_COLOR_INDEX;
};

/**
 * Extends {@link #drawCommandRightText}.<br/>
 * Draws a class's banked AP the way the SDP draws its points, once classes sell their skills: padded to a fixed
 * width, its padding's zeros dimmed so the amount itself stands out.
 * @param {number} index The index of the command whose right text is drawn.
 * @param {string} rightText The right text to draw.
 * @param {number} x The x the right text starts at.
 * @param {number} y The y the right text is drawn at.
 * @param {number} width The width measured for the right text.
 */
J.CLASS.EXT.APT.Aliased.Window_ClassList.set('drawCommandRightText', Window_ClassList.prototype.drawCommandRightText);
Window_ClassList.prototype.drawCommandRightText = function(index, rightText, x, y, width)
{
  // the class the row names.
  const { ext: dataClass } = this.commandEntryAt(index);

  // a bank is an amount, while progress, and a class already mastered, read as words.
  if (ClassAptitudeManager.isBankedApShown(this.actor(), dataClass.id) === false)
  {
    // perform original logic.
    J.CLASS.EXT.APT.Aliased.Window_ClassList.get('drawCommandRightText')
      .call(this, index, rightText, x, y, width);
    return;
  }

  // a bank reads like the SDP's points: dim padding, and the amount in the normal color.
  this.drawStyledPaddedValue(x, y, rightText, width, 8, 0);
};
//endregion Window_ClassList