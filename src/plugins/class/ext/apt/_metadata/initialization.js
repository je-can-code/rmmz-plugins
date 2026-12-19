//region initialization
import J_ClassAptPluginMetadata from './_pluginMetadata.js';

/**
 * The core where all of my extensions live: in the `J` object.
 */
globalThis.J ||= {};

//region version checks
(() =>
{
  // check to ensure we have the minimum required version of the J-Base plugin.
  const requiredBaseVersion = '4.5.0';
  const hasBaseRequirement = J.BASE.Helpers.satisfies(J.BASE.Metadata.Version, requiredBaseVersion);
  if (hasBaseRequirement === false)
  {
    throw new Error(`Either missing J-Base or has a lower version than the required: ${requiredBaseVersion}`);
  }

  // check to ensure we have the minimum required version of the J-Classes plugin.
  const requiredClassesVersion = '1.0.0';
  const hasClassesRequirement = J.BASE.Helpers.satisfies(J.CLASS.Metadata.version.version(), requiredClassesVersion);
  if (hasClassesRequirement === false)
  {
    throw new Error(`Either missing J-Classes or has a lower version than the required: ${requiredClassesVersion}`);
  }

  // check to ensure we have the minimum required version of the J-Aptitude plugin.
  const requiredAptitudeVersion = '2.2.0';
  const hasAptitudeRequirement = J.BASE.Helpers.satisfies(J.APT.Metadata.version.version(), requiredAptitudeVersion);
  if (hasAptitudeRequirement === false)
  {
    throw new Error(`Either missing J-Aptitude or has a lower version than the required: ${requiredAptitudeVersion}`);
  }
})();
//endregion version checks

/**
 * The plugin umbrella that governs all things related to this extension.
 */
J.CLASS.EXT.APT = {};

/**
 * The metadata associated with this plugin.
 */
J.CLASS.EXT.APT.Metadata = new J_ClassAptPluginMetadata(__PLUGIN_NAME__, __PLUGIN_VERSION__);

/**
 * A collection of all aliased methods for this plugin.
 */
J.CLASS.EXT.APT.Aliased = {};
J.CLASS.EXT.APT.Aliased.ApManager = new Map();
J.CLASS.EXT.APT.Aliased.Game_Actor = new Map();
J.CLASS.EXT.APT.Aliased.Game_Event = new Map();
J.CLASS.EXT.APT.Aliased.Scene_Classes = new Map();
J.CLASS.EXT.APT.Aliased.Window_AptitudeSourceDetails = new Map();
J.CLASS.EXT.APT.Aliased.Window_ClassList = new Map();

/**
 * All regular expressions used by this plugin.
 */
J.CLASS.EXT.APT.RegExp = {};

/**
 * Holds an event page back until an actor has mastered a class: learned every skill it teaches, from that class or
 * any other. Written in a comment on the page, one condition per tag; a page carrying several waits on all of them.
 *
 * <pre>
 * Structure:
 *  <pageClassMasteredCondition:[ACTOR_ID, CLASS_ID]>
 *
 * Example:
 *  <pageClassMasteredCondition:[1, 2]>
 *
 * Translation:
 *  This page is only active once actor 1 has mastered class 2.
 * </pre>
 * @type {RegExp}
 */
J.CLASS.EXT.APT.RegExp.PageClassMastered = /<pageClassMasteredCondition: ?\[(\d+), ?(\d+)]>/i;

/**
 * The classes an actor has to master before a class unlocks for them on its own. Written on the class waiting to
 * unlock; a class carrying several tags waits on every class any of them names.
 *
 * <pre>
 * Structure:
 *  <needsClasses:[CLASS_IDS]>
 *
 * Example:
 *  <needsClasses:[2, 5]>
 *
 * Translation:
 *  This class unlocks for an actor the moment they have mastered both class 2 and class 5.
 * </pre>
 * @type {RegExp}
 */
J.CLASS.EXT.APT.RegExp.NeedsClasses = /<needsClasses: ?(\[[\d, ]+])>/i;
//endregion initialization