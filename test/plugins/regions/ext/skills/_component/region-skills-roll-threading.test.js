//region plugins/regions/ext/skills/_component/region-skills-roll-threading.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildFateBattlerStub } from '../../../../_base/core/_component/fixtures/install-jabs-fate.js';
import {
  installRegionsSkillsStackHostGlobals,
  setPluginContextToJBase,
  setPluginContextToJRegions,
  setPluginContextToJRegionsSkills,
} from '../../../_component/fixtures/install-regions-host-globals.js';

/**
 * Whose fate a region skill's roll weighs, through the real J-Base roll and the real J-ABS fate.
 *
 * A friendly region is the walker's own roll. A hostile region is harm from the ground, which only the walker's own
 * fate resists: every curse it carries is one more chance for the hazard to land, every lucky roll one more roll the
 * hazard has to pass, and a certain hazard needs no roll at all. The walker's battler-wide fate differs from anything
 * a skill would add, so a roll that read the wrong pair comes out different.
 */
describe('J-Regions-Skills roll threading (direct src import)', () =>
{
  let originalChanceIn100;

  /**
   * Every roll the dice were asked for, in order.
   * @type {object[]}
   */
  let calls;

  beforeAll(async () =>
  {
    vi.resetModules();

    installRegionsSkillsStackHostGlobals();

    setPluginContextToJBase();
    await import('../../../../../../src/plugins/_base/core/_metadata/initialization.js');

    ({ default: globalThis.RPGManager } = await import('../../../../../../src/plugins/_base/core/managers/RPGManager.js'));

    setPluginContextToJRegions();
    await import('../../../../../../src/plugins/regions/core/_metadata/initialization.js');
    await import('../../../../../../src/plugins/regions/core/objects/Game_Map.js');

    setPluginContextToJRegionsSkills();
    await import('../../../../../../src/plugins/regions/ext/skills/_metadata/initialization.js');
    await import('../../../../../../src/plugins/regions/ext/skills/objects/Game_Map.js');
    await import('../../../../../../src/plugins/regions/ext/skills/objects/Game_Character.js');
  });

  beforeEach(() =>
  {
    originalChanceIn100 = globalThis.RPGManager.chanceIn100;
    globalThis.$dataSkills = globalThis.$dataSkills || [];
    globalThis.$dataSkills[9] = { id: 9, note: '' };
    globalThis.$jabsEngine.__forceMapActionCalls = [];

    // the dice always land, and remember what they were asked.
    calls = [];
    globalThis.RPGManager.chanceIn100 = function(percent, rollForPositive, rollForNegative)
    {
      calls.push({ percent, rollForPositive, rollForNegative });
      return true;
    };
  });

  afterEach(() =>
  {
    globalThis.RPGManager.chanceIn100 = originalChanceIn100;
  });

  /**
   * Sets up a map carrying one region skill tag on region 4, cast as enemy 1.
   * @param {boolean} isFriendly Whether the tag is friendly to whoever stands on the region.
   * @param {number} chance The tag's chance, as a percent.
   */
  const setUpMapWithRegionSkill = (isFriendly, chance) =>
  {
    globalThis.$dataMap = { note: `<regionSkill:[4, 9, ${chance}, 1, ${isFriendly}]>` };
    const map = new globalThis.Game_Map();
    map.initialize();
    map.setup(1);
    globalThis.$gameMap = map;
  };

  /**
   * Stands a character on region 4, carrying the given battler.
   * @param {object} walkerBattler The battler standing on the region.
   * @returns {Game_Character} The character.
   */
  const buildWalker = walkerBattler =>
  {
    const targetJabsBattler = {
      getX: () => 3,
      getY: () => 8,
      getTeam: () => 0,
      getBattler: () => walkerBattler,
    };

    const character = new globalThis.Game_Character();
    character.initMembers();
    character.hasJabsBattler = () => true;
    character.getJabsBattler = () => targetJabsBattler;
    character.regionId = () => 4;
    return character;
  };

  it('rolls a friendly region as the walker\'s own roll, its fate counted once', () =>
  {
    // Arrange
    setUpMapWithRegionSkill(true, 100);
    const character = buildWalker(buildFateBattlerStub({
      getPositiveRollsForSkill: () => 2,
      getNegativeRollsForSkill: () => 1,
      getNegativeRolls: () => 6,
    }));

    // Act
    character.executeRegionSkills();

    // Assert
    expect(calls)
      .toEqual([ { percent: 100, rollForPositive: 3, rollForNegative: 1 } ]);
  });

  it('resists a hostile region with the walker\'s own fate, every curse a chance to land and every luck a roll to pass', () =>
  {
    // Arrange
    setUpMapWithRegionSkill(false, 60);
    const character = buildWalker(buildFateBattlerStub({
      getPositiveRolls: () => 2,
      getNegativeRolls: () => 3,
      getPositiveRollsForSkill: () => 20,
      getNegativeRollsForSkill: () => 10,
    }));

    // Act
    character.executeRegionSkills();

    // Assert: 1 + 3 curses as chances, then 2 lucky rolls as hurdles.
    expect(calls)
      .toEqual([ { percent: 60, rollForPositive: 4, rollForNegative: 2 } ]);
  });

  it('lands a hostile region on a very cursed walker without a roll', () =>
  {
    // Arrange
    setUpMapWithRegionSkill(false, 60);
    const character = buildWalker(buildFateBattlerStub({ isVeryCursed: () => true }));

    // Act
    character.executeRegionSkills();

    // Assert
    expect(calls)
      .toEqual([]);
    expect(globalThis.$jabsEngine.__forceMapActionCalls.length)
      .toBe(1);
  });

  it('lets a very lucky walker shake off a hostile region short of certain', () =>
  {
    // Arrange
    setUpMapWithRegionSkill(false, 60);
    const character = buildWalker(buildFateBattlerStub({ isVeryLucky: () => true }));

    // Act
    character.executeRegionSkills();

    // Assert
    expect(globalThis.$jabsEngine.__forceMapActionCalls.length)
      .toBe(0);
  });

  it('lands a certain hostile region on even a very lucky walker, with no roll', () =>
  {
    // Arrange
    setUpMapWithRegionSkill(false, 100);
    const character = buildWalker(buildFateBattlerStub({ isVeryLucky: () => true }));

    // Act
    character.executeRegionSkills();

    // Assert
    expect(calls)
      .toEqual([]);
    expect(globalThis.$jabsEngine.__forceMapActionCalls.length)
      .toBe(1);
  });

  it('lands a hostile region once a tick, whatever Accumulate Mode or Encore the walker carries', () =>
  {
    // Arrange
    setUpMapWithRegionSkill(false, 60);
    const character = buildWalker(buildFateBattlerStub({
      isAccumulating: () => true,
      getEncoreRepeats: () => 2,
    }));

    // Act
    character.executeRegionSkills();

    // Assert
    expect(globalThis.$jabsEngine.__forceMapActionCalls.length)
      .toBe(1);
  });
});
//endregion plugins/regions/ext/skills/_component/region-skills-roll-threading.test.js
