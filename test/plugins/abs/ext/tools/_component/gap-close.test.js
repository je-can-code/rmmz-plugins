//region plugins/abs/ext/tools/_component/gap-close.test.js
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { installAbsHostGlobals, setPluginContextToJAbs, setPluginContextToJBase } from '../../../_component/fixtures/install-abs-host-globals.js';
import { setPluginContextToJabsTools } from './fixtures/install-abs-tools-host-globals.js';
import { installPluginManagerWithParams } from '../../../../../setup/install-plugin-manager-with-params.js';

/**
 * Builds a minimal note-source stub carrying the given tag string.
 * @param {string} note
 * @returns {object}
 */
function buildSkillRow(note)
{
  const row = Object.create(globalThis.RPG_Skill.prototype);
  row.id = 1;
  row.note = note;
  row.meta = {};
  row._original = function() { return this; };
  return row;
}

/**
 * Builds a plain duck-typed "character" carrying only what gap-close touches.
 * @param {object} [overrides]
 * @returns {object}
 */
function buildCharacter(overrides = {})
{
  return {
    x: 0,
    y: 0,
    isMoving: () => false,
    getEffectiveRadius: () => 0,
    getBodyBox()
    {
      // a square around the middle of its tile, the body pixel movement gives anyone without a hitbox.
      const half = this.getEffectiveRadius();
      const centerX = this.x + 0.5;
      const centerY = this.y + 0.5;
      return { left: centerX - half, top: centerY - half, right: centerX + half, bottom: centerY + half };
    },
    canLandAt: () => true,
    canReachTileDelta: () => true,
    lastJump: null,
    jump(dx, dy)
    {
      this.lastJump = [ dx, dy ];
    },
    lastLocate: null,
    locate(x, y)
    {
      this.lastLocate = [ x, y ];
    },
    lastGlide: null,
    glideTo(dx, dy)
    {
      this.lastGlide = [ dx, dy ];
    },
    deltaXFrom(x0)
    {
      return this.x - x0;
    },
    deltaYFrom(y0)
    {
      return this.y - y0;
    },
    gapCloseKey: () => null,
    ...overrides,
  };
}

/**
 * Builds a real JABS_Battler-backed duck object with only the fields gap-close touches.
 * @param {object} character
 * @param {object} [fields]
 * @returns {object}
 */
function buildJabsBattler(character, fields = {})
{
  const battler = Object.create(globalThis.JABS_Battler.prototype);
  battler.initGeneralInfo();
  battler.getCharacter = () => character;
  battler.getX = () => character.x;
  battler.getY = () => character.y;
  battler.isEvent = () => false;
  battler.getBattler = () => ({ gapCloseKey: () => null, gapCloseEndSkillIds: () => [] });
  Object.assign(battler, fields);
  return battler;
}

