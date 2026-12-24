//region MessageLineAlignment
/**
 * The rules behind the `\align[left|center|right]` text code: which line it lines up, where that line
 * starts, and how much room it lines up within.
 *
 * **The code belongs to the line it is written on, and only that line.** It may sit anywhere on it -
 * the front is tidiest, but a code halfway along still lines up the whole line - and the next line
 * starts over on the left unless it carries a code of its own. A per-line rule is the one an author
 * can read straight off the text: no line's placement depends on something written three lines up.
 *
 * **A line is placed before any of it is drawn.** Text is drawn, and in a message revealed, from left
 * to right as it goes, so where a line starts has to be decided at the moment the line begins. That
 * is why the questions below are asked of the whole line ahead of the cursor, rather than answered
 * when the code itself is reached.
 *
 * Everything here is string reading and arithmetic. Measuring a line is left to the window, because
 * only the window's own text pipeline knows how wide its icons, font changes and database codes come
 * out; this decides what to do with the answer.
 */
class MessageLineAlignment
{
  /**
   * The alignment of a line that names none, and the one an author can also name outright.
   * @type {string}
   */
  static Left = 'left';

  /**
   * The alignment that splits a line's spare room evenly either side of it.
   * @type {string}
   */
  static Center = 'center';

  /**
   * The alignment that puts all of a line's spare room in front of it.
   * @type {string}
   */
  static Right = 'right';

  /**
   * The name the engine hands over when it reaches the alignment code.
   *
   * Upper case because the engine upper-cases every code name it reads, whatever case the author
   * typed it in.
   * @type {string}
   */
  static CodeName = 'ALIGN';

  /**
   * The character every text code begins with, once the engine has converted the text.
   *
   * The engine swaps each backslash an author typed for this before anything is drawn, which is what
   * lets a deliberately escaped backslash survive as a real one.
   * @type {string}
   */
  static EscapeCharacter = '\x1b';

  /**
   * The codes that act on a message window the moment they are processed, rather than on the text.
   *
   * In order: open the gold window, wait a quarter second, wait a whole second, wait for the player,
   * show the rest of the line at once, stop doing that, and close without waiting for the player.
   * None of them takes up any room on the line.
   * @type {string[]}
   */
  static RevealCodes = [ '$', '.', '|', '!', '>', '<', '^' ];

  /**
   * The gap left between a message's text and the right edge of its box.
   *
   * The same four pixels the engine leaves on the left of a message with no face, so a centered line
   * in a plain box is centered in the box rather than four pixels right of it.
   * @type {number}
   */
  static BoxMargin = 4;

  /**
   * The line that begins at a point in some converted text: everything from there up to the next line
   * break, or to the end of the text when no break follows.
   * @param {string} text The converted text.
   * @param {number} index Where the line begins.
   * @returns {string}
   */
  static lineAt(text, index)
  {
    const lineBreak = text.indexOf('\n', index);

    // the last line of a text has nothing after it to stop at.
    if (lineBreak === -1) return text.slice(index);

    return text.slice(index, lineBreak);
  }

  /**
   * Every line of some text, in order.
   * @param {string} text The text.
   * @returns {string[]}
   */
  static linesOf(text)
  {
    return text.split('\n');
  }

  /**
   * The alignment a line of converted text asks for.
   *
   * When a line carries more than one alignment code, the last one written wins, the same way a later
   * color code overrides an earlier one. A line carrying none, or only one with a word that is not an
   * alignment, is on the left - which is where every line was before this code existed.
   * @param {string} line The line, already converted by the engine.
   * @returns {string}
   */
  static alignmentOf(line)
  {
    // every text code in converted text follows an escape character, so each piece after one begins
    // with a code name. The piece before the first escape character is plain text and never does.
    const pieces = line.split(MessageLineAlignment.EscapeCharacter);
    const codes = pieces.slice(1);

    const alignments = codes
      .map(code => MessageLineAlignment.alignmentNamedBy(code))
      .filter(alignment => alignment !== String.empty);

    // the overwhelming majority of lines in any game.
    if (alignments.length === 0) return MessageLineAlignment.Left;

    return alignments.at(-1);
  }

