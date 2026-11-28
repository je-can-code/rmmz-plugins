//region Scene_Classes
import ClassAptitudeManager from '../managers/ClassAptitudeManager.js';
import Window_ClassLearnings from '../windows/Window_ClassLearnings.js';
import Window_ClassSkillPurchase from '../windows/Window_ClassSkillPurchase.js';

//region init
/**
 * Extends {@link #initMembers}.<br/>
 * Also initializes what buying from a class takes: the ladder the player moves into, the confirmation, and
 * which side of the screen holds the input.
 */
J.CLASS.EXT.APT.Aliased.Scene_Classes.set('initMembers', Scene_Classes.prototype.initMembers);
Scene_Classes.prototype.initMembers = function()
{
  // perform original logic.
  J.CLASS.EXT.APT.Aliased.Scene_Classes.get('initMembers')
    .call(this);

  /**
   * The window listing what the highlighted class teaches, which the player moves into to buy from.
   * @type {Window_ClassLearnings|null}
   */
  this._j._class._learningsWindow = null;

  /**
   * The window confirming a skill's purchase.
   * @type {Window_ClassSkillPurchase|null}
   */
  this._j._class._purchaseWindow = null;

  /**
   * Whether the player is picking a skill off the ladder, rather than a class off the list.
   *
   * Kept as a field of its own rather than read off the windows, since the control legend asks about it before
   * any window exists.
   * @type {boolean}
   */
  this._j._class._isBrowsingSkills = false;
};

/**
 * Extends {@link #sideWindowDefinitions}.<br/>
 * Also places the highlighted class's learnings beside the parameters, after any window placed before it.
 * @returns {Array<{createWindow: function(Rectangle): Window_Base}>}
 */
J.CLASS.EXT.APT.Aliased.Scene_Classes.set('sideWindowDefinitions', Scene_Classes.prototype.sideWindowDefinitions);
Scene_Classes.prototype.sideWindowDefinitions = function()
{
  // perform original logic.
  const definitions = J.CLASS.EXT.APT.Aliased.Scene_Classes.get('sideWindowDefinitions')
    .call(this);

  // what the class keeps known and what it teaches, and how far along the actor is with each.
  definitions.push({
    createWindow: rectangle => this.buildLearningsWindow(rectangle),
  });

  return definitions;
};
//endregion init

//region accessors
/**
 * Gets the window listing what the highlighted class teaches.
 * @returns {Window_ClassLearnings|null}
 */
Scene_Classes.prototype.learningsWindow = function()
{
  return this._j._class._learningsWindow;
};

/**
 * Sets the window listing what the highlighted class teaches.
 * @param {Window_ClassLearnings} window The learnings window to track.
 */
Scene_Classes.prototype.setLearningsWindow = function(window)
{
  this._j._class._learningsWindow = window;
};

/**
 * Gets the window confirming a skill's purchase.
 * @returns {Window_ClassSkillPurchase|null}
 */
Scene_Classes.prototype.purchaseWindow = function()
{
  return this._j._class._purchaseWindow;
};

/**
 * Sets the window confirming a skill's purchase.
 * @param {Window_ClassSkillPurchase} window The purchase window to track.
 */
Scene_Classes.prototype.setPurchaseWindow = function(window)
{
  this._j._class._purchaseWindow = window;
};

/**
 * Gets whether the player is picking a skill off the ladder, rather than a class off the list.
 * @returns {boolean}
 */
Scene_Classes.prototype.isBrowsingSkills = function()
{
  return this._j._class._isBrowsingSkills;
};

/**
 * Sets whether the player is picking a skill off the ladder, rather than a class off the list.
 * @param {boolean} isBrowsingSkills Whether the ladder holds the input.
 */
Scene_Classes.prototype.flagBrowsingSkills = function(isBrowsingSkills)
{
  this._j._class._isBrowsingSkills = isBrowsingSkills;
};
//endregion accessors

//region create
/**
 * Extends {@link #buildClassListWindow}.<br/>
 * Also lets the D-pad move across from the list into the highlighted class's ladder, once classes sell their
 * skills.
 * @returns {Window_ClassList}
 */
J.CLASS.EXT.APT.Aliased.Scene_Classes.set('buildClassListWindow', Scene_Classes.prototype.buildClassListWindow);
Scene_Classes.prototype.buildClassListWindow = function()
{
  // perform original logic.
  const window = J.CLASS.EXT.APT.Aliased.Scene_Classes.get('buildClassListWindow')
    .call(this);

  // only a class selling its skills has a ladder worth moving into.
  if (ClassAptitudeManager.isBuyingClassSkills() === true)
  {
    // the ladder sits to the right of the list.
    window.setHandler('focus-next', this.onClassListFocusNext.bind(this));
  }

  return window;
};

/**
 * Builds the window listing what the highlighted class teaches, wires it for buying from, and tracks it.
 *
 * Its handlers only ever matter once classes sell their skills. Until then nothing moves the player into it,
 * so it never holds the input to answer them.
 * @param {Rectangle} rectangle The space the scene gives the window.
 * @returns {Window_ClassLearnings}
 */
