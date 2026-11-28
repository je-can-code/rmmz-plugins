//region Window_AptitudeSourceDetails
import ClassAptitudeManager from '../managers/ClassAptitudeManager.js';

/**
 * Extends {@link #drawTeachableProgress}.<br/>
 * Draws a skill on the ladder of a class bought from as something to buy: DONE, KNOWN or its price. There is no
 * gauge, since nothing fills toward a skill paid for outright.
 *
 * Extended on J-Aptitude's own window rather than the class scene's, so the aptitude scene reads a class bought
 * from the same way the class scene does.
 * @param {AptitudeTeachable} teachable The teachable whose progress is drawn.
 * @param {string} sourceKey The stable key of the source being displayed.
 */
J.CLASS.EXT.APT.Aliased.Window_AptitudeSourceDetails.set(
  'drawTeachableProgress',
  Window_AptitudeSourceDetails.prototype.drawTeachableProgress);
Window_AptitudeSourceDetails.prototype.drawTeachableProgress = function(teachable, sourceKey)
{
  // anything but a class bought from reads the way J-Aptitude draws it.
  if (ClassAptitudeManager.isBoughtClassSource(this.actor(), sourceKey) === false)
  {
    // perform original logic.
    J.CLASS.EXT.APT.Aliased.Window_AptitudeSourceDetails.get('drawTeachableProgress')
      .call(this, teachable, sourceKey);
    return;
  }

  // the actor's standing with the skill, and how that reads.
  const { id: classId } = ApManager.parseKey(sourceKey);
  const status = ClassAptitudeManager.purchaseStatus(this.actor(), classId, teachable);
  const text = ClassAptitudeManager.purchaseStatusText(status, teachable);
  const colorIndex = ClassAptitudeManager.purchaseStatusColorIndex(status);

  // right-aligned where the earned ladder's gauges end, in the color the standing calls for.
  this.changeTextColor(ColorManager.textColor(colorIndex));
  this.drawText(text, 0, this.nextY(), this.purchaseStatusRight(), Window_Base.TextAlignments.Right);
};

/**
 * Extends {@link #drawSkillsExtensionData}.<br/>
 * Also heads the ladder of a class bought from with the AP it has banked, once, at the right of the line titling
 * its skills.
 * @param {string} sourceKey The stable key for the source currently displayed.
 * @param {number} y The title line's y coordinate.
 */
J.CLASS.EXT.APT.Aliased.Window_AptitudeSourceDetails.set(
  'drawSkillsExtensionData',
  Window_AptitudeSourceDetails.prototype.drawSkillsExtensionData);
Window_AptitudeSourceDetails.prototype.drawSkillsExtensionData = function(sourceKey, y)
{
  // perform original logic.
  J.CLASS.EXT.APT.Aliased.Window_AptitudeSourceDetails.get('drawSkillsExtensionData')
    .call(this, sourceKey, y);

  // only a class bought from has a bank to show.
  if (ClassAptitudeManager.isBoughtClassSource(this.actor(), sourceKey) === false) return;

  // right-aligned over the prices beneath it, in the same units.
  const { id: classId } = ApManager.parseKey(sourceKey);
  const text = ClassAptitudeManager.bankedApText(this.actor(), classId);
  this.resetTextColor();
  this.drawText(text, 0, y, this.purchaseStatusRight(), Window_Base.TextAlignments.Right);
};

/**
 * The x a class's bank and its skills' prices end at, right-aligned against it. That is where the earned
 * ladder's gauges end, since a skill paid for outright has no gauge of its own.
 * @returns {number}
 */
Window_AptitudeSourceDetails.prototype.purchaseStatusRight = function()
{
  return this.teachableGaugeX() + this.gaugeWidth();
};
//endregion Window_AptitudeSourceDetails