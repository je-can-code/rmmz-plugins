//region plugins/abs/core/models/jabs-reposition-stall.test.js
import { beforeAll, describe, expect, it } from 'vitest';

describe('J-ABS JABS_RepositionStall (unit, pure class, no downstream dependencies)', () =>
{
  let JABS_RepositionStall;

  // how far a step must carry the battler to count, in every case below unless it is the thing under test.
  const REACH = 0.25;

  /**
   * Reads exactly how many frames without progress the tracker holds, by finding the patience it has just used up.
   * Asking only whether one patience is exhausted cannot tell a count of one from a count of five, so every case
   * pins the count from both sides: stalled at that many frames, and not yet stalled at one more.
   * @param {object} stall The tracker under test.
   * @param {number} frames The count the tracker is expected to hold.
   * @returns {boolean[]} Whether the tracker is stalled at the expected count, and at one more than it.
   */
  function stalledAround(stall, frames)
  {
    return [ stall.isStalled(frames), stall.isStalled(frames + 1) ];
  }

  beforeAll(async () =>
  {
    ({ default: JABS_RepositionStall } = await import('../../../../../src/plugins/abs/core/models/JABS_RepositionStall.js'));
  });

  it('starts an attempt on the first look at a decision, counting only the frames after it', () =>
  {
    // Arrange
    const stall = new JABS_RepositionStall();
    const action = {};

    // Act
    // the first look starts the attempt; the second is a frame spent standing on the same spot.
    stall.observe(action, 10, 10, REACH);
    stall.observe(action, 10, 10, REACH);

    // Assert
    // one frame counted: the first look was the start, not a wasted frame, and it remembered the decision.
    expect(stalledAround(stall, 1)).toEqual([ true, false ]);
  });

  it('starts over when the decision changes, even standing on the same spot', () =>
  {
    // Arrange
    const stall = new JABS_RepositionStall();
    const firstAction = {};
    const secondAction = {};
    stall.observe(firstAction, 10, 10, REACH);
    stall.observe(firstAction, 10, 10, REACH);
    stall.observe(firstAction, 10, 10, REACH);

    // Act
    // a new decision from the very same spot, then one frame spent standing there.
    stall.observe(secondAction, 10, 10, REACH);
    stall.observe(secondAction, 10, 10, REACH);

    // Assert
    // only the frame after the new decision counts; the two the first decision spent are gone.
    expect(stalledAround(stall, 1)).toEqual([ true, false ]);
  });

  it('counts a step clear of where the battler last stood as landing, and measures the next one from there', () =>
  {
    // Arrange
    const stall = new JABS_RepositionStall();
    const action = {};
    stall.observe(action, 10, 10, REACH);
    stall.observe(action, 10, 10, REACH);

    // Act
    // a step carrying the battler clear, then a shuffle that only counts as one if it is measured from the new spot.
    stall.observe(action, 10.5, 10, REACH);
    stall.observe(action, 10.625, 10, REACH);

    // Assert
    // the landed step wiped the earlier frame, and the shuffle after it counted against the new spot.
    expect(stalledAround(stall, 1)).toEqual([ true, false ]);
  });

  it('counts a step along y the same as a step along x', () =>
  {
    // Arrange
    const stall = new JABS_RepositionStall();
    const action = {};
    stall.observe(action, 10, 10, REACH);
    stall.observe(action, 10, 10, REACH);

    // Act
    // the x coordinate never changes, so only the y step can carry the battler clear.
    stall.observe(action, 10, 10.5, REACH);
    stall.observe(action, 10, 10.625, REACH);

    // Assert
    expect(stalledAround(stall, 1)).toEqual([ true, false ]);
  });

  it('counts every frame spent shuffling back and forth inside reach of where the battler last stood', () =>
  {
    // Arrange
    const stall = new JABS_RepositionStall();
    const action = {};
    stall.observe(action, 10, 10, REACH);

    // Act
    // a step forward and a step back, neither of them clear of the spot.
    stall.observe(action, 10.125, 10, REACH);
    stall.observe(action, 9.875, 10, REACH);

    // Assert
    expect(stalledAround(stall, 2)).toEqual([ true, false ]);
  });

  it('treats a step landing exactly on the edge of its reach as the same spot', () =>
  {
    // Arrange
    const stall = new JABS_RepositionStall();
    const action = {};
    stall.observe(action, 10, 10, REACH);

    // Act
    // exactly the reach away, which has to be cleared rather than met.
    stall.observe(action, 10.25, 10, REACH);

    // Assert
    expect(stalledAround(stall, 1)).toEqual([ true, false ]);
  });
});
//endregion plugins/abs/core/models/jabs-reposition-stall.test.js