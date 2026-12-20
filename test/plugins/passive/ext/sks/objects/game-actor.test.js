//region plugins/passive/ext/sks/objects/game-actor.test.js
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

describe('Game_Actor ext/sks (passive) augments (direct src import)', () =>
{
  let Game_Actor;

  beforeAll(async () =>
  {
    vi.resetModules();

    globalThis.J = { PASSIVE: { EXT: { SKS: { Aliased: { Game_Actor: new Map() } } } } };

    function StubGameActor()
    {
    }

    // pre-alias stand-in for the real passive/core base implementation this extension wraps.
    StubGameActor.prototype.getPassiveStateSourcedSkills = vi.fn();

    // pre-alias stand-ins for the J-SkillSlots slot actions this extension wraps.
    StubGameActor.prototype.equipSkillToSlot = vi.fn();
    StubGameActor.prototype.unequipSkillFromSlot = vi.fn();
    globalThis.Game_Actor = StubGameActor;

    await import('../../../../../../src/plugins/passive/ext/sks/objects/Game_Actor.js');
    ({ Game_Actor } = globalThis);
  });

  beforeEach(() =>
  {
    vi.clearAllMocks();
  });

  /**
   * Builds a stub actor exposing just the surface this extension reads and calls:
   * `equippedSkills()`, `forcedUnslottedSkillIds()`, `getSkillIdInSlot()` and `refreshPassiveStates()`.
   * @param {object} [overrides] Instance-level overrides.
   * @returns {object}
   */
  function buildActor(overrides = {})
  {
    const actor = new Game_Actor();

    Object.assign(actor, {
      equippedSkills: () => [],
      forcedUnslottedSkillIds: () => new Set(),
      getSkillIdInSlot: () => 0,
      refreshPassiveStates: vi.fn(),
      ...overrides,
    });

    return actor;
  }

  /**
   * Builds a slot reader over the given slots, answering 0 for an empty slot the way
   * J-SkillSlots' own `getSkillIdInSlot()` does.
   * @param {Map<number, number>} slots The slot index to skill id pairs currently occupied.
   * @returns {function(number): number}
   */
  function buildSlotReader(slots)
  {
    return slotIndex => slots.get(slotIndex) ?? 0;
  }

  describe('getPassiveStateSourcedSkills', () =>
  {
    it('includes a learned, SKS-equipped skill', () =>
    {
      // Arrange
      const skill = { id: 1, unslotted: false };
      const actor = buildActor({ equippedSkills: () => [ skill ] });
      globalThis.J.PASSIVE.EXT.SKS.Aliased.Game_Actor.get('getPassiveStateSourcedSkills')
        .mockReturnValue([ skill ]);

      // Act
      const result = actor.getPassiveStateSourcedSkills();

      // Assert
      expect(result).toEqual([ skill ]);
    });

    it('excludes a learned, known-but-unequipped skill', () =>
    {
      // Arrange
      const skill = { id: 1, unslotted: false };
      const actor = buildActor({ equippedSkills: () => [] });
      globalThis.J.PASSIVE.EXT.SKS.Aliased.Game_Actor.get('getPassiveStateSourcedSkills')
        .mockReturnValue([ skill ]);

      // Act
      const result = actor.getPassiveStateSourcedSkills();

      // Assert
      expect(result).toEqual([]);
    });

    it('includes a learned skill tagged unslotted even when never equipped', () =>
    {
      // Arrange
      const skill = { id: 1, unslotted: true };
      const actor = buildActor({ equippedSkills: () => [] });
      globalThis.J.PASSIVE.EXT.SKS.Aliased.Game_Actor.get('getPassiveStateSourcedSkills')
        .mockReturnValue([ skill ]);

      // Act
      const result = actor.getPassiveStateSourcedSkills();

      // Assert
      expect(result).toEqual([ skill ]);
    });

    it('includes a learned skill listed in forcedUnslottedSkillIds even when never equipped', () =>
    {
      // Arrange- the skill itself is not globally unslotted, only exempt for this battler.
      const skill = { id: 1, unslotted: false };
      const actor = buildActor({
        equippedSkills: () => [],
        forcedUnslottedSkillIds: () => new Set([ 1 ]),
      });
      globalThis.J.PASSIVE.EXT.SKS.Aliased.Game_Actor.get('getPassiveStateSourcedSkills')
        .mockReturnValue([ skill ]);

      // Act
      const result = actor.getPassiveStateSourcedSkills();

      // Assert
      expect(result).toEqual([ skill ]);
    });

    it('always calls through to the original aliased implementation', () =>
    {
      // Arrange
      const actor = buildActor();
      globalThis.J.PASSIVE.EXT.SKS.Aliased.Game_Actor.get('getPassiveStateSourcedSkills')
        .mockReturnValue([]);

      // Act
      actor.getPassiveStateSourcedSkills();

      // Assert
      expect(globalThis.J.PASSIVE.EXT.SKS.Aliased.Game_Actor.get('getPassiveStateSourcedSkills')).toHaveBeenCalled();
    });
  });

  describe('equipSkillToSlot', () =>
  {
    it('equips through the original, then checks the slot against what it held before the equip', () =>
    {
      // Arrange- slot 2 holds skill 7 until the original lands skill 9 in it; slot 3 is a bystander.
      const slots = new Map([ [ 2, 7 ], [ 3, 5 ] ]);
      const original = globalThis.J.PASSIVE.EXT.SKS.Aliased.Game_Actor.get('equipSkillToSlot');
      original.mockImplementationOnce(() =>
      {
        slots.set(2, 9);
      });
      const refreshPassiveStatesIfSlotChanged = vi.fn();
      const actor = buildActor({
        getSkillIdInSlot: buildSlotReader(slots),
        refreshPassiveStatesIfSlotChanged,
      });

      // Act
      actor.equipSkillToSlot(2, 9);

      // Assert- the original ran on this actor with the exact arguments.
      expect(original).toHaveBeenCalledWith(2, 9);
      expect(original.mock.contexts[0]).toBe(actor);

      // Assert- the check got the slot and its pre-equip occupant, and ran only after the original.
      expect(refreshPassiveStatesIfSlotChanged).toHaveBeenCalledWith(2, 7);
      const [ originalOrder ] = original.mock.invocationCallOrder;
      const [ checkOrder ] = refreshPassiveStatesIfSlotChanged.mock.invocationCallOrder;
      expect(originalOrder).toBeLessThan(checkOrder);
    });
  });

  describe('unequipSkillFromSlot', () =>
  {
    it('unequips through the original, then checks the slot against what it held before the unequip', () =>
    {
      // Arrange- slot 2 holds skill 7 until the original empties it; slot 3 is a bystander.
      const slots = new Map([ [ 2, 7 ], [ 3, 5 ] ]);
      const original = globalThis.J.PASSIVE.EXT.SKS.Aliased.Game_Actor.get('unequipSkillFromSlot');
      original.mockImplementationOnce(() =>
      {
        slots.delete(2);
      });
      const refreshPassiveStatesIfSlotChanged = vi.fn();
      const actor = buildActor({
        getSkillIdInSlot: buildSlotReader(slots),
        refreshPassiveStatesIfSlotChanged,
      });

      // Act
      actor.unequipSkillFromSlot(2);

      // Assert- the original ran on this actor with the exact argument.
      expect(original).toHaveBeenCalledWith(2);
      expect(original.mock.contexts[0]).toBe(actor);

      // Assert- the check got the slot and its pre-unequip occupant, and ran only after the original.
      expect(refreshPassiveStatesIfSlotChanged).toHaveBeenCalledWith(2, 7);
      const [ originalOrder ] = original.mock.invocationCallOrder;
      const [ checkOrder ] = refreshPassiveStatesIfSlotChanged.mock.invocationCallOrder;
      expect(originalOrder).toBeLessThan(checkOrder);
    });
  });

  describe('refreshPassiveStatesIfSlotChanged', () =>
  {
    it('rebuilds the passives when the slot now holds a different skill than before', () =>
    {
      // Arrange- slot 2 went from skill 7 to skill 9; slot 3 still holds 7, so reading it would see no change.
      const slots = new Map([ [ 2, 9 ], [ 3, 7 ] ]);
      const actor = buildActor({ getSkillIdInSlot: buildSlotReader(slots) });

      // Act
      actor.refreshPassiveStatesIfSlotChanged(2, 7);

      // Assert
      expect(actor.refreshPassiveStates).toHaveBeenCalledTimes(1);
    });

    it('skips the rebuild when the slot still holds what it held before', () =>
    {
      // Arrange- slot 2 still holds skill 7; slot 3 holds 9, so reading it would see a change.
      const slots = new Map([ [ 2, 7 ], [ 3, 9 ] ]);
      const getSkillIdInSlot = vi.fn(buildSlotReader(slots));
      const actor = buildActor({ getSkillIdInSlot });

      // Act
      actor.refreshPassiveStatesIfSlotChanged(2, 7);

      // Assert- the slot was read, and nothing was rebuilt.
      expect(getSkillIdInSlot).toHaveBeenCalledWith(2);
      expect(actor.refreshPassiveStates).not.toHaveBeenCalled();
    });
  });
});
//endregion plugins/passive/ext/sks/objects/game-actor.test.js
