//region plugins/__ca-mods/_component/game-map.test.js
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { installCaModsHostGlobals } from './fixtures/install-ca-mods-host-globals.js';

describe('CAMods Game_Map (real engine direct import)', () =>
{
  /** @type {import('vitest').Mock} */
  let originalSetupMock;

  /** The engine's own dice, restored by hand after any test that pins them. */
  let realRandomInt;

  beforeAll(async () =>
  {
    installCaModsHostGlobals();
    realRandomInt = Math.randomInt;

    await import('../../../../src/plugins/_base/core/_metadata/initialization.js');
    await import('../../../../src/plugins/__ca-mods/core/_metadata/initialization.js');

    // the real engine's setup() loads tilesets/events/etc from $dataMap- far more than this suite
    // needs to exercise. Stand in a trivial no-op so the alias __ca-mods captures has something
    // safe to call through to, and so we can assert the wrapping behavior in isolation.
    originalSetupMock = vi.fn();
    globalThis.Game_Map.prototype.setup = originalSetupMock;

    // the file under test- extends setup() and adds the named roll.
    await import('../../../../src/plugins/__ca-mods/core/objects/Game_Map.js');
  });

  afterAll(() =>
  {
    delete globalThis.PluginManager;
    delete globalThis.PluginMetadata;
    delete globalThis.__PLUGIN_NAME__;
    delete globalThis.__PLUGIN_VERSION__;
    delete globalThis.J;
  });

  afterEach(() =>
  {
    delete globalThis.$gameVariables;
    delete globalThis.$gameParty;
    Math.randomInt = realRandomInt;
  });

  describe('setup', () =>
  {
    it('calls the original setup with the same map, then rolls the named chance for it', () =>
    {
      // Arrange
      const map = Object.create(globalThis.Game_Map.prototype);
      map.rollNamedSpawnChance = vi.fn();

      // Act
      map.setup(7);

      // Assert- the roll comes after the original, once the map it is for has been set up.
      expect(originalSetupMock).toHaveBeenCalledWith(7);
      expect(map.rollNamedSpawnChance).toHaveBeenCalledTimes(1);
      const setupOrder = originalSetupMock.mock.invocationCallOrder.at(-1);
      const [ rollOrder ] = map.rollNamedSpawnChance.mock.invocationCallOrder;
      expect(rollOrder).toBeGreaterThan(setupOrder);
    });
  });

  describe('rollNamedSpawnChance', () =>
  {
    it('stores this map\'s roll in the named roll variable', () =>
    {
      // Arrange
      const map = Object.create(globalThis.Game_Map.prototype);
      map.namedSpawnRoll = () => 64;
      const setValue = vi.fn();
      globalThis.$gameVariables = { setValue };

      // Act
      map.rollNamedSpawnChance();

      // Assert
      expect(setValue).toHaveBeenCalledTimes(1);
      expect(setValue).toHaveBeenCalledWith(13, 64);
    });
  });

  describe('namedSpawnRoll', () =>
  {
    it('rolls 100 when the party carries a lure', () =>
    {
      // Arrange- the dice are pinned to their lowest, so 100 can only come from the lure.
      const map = Object.create(globalThis.Game_Map.prototype);
      globalThis.$gameParty = { hasNamedLure: () => true };
      Math.randomInt = () => 0;

      // Act
      const result = map.namedSpawnRoll();

      // Assert
      expect(result).toBe(100);
    });

    it('rolls from 1 to 100 when the party carries no lure', () =>
    {
      // Arrange
      const map = Object.create(globalThis.Game_Map.prototype);
      globalThis.$gameParty = { hasNamedLure: () => false };
      Math.randomInt = vi.fn(() => 41);

      // Act
      const result = map.namedSpawnRoll();

      // Assert- a die of 100 faces counts from 0, so the roll is moved up one to start at 1.
      expect(result).toBe(42);
      expect(Math.randomInt).toHaveBeenCalledWith(100);
    });
  });
});
//endregion plugins/__ca-mods/_component/game-map.test.js
