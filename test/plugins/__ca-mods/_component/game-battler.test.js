//region plugins/__ca-mods/_component/game-battler.test.js
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { installCaModsHostGlobals } from './fixtures/install-ca-mods-host-globals.js';

describe('CAMods Game_Battler (real engine direct import)', () =>
{
  beforeAll(async () =>
  {
    installCaModsHostGlobals();

    await import('../../../../src/plugins/_base/core/_metadata/initialization.js');
    ({ default: globalThis.RPGManager } = await import('../../../../src/plugins/_base/core/managers/RPGManager.js'));
    await import('../../../../src/plugins/__ca-mods/core/_metadata/initialization.js');

    // the file under test- adds hasNamedLure onto the real, engine-provided Game_Battler.prototype.
    await import('../../../../src/plugins/__ca-mods/core/objects/Game_Battler.js');
  });

  beforeEach(() =>
  {
    globalThis.RPGManager.clearCache();
  });

  afterAll(() =>
  {
    delete globalThis.PluginManager;
    delete globalThis.PluginMetadata;
    delete globalThis.__PLUGIN_NAME__;
    delete globalThis.__PLUGIN_VERSION__;
    delete globalThis.RPGManager;
    delete globalThis.J;
  });

  /**
   * Builds a real actor whose sources carry the given notes, one source per note.
   * @param {string[]} notes The note on each source the actor carries.
   * @returns {Game_Actor}
   */
  function actorCarrying(...notes)
  {
    const actor = Object.create(globalThis.Game_Actor.prototype);
    actor.getAllNotes = () => notes.map(note => ({ note }));
    return actor;
  }

  describe('hasNamedLure', () =>
  {
    it('is true when any one of the battler\'s sources carries the lure', () =>
    {
      // Arrange- the lure sits on the last source, behind two that do not carry it.
      const actor = actorCarrying('<named>', '<mutantDamage:100>', '<namedLure>');

      // Act
      const result = actor.hasNamedLure();

      // Assert
      expect(result).toBe(true);
    });

    it('is false when none of its sources carry the lure, even ones carrying tags that look like it', () =>
    {
      // Arrange- <named> is the start of the lure's name, and <namedLures> runs past its end.
      const actor = actorCarrying('<named>', '<namedLures>');

      // Act
      const result = actor.hasNamedLure();

      // Assert
      expect(result).toBe(false);
    });
  });
});
//endregion plugins/__ca-mods/_component/game-battler.test.js
