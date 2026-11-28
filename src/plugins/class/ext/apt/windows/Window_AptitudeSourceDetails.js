//region Window_AptitudeSourceDetails
import ClassAptitudeManager from '../managers/ClassAptitudeManager.js';

/**
 * Extends {@link #drawTeachable}.<br/>
 * Also fades the whole row of a skill a class sells but has yet to bank enough to pay for, the way a shop shows
 * what can't be bought yet.
 *
 * Extended on J-Aptitude's own window rather than the class scene's, so the aptitude scene reads a class bought
 * from the same way the class scene does.
 * @param {AptitudeTeachable} teachable The teachable to render.
 */
J.CLASS.EXT.APT.Aliased.Window_AptitudeSourceDetails.set(
  'drawTeachable',
  Window_AptitudeSourceDetails.prototype.drawTeachable);
Window_AptitudeSourceDetails.prototype.drawTeachable = function(teachable)
{
  // the service decides whether this row fades.
  const sourceKey = ApManager.deriveKey(this.source());
  const isFaded = ClassAptitudeManager.isFadedTeachable(this.actor(), sourceKey, teachable);

  // the whole row is drawn at the opacity that decides, icon, name and price alike.
  this.changePaintOpacity(isFaded === false);

  // perform original logic.
  J.CLASS.EXT.APT.Aliased.Window_AptitudeSourceDetails.get('drawTeachable')
    .call(this, teachable);

  // and whatever is drawn next starts opaque again.
  this.changePaintOpacity(true);
};

/**
 * Extends {@link #drawTeachableProgress}.<br/>
 * Draws a skill on the ladder of a class bought from as something to buy: DONE, KNOWN or its price under the
 * Cost column. There is no gauge, since nothing fills toward a skill paid for outright.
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
  const right = this.purchaseStatusRight();

  // a price reads like every other amount of AP, its padding's zeros dimmed.
  if (ClassAptitudeManager.isPriceStatus(status) === true)
  {
    this.drawStyledPaddedValue(0, this.nextY(), text, right, 8, colorIndex);
    return;
  }

  // anything else is a word, right-aligned under the same column, in the color the standing calls for.
  this.changeTextColor(ColorManager.textColor(colorIndex));
  this.drawText(text, 0, this.nextY(), right, Window_Base.TextAlignments.Right);
};

/**
 * Extends {@link #drawSkillsTitle}.<br/>
 * Titles the ladder of a class bought from as a shop: what is for sale on the left, what it costs on the right
 * beside AP's own icon, and a rule beneath them across the ladder's whole width.
 *
 * The rule is drawn three pixels tall, as the parameters beside the class scene's ladder rule off their own
 * title, which is what leaves room for its line inside the frame drawn around it.
 * @param {string} sourceKey The stable key of the source being displayed.
 * @param {number} y The title line's y coordinate.
 */
J.CLASS.EXT.APT.Aliased.Window_AptitudeSourceDetails.set(
  'drawSkillsTitle',
  Window_AptitudeSourceDetails.prototype.drawSkillsTitle);
Window_AptitudeSourceDetails.prototype.drawSkillsTitle = function(sourceKey, y)
{
  // anything but a class bought from is titled the way J-Aptitude titles it.
  if (ClassAptitudeManager.isBoughtClassSource(this.actor(), sourceKey) === false)
  {
    // perform original logic.
    J.CLASS.EXT.APT.Aliased.Window_AptitudeSourceDetails.get('drawSkillsTitle')
      .call(this, sourceKey, y);
    return;
  }

  // the two columns, in the color every section's title is drawn in.
  const left = this.contentLeft();
  const right = this.purchaseStatusRight();
  this.changeTextColor(ColorManager.systemColor());
  this.drawText('Skill', left, y, right - left, Window_Base.TextAlignments.Left);
  this.drawText('Cost', 0, y, right, Window_Base.TextAlignments.Right);

  // the cost wears the icon AP is known by everywhere else, just before the word, sat the way icons sit in text.
  const iconX = right - this.textWidth('Cost') - ImageManager.iconWidth - 4;
  this.drawIcon(IconManager.apPoints(), iconX, y + 2);

  // ruled off from the rows beneath, the line taking the same color.
  const ruleY = y + this.lineHeight() - 3;
  this.drawHorizontalLine(left, ruleY, right - left, 3);
};

/**
 * The x a class's prices end at, right-aligned against it. That is where the earned ladder's gauges end, since a
 * skill paid for outright has no gauge of its own.
 * @returns {number}
 */
Window_AptitudeSourceDetails.prototype.purchaseStatusRight = function()
{
  return this.teachableGaugeX() + this.gaugeWidth();
};
//endregion Window_AptitudeSourceDetails