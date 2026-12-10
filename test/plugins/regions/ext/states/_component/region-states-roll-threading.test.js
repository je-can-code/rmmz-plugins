//region plugins/regions/ext/states/_component/region-states-roll-threading.test.js
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildFateBattlerStub } from '../../../../_base/core/_component/fixtures/install-jabs-fate.js';
import {
  installRegionsStatesStackHostGlobals,
  setPluginContextToJBase,
  setPluginContextToJRegions,
  setPluginContextToJRegionsStates,
} from '../../../_component/fixtures/install-regions-host-globals.js';

/**
 * A region's state meets the walker's own resistances, and the walker's fate decides the rest: a helpful state is one
 * the walker gives itself, its fate counted once, while a harmful state is harm from the ground, which the walker's
 * fate resists, every curse a chance for it to land and every lucky roll a roll it has to pass. The map parsing, the
 * region lookup and the shared roll are all the real ones; only the dice at the very end are recorded instead of
 * thrown.
 */
describe('J-Regions-States roll threading (direct src import)', () =>
{
  /**
   * J-Base's own proc count, put back after every test so a recording never outlives the test that installed it.
   * @type {Function}
   */
  let originalResolveProcCount;

  /**
   * J-Base's own dice, put back after every test for the same reason.
   * @type {Function}
   */
  let originalChanceIn100;

  beforeAll(async () =>
  {
    vi.resetModules();

    installRegionsStatesStackHostGlobals();

    setPluginContextToJBase();
    await import('../../../../../../src/plugins/_base/core/_metadata/initialization.js');

    ({ default: globalThis.RPGManager } = await import(
      '../../../../../../src/plugins/_base/core/managers/RPGManager.js'));

    setPluginContextToJRegions();
    await import('../../../../../../src/plugins/regions/core/_metadata/initialization.js');
    await import('../../../../../../src/plugins/regions/core/objects/Game_Map.js');

    setPluginContextToJRegionsStates();
    await import('../../../../../../src/plugins/regions/ext/states/_metadata/initialization.js');
    await import('../../../../../../src/plugins/regions/ext/states/objects/Game_Map.js');
    await import('../../../../../../src/plugins/regions/ext/states/objects/Game_Character.js');
  });

  beforeEach(() =>
  {
    originalResolveProcCount = globalThis.RPGManager.resolveProcCount;
    originalChanceIn100 = globalThis.RPGManager.chanceIn100;
  });

  afterEach(() =>
  {
    globalThis.RPGManager.resolveProcCount = originalResolveProcCount;
    globalThis.RPGManager.chanceIn100 = originalChanceIn100;
  });

  it('rolls harm as the ground\'s and help as the walker\'s own, each against the walker\'s own resistances', () =>
  {
    // Arrange: region 7 carries two tags. State 12 at 40% meets the walker's State Rate of 0.5 and a
    // <stateTypeResist:[cc, 25]> of 0.75 for it, while state 13 at 80% meets no resistance at all- so a roll that
    // read the wrong state's rates, or a chance converted as though it were a fraction, shows on one of the two.
    globalThis.$dataMap = { note: '<regionAddState:[7, 12, 40, 0]>\n<regionAddState:[7, 13, 80, 0]>' };
    const map = new globalThis.Game_Map();
    map.initialize();
    map.setup(1);
    globalThis.$gameMap = map;

    // the walker's luck is far from nothing and its battler-wide fate differs from anything a skill would add, so a
    // roll that held luck over itself or read a skill's rolls shows in what reaches the dice. One state reads as harm
    // and the other as help, so fate weighed on the wrong side shows on either roll.
    const battler = buildFateBattlerStub({
      luk: 110,
      stateRate: stateId => (stateId === 12
        ? 0.5
        : 1),
      stateTypeResistRate: stateId => (stateId === 12
        ? 0.75
        : 1),
      state: stateId => ({
        id: stateId,
        isNegativeType: () => stateId === 12,
        isImmuneToFate: () => false,
      }),
      getPositiveRolls: () => 4,
      getNegativeRolls: () => 2,
      getPositiveRollsForSkill: () => 7,
      getNegativeRollsForSkill: () => 9,
    });

    const character = new globalThis.Game_Character();
    character.initMembers();
    character.hasJabsBattler = () => true;
    character.getJabsBattler = () => ({ getBattler: () => battler });
    character.regionId = () => 7;
    character.requestAnimation = () => {};

    // the dice are J-Base's and covered there; a count of zero and a missed roll keep either state from applying.
    const resolveProcCount = vi.fn(() => 0);
    globalThis.RPGManager.resolveProcCount = resolveProcCount;
    const chanceIn100 = vi.fn(() => false);
    globalThis.RPGManager.chanceIn100 = chanceIn100;

    // Act
    character.applyRegionStates();

    // Assert: 40 x 0.5 x 0.75 rounds to 15 for the harm, rolled once against the walker's fate as its resistance: one
    // chance plus its two curses, then its four lucky rolls as hurdles.
    expect(chanceIn100.mock.calls)
      .toEqual([ [ 15, 3, 4 ] ]);

    // 80 meets nothing for the help, the walker's own roll: one chance plus its four lucky rolls, then its two curses.
    expect(resolveProcCount.mock.calls)
      .toEqual([ [ battler, 80, 5, 2 ] ]);

    // the walker's own fate overrides, Accumulate Mode and Encore count the help's landings, not a lookalike's.
    const [ [ positiveRoller ] ] = resolveProcCount.mock.calls;
    expect(positiveRoller)
      .toBe(battler);
  });
});
//endregion plugins/regions/ext/states/_component/region-states-roll-threading.test.js
