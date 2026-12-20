//region plugins/extend/core/register-extend-save-codecs.test.js
import { describe, expect, it } from 'vitest';

import { installSaveRegistrationRealm } from '../../../setup/install-save-registration-realm.js';

describe('registerExtendSaveCodecs', () =>
{
  /**
   * A stand-in for the one host this module declares against. The declaration is filed against the
   * constructor itself and its factory reads nothing off the instance, so nothing of the real item
   * participates here.
   */
  class Game_Item
  {
  }

  /**
   * Imports the registration module into a realm with or without the save extension present.
   * @param {boolean} saveExtensionInstalled Whether J-Base-Save is loaded in the realm.
   * @returns {Promise<Object<string, Function>>} The transients declared against the item afterward.
   */
  const itemTransientsAfterImport = async saveExtensionInstalled =>
  {
    // the item is registered either way, so the absent arm proves the module chose not to extend it
    // rather than merely surviving a host nobody registered.
    const { SerializableRegistry } = await installSaveRegistrationRealm({
      saveExtensionInstalled,
      hosts: [ Game_Item ],
    });

    await import('../../../../src/plugins/extend/core/registerExtendSaveCodecs.js');

    return SerializableRegistry.registrations()
      .get(Game_Item)
      .transients;
  };

  it('keeps the carried object out of the savefile, coming back as nothing carried', async () =>
  {
    // Arrange
    const transients = await itemTransientsAfterImport(true);

    // Act
    const factory = transients._item;

    // Assert- declared, and its cold value is the null the item's own read treats as nothing carried.
    expect(factory).toEqual(expect.any(Function));
    expect(factory()).toBeNull();
  });

  it('declares nothing when the save extension is absent', async () =>
  {
    // Arrange
    const transients = await itemTransientsAfterImport(false);

    // Act
    const factory = transients._item;

    // Assert- without J-Base-Save nothing registers the item in game, so extending it would throw.
    expect(factory).toBeUndefined();
  });
});
//endregion plugins/extend/core/register-extend-save-codecs.test.js