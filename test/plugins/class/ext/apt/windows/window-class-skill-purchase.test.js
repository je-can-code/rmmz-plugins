//region plugins/class/ext/apt/windows/window-class-skill-purchase.test.js
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearDrawnText, drawnText } from '../../../../../setup/rmmz-view-harness.js';
import { installClassAptRealm } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * The window asking whether to buy a skill from a class, against the real engine's command window.
 */
describe('Window_ClassSkillPurchase', () =>
{
  let Window_ClassSkillPurchase;

  /**
   * Builds the window at the size the class scene gives it.
   * @returns {Window_ClassSkillPurchase} The built window.
   */
  const buildWindow = () => new Window_ClassSkillPurchase(new globalThis.Rectangle(0, 0, 600, 244));

  /**
   * What buying Stomp from Brawler comes to, with 900 banked.
   * @returns {{className: string, skill: RPG_Skill, balance: number, price: number, remaining: number}} The
   * purchase.
   */
  const stompPurchase = () => ({
    className: 'Brawler',
    skill: globalThis.$dataSkills[2],
    balance: 900,
    price: 750,
    remaining: 150,
  });

  beforeAll(async () =>
  {
    await installClassAptRealm();

    ({ default: Window_ClassSkillPurchase } = await import(
      '../../../../../../src/plugins/class/ext/apt/windows/Window_ClassSkillPurchase.js'));
  });

  beforeEach(() =>
  {
    clearDrawnText();
  });

  describe('constructor()', () =>
  {
    it('draws solid, since it speaks over a dimmed screen', () =>
    {
      // Arrange
      // Act
      const window = buildWindow();

      // Assert
      expect(window.contents.opacity)
        .toBe(255);
      expect(window.contentsBack.opacity)
        .toBe(255);
    });
  });

  describe('summary()', () =>
  {
    it('holds no purchase before one is asked about, drawing only the choice', () =>
    {
      // Arrange
      // Act
      const window = buildWindow();

      // Assert- the commands are drawn, and nothing above them.
      expect(window.summary())
        .toBeNull();
      expect(drawnText)
        .toContain('Learn');
      expect(drawnText)
        .not
        .toContain('Cost');
    });
  });

  describe('setSummary()', () =>
  {
    it('lays out the skill, the class\'s bank, the price and what the bank is left with', () =>
    {
      // Arrange
      const window = buildWindow();
      const drawAmount = vi.spyOn(window, 'drawStyledZeroPaddedNumber');
      clearDrawnText();

      // Act
      window.setSummary(stompPurchase());

      // Assert- the labels, the skill's name, and the three amounts padded to the same five digits.
      const drawn = drawnText.join('\n');
      expect(drawn)
        .toContain('Stomp');
      expect(drawnText)
        .toEqual(expect.arrayContaining([ 'Brawler AP', 'Cost', 'Remaining AP' ]));
      expect(drawAmount.mock.calls.map(([ , , amount, , digits ]) => [ amount, digits ]))
        .toEqual([ [ 900, 5 ], [ 750, 5 ], [ 150, 5 ] ]);
      expect(window.summary().price)
        .toBe(750);
    });

    it('rules off the arithmetic with a visible line, just above what the bank is left with', () =>
    {
      // Arrange
      const window = buildWindow();
      const drawRule = vi.spyOn(window, 'drawReceiptRule');

      // Act
      window.setSummary(stompPurchase());

      // Assert- once, across the summary's width, four pixels above the third line of amounts.
      expect(drawRule.mock.calls)
        .toEqual([ [ 8, 112, 560 ] ]);
    });
  });

  describe('drawReceiptRule()', () =>
  {
    it('fills a thin gray line straight into the contents, where the engine\'s own rectangle would vanish', () =>
    {
      // Arrange
      const window = buildWindow();
      const fillRect = vi.spyOn(window.contents, 'fillRect');

      // Act
      window.drawReceiptRule(8, 112, 560);

      // Assert
      expect(fillRect)
        .toHaveBeenCalledWith(8, 112, 560, 2, globalThis.ColorManager.textColor(8));
    });
  });

  describe('updateBackOpacity()', () =>
  {
    it('keeps the background solid, where the menus would let it show through', () =>
    {
      // Arrange
      const window = buildWindow();
      window.backOpacity = 0;

      // Act
      window.updateBackOpacity();

      // Assert
      expect(window.backOpacity)
        .toBe(255);
    });
  });

  describe('summaryHeight()', () =>
  {
    it('leaves room for four lines of summary above the commands', () =>
    {
      // Arrange
      const window = buildWindow();

      // Act
      const height = window.summaryHeight();

      // Assert
      expect(height)
        .toBe(160);
    });
  });

  describe('itemRect()', () =>
  {
    it('lays the two commands side by side, beneath the summary', () =>
    {
      // Arrange
      const window = buildWindow();

      // Act
      const learnRect = window.itemRect(0);
      const cancelRect = window.itemRect(1);

      // Assert- one row, two columns, each a little apart from the other.
      expect([ learnRect.x, learnRect.y, learnRect.width ])
        .toEqual([ 6, 162, 276 ]);
      expect([ cancelRect.x, cancelRect.y, cancelRect.width ])
        .toEqual([ 294, 162, 276 ]);
    });
  });

  describe('makeCommandList()', () =>
  {
    it('offers to learn the skill on the left, and to cancel on the right', () =>
    {
      // Arrange
      const window = buildWindow();

      // Act
      const commands = window.commandList()
        .map(command => [ command.name, command.symbol, command.icon, command.enabled ]);

      // Assert- both can be chosen, since the scene only ever asks about a purchase the actor can make.
      expect(commands)
        .toEqual([ [ 'Learn', 'learn', 91, true ], [ 'Cancel', 'cancel', 90, true ] ]);
    });
  });

  describe('playOkSound()', () =>
  {
    it('keeps confirming a purchase quiet, since the scene rings it up', () =>
    {
      // Arrange
      const window = buildWindow();
      window.select(0);
      const playOk = vi.spyOn(globalThis.SoundManager, 'playOk')
        .mockImplementation(() => {});

      // Act
      window.playOkSound();

      // Assert
      expect(playOk)
        .not
        .toHaveBeenCalled();

      playOk.mockRestore();
    });

    it('sounds the way any command does when declining', () =>
    {
      // Arrange
      const window = buildWindow();
      window.select(1);
      const playOk = vi.spyOn(globalThis.SoundManager, 'playOk')
        .mockImplementation(() => {});

      // Act
      window.playOkSound();

      // Assert
      expect(playOk)
        .toHaveBeenCalled();

      playOk.mockRestore();
    });
  });
});
//endregion plugins/class/ext/apt/windows/window-class-skill-purchase.test.js