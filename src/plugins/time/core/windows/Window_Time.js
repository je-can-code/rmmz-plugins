//region Window_Time
/**
 * A window class for displaying the time.
 */
class Window_Time
  extends Window_Base
{
  /**
   * How many rows of content this window draws.
   *
   * Declared so the scene can size the window without building it first, and so an extension
   * adding a row has one number to raise rather than a height to recalculate.
   * @type {number}
   */
  static RowCount = 1;

  /**
   * How wide a row of this window's content is.
   *
   * Declared for the same reason as {@link Window_Time.RowCount}: the scene sizes the window from
   * it before any window exists to measure text with, and an extension whose line runs longer has
   * one number to raise.
   *
   * Sized to the longest line the clock can draw, "Wednesday • 12:00 PM • Afternoon": thirty glyphs
   * of a 24px monospace main font at thirteen pixels apiece, two inline icons at thirty-six, and a
   * half-size meridiem, which comes to just under four hundred and eighty.
   * @type {number}
   */
  static ContentWidth = 480;

  /**
   * What sits between the day, the clock and the part of the day on their shared line.
   *
   * The three are peers rather than a sentence, so a dot sets each apart without any of them
   * reading as a qualifier of the one before it.
   * @type {string}
   */
  static Separator = ' • ';

  /**
   * @constructor
   * @param {Rectangle} rect The shape representing this window.
   */
  constructor(rect)
  {
    // perform original logic.
    super(rect);

    // set the opacity of the window as 100% transparent.
    this.opacity = 0;

    // identify the background for this window.
    this.generateBackground();

    // initialize all members for this window.
    this.initMembers();

    // initialize the window with a refresh.
    this.refresh();
  };

  /**
   * Renders the background of the time window with what will look like a standard "dimmed" window gradient.
   */
  generateBackground()
  {
    const c1 = ColorManager.dimColor1();
    const c2 = ColorManager.dimColor2();
    const x = -4;
    const y = -4;
    const w = this.contentsBack.width + 8;
    const h = this.contentsBack.height + 8;
    this.contentsBack.gradientFillRect(x, y, w, h, c1, c2, true);
    this.contentsBack.strokeRect(x, y, w, h, c1);
  };

  /**
   * Initializes all members of this class.
   */
  initMembers()
  {
    /**
     * The TIME rendered by this window.
     * @type {Time_Snapshot}
     */
    this.time = null;

    /**
     * The boolean managing the alternating colon for this window.
     * @type {boolean}
     */
    this._alternating = false;
  }

  //region properties
  /**
   * Gets the alternating.
   * @returns {boolean} The alternating.
   */
  isAlternating()
  {
    // hand back the alternating.
    return this._alternating;
  }

  /**
   * Sets the alternating.
   * @param {boolean} newAlternating The new alternating.
   */
  setAlternating(newAlternating)
  {
    // assign the alternating.
    this._alternating = newAlternating;
  }
  //endregion properties

  ;

  /**
   * Toggles the alternating colon boolean.
   */
  toggleAlternating()
  {
    this.setAlternating(!this.isAlternating());
  }

  /**
   * Updates the frames and refreshes the window's contents once every half second.
   */
  update()
  {
    // perform original logic.
    super.update();

    // check if the TIME window can be updated.
    if (this.canUpdate())
    {
      // toggle the colons!
      this.toggleAlternating();

      // process window refresh.
      this.refresh();

      // acknowledge the TIME update.
      $gameTime.acknowledgeHudUpdate();
    }
  };

  /**
   * Determine if the window can be updated.
   * @returns {boolean}
   */
  canUpdate()
  {
    // cannot process TIME update if it is inactive or blocked.
    if (!$gameTime.isActive() || $gameTime.isBlocked()) return false;

    // cannot process TIME update if time hasn't ticked.
    if ($gameTime.needsHudUpdate() === false) return false;

    // TIME should be processed.
    return true;
  }

  /**
   * Refreshes the window by clearing it and redrawing everything.
   */
  refresh()
  {
    this.time = $gameTime.currentTime();
    this.redrawContent();
  };

  /**
   * Clears and redraws the contents of the window.
   */
  redrawContent()
  {
    this.contents.clear();
    this.drawContent();
  }

  /**
   * Implements {@link #drawContent}.<br/>
   * Renders the TIME into the window: the day of the week, the clock and the part of the day, all
   * on one line.
   */
  drawContent()
  {
    this.drawDayTimeAndPhase();
  };

  /**
   * How wide a line of this window's content is.
   * @returns {number}
   */
  contentWidth()
  {
    return Window_Time.ContentWidth;
  }

  /**
   * Where a given row of content sits.
   *
   * Rows are numbered rather than positioned, so anything extending this window puts its line
   * *after* the ones already there without having to know how tall they were.
   * @param {number} row Which row, counting from zero.
   * @returns {number}
   */
  contentLineY(row)
  {
    return this.lineHeight() * row;
  }

  /**
   * Draws the day of the week, the clock and the part of the day it falls in, together.
   *
   * One line, because they are the same fact at three zoom levels - "Wednesday", "00:50" and
   * "Moontide" all answer when it is, and a reader who wants one is already looking at the others.
   */
  drawDayTimeAndPhase()
  {
    // every fragment leaves the font the size it found it, so they can be strung together safely.
    const fragments = [ this.dayOfWeekText(), this.timeText(), this.timePhaseText() ];

    // the dots go between the facts, never around them.
    const line = fragments.join(Window_Time.Separator);

    this.drawTextEx(line, 0, this.contentLineY(0), this.contentWidth());
  }

  /**
   * The clock, as text codes.
   *
   * **No seconds.** The alternating colon already says the clock is running, and spelling out a
   * figure that changes faster than anybody reads it costs four characters on the window's
   * longest line - which is the line that decides how wide the whole thing has to be.
   * @returns {string}
   */
  timeText()
  {
    const colon = this.isAlternating()
      ? ":"
      : " ";
    const ampm = this.time.hours > 11
      ? "PM"
      : "AM";

    const minutes = this.time.minutes.padZero(2);
    const hours = this.time.hours.padZero(2);

    // authored rather than fixed, because the other rows take their icons from data and this one
    // silently becomes whatever happens to sit at its index once the icon sheet is moved.
    const icon = J.TIME.Metadata.ClockIcon;

    // `\}` shrinks the font from that point on rather than for the word it precedes, so the
    // meridiem closes with a `\{` to put it back. A fragment that is going to be concatenated
    // has to leave the font the size it found it, or it quietly shrinks whatever follows.
    return `\\I[${icon}]${hours}${colon}${minutes} \\}${ampm}\\{`;
  }

  /**
   * Which part of the day it is, as text codes.
   * @returns {string}
   */
  timePhaseText()
  {
    const {
      timeOfDayName,
      timeOfDayIcon
    } = this.time;

    return `\\I[${timeOfDayIcon}]${timeOfDayName}`;
  }

  /**
   * Which day of the week it is, as the text the clock's line opens with.
   *
   * Kept apart from the drawing, the way the clock's own fragments are, so anything that wants to
   * dress the day up has one method to extend rather than a draw call to rebuild.
   * @returns {string}
   */
  dayOfWeekText()
  {
    return this.time.dayOfWeekName;
  }
}

export default Window_Time;
//endregion Window_Time