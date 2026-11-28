//region Window_ClassLearnings
import ClassAptitudeManager from '../managers/ClassAptitudeManager.js';

// the ladder's right column, which the title lines MASTERED up with, comes from this extension of J-Aptitude's own
// window- so wherever this window is, so is that.
import './Window_AptitudeSourceDetails.js';

/**
 * The window beside the class's parameters: what the highlighted class keeps known while it is worn, then
 * every skill it teaches, and how far along the actor is with each.
 *
 * This is J-Aptitude's own source-details window pointed at a class, so the ladder, the DONE and KNOWN marks,
 * the progress gauges and the typed-AP badge all read exactly as they do in the aptitude scene. Progress is
 * kept per source whether or not that source is worn, which is what lets a class the actor has set aside
 * still show how far along they got.
 *
 * Once classes sell their skills, the ladder is a shop. Every skill the class teaches carries its price, even one
 * it already keeps known while worn, since buying is what keeps a skill once the class is set aside. The scene can
 * move the player across into it to pick a skill to buy, and what the class has banked to spend shows beside its
 * name in the class list.
 */
class Window_ClassLearnings
  extends Window_AptitudeSourceDetails
{
  /**
   * Constructor.
   * @param {Rectangle} rect The rectangle to draw the window in.
   */
  constructor(rect)
  {
    super(rect);
  }

  /**
   * Points this window at an actor and one of their classes, and redraws it.
   * @param {Game_Actor} actor The actor whose progress is shown.
   * @param {number} classId The id of the class whose learnings are shown.
   */
  showClass(actor, classId)
  {
    // the progress drawn belongs to whoever is being viewed.
    this.setActor(actor);

    // a class is an aptitude source like any other.
    const dataClass = $dataClasses[classId];

    // the window only redraws itself when its source changes, so the same class for a new actor needs a nudge.
    if (this.source() === dataClass)
    {
      this.refresh();
      return;
    }

    // a different class redraws on its own.
    this.setSource(dataClass);
  }

  /**
   * Extends {@link Window_AptitudeSourceDetails#itemRect}.<br/>
   * Trims the cursor to the ladder's own columns, so it spans what the rule above the rows spans, with a little air
   * either side.
   * @param {number} index The index of the row.
   * @returns {Rectangle}
   */
  itemRect(index)
  {
    // the row's place on the page, beneath everything drawn above the ladder.
    const rect = super.itemRect(index);

    // and as wide as the columns, from the first icon to the end of the right column.
    const air = Math.floor(this.itemPadding() / 2);
    rect.x = this.contentLeft() - air;
    rect.width = this.purchaseStatusRight() + air - rect.x;

    return rect;
  }

  /**
   * Overrides {@link Window_Selectable#isCurrentItemEnabled}.<br/>
   * Lets a skill be confirmed only when the class can sell it right now, so anything else buzzes.
   * @returns {boolean}
   */
  isCurrentItemEnabled()
  {
    // the class being shown, and the skill the cursor is on.
    const { id: classId } = this.source();
    const teachable = this.currentTeachable();

    return ClassAptitudeManager.canBuyTeachable(this.actor(), classId, teachable);
  }

  /**
   * Overrides {@link Window_AptitudeSourceDetails#drawHeader}.<br/>
   * Draws the class's title, then what it keeps known for as long as it is worn, above the skills it teaches.
   *
   * The source's own header is left out, since its description of a class assumes it is the one being worn,
   * which here it often is not.
   */
  drawHeader()
  {
    // the class being shown, and whether it is mastered.
    this.drawClassTitle();

    // then what it keeps known while it is worn.
    this.drawAlwaysKnown();
  }

  /**
   * Draws the class's title: its icon and name, and MASTERED at the right edge once everything it teaches is
   * learned.
   */
  drawClassTitle()
  {
    const dataClass = this.source();
    const left = this.contentLeft();
    const y = this.nextY();

    // the class's icon and name, as the list names it.
    const iconIndex = ClassManager.classIconIndex(dataClass);
    this.drawTextEx(`\\I[${iconIndex}]${dataClass.name}`, left, y, this.contentsWidth());

    // whether it is mastered, right-aligned where the ladder's own right column ends.
    const masteryText = ClassAptitudeManager.masteryText(this.actor(), dataClass.id);
    this.changeTextColor(ColorManager.textColor(ClassAptitudeManager.MASTERED_COLOR_INDEX));
    this.drawText(masteryText, 0, y, this.purchaseStatusRight(), Window_Base.TextAlignments.Right);

    // a little air between the title and whatever follows it.
    const quarterLine = Math.floor(this.lineHeight() / 4);
    this.setNextY(y + this.lineHeight() + quarterLine);
  }

  /**
   * Draws what the class keeps known for as long as it is worn, under a title of its own. A class keeping nothing
   * known draws nothing, leaving the ladder right beneath the class's title.
   */
  drawAlwaysKnown()
  {
    const skillIds = ClassAptitudeManager.alwaysKnownSkillIds(this.source().id);

    // a class keeping nothing known leaves the ladder beneath the class's title.
    if (skillIds.length === 0) return;

    // titled in the color every section's title is drawn in.
    const left = this.contentLeft();
    const titleY = this.nextY();
    this.drawTextEx('\\C[16]Always known\\C[0]', left, titleY, this.contentsWidth());

    // one row per skill: its icon and name.
    skillIds.forEach((skillId, index) =>
    {
      const skill = this.actor()
        .skill(skillId);
      const rowY = titleY + ((index + 1) * this.lineHeight());
      this.drawTextEx(`\\I[${skill.iconIndex}]${skill.name}`, left, rowY, this.contentsWidth());
    });

    // the ladder follows, after half a line of air.
    const afterRows = titleY + ((skillIds.length + 1) * this.lineHeight());
    this.setNextY(afterRows + Math.floor(this.lineHeight() / 2));
  }

  /**
   * Overrides {@link Window_AptitudeSourceDetails#contentLeft}.<br/>
   * Starts every row the class scene's shared inset in from the left edge, as the parameters beside it do.
   * @returns {number}
   */
  contentLeft()
  {
    return ClassSceneLayout.contentInset(this);
  }

  /**
   * Overrides {@link Window_AptitudeSourceDetails#teachableGaugeX}.<br/>
   * Anchors each gauge against the right side, the class scene's shared inset in from the edge.
   *
   * J-Aptitude spaces the ladder for the full width of its own scene. Beside the class's parameters this
   * window has about half that, so the gauge moves to the side and leaves a skill's name the rest of the row.
   * @returns {number}
   */
  teachableGaugeX()
  {
    const right = this.contentsWidth() - ClassSceneLayout.contentInset(this);

    return right - this.gaugeWidth();
  }

  /**
   * Overrides {@link Window_AptitudeSourceDetails#gaugeWidth}.<br/>
   * Shortens the gauges, so the longest skill names still clear their numbers inside the inset.
   * @returns {number}
   */
  gaugeWidth()
  {
    return 120;
  }

  /**
   * Overrides {@link Window_AptitudeSourceDetails#teachableStatusRight}.<br/>
   * Ends each teachable's status just short of its gauge.
   * @returns {number}
   */
  teachableStatusRight()
  {
    // a little air between the numbers and the gauge they describe.
    return this.teachableGaugeX() - this.itemPadding();
  }

  /**
   * Overrides {@link Window_Base#lineHeight}.<br/>
   * Spaces rows the way the parameters beside it are spaced, which is also what lets the longest ladders
   * fit in the window at all.
   * @returns {number}
   */
  lineHeight()
  {
    return ClassSceneLayout.ROW_HEIGHT;
  }

  /**
   * Overrides {@link Window_Base#resetFontSize}.<br/>
   * Draws everything in this window a step smaller than the menus' own type, to suit its shorter rows.
   *
   * Nearly everything here is drawn with text codes, and drawing text codes resets the font first, so the
   * smaller size belongs in the reset itself rather than being applied row by row.
   */
  resetFontSize()
  {
    this.contents.fontSize = $gameSystem.mainFontSize() - ClassSceneLayout.ROW_FONT_REDUCTION;
  }
}

export default Window_ClassLearnings;
//endregion Window_ClassLearnings