  /**
   * The alignment one text code names, if it is the alignment code at all.
   * @param {string} code The piece of a line following an escape character, code name first.
   * @returns {string} The alignment named, in lower case, or an empty string when it names none.
   */
  static alignmentNamedBy(code)
  {
    const match = J.MESSAGE.RegExp.AlignmentCode.exec(code);

    // some other code, or this one with a word that is not an alignment.
    if (match === null) return String.empty;

    const [ , alignment ] = match;

    // the author may have typed it in any case; every comparison against it is in lower case.
    return alignment.toLowerCase();
  }

  /**
   * The alignment code's bracketed word, as written at a point in some converted text.
   * @param {string} text The converted text.
   * @param {number} index Where the engine's cursor sits, just past the code's name.
   * @returns {string} The bracket and the word inside it, or an empty string when no alignment follows.
   */
  static parameterAt(text, index)
  {
    const match = J.MESSAGE.RegExp.AlignmentParameter.exec(text.slice(index));

    // left in the text for the engine to draw, so a typo shows up the first time anybody reads it.
    if (match === null) return String.empty;

    const [ parameter ] = match;

    return parameter;
  }

  /**
   * Whether the lines of a text state get lined up at all.
   * @param {RPG_TextState} textState The text state in question.
   * @returns {boolean}
   */
  static appliesTo(textState)
  {
    // a measuring pass is asking how wide the text is, and a line moved over would answer wider than
    // the text actually is.
    if (textState.drawing === false) return false;

    // right-to-left text already runs from the far edge, and keeps the engine's own layout.
    return textState.rtl === false;
  }

  /**
   * How far past its usual start a line begins, to sit where its alignment asks.
   * @param {string} alignment The alignment the line asks for.
   * @param {number} areaWidth How wide the space is that the line lines up within.
   * @param {number} lineWidth How wide the line itself is.
   * @returns {number} The distance in pixels, never less than zero.
   */
  static offsetFor(alignment, areaWidth, lineWidth)
  {
    const spare = areaWidth - lineWidth;

    // a line as wide as its window, or wider, has no room to move into. It starts where a line with no
    // alignment would, rather than spilling off the left edge where nobody could read the start of it.
    if (spare <= 0) return 0;

    const share = MessageLineAlignment.shareOf(alignment);

    // whole pixels, so a moved line sits on the same pixel grid as every other line and draws as
    // crisply.
    return Math.floor(spare * share);
  }

  /**
   * How much of a line's spare room goes in front of it, for each alignment.
   * @param {string} alignment The alignment the line asks for.
   * @returns {number} The share, from zero for none of it to one for all of it.
   */
  static shareOf(alignment)
  {
    switch (alignment)
    {
      case MessageLineAlignment.Center:
        return 0.5;
      case MessageLineAlignment.Right:
        return 1;
      default:
        return 0;
    }
  }

  /**
   * How wide the space is that a line lines up within, on an ordinary window.
   * @param {number|undefined} declaredWidth The width the caller drew the text within. Zero or undefined
   *   when it named none: the engine's own measuring and message passes hand over zero, and a call to
   *   `drawTextEx` that leaves the width off hands over nothing at all.
   * @param {number} innerWidth How wide the window's drawable area is.
   * @param {number} startX Where the line starts when nothing moves it.
   * @returns {number}
   */
  static areaWidthFor(declaredWidth, innerWidth, startX)
  {
    // a caller that said how wide to draw has already said how wide the window is, as far as its text
    // is concerned - a column in a menu is narrower than the window around it.
    if (declaredWidth > 0) return declaredWidth;

    // otherwise the line has the rest of the window, from wherever it starts.
    return innerWidth - startX;
  }

  /**
   * How wide the space is that a line lines up within, in a message's usual box.
   *
   * From wherever the text starts, which is already past the face when there is one, to just short of
   * the box's right edge.
   * @param {number} innerWidth How wide the box's drawable area is.
   * @param {number} startX Where the message's lines start when nothing moves them.
   * @returns {number}
   */
  static messageBoxWidthFor(innerWidth, startX)
  {
    return innerWidth - startX - MessageLineAlignment.BoxMargin;
  }

  /**
   * Some converted text with the codes that act on a message window taken out of it.
   * @param {string} text The converted text.
   * @returns {string}
   */
  static withoutRevealCodes(text)
  {
    return MessageLineAlignment.RevealCodes.reduce((remaining, symbol) =>
    {
      const code = `${MessageLineAlignment.EscapeCharacter}${symbol}`;

      return remaining.split(code)
        .join(String.empty);
    }, text);
  }
}

export default MessageLineAlignment;
//endregion MessageLineAlignment