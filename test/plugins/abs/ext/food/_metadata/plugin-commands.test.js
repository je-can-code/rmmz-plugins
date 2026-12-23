//region plugins/abs/ext/food/_metadata/plugin-commands.test.js
import { beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * The command a story event feeds the party with.
 *
 * It is one line of delegation, so what is worth guarding is that the registration happened at all,
 * under the plugin's own name, and that the food the event named survives the trip as a number. RMMZ
 * hands every argument across as a string, and a resolver handed the string looks the item up, finds
 * nothing, and serves a meal that does nothing.
 */
describe('J-ABS-Food plugin commands', () =>
{
  const PLUGIN_NAME = 'J-ABS-Food';

  /**
   * Every command the ship registered, keyed by name.
   * @type {Map<string, Function>}
   */
  let registered;

  /**
   * The resolver the command hands off to, mocked whole: the handoff is the command's only job.
   * @type {{ feedLeader: import('vitest').Mock }}
   */
  let JABS_FoodChainResolver;

  /**
   * Runs a registered command the way `PluginManager` would.
   * @param {string} commandName The command to run.
   * @param {object} args The stringy arguments RMMZ hands over.
   */
  const runCommand = (commandName, args) => registered.get(commandName)
    .call(null, args);

  beforeAll(async () =>
  {
    vi.resetModules();

    registered = new Map();

    globalThis.PluginManager = {
      parameters: () => ({}),
      registerCommand: (pluginName, commandName, callback) =>
      {
        // capturing the plugin name alongside the callback is what makes the registration itself
        // checkable - a command registered under the wrong name is never reachable in-game.
        registered.set(commandName, callback);
        registered.set(`${commandName}:plugin`, pluginName);
      },
    };

    globalThis.J = { ABS: { EXT: { FOOD: { Metadata: { name: PLUGIN_NAME } } } } };

    vi.doMock('../../../../../../src/plugins/abs/ext/food/models/JABS_FoodChainResolver.js', () => ({
      default: { feedLeader: vi.fn() },
    }));

    ({ default: JABS_FoodChainResolver } = await import(
      '../../../../../../src/plugins/abs/ext/food/models/JABS_FoodChainResolver.js'));

    await import('../../../../../../src/plugins/abs/ext/food/_metadata/pluginCommands.js');
  });

  describe('registration', () =>
  {
    it('registers eat-food under the plugin\'s own name', () =>
    {
      // Arrange
      // Act
      // Assert: `registerCommand` matches on the name RMMZ knows the plugin by, so a mismatch here
      // means the command exists in the editor and does nothing when the event runs it.
      expect(registered.get('eat-food:plugin'))
        .toBe(PLUGIN_NAME);
    });
  });

  describe('eat-food', () =>
  {
    it('feeds the leader the food the event named, as a number', () =>
    {
      // Arrange
      // Act
      runCommand('eat-food', { itemId: '518' });

      // Assert- the number the database is indexed by, never the string the editor stored.
      expect(JABS_FoodChainResolver.feedLeader)
        .toHaveBeenCalledWith(518);
    });
  });
});
//endregion plugins/abs/ext/food/_metadata/plugin-commands.test.js