Scene_Classes.prototype.buildLearningsWindow = function(rectangle)
{
  // create the window with the rectangle.
  const window = new Window_ClassLearnings(rectangle);

  // wire up input handlers: confirming a skill asks about buying it, and backing out returns to the list.
  window.setHandler('ok', this.onLearningOk.bind(this));
  window.setHandler('cancel', this.onLearningsCancel.bind(this));
  window.setHandler('focus-prev', this.onLearningsCancel.bind(this));

  // keep the description on whichever skill the cursor is on.
  window.onIndexChange = this.onLearningHighlighted.bind(this);

  // update the tracker with the new window.
  this.setLearningsWindow(window);

  return window;
};

/**
 * Extends {@link #createAllWindows}.<br/>
 * Also creates the purchase confirmation, last, so it sits above everything it asks about.
 */
J.CLASS.EXT.APT.Aliased.Scene_Classes.set('createAllWindows', Scene_Classes.prototype.createAllWindows);
Scene_Classes.prototype.createAllWindows = function()
{
  // perform original logic.
  J.CLASS.EXT.APT.Aliased.Scene_Classes.get('createAllWindows')
    .call(this);

  // the confirmation goes on top of everything else.
  this.createPurchaseWindow();
};

/**
 * Creates the purchase confirmation and adds it to tracking.
 */
Scene_Classes.prototype.createPurchaseWindow = function()
{
  // build the window.
  const window = this.buildPurchaseWindow();

  // update the tracker with the new window.
  this.setPurchaseWindow(window);

  // add the window to the scene manager's tracking.
  this.addWindow(window);
};

/**
 * Builds and wires the purchase confirmation, put away until a skill is picked.
 * @returns {Window_ClassSkillPurchase}
 */
Scene_Classes.prototype.buildPurchaseWindow = function()
{
  // define the rectangle for this window.
  const rectangle = this.purchaseWindowRect();

  // create the window with the rectangle.
  const window = new Window_ClassSkillPurchase(rectangle);

  // wire up input handlers: learning buys the skill, and cancelling- by the command or by backing out- leaves it.
  window.setHandler(Window_ClassSkillPurchase.LEARN_SYMBOL, this.onPurchaseConfirm.bind(this));
  window.setHandler('cancel', this.onPurchaseCancel.bind(this));

  // a command window starts out holding the input, which this one only takes once a skill is picked.
  window.deactivate();
  window.hide();

  return window;
};

/**
 * Builds the rectangle for the purchase confirmation, centered on the screen.
 *
 * Five rows tall: the four lines of the summary, and the row of commands beneath them. As wide as the SDP's
 * own confirmation allows for a long name, while leaving a margin on narrow screens.
 * @returns {Rectangle}
 */
Scene_Classes.prototype.purchaseWindowRect = function()
{
  // sized for the summary above the commands.
  const width = Math.min(Graphics.boxWidth - 48, 600);
  const height = this.calcWindowHeight(5, true);

  // and centered, since it speaks over the whole screen.
  const x = (Graphics.boxWidth - width) / 2;
  const y = (Graphics.boxHeight - height) / 2;

  return new Rectangle(x, y, width, height);
};

/**
 * Extends {@link #controlLegendEntries}.<br/>
 * Also teaches how to buy from a class, once classes sell their skills: moving across into the ladder from the
 * list, then learning a skill or backing out once there.
 * @returns {{semantic: (string|string[]), label: string}[]}
 */
J.CLASS.EXT.APT.Aliased.Scene_Classes.set('controlLegendEntries', Scene_Classes.prototype.controlLegendEntries);
Scene_Classes.prototype.controlLegendEntries = function()
{
  // perform original logic.
  const entries = J.CLASS.EXT.APT.Aliased.Scene_Classes.get('controlLegendEntries')
    .call(this);

  // classes teaching as AP is earned have nothing to sell, and nothing more to explain.
  if (ClassAptitudeManager.isBuyingClassSkills() === false) return entries;

  // picking a skill off the ladder answers to controls of its own.
  if (this.isBrowsingSkills() === true) return this.skillLegendEntries();

  // otherwise moving across into the ladder sits after confirming, before everything every actor scene shares.
  const confirming = entries.filter(entry => entry.semantic === 'ok');
  const shared = entries.filter(entry => entry.semantic !== 'ok');
  const browsing = {
    semantic: 'focus-next',
    label: 'learn skills',
  };

  return [ ...confirming, browsing, ...shared ];
};

/**
 * The controls picking a skill off a class's ladder answers to: learning it, and backing out to the list.
 * @returns {{semantic: (string|string[]), label: string}[]}
 */
Scene_Classes.prototype.skillLegendEntries = function()
{
  return [
    {
      semantic: 'ok',
      label: 'learn skill',
    },
    {
      semantic: [ 'focus-prev', 'cancel' ],
      label: 'back',
    },
  ];
};
//endregion create

//region actions
/**
 * Moves the player across from the list into the highlighted class's ladder, to pick a skill to buy.
 *
 * A "???" class shows no ladder, and a class that teaches nothing has no rows on it. Either way the list keeps
 * the input, since handing it to a window with nothing to rest on would leave nothing able to answer the player.
 */
