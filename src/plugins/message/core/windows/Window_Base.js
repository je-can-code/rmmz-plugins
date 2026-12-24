//region Window_Base
import MessageLineAlignment from '../services/MessageLineAlignment.js';

//region more database text codes
/**
 * Extends {@link #convertEscapeCharacters}.<br/>
 * Adds handling for new text codes for various database objects.
 */
J.MESSAGE.Aliased.Window_Base.set('convertEscapeCharacters', Window_Base.prototype.convertEscapeCharacters);
Window_Base.prototype.convertEscapeCharacters = function(text)
{
  // capture the text in a local variable for good practices!
  let textToModify = text;

  // handle quest key replacements.
  textToModify = this.translateQuestTextCode(textToModify);

  // handle weapon string replacements.
  textToModify = this.translateWeaponTextCode(textToModify);

  // handle armor string replacements.
  textToModify = this.translateArmorTextCode(textToModify);

  // handle item string replacements.
  textToModify = this.translateItemTextCode(textToModify);

  // handle state string replacements.
  textToModify = this.translateStateTextCode(textToModify);

  // handle skill string replacements.
  textToModify = this.translateSkillTextCode(textToModify);

  // handle enemy string replacements.
  textToModify = this.translateEnemyTextCode(textToModify);

  // handle element string replacements.
  textToModify = this.translateElementTextCode(textToModify);

  // handle equip type string replacements.
  textToModify = this.translateEquipTypeTextCode(textToModify);

  // handle weapon string replacements.
  textToModify = this.translateWeaponTypeTextCode(textToModify);

  // handle armor string replacements.
  textToModify = this.translateArmorTypeTextCode(textToModify);

  // handle skill type string replacements.
  textToModify = this.translateSkillTypeTextCode(textToModify);

  // handle sdp key replacements.
  textToModify = this.translateSdpTextCode(textToModify);

  // handle parameter registry key replacements.
  textToModify = this.translateParamTextCode(textToModify);

  // let the rest of the conversion occur with the newly modified text.
  // perform original logic.
  return J.MESSAGE.Aliased.Window_Base.get('convertEscapeCharacters')
    .call(this, textToModify);
};

/**
 * Translates the text code into the name and icon of the weapon.
 * @param {string} text The text that has a text code in it.
 * @returns {string}
 */
