//region plugins/class/ext/apt/scenes/scene-classes.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearDrawnText, drawnText } from '../../../../../setup/rmmz-view-harness.js';
import { installClassAptRealm } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * The class scene once J-Classes-Aptitude is installed: the learnings beside the parameters and, once classes
 * sell their skills, the shop those learnings become.
 *
 * Nearly everything here is a seam between real windows: which one holds the input after a handler runs, what
 * the strip across the top describes, what the legend teaches. Every decision behind them lives in
 * ClassAptitudeManager and is tested there.
 *
 * Actor 1 wears Brawler, which sells Wide Swing for 50 and Stomp for 750, with 900 banked. Scholar is unlocked
 * and Hermit, which teaches nothing, is too.
 */
describe('Scene_Classes (J-Classes-Aptitude)', () =>
{
  let Window_ClassLearnings;

  /**
   * Builds and creates the scene the way an entry point does, already told whether it may change classes.
   * @param {boolean=} isChangingAllowed Whether confirming changes classes; defaults to true.
   * @returns {Scene_Classes} The created scene.
   */
  const buildScene = (isChangingAllowed = true) =>
  {
    const scene = new globalThis.Scene_Classes();
    scene.prepare(isChangingAllowed);
    scene.create();

    return scene;
  };

  /**
   * Builds the scene with the player already picking a skill off Brawler's ladder.
   * @returns {Scene_Classes} The created scene.
   */
  const buildBrowsingScene = () =>
  {
    const scene = buildScene();
    scene.onClassListFocusNext();

    return scene;
  };

  /**
   * Lists the labels a scene's legend would show.
   * @param {Scene_Classes} scene The scene to read.
   * @returns {string[]} The labels.
   */
  const labelsOf = scene => scene.controlLegendEntries()
    .map(entry => entry.label);

  /**
   * Highlights one of the list's classes by id.
   * @param {Scene_Classes} scene The scene whose list moves.
   * @param {number} classId The class to highlight.
   */
  const highlight = (scene, classId) =>
  {
    const list = scene.classListWindow();
    const index = list.commandList()
      .findIndex(command => command.ext.id === classId);
    list.select(index);
  };

  beforeAll(async () =>
  {
    await installClassAptRealm();

    // each skill says something of its own, so the strip across the top can be told apart from the class's.
    globalThis.$dataSkills[1].description = 'Swings wide.';
    globalThis.$dataSkills[2].description = 'Stomps hard.';

    await import('../../../../../../src/plugins/class/ext/apt/managers/ApManager.js');
    await import('../../../../../../src/plugins/class/ext/apt/objects/Game_Actor.js');
    await import('../../../../../../src/plugins/class/ext/apt/windows/Window_AptitudeSourceDetails.js');
    ({ default: Window_ClassLearnings } = await import(
      '../../../../../../src/plugins/class/ext/apt/windows/Window_ClassLearnings.js'));
    await import('../../../../../../src/plugins/class/ext/apt/scenes/Scene_Classes.js');
  });

  beforeEach(() =>
  {
    // every test starts with classes selling their skills.
    globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = true;

    // actor 1 wears Brawler with 900 banked, beside Scholar and Hermit.
    const actor = globalThis.$gameActors.actor(1);
    actor.initAptitudeMembers();
    actor.initClassMembers();
    actor.changeClass(2, true);
    actor.unlockClass(3);
    actor.unlockClass(4);
    actor.setClassAp(2, 900);
    actor.forgetSkill(1);
    actor.forgetSkill(2);
    globalThis.$gameParty.setMenuActor(actor);

    clearDrawnText();
  });

  afterEach(() =>
  {
    // the realm boots with classes teaching as AP is earned, and is left that way.
    globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
  });

  //region init
  describe('initMembers()', () =>
  {
    it('starts with no ladder or confirmation, the player picking a class, and J-Classes\' own members in place', () =>
    {
      // Arrange
      // Act
      const scene = new globalThis.Scene_Classes();

      // Assert
      expect(scene.learningsWindow())
        .toBeNull();
      expect(scene.purchaseWindow())
        .toBeNull();
      expect(scene.isBrowsingSkills())
        .toBe(false);
      expect(scene.isChangingAllowed())
        .toBe(false);
    });
  });

  describe('sideWindowDefinitions()', () =>
  {
    it('places J-Aptitude\'s ladder beside the parameters, as the only window there, and tracks it', () =>
    {
      // Arrange
      const scene = new globalThis.Scene_Classes();
      const rectangle = new globalThis.Rectangle(0, 0, 749, 960);

      // Act
      const definitions = scene.sideWindowDefinitions();
      const window = definitions[0].createWindow(rectangle);

      // Assert- J-Classes places nothing of its own, so the learnings are the one window beside the parameters.
      expect(definitions)
        .toHaveLength(1);
      expect(window)
        .toBeInstanceOf(Window_ClassLearnings);
      expect(scene.learningsWindow())
        .toBe(window);
    });
  });
  //endregion init

  //region create
  describe('buildClassListWindow()', () =>
  {
    it('lets the D-pad move across into the ladder once classes sell their skills', () =>
    {
      // Arrange
      // Act
      const scene = buildScene();

      // Assert
      expect(scene.classListWindow()
        .isHandled('focus-next'))
        .toBe(true);
    });

    it('leaves the list as it was while classes teach as AP is earned', () =>
    {
      // Arrange
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;

      // Act
      const scene = buildScene();

      // Assert- the list still answers everything J-Classes wired, and nothing more.
      const list = scene.classListWindow();
      expect(list.isHandled('focus-next'))
        .toBe(false);
      expect(list.isHandled('cancel'))
        .toBe(true);
    });
  });

  describe('buildLearningsWindow()', () =>
  {
    it('wires the ladder to ask about buying on confirm, and to go back to the list either way out', () =>
    {
      // Arrange
      // Act
      const scene = buildScene();

      // Assert
      const ladder = scene.learningsWindow();
      expect([ 'ok', 'cancel', 'focus-prev' ].map(symbol => ladder.isHandled(symbol)))
        .toEqual([ true, true, true ]);
      expect(ladder.active)
        .toBe(false);
    });
  });

  describe('createAllWindows()', () =>
  {
    it('creates the purchase confirmation last, put away until a skill is picked', () =>
    {
      // Arrange
      // Act
      const scene = buildScene();

      // Assert
      const purchaseWindow = scene.purchaseWindow();
      expect(purchaseWindow.visible)
        .toBe(false);
      expect(purchaseWindow.active)
        .toBe(false);
      expect(purchaseWindow.isHandled('learn'))
        .toBe(true);
      expect(purchaseWindow.isHandled('cancel'))
        .toBe(true);
    });
  });

  describe('purchaseWindowRect()', () =>
  {
    it('centers the confirmation on the screen, five rows tall', () =>
    {
      // Arrange
      const scene = new globalThis.Scene_Classes();

      // Act
      const rect = scene.purchaseWindowRect();

      // Assert
      expect([ rect.x, rect.y, rect.width, rect.height ])
        .toEqual([ 660, 418, 600, 244 ]);
    });
  });

  describe('controlLegendEntries()', () =>
  {
    it('teaches moving across into the ladder, after confirming and before what every actor scene shares', () =>
    {
      // Arrange
      const scene = new globalThis.Scene_Classes();
      scene.prepare(true);

      // Act
      const labels = labelsOf(scene);

      // Assert
      expect(labels)
        .toEqual([ 'change class', 'learn skills', 'switch character', 'back' ]);
    });

    it('teaches learning and backing out while the player is picking a skill', () =>
    {
      // Arrange
      const scene = new globalThis.Scene_Classes();
      scene.prepare(true);
      scene.flagBrowsingSkills(true);

      // Act
      const entries = scene.controlLegendEntries();

      // Assert
      expect(entries)
        .toEqual([
          {
            semantic: 'ok',
            label: 'learn skill',
          },
          {
            semantic: [ 'focus-prev', 'cancel' ],
            label: 'back',
          },
        ]);
    });

    it('teaches nothing more while classes teach as AP is earned', () =>
    {
      // Arrange
      globalThis.J.CLASS.EXT.APT.Metadata.buyClassSkills = false;
      const scene = new globalThis.Scene_Classes();
      scene.prepare(true);

      // Act
      const labels = labelsOf(scene);

      // Assert
      expect(labels)
        .toEqual([ 'change class', 'switch character', 'back' ]);
    });
  });
  //endregion create

  //region actions
  describe('onClassListFocusNext()', () =>
  {
    it('moves the player into the ladder\'s first row, describing that skill', () =>
    {
      // Arrange
      const scene = buildScene();
      clearDrawnText();

      // Act
      scene.onClassListFocusNext();

      // Assert- the ladder holds the input, the strip describes Wide Swing, and the legend has followed.
      const ladder = scene.learningsWindow();
      expect(scene.isBrowsingSkills())
        .toBe(true);
      expect(scene.classListWindow().active)
        .toBe(false);
      expect([ ladder.active, ladder.index() ])
        .toEqual([ true, 0 ]);
      expect(drawnText.join('\n'))
        .toContain('Swings wide.');
      expect(scene.getControlLegendWindow()
        .entries()
        .map(entry => entry.label))
        .toEqual([ 'learn skill', 'back' ]);
    });

    it('keeps the input on the list for a class still to unlock, which shows no ladder', () =>
    {
      // Arrange- Pathfinder is set aside for actor 1, and still "???" to them.
      const scene = buildScene();
      highlight(scene, 6);

      // Act
      scene.onClassListFocusNext();

      // Assert
      expect(scene.isBrowsingSkills())
        .toBe(false);
      expect(scene.classListWindow().active)
        .toBe(true);
      expect(scene.learningsWindow().active)
        .toBe(false);
    });

    it('keeps the input on the list for a class that teaches nothing', () =>
    {
      // Arrange- Hermit is showing, but its ladder has no rows.
      const scene = buildScene();
      highlight(scene, 4);

      // Act
      scene.onClassListFocusNext();

      // Assert
      expect(scene.isBrowsingSkills())
        .toBe(false);
      expect(scene.classListWindow().active)
        .toBe(true);
    });
  });

  describe('onLearningsCancel()', () =>
  {
    it('moves the player back to the list, putting the ladder\'s cursor away and describing the class again', () =>
    {
      // Arrange
      const scene = buildBrowsingScene();
      clearDrawnText();

      // Act
      scene.onLearningsCancel();

      // Assert
      const ladder = scene.learningsWindow();
      expect(scene.isBrowsingSkills())
        .toBe(false);
      expect([ ladder.active, ladder.index() ])
        .toEqual([ false, -1 ]);
      expect(scene.classListWindow().active)
        .toBe(true);
      expect(drawnText.join('\n'))
        .toContain('Hits first.');
      expect(scene.getControlLegendWindow()
        .entries()
        .map(entry => entry.label))
        .toEqual([ 'change class', 'learn skills', 'switch character', 'back' ]);
    });
  });

  describe('onLearningHighlighted()', () =>
  {
    it('follows the ladder\'s cursor with the skill\'s description while the player is picking one', () =>
    {
      // Arrange
      const scene = buildBrowsingScene();
      clearDrawnText();

      // Act
      scene.learningsWindow()
        .select(1);

      // Assert
      expect(drawnText.join('\n'))
        .toContain('Stomps hard.');
    });

    it('leaves the strip on the class while the ladder\'s cursor moves on its own', () =>
    {
      // Arrange- the player is still on the list.
      const scene = buildScene();
      clearDrawnText();

      // Act
      scene.learningsWindow()
        .select(1);

      // Assert
      expect(drawnText.join('\n'))
        .not
        .toContain('Stomps hard.');
    });
  });

  describe('onLearningOk()', () =>
  {
    it('lays the purchase out in the confirmation, which takes the input over a dimmed screen', () =>
    {
      // Arrange- confirming Stomp, which deactivates the ladder on the way in.
      const scene = buildBrowsingScene();
      const ladder = scene.learningsWindow();
      ladder.select(1);
      ladder.deactivate();

      // Act
      scene.onLearningOk();

      // Assert
      const purchaseWindow = scene.purchaseWindow();
      expect([ purchaseWindow.visible, purchaseWindow.active, purchaseWindow.index() ])
        .toEqual([ true, true, 0 ]);
      expect(purchaseWindow.summary().price)
        .toBe(750);
      expect(purchaseWindow.summary().remaining)
        .toBe(150);
      expect(scene.getModalDimmerWindow().visible)
        .toBe(true);
    });
  });

  describe('onPurchaseConfirm()', () =>
  {
    it('buys the skill, rings it up, and hands the ladder back its input on the same row', () =>
    {
      // Arrange
      const scene = buildBrowsingScene();
      const ladder = scene.learningsWindow();
      ladder.select(1);
      ladder.deactivate();
      scene.onLearningOk();
      const playShop = vi.spyOn(globalThis.SoundManager, 'playShop')
        .mockImplementation(() => {});
      clearDrawnText();

      // Act
      scene.onPurchaseConfirm();

      // Assert- paid for and learned, with the screen brought up to date around it.
      const actor = globalThis.$gameActors.actor(1);
      expect(actor.classAp(2))
        .toBe(150);
      expect(actor.isLearnedSkill(2))
        .toBe(true);
      expect(playShop)
        .toHaveBeenCalled();
      expect(scene.purchaseWindow().visible)
        .toBe(false);
      expect([ ladder.active, ladder.index() ])
        .toEqual([ true, 1 ]);
      expect(drawnText)
        .toContain('DONE');
      expect(drawnText.join('\n'))
        .toContain('Stomps hard.');

      playShop.mockRestore();
    });
  });

  describe('onPurchaseCancel()', () =>
  {
    it('leaves the skill unbought, and hands the ladder back its input', () =>
    {
      // Arrange
      const scene = buildBrowsingScene();
      const ladder = scene.learningsWindow();
      ladder.deactivate();
      scene.onLearningOk();

      // Act
      scene.onPurchaseCancel();

      // Assert
      const actor = globalThis.$gameActors.actor(1);
      expect(actor.classAp(2))
        .toBe(900);
      expect(actor.isLearnedSkill(1))
        .toBe(false);
      expect([ scene.purchaseWindow().visible, scene.purchaseWindow().active ])
        .toEqual([ false, false ]);
      expect(ladder.active)
        .toBe(true);
      expect(scene.getModalDimmerWindow().visible)
        .toBe(false);
    });
  });
  //endregion actions
});
//endregion plugins/class/ext/apt/scenes/scene-classes.test.js