Scene_Classes.prototype.onClassListFocusNext = function()
{
  // the highlighted class has to have a ladder to move into.
  const { id: classId } = this.highlightedClass();
  if (ClassAptitudeManager.canBrowseSkills(this.actor(), classId) === false) return;

  // the player is picking a skill now, rather than a class.
  this.flagBrowsingSkills(true);

  // the list lets go of the input, and the ladder takes it from its first row.
  this.classListWindow()
    .deactivate();
  const learningsWindow = this.learningsWindow();
  learningsWindow.activate();
  learningsWindow.select(0);

  // the strip describes that first skill, and the legend follows the input across.
  this.showHighlightedSkill();
  this.refreshControlLegend();
};

/**
 * Moves the player back from the ladder to the list.
 */
Scene_Classes.prototype.onLearningsCancel = function()
{
  // the player is back to picking classes.
  this.flagBrowsingSkills(false);

  // the ladder puts its cursor away, since an inactive window still draws one, and lets go of the input.
  const learningsWindow = this.learningsWindow();
  learningsWindow.deselect();
  learningsWindow.deactivate();

  // the list takes the input back.
  this.classListWindow()
    .activate();

  // the strip describes the class again, and the legend follows the input back.
  this.refreshDetails();
  this.refreshControlLegend();
};

/**
 * Keeps the description on whichever skill the ladder's cursor moves to, while the player is picking one.
 */
Scene_Classes.prototype.onLearningHighlighted = function()
{
  // the cursor is only the player's to move while they are picking a skill.
  if (this.isBrowsingSkills() === false) return;

  this.showHighlightedSkill();
};

/**
 * Shows the highlighted skill's description in the strip across the top, where the class's own sits otherwise.
 */
Scene_Classes.prototype.showHighlightedSkill = function()
{
  // the skill the ladder's cursor is on, as the actor knows it.
  const { skillId } = this.learningsWindow()
    .currentTeachable();
  const skill = this.actor()
    .skill(skillId);

  // its description takes over the strip.
  this.descriptionWindow()
    .setText(skill.description);
};

/**
 * Asks whether to buy the skill the player confirmed on the ladder.
 *
 * The ladder only calls this once it has agreed the skill can be bought, so everything here is laying the
 * purchase out.
 */
Scene_Classes.prototype.onLearningOk = function()
{
  // what buying the highlighted skill comes to.
  const { id: classId } = this.highlightedClass();
  const teachable = this.learningsWindow()
    .currentTeachable();
  const summary = ClassAptitudeManager.purchaseSummary(this.actor(), classId, teachable);

  // laid out in the confirmation, which takes the input from the ladder, its cursor on learning.
  const purchaseWindow = this.purchaseWindow();
  purchaseWindow.setSummary(summary);
  purchaseWindow.select(0);
  purchaseWindow.show();
  purchaseWindow.open();
  purchaseWindow.activate();

  // the rest of the screen dims behind it.
  this.showModalDimmer(Scene_Base.MODAL_DIMMER_CONTENTS_OPACITY_DEFAULT, purchaseWindow);
};

/**
 * Buys the skill the player confirmed, and brings the screen up to date with it.
 */
Scene_Classes.prototype.onPurchaseConfirm = function()
{
  // pay for the skill, and learn it.
  const { id: classId } = this.highlightedClass();
  const teachable = this.learningsWindow()
    .currentTeachable();
  ClassAptitudeManager.buyTeachable(this.actor(), classId, teachable);

  // rung up with the shop's own sound.
  SoundManager.playShop();

  // the confirmation goes away, handing the ladder back its input.
  this.closePurchaseWindow();

  // the list's row counts the skill toward mastery, and every window beside it shows the class as it now stands.
  this.classListWindow()
    .refresh();
  this.refreshDetails();

  // that put the strip back on the class, so it returns to the skill the cursor is still on.
  this.showHighlightedSkill();
};

/**
 * Leaves the skill unbought.
 */
Scene_Classes.prototype.onPurchaseCancel = function()
{
  // the confirmation goes away, handing the ladder back its input.
  this.closePurchaseWindow();
};

/**
 * Puts the purchase confirmation away, and hands the ladder back its input.
 */
Scene_Classes.prototype.closePurchaseWindow = function()
{
  // the screen behind it brightens again.
  this.hideModalDimmer();

  // the confirmation lets go of the input, and goes away.
  const purchaseWindow = this.purchaseWindow();
  purchaseWindow.deactivate();
  purchaseWindow.close();
  purchaseWindow.hide();

  // the ladder takes the input back, its cursor where it was.
  this.learningsWindow()
    .activate();
};

/**
 * Redraws the control legend for wherever the input is now.
 */
Scene_Classes.prototype.refreshControlLegend = function()
{
  // whatever the scene teaches with the input where it is.
  const entries = this.controlLegendEntries();

  this.getControlLegendWindow()
    .setEntries(entries);
};
//endregion actions
//endregion Scene_Classes