Window_Base.prototype.translateWeaponTextCode = function(text)
{
  return text.replace(/\\weapon\[(\d+)]/gi, (_, p1) =>
  {
    const weaponColor = 4;
    const weapon = $dataWeapons[parseInt(p1)];
    return `\\I[${weapon.iconIndex}]\\C[${weaponColor}]${weapon.name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name and icon of the armor.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateArmorTextCode = function(text)
{
  return text.replace(/\\armor\[(\d+)]/gi, (_, p1) =>
  {
    const armorColor = 5;
    const armor = $dataArmors[parseInt(p1)];
    return `\\I[${armor.iconIndex}]\\C[${armorColor}]${armor.name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name and icon of the item.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateItemTextCode = function(text)
{
  return text.replace(/\\item\[(\d+)]/gi, (_, p1) =>
  {
    const itemColor = 3;
    const item = $dataItems[parseInt(p1)];
    return `\\I[${item.iconIndex}]\\C[${itemColor}]${item.name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name and icon of the state.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateStateTextCode = function(text)
{
  return text.replace(/\\state\[(\d+)]/gi, (_, p1) =>
  {
    const stateColor = 6;
    const stateId = parseInt(p1);
    let name = '(Basic Attack)';
    let iconIndex = 0;
    if (stateId > 0)
    {
      const state = $dataStates[parseInt(p1)];
      // eslint-disable-next-line prefer-destructuring
      name = state.name;
      // eslint-disable-next-line prefer-destructuring
      iconIndex = state.iconIndex;
    }

    return `\\I[${iconIndex}]\\C[${stateColor}]${name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name and icon of the skill.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateSkillTextCode = function(text)
{
  return text.replace(/\\skill\[(\d+)]/gi, (_, p1) =>
  {
    const skillColor = 1;
    const skill = $dataSkills[parseInt(p1)];
    return `\\I[${skill.iconIndex}]\\C[${skillColor}]${skill.name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name of the enemy.
 * NOTE: No icon is assigned for enemies.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateEnemyTextCode = function(text)
{
  return text.replace(/\\enemy\[(\d+)]/gi, (_, p1) =>
  {
    const enemyColor = 2;
    const enemy = $dataEnemies[parseInt(p1)];
    return `\\C[${enemyColor}]${enemy.name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name and icon of the element.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateElementTextCode = function(text)
{
  return text.replace(/\\element\[(\d+)]/gi, (_, p1) =>
  {
    // parse the element id; default to -1.
    const elementId = parseInt(p1) ?? -1;

    // TODO: make a static "menu item" class out of this?
    // get the replacement data.
    const iconIndex = IconManager.element(elementId);
    const colorId = ColorManager.elementColorIndex(elementId);
    const name = TextManager.element(elementId);

    // return the constructed replacement string.
    return `\\I[${iconIndex}]\\C[${colorId}]${name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name and icon of the skill type.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateSkillTypeTextCode = function(text)
{
  return text.replace(/\\skillType\[(\d+)]/gi, (_, p1) =>
  {
    // parse the skill type id.
    const skillTypeId = parseInt(p1) ?? -1;

    // TODO: make a static "menu item" class out of this?
    // get the replacement data.
    const iconIndex = IconManager.skillType(skillTypeId);
    const colorId = ColorManager.skillTypeColorIndex(skillTypeId);
    const name = TextManager.skillType(skillTypeId);

    // return the constructed replacement string.
    return `\\I[${iconIndex}]\\C[${colorId}]${name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name and icon of the weapon type.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateWeaponTypeTextCode = function(text)
{
  return text.replace(/\\weaponType\[(\d+)]/gi, (_, p1) =>
  {
    // parse the weapon type id.
    const weaponTypeId = parseInt(p1) ?? -1;

    // TODO: make a static "menu item" class out of this?
    // get the replacement data.
    const iconIndex = IconManager.weaponType(weaponTypeId);
    const colorId = ColorManager.weaponTypeColorIndex(weaponTypeId);
    const name = TextManager.weaponType(weaponTypeId);

    // return the constructed replacement string.
    return `\\I[${iconIndex}]\\C[${colorId}]${name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name and icon of the armor type.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateArmorTypeTextCode = function(text)
{
  return text.replace(/\\armorType\[(\d+)]/gi, (_, p1) =>
  {
    // parse the armor type id.
    const armorTypeId = parseInt(p1) ?? -1;

    // TODO: make a static "menu item" class out of this?
    // get the replacement data.
    const iconIndex = IconManager.armorType(armorTypeId);
    const colorId = ColorManager.armorTypeColorIndex(armorTypeId);
    const name = TextManager.armorType(armorTypeId);

    // return the constructed replacement string.
    return `\\I[${iconIndex}]\\C[${colorId}]${name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name and icon of the equip type.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateEquipTypeTextCode = function(text)
{
  return text.replace(/\\equipType\[(\d+)]/gi, (_, p1) =>
  {
    // parse the equip type id.
    const equipTypeId = parseInt(p1) ?? -1;

    // TODO: make a static "menu item" class out of this?
    // get the replacement data.
    const iconIndex = IconManager.equipType(equipTypeId);
    const colorId = ColorManager.equipTypeColorIndex(equipTypeId);
    const name = TextManager.equipType(equipTypeId);

    // return the constructed replacement string.
    return `\\I[${iconIndex}]\\C[${colorId}]${name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name and icon of the corresponding SDP.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateSdpTextCode = function(text)
{
  // if not using the SDP system, then don't try to process the text.
  if (!J.SDP) return text;

  return text.replace(/\\sdp\[(.*)]/gi, (_, p1) =>
  {
    // determine the sdp key.
    const sdpKey = p1 ?? String.empty;

    // if no key was provided, then do not parse the panel.
    if (!sdpKey) return text;

    // grab the panel by its key.
    const sdp = J.SDP.Metadata.panelsMap.get(sdpKey);

    // if the panel doesn't exist, then do not parse the panel.
    if (!sdp) return text;

    // extract the necessary data from the SDP.
    const {
      name,
      rarity: colorIndex,
      iconIndex
    } = sdp;

    // return the constructed replacement string.
    return `\\I[${iconIndex}]\\C[${colorIndex}]${name}\\C[0]`;
  });
};

/**
 * Translates the text code into the name and icon of the corresponding catalog parameter.<br/>
 * Unlike the other lookups in this file, an unresolvable key is never silently swallowed- an
 * unregistered STRING_KEY is always an authoring mistake (a typo, or a plugin whose registration
 * didn't load), so it renders as an unmistakable red "!!! UNKNOWN PARAM !!!" with a question-mark
 * icon instead of passing through untouched or vanishing quietly.
 * @param {string} text The text that has a text code in it.
 * @returns {string} The new text to parse.
 */
Window_Base.prototype.translateParamTextCode = function(text)
{
  return text.replace(/\\param\[([\w-]+)]/gi, (_, p1) =>
  {
    // determine the parameter registry key.
    const parameterKey = p1 ?? String.empty;

    // an unknown key is always an authoring mistake- make it impossible to miss instead of
    // silently doing nothing or leaving the raw escape code behind. icon 93 is the question mark,
    // and color 18 is the vanilla "death" red- both chosen to be as loud as possible.
    if (!TextManager.hasParameter(parameterKey))
    {
      const unknownIconIndex = 93;
      const unknownColorIndex = 18;
      return `\\I[${unknownIconIndex}]\\C[${unknownColorIndex}]!!! UNKNOWN PARAM !!!\\C[0]`;
    }

    // extract the necessary data from the parameter's catalog entry.
    const name = TextManager.parameterLabel(parameterKey);
    const iconIndex = IconManager.parameterIcon(parameterKey);
    const colorIndex = ColorManager.parameterColor(parameterKey);

    // return the constructed replacement string.
    return `\\I[${iconIndex}]\\C[${colorIndex}]${name}\\C[0]`;
  });
};

/**
 * Translates the quest text code into the quest's name and icon.
 *
 * Core does not know what a quest is- this is a no-op hook that J-Omnipedia's quest extension
 * overrides to supply the real behavior. Core never probes for extensions.
 * @param {string} text The text that may contain a quest text code.
 * @returns {string} The text, unchanged.
 */
Window_Base.prototype.translateQuestTextCode = function(text)
{
  // without the quest extension loaded, there is nothing to translate.
  return text;
};
//endregion more database text codes

//region line alignment
/**
 * Extends {@link #processAllText}.<br/>
 * Also lines up the first line of the text before any of it is drawn.
 *
 * Every later line is lined up as it begins, in {@link #processNewLine}. The first line never begins
 * that way, because nothing comes before it, so this is the only place it can be caught in time.
 *
 * Every caller - the engine's `drawTextEx` and `textSizeEx`, and every window in these plugins that
 * draws text its own way - hands over a text state fresh from {@link #createTextState}, so processing
 * always begins at the very top of the text, which is always the start of a line.
 * @param {RPG_TextState} textState The text state being processed.
 */
J.MESSAGE.Aliased.Window_Base.set('processAllText', Window_Base.prototype.processAllText);
Window_Base.prototype.processAllText = function(textState)
{
  // the first line is about to be drawn, and nothing else will place it.
  this.alignTextStateLine(textState);

  // perform original logic.
  J.MESSAGE.Aliased.Window_Base.get('processAllText')
    .call(this, textState);
};

/**
 * Extends {@link #processNewLine}.<br/>
 * Also lines up the line that has just begun, before any of it is drawn.
 * @param {RPG_TextState} textState The text state being processed.
 */
J.MESSAGE.Aliased.Window_Base.set('processNewLine', Window_Base.prototype.processNewLine);
Window_Base.prototype.processNewLine = function(textState)
{
  // perform original logic.
  J.MESSAGE.Aliased.Window_Base.get('processNewLine')
    .call(this, textState);

  // the original has just put the cursor back at the start of the next line, which is where it moves from.
  this.alignTextStateLine(textState);
};

/**
 * Extends {@link #processEscapeCharacter}.<br/>
 * Also steps past the alignment code's bracketed word, so it is never drawn.
 *
 * The line was already lined up when it began, so by the time the code itself is reached the only
 * thing left to do is keep its word out of the text. The engine's own parameter reader only reads
 * numbers, and without this the bracket would be drawn exactly as it was typed.
 * @param {string} code The escape code being processed.
 * @param {RPG_TextState} textState The text state being processed.
 */
J.MESSAGE.Aliased.Window_Base.set('processEscapeCharacter', Window_Base.prototype.processEscapeCharacter);
Window_Base.prototype.processEscapeCharacter = function(code, textState)
{
  // perform original logic.
  J.MESSAGE.Aliased.Window_Base.get('processEscapeCharacter')
    .call(this, code, textState);

  // every other escape code in the game arrives here too, and almost none of them are this one.
  if (code !== MessageLineAlignment.CodeName) return;

  this.consumeAlignmentParameter(textState);
};

/**
 * Steps the text past the alignment code's bracketed word.
 *
 * A word that is not one of the three alignments is left where it is, and gets drawn - the same thing
 * the engine does with a color code written with a word in it. A typo that vanished silently would
 * leave an author wondering why the line never moved; one that is drawn gets found the first time
 * anybody reads the message.
 * @param {RPG_TextState} textState The text state being processed.
 */
Window_Base.prototype.consumeAlignmentParameter = function(textState)
{
  // the bracketed word right after the code, or nothing when it is not one of the three.
  const parameter = MessageLineAlignment.parameterAt(textState.text, textState.index);

  // step the text past it, the way the engine steps past a number it has read.
  textState.index += parameter.length;
};

/**
 * Lines up the line beginning at the text state's cursor, by moving the cursor to where that line
 * should start.
 *
 * Asked at the start of every line drawn in the game, so the ordinary case - a line with no alignment
 * code on it - leaves before anything is measured.
 * @param {RPG_TextState} textState The text state whose next line is about to be drawn.
 */
Window_Base.prototype.alignTextStateLine = function(textState)
{
  // measuring passes and right-to-left text keep the engine's own layout.
  if (MessageLineAlignment.appliesTo(textState) === false) return;

  const line = MessageLineAlignment.lineAt(textState.text, textState.index);
  const alignment = MessageLineAlignment.alignmentOf(line);

  // a line naming no alignment, or naming the left, already starts where it belongs.
  if (alignment === MessageLineAlignment.Left) return;

  const lineWidth = this.measureTextLine(line);
  const areaWidth = this.textAlignmentWidth(textState);
  const offset = MessageLineAlignment.offsetFor(alignment, areaWidth, lineWidth);

  textState.x = textState.startX + offset;
};

/**
 * How wide the space is that a line drawn on this window lines up within.
 *
 * The width the caller drew within when it named one, and otherwise the rest of the window from where
 * the line starts.
 * @param {RPG_TextState} textState The text state whose line is being lined up.
 * @returns {number}
 */
Window_Base.prototype.textAlignmentWidth = function(textState)
{
  return MessageLineAlignment.areaWidthFor(textState.width, this.innerWidth, textState.startX);
};

/**
 * How wide a line of converted text comes out, leaving the font exactly as it was found.
 *
 * The line is about to be drawn in whatever font the line before it left behind, so measuring it must
 * not leave behind a font of its own.
 * @param {string} line The line, already converted by the engine.
 * @returns {number}
 */
Window_Base.prototype.measureTextLine = function(line)
{
  const heldFont = this.heldFontSettings();
  const lineWidth = this.walkTextLine(line);

  this.restoreFontSettings(heldFont);

  return lineWidth;
};

/**
 * How wide a line of converted text comes out, leaving the font however the line leaves it.
 *
 * Walked through the same pipeline that draws it, with the drawing switched off, so everything that
 * moves the cursor - icons, size changes, bold, the database codes - counts exactly as it will when
 * the line is drawn for real. An estimate built any other way would agree with the real thing right
 * up until the first line it did not.
 * @param {string} line The line, already converted by the engine.
 * @returns {number}
 */
Window_Base.prototype.walkTextLine = function(line)
{
  const lineState = this.createMeasuringTextState(line);

  this.processAllText(lineState);

  return lineState.outputWidth;
};

/**
 * Builds a text state that measures a line without drawing any of it.
 *
 * Built around an empty string and handed the line afterward, because the line has already been
 * through the engine's conversion once. Converting it again would turn a backslash the author escaped
 * on purpose into the start of a text code.
 * @param {string} line The line, already converted by the engine.
 * @returns {RPG_TextState}
 */
Window_Base.prototype.createMeasuringTextState = function(line)
{
  const textState = this.createTextState(String.empty, 0, 0, 0);

  textState.text = this.measurableText(line);
  textState.drawing = false;

  return textState;
};

/**
 * The version of a line that measuring it walks through.
 *
 * Every code in it, on an ordinary window. A message window leaves out the codes that act on the window
 * rather than on the text, since walking those ahead of time would set them off early.
 * @param {string} line The line, already converted by the engine.
 * @returns {string}
 */
Window_Base.prototype.measurableText = function(line)
{
  return line;
};

/**
 * Snapshots everything about this window's font that walking a line of text can change.
 * @returns {{fontFace: string, fontSize: number, textColor: string, outlineColor: string,
 *   outlineWidth: number, fontBold: boolean, fontItalic: boolean}}
 */
Window_Base.prototype.heldFontSettings = function()
{
  const {
    fontFace,
    fontSize,
    textColor,
    outlineColor,
    outlineWidth,
    fontBold,
    fontItalic,
  } = this.contents;

  return {
    fontFace,
    fontSize,
    textColor,
    outlineColor,
    outlineWidth,
    fontBold,
    fontItalic,
  };
};

/**
 * Puts this window's font back the way a snapshot of it found it.
 * @param {{fontFace: string, fontSize: number, textColor: string, outlineColor: string,
 *   outlineWidth: number, fontBold: boolean, fontItalic: boolean}} heldFont The snapshot to restore.
 */
Window_Base.prototype.restoreFontSettings = function(heldFont)
{
  Object.assign(this.contents, heldFont);
};
//endregion line alignment

// NOTE:
// The bold/italics escape code parsing and helpers (`\\*` and `\\_`) live in J-Base now.
// Keep this plugin focused on database-driven text codes and message flow features.
//endregion Window_Base