describe('J-ABS-Tools gap close (direct src import)', () =>
{
  beforeAll(async () =>
  {
    vi.resetModules();

    installAbsHostGlobals();

    setPluginContextToJBase();
    await import('../../../../../../src/plugins/_base/core/_metadata/initialization.js');

    ({ default: globalThis.RPGManager } = await import('../../../../../../src/plugins/_base/core/managers/RPGManager.js'));
    ({ default: globalThis.RPG_Skill } = await import('../../../../../../src/plugins/_base/core/database/implementations/RPG_Skill.js'));

    setPluginContextToJAbs();
    await import('../../../../../../src/plugins/abs/core/_metadata/initialization.js');

    await import('../../../../../../src/plugins/abs/core/objects/Game_CharacterBase.js');
    await import('../../../../../../src/plugins/abs/core/database/RPG_Skill.js');
    ({ default: globalThis.JABS_Battler } = await import('../../../../../../src/plugins/abs/core/models/JABS_Battler.js'));

    installPluginManagerWithParams(globalThis, 'J-ABS-Tools', {});

    setPluginContextToJabsTools();
    await import('../../../../../../src/plugins/abs/ext/tools/_metadata/initialization.js');

    // patches globalThis.JABS_Battler.prototype with gap-close methods, no vm involved.
    await import('../../../../../../src/plugins/abs/ext/tools/_models/JABS_Battler.js');

    // patches globalThis.RPG_Skill.prototype with jabsGapCloseMode/jabsGapClosePosition/etc.
    await import('../../../../../../src/plugins/abs/ext/tools/database/RPG_Skill.js');
  });

  beforeEach(() =>
  {
    globalThis.RPGManager.clearCache();
    globalThis.Math.sqrt = Math.sqrt;
    globalThis.$jabsEngine = { forceMapAction: vi.fn() };
  });

  describe('gap-closing state flags', () =>
  {
    it('initGeneralInfo seeds the gap-close state', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      expect(battler.isGapClosing()).toBe(false);
      expect(battler.gapCloseDestination()).toEqual([ 0, 0 ]);
    });

    it('beginGapClosing/endGapClosing/isGapClosing round-trip', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      battler.beginGapClosing();
      expect(battler.isGapClosing()).toBe(true);
      battler.endGapClosing();
      expect(battler.isGapClosing()).toBe(false);
    });

    it('setGapCloseDestination/gapCloseDestination round-trip', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      battler.setGapCloseDestination([ 3, 4 ]);
      expect(battler.gapCloseDestination()).toEqual([ 3, 4 ]);
    });

    it('hasGapCloseDestination is false at [0, 0]', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      expect(battler.hasGapCloseDestination()).toBe(false);
    });

    it('hasGapCloseDestination is true once a nonzero destination is set', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      battler.setGapCloseDestination([ 1, 0 ]);
      expect(battler.hasGapCloseDestination()).toBe(true);
    });

    it('hasGapCloseDestination is true for a purely vertical destination', () =>
    {
      // only the origin tile counts as "no destination"- a destination sitting on the X axis
      // origin is still a real place to travel to, so each axis has to be checked on its own.
      const battler = buildJabsBattler(buildCharacter());
      battler.setGapCloseDestination([ 0, 5 ]);
      expect(battler.hasGapCloseDestination()).toBe(true);
    });

    it('clearGapCloseDestination resets back to [0, 0]', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      battler.setGapCloseDestination([ 5, 5 ]);
      battler.clearGapCloseDestination();
      expect(battler.gapCloseDestination()).toEqual([ 0, 0 ]);
    });
  });

  describe('update/updateGapClosing', () =>
  {
    it('update performs original logic then updates gap closing', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      const originalUpdate = vi.fn();
      globalThis.J.ABS.EXT.TOOLS.Aliased.JABS_Battler.set('update', originalUpdate);
      const spy = vi.spyOn(battler, 'updateGapClosing');

      battler.update();

      expect(originalUpdate).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledTimes(1);
      spy.mockRestore();
    });

    it('does nothing when not currently gap closing', () =>
    {
      // Arrange- a leftover destination the battler is already standing on. every downstream
      // condition (valid destination, arrival, no longer moving) reads as "finish now", so the
      // gap-closing flag is the only thing that can be holding the landing back.
      const character = buildCharacter({ x: 5, y: 5 });
      const battler = buildJabsBattler(character);
      battler.setGapCloseDestination([ 5, 5 ]);
      const finishSpy = vi.spyOn(battler, 'onGapCloseFinished')
        .mockImplementation(() => {});

      // Act
      battler.updateGapClosing();

      // Assert
      expect(finishSpy).not.toHaveBeenCalled();
      expect(battler.gapCloseDestination()).toEqual([ 5, 5 ]);
      expect(battler.isGapClosing()).toBe(false);
      finishSpy.mockRestore();
    });

    it('stops gap closing when the destination becomes invalid mid-flight', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      battler.beginGapClosing();
      // no destination was ever set (still [0,0]) -> hasGapCloseDestination is false.
      const finishSpy = vi.spyOn(battler, 'onGapCloseFinished')
        .mockImplementation(() => {});

      battler.updateGapClosing();

      // an aborted gap close is not an arrival- the landing hook must not fire, or a skill with
      // <thisOnGapCloseEnd> would pay out for a jump that never happened.
      expect(finishSpy).not.toHaveBeenCalled();
      expect(battler.isGapClosing()).toBe(false);
      expect(battler.gapCloseDestination()).toEqual([ 0, 0 ]);
      finishSpy.mockRestore();
    });

    it('finishes gap closing once the destination is reached', () =>
    {
      const character = buildCharacter({ x: 1, y: 0 });
      const battler = buildJabsBattler(character);
      battler.beginGapClosing();
      battler.setGapCloseDestination([ 1, 0 ]);
      const finishSpy = vi.spyOn(battler, 'onGapCloseFinished')
        .mockImplementation(() => {});

      battler.updateGapClosing();

      expect(finishSpy).toHaveBeenCalledTimes(1);
      expect(battler.isGapClosing()).toBe(false);
      expect(battler.gapCloseDestination()).toEqual([ 0, 0 ]);
      finishSpy.mockRestore();
    });

    it('keeps gap closing while a valid destination has not yet been reached', () =>
    {
      const character = buildCharacter({ x: 0, y: 0 });
      const battler = buildJabsBattler(character);
      battler.beginGapClosing();
      battler.setGapCloseDestination([ 10, 0 ]);

      battler.updateGapClosing();

      expect(battler.isGapClosing()).toBe(true);
    });
  });

  describe('isGapClosable', () =>
  {
    it('returns the battler\'s own gap close key when present', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      battler.getBattler = () => ({ gapCloseKey: () => 'boss-key' });

      expect(battler.isGapClosable()).toBe('boss-key');
    });

    it('falls back to the event\'s gap close key for an event-based battler', () =>
    {
      const character = buildCharacter({ gapCloseKey: () => 'event-key' });
      const battler = buildJabsBattler(character);
      battler.getBattler = () => ({ gapCloseKey: () => null });
      battler.isEvent = () => true;

      expect(battler.isGapClosable()).toBe('event-key');
    });

    it('never consults the event comments for a battler that is not an event', () =>
    {
      // Arrange- the character does carry a key, so reading it would be visible. only the
      // event check stands between the caller and that value.
      const character = buildCharacter({ gapCloseKey: () => 'event-key' });
      const battler = buildJabsBattler(character);
      battler.getBattler = () => ({ gapCloseKey: () => null });
      battler.isEvent = () => false;

      // Act & Assert
      expect(battler.isGapClosable()).toBeNull();
    });

    it('returns null when neither the battler nor the event carries a key', () =>
    {
      const character = buildCharacter({ gapCloseKey: () => null });
      const battler = buildJabsBattler(character);
      battler.getBattler = () => ({ gapCloseKey: () => null });
      battler.isEvent = () => true;

      expect(battler.isGapClosable()).toBeNull();
    });
  });

  describe('gapCloseToTarget', () =>
  {
    it('does nothing when already gap closing', () =>
    {
      const character = buildCharacter();
      const battler = buildJabsBattler(character);
      battler.beginGapClosing();
      const action = { getBaseSkill: () => buildSkillRow('<gapCloseMode:jump>') };

      battler.gapCloseToTarget(action, buildJabsBattler(buildCharacter({ x: 5, y: 0 })));

      expect(character.lastJump).toBeNull();
    });

    it('refuses to gap close when respectTerrain is set and the path is unreachable', () =>
    {
      const character = buildCharacter({ canReachTileDelta: () => false });
      const battler = buildJabsBattler(character);
      const action = { getBaseSkill: () => buildSkillRow('<respectTerrain>') };

      battler.gapCloseToTarget(action, buildJabsBattler(buildCharacter({ x: 5, y: 0 })));

      expect(character.lastJump).toBeNull();
      expect(battler.isGapClosing()).toBe(false);
    });

    it('jumps to the target by default (jump mode, same position)', () =>
    {
      const character = buildCharacter({ x: 0, y: 0 });
      const battler = buildJabsBattler(character);
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0 }));
      const action = { getBaseSkill: () => buildSkillRow('') };

      battler.gapCloseToTarget(action, target);

      expect(character.lastJump).toEqual([ 5, 0 ]);
      expect(battler.isGapClosing()).toBe(true);
      expect(battler.gapCloseDestination()).toEqual([ 5, 0 ]);
    });

    it('blinks (locates) to the target when gapCloseMode is blink', () =>
    {
      const character = buildCharacter({ x: 0, y: 0 });
      const battler = buildJabsBattler(character);
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0 }));
      const action = { getBaseSkill: () => buildSkillRow('<gapCloseMode:blink>') };

      battler.gapCloseToTarget(action, target);

      expect(character.lastLocate).toEqual([ 5, 0 ]);
      expect(character.lastJump).toBeNull();
    });

    it('glides (travels) to the target when gapCloseMode is travel', () =>
    {
      const character = buildCharacter({ x: 0, y: 0 });
      const battler = buildJabsBattler(character);
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0 }));
      const action = { getBaseSkill: () => buildSkillRow('<gapCloseMode:travel>') };

      battler.gapCloseToTarget(action, target);

      expect(character.lastGlide).toEqual([ 5, 0 ]);
      expect(character.lastJump).toBeNull();
    });

    it('stamps the initiating skill id for the landing hook to read', () =>
    {
      const character = buildCharacter({ x: 0, y: 0 });
      const battler = buildJabsBattler(character);
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0 }));
      const skill = buildSkillRow('');
      skill.id = 42;
      const action = { getBaseSkill: () => skill };

      battler.gapCloseToTarget(action, target);

      expect(battler._gapCloseSourceSkillId).toBe(42);
    });

    it('proceeds with the jump when respectTerrain is set and the path is reachable', () =>
    {
      const character = buildCharacter({ x: 0, y: 0, canReachTileDelta: () => true });
      const battler = buildJabsBattler(character);
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0 }));
      const action = { getBaseSkill: () => buildSkillRow('<respectTerrain>') };

      battler.gapCloseToTarget(action, target);

      expect(character.lastJump).toEqual([ 5, 0 ]);
    });
  });

  describe('onGapCloseFinished', () =>
  {
    it('does nothing when no skills are registered to fire on landing', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      battler.onGapCloseFinished();
      expect(globalThis.$jabsEngine.forceMapAction).not.toHaveBeenCalled();
    });

    it('force-executes every registered skill from this battler\'s position', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      battler.resolveGapCloseEndSkillIds = () => [ 10, 11 ];

      battler.onGapCloseFinished();

      expect(globalThis.$jabsEngine.forceMapAction).toHaveBeenCalledWith(battler, 10);
      expect(globalThis.$jabsEngine.forceMapAction).toHaveBeenCalledWith(battler, 11);
    });
  });

  describe('resolveGapCloseEndSkillIds', () =>
  {
    it('is empty when there is no initiating skill and no battler-side tags', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      globalThis.$dataSkills = [];

      expect(battler.resolveGapCloseEndSkillIds()).toEqual([]);
    });

    it('merges ids from the initiating skill\'s thisOnGapCloseEnd with the battler\'s own gapCloseEndSkillIds', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      battler._gapCloseSourceSkillId = 7;
      const sourceSkill = buildSkillRow('<thisOnGapCloseEnd:[1, 2]>');
      globalThis.$dataSkills = [];
      globalThis.$dataSkills[7] = sourceSkill;
      battler.getBattler = () => ({ gapCloseEndSkillIds: () => [ 3, 4 ] });

      expect(battler.resolveGapCloseEndSkillIds()).toEqual([ 1, 2, 3, 4 ]);
    });
  });

  describe('determineGapCloseCoordinates', () =>
  {
    it('lands directly on the target\'s tile for "same" position', () =>
    {
      const battler = buildJabsBattler(buildCharacter({ x: 0, y: 0 }));
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0 }));

      const [ dx, dy ] = battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Same);

      expect(dx).toBeCloseTo(5);
      expect(dy).toBeCloseTo(0);
    });

    it('lands short of the target for "infront" position', () =>
    {
      // Arrange- two one-tile bodies five tiles apart.
      const battler = buildJabsBattler(buildCharacter({ x: 0, y: 0, getEffectiveRadius: () => 0.5 }));
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0, getEffectiveRadius: () => 0.5 }));

      // Act
      const [ dx, dy ] = battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Infront);

      // Assert- flush against the near edge: five tiles, less both half bodies, less the gap.
      expect(dx).toBeCloseTo(3.95);
      expect(dy).toBeCloseTo(0);
    });

    it('lands beyond the target for "behind" position', () =>
    {
      // Arrange
      const battler = buildJabsBattler(buildCharacter({ x: 0, y: 0, getEffectiveRadius: () => 0.5 }));
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0, getEffectiveRadius: () => 0.5 }));

      // Act
      const [ dx ] = battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Behind);

      // Assert- flush against the far edge: five tiles, plus both half bodies, plus the gap.
      expect(dx).toBeCloseTo(6.05);
    });

    it('offsets along Y when the approach is purely vertical', () =>
    {
      // Arrange- the horizontal cases above leave the Y half of the math at zero, where a broken vertical
      // half is indistinguishable from a working one; a vertical approach forces it to carry the offset.
      const battler = buildJabsBattler(buildCharacter({ x: 0, y: 0, getEffectiveRadius: () => 0.5 }));
      const target = buildJabsBattler(buildCharacter({ x: 0, y: 5, getEffectiveRadius: () => 0.5 }));

      // Act
      const [ dx, dy ] = battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Infront);

      // Assert
      expect(dx).toBeCloseTo(0);
      expect(dy).toBeCloseTo(3.95);
    });

    it('returns [0, 0] when the caster is already on the target\'s tile (zero magnitude)', () =>
    {
      // Arrange
      const battler = buildJabsBattler(buildCharacter({ x: 5, y: 5 }));
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 5 }));

      // Act
      const [ dx, dy ] = battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Infront);

      // Assert
      expect(dx).toBe(0);
      expect(dy).toBe(0);
    });

    it('returns [0, 0] for "behind" too when the caster is already on the target\'s tile, having no line to follow', () =>
    {
      // Arrange
      const battler = buildJabsBattler(buildCharacter({ x: 5, y: 5 }));
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 5 }));

      // Act
      const result = battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Behind);

      // Assert
      expect(result).toEqual([ 0, 0 ]);
    });

    it('hops in place for "infront" when the caster already rests against the target', () =>
    {
      // Arrange- side by side, so the near edge is where the caster already stands.
      const battler = buildJabsBattler(buildCharacter({ x: 4, y: 0, getEffectiveRadius: () => 0.5 }));
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0, getEffectiveRadius: () => 0.5 }));

      // Act
      const result = battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Infront);

      // Assert
      expect(result).toEqual([ 0, 0 ]);
    });

    it('still crosses to the far edge for "behind" when the caster already rests against the target', () =>
    {
      // Arrange
      const battler = buildJabsBattler(buildCharacter({ x: 4, y: 0, getEffectiveRadius: () => 0.5 }));
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0, getEffectiveRadius: () => 0.5 }));

      // Act
      const [ dx, dy ] = battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Behind);

      // Assert
      expect(dx).toBeCloseTo(2.05);
      expect(dy).toBeCloseTo(0);
    });

    it('moves forward to the feet of a tall body approached from below, never back out to its longest side', () =>
    {
      // Arrange- a body six wide and four tall standing on its feet at y 4, with the caster a tile and a half
      // beneath them: well inside half its longest side, which is where a radius would put its edge.
      const battler = buildJabsBattler(buildCharacter({ x: 2.5, y: 5, getEffectiveRadius: () => 0.3 }));
      const tallCharacter = buildCharacter({ getBodyBox: () => ({ left: 0, top: 0, right: 6, bottom: 4 }) });
      const target = buildJabsBattler(tallCharacter);

      // Act
      const [ dx, dy ] = battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Infront);

      // Assert- up toward the feet, stopping flush beneath them.
      expect(dx).toBeCloseTo(0);
      expect(dy).toBeCloseTo(-1.15);
    });

    it('asks whether the caster can land at the ideal spot, and with the ground it shares with the target', () =>
    {
      // Arrange
      const character = buildCharacter({ x: 0, y: 0, getEffectiveRadius: () => 0.5, canLandAt: vi.fn(() => true) });
      const battler = buildJabsBattler(character);
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0, getEffectiveRadius: () => 0.5 }));

      // Act
      battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Infront);

      // Assert- its body at the near edge, reaching across the gap into the target.
      const [ [ x, y, reach ] ] = character.canLandAt.mock.calls;
      expect(x).toBeCloseTo(3.95);
      expect(y).toBeCloseTo(0);
      expect(reach.left).toBeCloseTo(3.95);
      expect(reach.top).toBeCloseTo(0);
      expect(reach.right).toBeCloseTo(5.05);
      expect(reach.bottom).toBeCloseTo(1);
    });

    it('slides around the target\'s edge to the nearest spot the caster can land on when the ideal one is walled', () =>
    {
      // Arrange- only spots at least a fifth of a tile above the caster's row can be stood on.
      const character = buildCharacter({
        x: 0,
        y: 0,
        getEffectiveRadius: () => 0.5,
        canLandAt: vi.fn((x, y) => y < -0.2),
      });
      const battler = buildJabsBattler(character);
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0, getEffectiveRadius: () => 0.5 }));

      // Act
      const [ dx, dy ] = battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Infront);

      // Assert- one quarter-tile step up the target's near side, after the ideal spot was refused.
      expect(character.canLandAt).toHaveBeenCalledTimes(2);
      expect(dx).toBeCloseTo(3.95);
      expect(dy).toBeCloseTo(-0.25);
    });

    it('hops in place when nowhere around the target can be landed on', () =>
    {
      // Arrange
      const character = buildCharacter({ x: 0, y: 0, getEffectiveRadius: () => 0.5, canLandAt: () => false });
      const battler = buildJabsBattler(character);
      const target = buildJabsBattler(buildCharacter({ x: 5, y: 0, getEffectiveRadius: () => 0.5 }));

      // Act
      const result = battler.determineGapCloseCoordinates(target, globalThis.J.ABS.EXT.TOOLS.GapClosePositions.Behind);

      // Assert
      expect(result).toEqual([ 0, 0 ]);
    });
  });

  describe('hasReachedGapCloseDestination', () =>
  {
    it('immediately stops and reports reached when there is no valid destination', () =>
    {
      const battler = buildJabsBattler(buildCharacter());
      battler.beginGapClosing();

      const result = battler.hasReachedGapCloseDestination();

      expect(result).toBe(true);
      expect(battler.isGapClosing()).toBe(false);
    });

    it('is true once within wiggle room and no longer moving', () =>
    {
      const character = buildCharacter({ x: 5, y: 5, isMoving: () => false });
      const battler = buildJabsBattler(character);
      battler.setGapCloseDestination([ 5, 5 ]);

      expect(battler.hasReachedGapCloseDestination()).toBe(true);
    });

    it('is false while still outside wiggle room on the X axis', () =>
    {
      const character = buildCharacter({ x: 0, y: 5, isMoving: () => false });
      const battler = buildJabsBattler(character);
      battler.setGapCloseDestination([ 5, 5 ]);

      expect(battler.hasReachedGapCloseDestination()).toBe(false);
    });

    it('is false while still outside wiggle room on the Y axis', () =>
    {
      const character = buildCharacter({ x: 5, y: 0, isMoving: () => false });
      const battler = buildJabsBattler(character);
      battler.setGapCloseDestination([ 5, 5 ]);

      expect(battler.hasReachedGapCloseDestination()).toBe(false);
    });

    it('is false when overshooting the destination on the X axis', () =>
    {
      // wiggle room is a window, not a floor- landing well past the goal is just as much a miss
      // as stopping short of it, and only the upper bound can catch that.
      const character = buildCharacter({ x: 10, y: 5, isMoving: () => false });
      const battler = buildJabsBattler(character);
      battler.setGapCloseDestination([ 5, 5 ]);

      expect(battler.hasReachedGapCloseDestination()).toBe(false);
    });

    it('is false when overshooting the destination on the Y axis', () =>
    {
      const character = buildCharacter({ x: 5, y: 10, isMoving: () => false });
      const battler = buildJabsBattler(character);
      battler.setGapCloseDestination([ 5, 5 ]);

      expect(battler.hasReachedGapCloseDestination()).toBe(false);
    });

    it('is false while within range but the character is still actively moving', () =>
    {
      const character = buildCharacter({ x: 5, y: 5, isMoving: () => true });
      const battler = buildJabsBattler(character);
      battler.setGapCloseDestination([ 5, 5 ]);

      expect(battler.hasReachedGapCloseDestination()).toBe(false);
    });
  });

  it('gapCloseWiggleRoom is a static 0.5 tiles of tolerance', () =>
  {
    expect(globalThis.JABS_Battler.gapCloseWiggleRoom()).toBe(0.5);
  });
});
//endregion plugins/abs/ext/tools/_component/gap-close.test.js
