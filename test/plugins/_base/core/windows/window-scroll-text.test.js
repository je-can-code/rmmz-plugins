//region plugins/_base/core/windows/window-scroll-text.test.js
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { installMinimalDatabase, installRmmzViewLayer } from '../../../../setup/rmmz-view-harness.js';

/**
 * Show Scrolling Text, run through the engine's real {@link Window_ScrollText} with J-Base's budget on top.
 *
 * The engine cuts a scrolling message into blocks of its bitmap budget less the window's height, and it only
 * places its first draw on the bitmap while a block is taller than the window. Against its fixed budget of
 * 2048 that stops holding at a window 1024 pixels tall, and every message drew below a bitmap only as tall
 * as its text. Nothing about that is visible to anything but the engine's own drawing, so these tests run the
 * real window and watch where it draws.
 */
describe('Window_ScrollText bitmap budget (real view layer)', () =>
{
  beforeAll(async () =>
  {
    // the real view layer, so the window, its placement and its drawing are all the engine's own.
    installRmmzViewLayer();
    installMinimalDatabase();

    globalThis.J = {
      BASE: {
        Aliased: {
          Window_ScrollText: new Map(),
        },
      },
    };

    await import('../../../../../src/plugins/_base/core/windows/Window_ScrollText.js');
  });

  /**
   * Builds a real scroll text window reserved at the given height, with a one-line message waiting for it.
   * @param {number} height The height of the rectangle the window is reserved at.
   * @returns {Window_ScrollText}
   */
  const aWindowAwaitingMessage = height =>
  {
    // a message in scroll mode, the way Show Scrolling Text leaves it for the window to pick up.
    globalThis.$gameMessage.clear();
    globalThis.$gameMessage.setScroll(4, false);
    globalThis.$gameMessage.add('Thanks for playing.');

    return new globalThis.Window_ScrollText(new globalThis.Rectangle(12, 8, 1920, height));
  };

  /**
   * Starts the window's message while watching every line it draws into its bitmap.
   * @param {Window_ScrollText} window The window to start.
   * @returns {number[]} The y coordinate of every line drawn, in the order they were drawn.
   */
  const startWatchingDraws = window =>
  {
    // watch the drawing for this one start only, and put it back after.
    const drawText = vi.spyOn(globalThis.Bitmap.prototype, 'drawText');
    window.startMessage();
    const drawnAt = drawText.mock.calls.map(([ , , y ]) => y);
    drawText.mockRestore();

    return drawnAt;
  };

  it('grows the budget for a window too tall for the engine\'s own, so the first line lands on the bitmap', () =>
  {
    // Arrange - the height a 1080 screen gives this window, where the engine's 2048 leaves a block of 976.
    const window = aWindowAwaitingMessage(1072);

    // Act
    const drawnAt = startWatchingDraws(window);

    // Assert - two windows and a pixel, and the first line drawn at the very top of the bitmap.
    expect(window.maxBitmapHeight()).toBe(2145);
    expect(drawnAt[0]).toBe(0);
  });

  it('keeps the engine\'s own budget wherever it already works', () =>
  {
    // Arrange - the engine's default screen, where 2048 leaves a block well over twice the window.
    const window = aWindowAwaitingMessage(616);

    // Act
    window.startMessage();

    // Assert - two windows and a pixel would be 1233, so the engine's own is what survives.
    expect(window.maxBitmapHeight()).toBe(2048);
  });

  it('raises the budget at exactly the height where the engine\'s own first fails', () =>
  {
    // Arrange - 1024 tall, where 2048 leaves a block exactly the window's height and the modulo goes to zero.
    const window = aWindowAwaitingMessage(1024);

    // Act
    window.startMessage();

    // Assert
    expect(window.maxBitmapHeight()).toBe(2049);
  });

  it('leaves the engine\'s own budget alone one pixel short of that height', () =>
  {
    // Arrange - 1023 tall, where 2048 still leaves a block a pixel taller than the window.
    const window = aWindowAwaitingMessage(1023);

    // Act
    window.startMessage();

    // Assert
    expect(window.maxBitmapHeight()).toBe(2048);
  });

  it('never lowers a budget something else already raised', () =>
  {
    // Arrange - a tall window, but with a budget already larger than the least it needs.
    const window = aWindowAwaitingMessage(1072);
    window.setMaxBitmapHeight(4096);

    // Act
    window.startMessage();

    // Assert
    expect(window.maxBitmapHeight()).toBe(4096);
  });

  it('still places the window at its reserved rectangle', () =>
  {
    // Arrange - placed somewhere other than the origin, so a placement that never happened cannot pass.
    const window = aWindowAwaitingMessage(1072);

    // Act
    window.startMessage();

    // Assert
    expect([ window.x, window.y, window.width, window.height ]).toEqual([ 12, 8, 1920, 1072 ]);
  });
});
//endregion plugins/_base/core/windows/window-scroll-text.test.js
