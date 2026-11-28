//region Window_ClassSkillPurchase
/**
 * The window asking whether to buy a skill from a class. It lays out what the skill is, what the class has
 * banked, what the skill costs and what the bank is left with, above the choice to learn it or not.
 *
 * Laid out like the SDP's own confirmation, so buying from a class reads the way spending SDP points does. The
 * skill's name is drawn above the commands rather than as one of them. A command's label is drawn through text
 * codes inside a single row, where a long name would wrap and stack over itself.
 */
class Window_ClassSkillPurchase
  extends Window_Command
{
  /**
   * The symbol the command confirming a purchase carries, which the scene answers by buying the skill.
   * @type {string}
   */
  static LEARN_SYMBOL = 'learn';

  /**
   * The icon the command confirming a purchase wears: the same one the SDP's confirmation upgrades a panel with.
   * @type {number}
   */
  static LEARN_ICON_INDEX = 91;

  /**
   * The icon the command declining a purchase wears: the same one the SDP's confirmation cancels with.
   * @type {number}
   */
  static CANCEL_ICON_INDEX = 90;

  /**
   * The digits every amount in the summary is padded to, so the three line up as one sum.
   * @type {number}
   */
  static AMOUNT_DIGITS = 5;

  /**
   * The color the price is drawn in, as the SDP's confirmation draws a cost: the amount being taken away.
   * @type {number}
   */
  static PRICE_COLOR_INDEX = 18;

  /**
   * The color the rule under the arithmetic is drawn in: the same gray the amounts' leading zeros are dimmed to.
   * @type {number}
   */
  static RULE_COLOR_INDEX = 8;

  /**
   * Constructor.
   * @param {Rectangle} rect The rectangle to draw the window in.
   */
  constructor(rect)
  {
    // perform original logic, which seeds this window's members via initMembers and then builds the command list.
    super(rect);

    // a confirmation sits over a dimmed screen, so it is drawn solid rather than see-through. this stays here
    // rather than in initMembers, because contents and contentsBack do not exist until the parent has initialized.
    this.opacity = 255;
    this.contentsBack.opacity = 255;
    this.contents.opacity = 255;
  }

  /**
   * Initializes all members of this window.
   */
  initMembers()
  {
    /**
     * What the purchase being confirmed comes to, or null before any purchase has been asked about.
     * @type {{className: string, skill: RPG_Skill, balance: number, price: number, remaining: number}|null}
     */
    this._summary = null;
  }

  /**
   * Gets what the purchase being confirmed comes to.
   * @returns {{className: string, skill: RPG_Skill, balance: number, price: number, remaining: number}|null} The
   * purchase, or null before any purchase has been asked about.
   */
  summary()
  {
    return this._summary;
  }

  /**
   * Sets what the purchase being confirmed comes to, and redraws the window to lay it out.
   * @param {{className: string, skill: RPG_Skill, balance: number, price: number, remaining: number}} summary The
   * purchase to confirm.
   */
  setSummary(summary)
  {
    this._summary = summary;

    // lay out the new purchase.
    this.refresh();
  }

  /**
   * Overrides {@link Window_Base#updateBackOpacity}.<br/>
   * Keeps the background solid, the same as the window drawn over it.
   */
  updateBackOpacity()
  {
    this.backOpacity = 255;
  }

  /**
   * Overrides {@link Window_Selectable#maxCols}.<br/>
   * Lays the two commands side by side: learn on the left, cancel on the right.
   * @returns {number}
   */
  maxCols()
  {
    return 2;
  }

  /**
   * Overrides {@link Window_Selectable#colSpacing}.<br/>
   * Keeps the two choices apart without wasting the row on air.
   * @returns {number}
   */
  colSpacing()
  {
    return 12;
  }

  /**
   * The space the summary takes above the commands: four lines, with the window's padding above them and a
   * little air beneath. It has to stay in step with {@link #drawSummary}.
   * @returns {number}
   */
  summaryHeight()
  {
    return this.itemPadding() + (this.lineHeight() * 4) + 8;
  }

  /**
   * Overrides {@link Window_Selectable#itemRect}.<br/>
   * Places the commands beneath the summary, so the cursor finds them where they are drawn.
   * @param {number} index The index of the command.
   * @returns {Rectangle}
   */
  itemRect(index)
  {
    // the place the command would take at the top of the window.
    const rect = super.itemRect(index);

    // pushed down past the summary.
    rect.y += this.summaryHeight();

    return rect;
  }

  /**
   * Overrides {@link Window_Selectable#paint}.<br/>
   * Draws the summary first, then the commands beneath it.
   */
  paint()
  {
    // wipe whatever was drawn before.
    this.clearContent();

    // lay out the purchase, then the choice to make about it.
    this.drawSummary();
    this.drawAllItems();
  }

  /**
   * Draws what the purchase comes to: the skill, the class's bank, the price and what the bank is left with,
   * with a line drawn under the arithmetic the way a receipt does.
   */
  drawSummary()
  {
    // nothing has been asked about yet.
    const summary = this.summary();
    if (summary === null) return;

    // destructure the summary for readability.
    const {
      className,
      skill,
      balance,
      price,
      remaining
    } = summary;

    // every line shares the same inset and width.
    const x = this.itemPadding();
    const width = this.innerWidth - (x * 2);
    let y = this.itemPadding();

    // what the points are called, and the colors the labels are drawn in.
    const apName = TextManager.apPoints();
    const labelColor = ColorManager.normalColor();
    const priceColor = ColorManager.textColor(Window_ClassSkillPurchase.PRICE_COLOR_INDEX);

    // start from the menus' own type.
    this.resetFontSettings();

    // first, the skill being bought, named the way the ladder names it.
    const skillName = this.boldenText(skill.name);
    this.drawTextEx(`Learn \\I[${skill.iconIndex}]${skillName}?`, x, y, width);
    y += this.lineHeight();

    // then what the class has banked.
    this.drawSummaryAmount(`${className} ${apName}`, balance, labelColor, x, y, width);
    y += this.lineHeight();

    // and what the skill costs out of it.
    this.drawSummaryAmount('Cost', price, priceColor, x, y, width);
    y += this.lineHeight();

    // a line drawn under the arithmetic.
    this.drawReceiptRule(x, y - 4, width);

    // and what the bank is left with once the skill is paid for.
    this.drawSummaryAmount(`Remaining ${apName}`, remaining, labelColor, x, y, width);

    // leave the font as the commands expect to find it.
    this.resetFontSettings();
  }

  /**
   * Draws the rule under the summary's arithmetic: a thin gray line, the way a receipt rules off its total.
   *
   * Filled directly rather than through the engine's own rectangle, which paints its outline color first. At
   * two pixels tall that outline is all it draws, and the outline is dark enough to vanish on a dark window.
   * @param {number} x The rule's left edge.
   * @param {number} y The rule's y coordinate.
   * @param {number} width The rule's width.
   */
  drawReceiptRule(x, y, width)
  {
    const ruleColor = ColorManager.textColor(Window_ClassSkillPurchase.RULE_COLOR_INDEX);
    this.contents.fillRect(x, y, width, 2, ruleColor);
  }

  /**
   * Draws one line of the summary: its label on the left, and its amount right-aligned and padded, so the three
   * amounts line up as one sum.
   * @param {string} label The line's label.
   * @param {number} amount The line's amount.
   * @param {string} labelColor The color the label is drawn in.
   * @param {number} x The line's left edge.
   * @param {number} y The line's y coordinate.
   * @param {number} width The line's width.
   */
  drawSummaryAmount(label, amount, labelColor, x, y, width)
  {
    // the label, on the left.
    this.changeTextColor(labelColor);
    this.drawText(label, x, y, width, Window_Base.TextAlignments.Left);

    // the amount, right-aligned with its leading zeros dimmed.
    this.drawStyledZeroPaddedNumber(x, y, amount, width, Window_ClassSkillPurchase.AMOUNT_DIGITS);
  }

  /**
   * Implements {@link Window_Command#makeCommandList}.<br/>
   * Offers to learn the skill, or to leave it.
   */
  makeCommandList()
  {
    // learning lives on the left.
    const learn = new WindowCommandBuilder('Learn')
      .setSymbol(Window_ClassSkillPurchase.LEARN_SYMBOL)
      .setIconIndex(Window_ClassSkillPurchase.LEARN_ICON_INDEX)
      .build();
    this.addBuiltCommand(learn);

    // declining lives on the right, answered the same way backing out is.
    const cancel = new WindowCommandBuilder('Cancel')
      .setSymbol('cancel')
      .setIconIndex(Window_ClassSkillPurchase.CANCEL_ICON_INDEX)
      .build();
    this.addBuiltCommand(cancel);
  }

  /**
   * Overrides {@link Window_Selectable#playOkSound}.<br/>
   * Keeps confirming a purchase quiet, since the scene rings it up with the shop's own sound instead.
   */
  playOkSound()
  {
    // a purchase is rung up by the scene.
    if (this.currentSymbol() === Window_ClassSkillPurchase.LEARN_SYMBOL) return;

    // perform original logic.
    super.playOkSound();
  }
}

export default Window_ClassSkillPurchase;
//endregion Window_ClassSkillPurchase