//region PlaytestStart
/**
 * Reads the tile a playtest was launched from, which is how the editor's "Playtest from here" starts the
 * party somewhere other than System.json's start.
 *
 * The editor launches the game with the very argument a plain playtest gets, and appends the tile to it as
 * three more options, named after System.json's own fields:
 *
 * <pre>
 *   test&startMapId=476&startX=17&startY=20
 * </pre>
 *
 * RPG Maker reads its launch options out of one string split on `&`- the query string in a browser, or the
 * first argument after the game folder under NW.js- and this reads them the same way, from the same places,
 * in the same order. An option here means just what `test` means to the engine.
 *
 * Nothing here ever writes System.json. A requested tile stands in for System.json's start in memory alone,
 * and only for the run it was launched with.
 */
class PlaytestStart
{
  /**
   * Gets whether this run is a playtest launched from a chosen tile.
   *
   * Only a playtest honors one, and only with all three options present and well-formed; anything less is a
   * normal start from System.json's own position. Whether this is a playtest is read from the launch options
   * themselves, the very signal {@link Game_Temp#isPlaytest} is built from, because two of the three places
   * that ask run at boot- before any {@link Game_Temp} exists to answer them.
   * @returns {boolean}
   */
  static isRequested()
  {
    // a shipped game launched with stray options starts the way it always has.
    if (Utils.isOptionValid('test') === false) return false;

    // the three options, as the raw text the launcher sent.
    const mapId = PlaytestStart.optionValue('startMapId');
    const x = PlaytestStart.optionValue('startX');
    const y = PlaytestStart.optionValue('startY');

    // the map has to be a real one, and maps are numbered from one.
    if (PlaytestStart.isWholeNumberAtLeast(mapId, 1) === false) return false;

    // a tile can sit in the map's leftmost column.
    if (PlaytestStart.isWholeNumberAtLeast(x, 0) === false) return false;

    // or along its top row.
    return PlaytestStart.isWholeNumberAtLeast(y, 0);
  }

  /**
   * Gets the map a playtest asked to start on.
   *
   * Only meaningful once {@link PlaytestStart.isRequested} has said there is one. Without that, an absent
   * option reads as zero, which is System.json's own way of saying no start map is set.
   * @returns {number}
   */
  static startMapId()
  {
    // the option's text, as the number it spells.
    return Number(PlaytestStart.optionValue('startMapId'));
  }

  /**
   * Gets the x tile a playtest asked to start on.
   *
   * Only meaningful once {@link PlaytestStart.isRequested} has said there is one.
   * @returns {number}
   */
  static startX()
  {
    // the option's text, as the number it spells.
    return Number(PlaytestStart.optionValue('startX'));
  }

  /**
   * Gets the y tile a playtest asked to start on.
   *
   * Only meaningful once {@link PlaytestStart.isRequested} has said there is one.
   * @returns {number}
   */
  static startY()
  {
    // the option's text, as the number it spells.
    return Number(PlaytestStart.optionValue('startY'));
  }

  /**
   * Gets the value of one `name=value` launch option, looked up the way RPG Maker looks up its own.
   *
   * The query string first and the first launch argument second, which is exactly the order
   * {@link Utils.isOptionValid} checks them in.
   * @param {string} name The option's name, without its equals sign.
   * @returns {string} The option's value, or an empty string when it was not given.
   */
  static optionValue(name)
  {
    // a browser carries its options in the query string, after the question mark.
    const query = location.search.slice(1);
    const fromQuery = PlaytestStart.valueIn(query, name);
    if (fromQuery !== String.empty) return fromQuery;

    // only NW.js has launch arguments to look through.
    if (Utils.isNwjs() === false) return String.empty;

    // and a plain launch passes nothing after the game folder.
    if (nw.App.argv.length === 0) return String.empty;

    // the first argument after the game folder is the option string.
    return PlaytestStart.valueIn(nw.App.argv[0], name);
  }

  /**
   * Gets the value of one `name=value` option out of an RPG Maker option string.
   * @param {string} optionString Every option, joined by `&`, the way RPG Maker carries them.
   * @param {string} name The option's name, without its equals sign.
   * @returns {string} The option's value, or an empty string when the string does not carry it.
   */
  static valueIn(optionString, name)
  {
    // each option is one `&`-separated piece, and this one opens with its name and an equals sign.
    const prefix = `${name}=`;
    const option = optionString.split('&')
      .find(piece => piece.startsWith(prefix));

    // an option that was never given has no value to speak of.
    if (option === undefined) return String.empty;

    // everything after the equals sign is the value.
    return option.slice(prefix.length);
  }

  /**
   * Gets whether some text spells a whole number no smaller than a given minimum.
   *
   * Only the plain spelling of a number counts: no plus sign, no leading zero, no decimal point, no exponent
   * and no surrounding space. That is exactly the text that survives a trip to a number and back unchanged,
   * so the round trip is the test. A negative number spells itself plainly enough, and is turned away by the
   * minimum instead. Anything the launcher could have meant some other way is malformed, and a malformed
   * option means a normal start.
   * @param {string} text The text to judge.
   * @param {number} minimum The smallest number the text may spell.
   * @returns {boolean}
   */
  static isWholeNumberAtLeast(text, minimum)
  {
    // read the text as the number it spells, if it spells one at all.
    const value = Number(text);

    // only a plain spelling reads back as the very text it came from.
    if (String(value) !== text) return false;

    // which still lets a fraction through, and "NaN" spelled out.
    if (Number.isInteger(value) === false) return false;

    // and the number has to reach the minimum.
    return value >= minimum;
  }
}

export default PlaytestStart;
//endregion PlaytestStart