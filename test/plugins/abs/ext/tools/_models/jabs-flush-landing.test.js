//region plugins/abs/ext/tools/_models/jabs-flush-landing.test.js
import { describe, expect, it } from 'vitest';

import JABS_FlushLanding from '../../../../../../src/plugins/abs/ext/tools/_models/JABS_FlushLanding.js';

/**
 * Builds a square body around a center point.
 * @param {number} centerX The x coordinate of the body's center, in tiles.
 * @param {number} centerY The y coordinate of the body's center, in tiles.
 * @param {number} [half] Half the body's width and height, in tiles.
 * @returns {{left: number, top: number, right: number, bottom: number}}
 */
function body(centerX, centerY, half = 0.5)
{
  return { left: centerX - half, top: centerY - half, right: centerX + half, bottom: centerY + half };
}

/**
 * The one-tile target every test rests against: the tile spanning x 5-6 and y 0-1.<br/>
 * Grown by half a one-tile mover plus the gap, its outline runs x 4.45-6.55 and y -0.55-1.55, which is
 * 2.1 tiles on each side and 8.4 tiles all the way around.
 * @type {{left: number, top: number, right: number, bottom: number}}
 */
const TARGET = { left: 5, top: 0, right: 6, bottom: 1 };

describe('JABS_FlushLanding', () =>
{
  describe('hasHeading', () =>
  {
    it('has a heading when the two centers differ only across', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const result = landing.hasHeading();

      // Assert
      expect(result).toBe(true);
    });

    it('has a heading when the two centers differ only up and down', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(5.5, 9), TARGET);

      // Act
      const result = landing.hasHeading();

      // Assert
      expect(result).toBe(true);
    });

    it('has no heading when the two centers coincide', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(5.5, 0.5), TARGET);

      // Act
      const result = landing.hasHeading();

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('isTouching', () =>
  {
    it('touches when the mover\'s center is inside the outline', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(4.5, 0.5), TARGET);

      // Act
      const result = landing.isTouching();

      // Assert
      expect(result).toBe(true);
    });

    it('touches when the mover\'s center sits exactly on the outline', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(4.45, 1.55), TARGET);

      // Act
      const result = landing.isTouching();

      // Assert
      expect(result).toBe(true);
    });

    it('does not touch from the left of the outline', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(4.4, 0.5), TARGET);

      // Act
      const result = landing.isTouching();

      // Assert
      expect(result).toBe(false);
    });

    it('does not touch from the right of the outline', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(6.6, 0.5), TARGET);

      // Act
      const result = landing.isTouching();

      // Assert
      expect(result).toBe(false);
    });

    it('does not touch from above the outline', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(5.5, -0.6), TARGET);

      // Act
      const result = landing.isTouching();

      // Assert
      expect(result).toBe(false);
    });

    it('does not touch from below the outline', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(5.5, 1.6), TARGET);

      // Act
      const result = landing.isTouching();

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('infront', () =>
  {
    it('rests on the near edge when approaching from the left', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const [ x, y ] = landing.infront();

      // Assert
      expect(x).toBeCloseTo(4.45);
      expect(y).toBeCloseTo(0.5);
    });

    it('rests on the near edge when approaching from the right', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(10.5, 0.5), TARGET);

      // Act
      const [ x, y ] = landing.infront();

      // Assert
      expect(x).toBeCloseTo(6.55);
      expect(y).toBeCloseTo(0.5);
    });

    it('rests on the near edge when approaching straight up from below', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(5.5, 9.5), TARGET);

      // Act
      const [ x, y ] = landing.infront();

      // Assert
      expect(x).toBeCloseTo(5.5);
      expect(y).toBeCloseTo(1.55);
    });

    it('rests where a diagonal approach first meets the outline, on whichever side that is', () =>
    {
      // Arrange- heading 3 across and 4 down, the line reaches the outline's top before its left side.
      const landing = new JABS_FlushLanding(body(0.5, 0.5), { left: 3, top: 4, right: 4, bottom: 5 });

      // Act
      const [ x, y ] = landing.infront();

      // Assert
      expect(x).toBeCloseTo(2.7125);
      expect(y).toBeCloseTo(3.45);
    });

    it('rests at the feet of a tall body when approaching it from below, nowhere near its longest side', () =>
    {
      // Arrange- a body six wide and four tall, standing on its feet at y 4, approached from beneath them.
      const landing = new JABS_FlushLanding(body(3, 5.5, 0.3), { left: 0, top: 0, right: 6, bottom: 4 });

      // Act
      const [ x, y ] = landing.infront();

      // Assert
      expect(x).toBeCloseTo(3);
      expect(y).toBeCloseTo(4.35);
    });
  });

  describe('behind', () =>
  {
    it('rests on the far edge, along the line through the target', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const [ x, y ] = landing.behind();

      // Assert
      expect(x).toBeCloseTo(6.55);
      expect(y).toBeCloseTo(0.5);
    });

    it('rests where a diagonal line leaves the outline on the far side', () =>
    {
      // Arrange- the same diagonal approach leaves through the outline's bottom.
      const landing = new JABS_FlushLanding(body(0.5, 0.5), { left: 3, top: 4, right: 4, bottom: 5 });

      // Act
      const [ x, y ] = landing.behind();

      // Assert
      expect(x).toBeCloseTo(4.2875);
      expect(y).toBeCloseTo(5.55);
    });
  });

  describe('heading', () =>
  {
    it('points one tile toward the target\'s center', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), { left: 3, top: 4, right: 4, bottom: 5 });

      // Act
      const [ unitX, unitY ] = landing.heading();

      // Assert
      expect(unitX).toBeCloseTo(0.6);
      expect(unitY).toBeCloseTo(0.8);
    });

    it('points nowhere when the two share a center', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(5.5, 0.5), TARGET);

      // Act
      const result = landing.heading();

      // Assert
      expect(result).toEqual([ 0, 0 ]);
    });
  });

  describe('distanceToContact', () =>
  {
    it('measures how far the mover travels before resting against the target', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const result = landing.distanceToContact();

      // Assert
      expect(result).toBeCloseTo(3.95);
    });

    it('measures along a diagonal by the whole length of the line, not one axis of it', () =>
    {
      // Arrange- the line enters 0.7375 of the way along its 5-tile length.
      const landing = new JABS_FlushLanding(body(0.5, 0.5), { left: 3, top: 4, right: 4, bottom: 5 });

      // Act
      const result = landing.distanceToContact();

      // Assert
      expect(result).toBeCloseTo(3.6875);
    });

    it('is nothing once the mover already rests against the target', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(4.5, 0.5), TARGET);

      // Act
      const result = landing.distanceToContact();

      // Assert
      expect(result).toBe(0);
    });

    it('is nothing when the two share a center', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(5.5, 0.5), TARGET);

      // Act
      const result = landing.distanceToContact();

      // Assert
      expect(result).toBe(0);
    });
  });

  describe('offsetTo', () =>
  {
    it('measures from the mover\'s center to the spot', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const result = landing.offsetTo([ 4.45, 0.25 ]);

      // Assert
      expect(result[0]).toBeCloseTo(3.95);
      expect(result[1]).toBeCloseTo(-0.25);
    });
  });

  describe('spotsAround', () =>
  {
    it('offers the starting spot first, then every step of the loop in both directions', () =>
    {
      // Arrange- half of the 8.4-tile loop is 16 whole quarter-tile steps each way.
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);
      const start = landing.infront();

      // Act
      const spots = landing.spotsAround(start);

      // Assert
      expect(spots.length).toBe(33);
      expect(spots[0]).toBe(start);
    });

    it('slides up the left side clockwise and down it counterclockwise', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const spots = landing.spotsAround([ 4.45, 0.5 ]);

      // Assert
      expect(spots[1][0]).toBeCloseTo(4.45);
      expect(spots[1][1]).toBeCloseTo(0.25);
      expect(spots[2][0]).toBeCloseTo(4.45);
      expect(spots[2][1]).toBeCloseTo(0.75);
    });

    it('carries on past the top-left corner onto the top when sliding clockwise far enough', () =>
    {
      // Arrange- five steps clockwise from 7.35 around the loop is 8.6, which wraps to 0.2 along the top.
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const spots = landing.spotsAround([ 4.45, 0.5 ]);

      // Assert
      expect(spots[9][0]).toBeCloseTo(4.65);
      expect(spots[9][1]).toBeCloseTo(-0.55);
    });

    it('slides along the top rightward clockwise and leftward counterclockwise', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(5.5, -5), TARGET);

      // Act
      const spots = landing.spotsAround([ 5.5, -0.55 ]);

      // Assert
      expect(spots[1][0]).toBeCloseTo(5.75);
      expect(spots[1][1]).toBeCloseTo(-0.55);
      expect(spots[2][0]).toBeCloseTo(5.25);
      expect(spots[2][1]).toBeCloseTo(-0.55);
    });

    it('carries on past the top-left corner onto the left side when sliding counterclockwise far enough', () =>
    {
      // Arrange- five steps counterclockwise from 1.05 around the loop is -0.2, which wraps to 8.2 up the left.
      const landing = new JABS_FlushLanding(body(5.5, -5), TARGET);

      // Act
      const spots = landing.spotsAround([ 5.5, -0.55 ]);

      // Assert
      expect(spots[10][0]).toBeCloseTo(4.45);
      expect(spots[10][1]).toBeCloseTo(-0.35);
    });

    it('slides down the right side clockwise and up it counterclockwise', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const spots = landing.spotsAround([ 6.55, 0.5 ]);

      // Assert
      expect(spots[1][0]).toBeCloseTo(6.55);
      expect(spots[1][1]).toBeCloseTo(0.75);
      expect(spots[2][0]).toBeCloseTo(6.55);
      expect(spots[2][1]).toBeCloseTo(0.25);
    });

    it('slides along the bottom leftward clockwise and rightward counterclockwise', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(5.5, 9.5), TARGET);

      // Act
      const spots = landing.spotsAround([ 5.5, 1.55 ]);

      // Assert
      expect(spots[1][0]).toBeCloseTo(5.25);
      expect(spots[1][1]).toBeCloseTo(1.55);
      expect(spots[2][0]).toBeCloseTo(5.75);
      expect(spots[2][1]).toBeCloseTo(1.55);
    });
  });

  describe('reachFrom', () =>
  {
    it('reaches rightward into the target from a spot on the outline\'s left side', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const reach = landing.reachFrom([ 4.45, 0.5 ]);

      // Assert
      expect(reach.left).toBeCloseTo(3.95);
      expect(reach.top).toBeCloseTo(0);
      expect(reach.right).toBeCloseTo(5.05);
      expect(reach.bottom).toBeCloseTo(1);
    });

    it('reaches leftward into the target from a spot on the outline\'s right side', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const reach = landing.reachFrom([ 6.55, 0.5 ]);

      // Assert
      expect(reach.left).toBeCloseTo(5.95);
      expect(reach.top).toBeCloseTo(0);
      expect(reach.right).toBeCloseTo(7.05);
      expect(reach.bottom).toBeCloseTo(1);
    });

    it('reaches down into the target from a spot on the outline\'s top', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const reach = landing.reachFrom([ 5.5, -0.55 ]);

      // Assert
      expect(reach.left).toBeCloseTo(5);
      expect(reach.top).toBeCloseTo(-1.05);
      expect(reach.right).toBeCloseTo(6);
      expect(reach.bottom).toBeCloseTo(0.05);
    });

    it('reaches up into the target from a spot on the outline\'s bottom', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const reach = landing.reachFrom([ 5.5, 1.55 ]);

      // Assert
      expect(reach.left).toBeCloseTo(5);
      expect(reach.top).toBeCloseTo(0.95);
      expect(reach.right).toBeCloseTo(6);
      expect(reach.bottom).toBeCloseTo(2.05);
    });

    it('reaches in along both sides from a corner of the outline', () =>
    {
      // Arrange
      const landing = new JABS_FlushLanding(body(0.5, 0.5), TARGET);

      // Act
      const reach = landing.reachFrom([ 4.45, -0.55 ]);

      // Assert
      expect(reach.left).toBeCloseTo(3.95);
      expect(reach.top).toBeCloseTo(-1.05);
      expect(reach.right).toBeCloseTo(5.05);
      expect(reach.bottom).toBeCloseTo(0.05);
    });
  });
});
//endregion plugins/abs/ext/tools/_models/jabs-flush-landing.test.js
