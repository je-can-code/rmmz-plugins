//region Metadata
import J_MessagePluginMetadata from './_pluginMetadata.js';

/**
 * The core where all of my extensions live: in the `J` object.
 */
globalThis.J ||= {};

/**
 * The plugin umbrella that governs all things related to this plugin.
 */
J.MESSAGE = {};

/**
 * The `metadata` associated with this plugin, such as version.
 */
J.MESSAGE.Metadata = new J_MessagePluginMetadata(__PLUGIN_NAME__, __PLUGIN_VERSION__);

/**
 * A collection of all base aliases.
 */
J.MESSAGE.Aliased = {};
J.MESSAGE.Aliased.Game_Interpreter = new Map();
J.MESSAGE.Aliased.Game_Message = new Map();
J.MESSAGE.Aliased.Window_Base = new Map();
J.MESSAGE.Aliased.Window_ChoiceList = new Map();
J.MESSAGE.Aliased.Window_Message = new Map();

/**
 * The text codes that toggle a rendering effect, mapped to the effect they toggle.
 *
 * Symbols rather than words, and pictographic on purpose: a tilde is a wave, and a percent sign
 * cannot make up its mind whether it is going up or down. That is the whole mnemonic, and it is
 * what an author reading a map file three years from now has instead of documentation.
 *
 * These are permanent grammar the moment any map carries one, on exactly the same terms as the
 * notetags - the game data becomes the thing that has to keep working, not this table.
 * @type {Map<string, string>}
 */
J.MESSAGE.EffectCodes = new Map([
  [ '~', 'wave' ],
  [ '%', 'jitter' ],
  [ '=', 'rainbow' ],
  [ '+', 'pulse' ],
]);

J.MESSAGE.RegExp = {};
J.MESSAGE.RegExp.LeaderChoiceConditional = /<leaderChoiceCondition:[ ]?(\d+)>/i;
J.MESSAGE.RegExp.NotLeaderChoiceConditional = /<notLeaderChoiceCondition:[ ]?(\d+)>/i;
J.MESSAGE.RegExp.SwitchOnChoiceConditional = /<switchOnChoiceCondition:[ ]?(\d+)>/i;
J.MESSAGE.RegExp.SwitchOffChoiceConditional = /<switchOffChoiceCondition:[ ]?(\d+)>/i;

/**
 * The text code welding a message to the one written after it.
 *
 * <pre>
 * Structure:
 *  \more
 *
 * Example:
 *  I have been thinking about this for a while.\more
 *
 * Translation:
 *  reveal this message and the next one together, as a single window.
 * </pre>
 *
 * The trailing word boundary is what keeps this from matching the front of a longer code. Without
 * it a `\moreover` somebody invents later would be silently eaten here, and the half of it left
 * behind would be drawn to the screen for a player to read.
 * @type {RegExp}
 */
J.MESSAGE.RegExp.MoreLink = /\\more\b/i;

/**
 * The text code lining up the line it sits on, read from the piece of a line that follows one of the
 * engine's escape characters.
 *
 * <pre>
 * Structure:
 *  \align[ALIGNMENT]
 *
 * Example:
 *  \align[center]Thanks for playing!
 *
 * Translation:
 *  the line reading "Thanks for playing!" is centered across the window it is drawn in.
 * </pre>
 *
 * Matched against text the engine has already converted, where every backslash an author typed has
 * become an escape character, so this reads what comes after one rather than looking for a backslash.
 * The bracket directly after the name is what keeps a longer code that merely begins with the same
 * five letters from being mistaken for this one, the same way the engine itself would read it.
 * @type {RegExp}
 */
J.MESSAGE.RegExp.AlignmentCode = /^align\[(left|center|right)]/i;

/**
 * The bracketed word of the alignment text code, read from where the engine leaves its cursor once it
 * has recognized the code's name.
 *
 * <pre>
 * Structure:
 *  [ALIGNMENT]
 *
 * Example:
 *  [right]
 *
 * Translation:
 *  the word "right", which the engine's own parameter reader cannot consume because it only reads
 *  numbers.
 * </pre>
 * @type {RegExp}
 */
J.MESSAGE.RegExp.AlignmentParameter = /^\[(left|center|right)]/i;
//endregion introduction