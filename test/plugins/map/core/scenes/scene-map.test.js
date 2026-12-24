//region plugins/map/core/scenes/scene-map.test.js
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { installMinimalDatabase, installRmmzViewLayer } from '../../../../setup/rmmz-view-harness.js';

// the minimap's own drawing caches a whole map's passability, which has no bearing on where it sits.
vi.mock('../../../../../src/plugins/map/core/sprites/Sprite_MiniMap.js', () => ({
  default: class Sprite_MiniMap extends globalThis.Sprite {},
}));

/**
 * Where the minimap lands among the map scene's children, and whether it starts out shown.
 *
 * Draw order in a scene is child order, so where the minimap goes is an index relative to the window
 * layer the engine already added. Everything here is the real scene and the real window layer; only the
 * spriteset is a stand-in, since building a real one needs a whole map and its order is all that matters.
 */
describe('Scene_Map minimap layering (real view layer)', () =>
{
  beforeAll(async () =>
  {
    // the real view layer, so the scene and its window layer are the engine's own.
    installRmmzViewLayer();
    installMinimalDatabase();

    globalThis.J = {
      BASE: {
        Aliased: {
          Scene_Base: new Map(),
        },
      },
      MAP: {
        Aliased: {
          Scene_Map: new Map(),
        },
      },
    };

    // J-Base's window layer accessor and member hooks, then the minimap's scene wiring itself.
    await import('../../../../../src/plugins/_base/core/scenes/Scene_Base.js');
    await import('../../../../../src/plugins/map/core/scenes/Scene_Map.js');
  });

  /**
   * Builds a map scene holding a stand-in spriteset and the real window layer, in the engine's order.
   * @param {boolean} isBlocked Whether the current map blocks the minimap.
   * @returns {{scene: Scene_Map, spriteset: Sprite}}
   */
  const aSceneReadyForTheMinimap = isBlocked =>
  {
    // the player's preference says shown, so only the map's own block can hide it.
    globalThis.$gameSystem.isMinimapVisible = () => true;
    globalThis.$gameMap.isMinimapBlocked = () => isBlocked;

    // the spriteset first and the window layer after it, exactly as createDisplayObjects adds them.
    const scene = new globalThis.Scene_Map();
    const spriteset = new globalThis.Sprite();
    scene.addChild(spriteset);
    scene.createWindowLayer();

    return {
      scene,
      spriteset,
    };
  };

  it('slips the minimap in above the spriteset and beneath the window layer', () =>
  {
    // Arrange
    const { scene, spriteset } = aSceneReadyForTheMinimap(false);

    // Act
    scene.createMiniMap();

    // Assert - the spriteset, then the minimap, then the window layer, and nothing else.
    const order = [ spriteset, scene.getMiniMap(), scene.windowLayer() ]
      .map(child => scene.children.indexOf(child));
    expect(order).toEqual([ 0, 1, 2 ]);
    expect(scene.children.length).toBe(3);
  });

  it('starts shown when the player wants it and the map allows it', () =>
  {
    // Arrange
    const { scene } = aSceneReadyForTheMinimap(false);

    // Act
    scene.createMiniMap();

    // Assert
    expect(scene.getMiniMap().visible).toBe(true);
  });

  it('starts hidden on a map that blocks it, whatever the player wants', () =>
  {
    // Arrange
    const { scene } = aSceneReadyForTheMinimap(true);

    // Act
    scene.createMiniMap();

    // Assert - hidden, yet still placed beneath the windows for whenever it is shown again.
    expect(scene.getMiniMap().visible).toBe(false);
    expect(scene.children.indexOf(scene.getMiniMap())).toBe(1);
  });
});
//endregion plugins/map/core/scenes/scene-map.test.js
