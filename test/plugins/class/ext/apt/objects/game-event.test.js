//region plugins/class/ext/apt/objects/game-event.test.js
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { installClassAptRealm } from '../_component/fixtures/install-class-apt-realm.js';

/**
 * The page condition J-Classes-Aptitude adds, an event page waiting on an actor having mastered a class, on real
 * actors under J-Aptitude.
 *
 * Brawler (class 2) teaches Wide Swing and Stomp, and Scholar (class 3) teaches Ponder. The near misses lean on the
 * realm's second actor: the right class mastered by the wrong actor, and the right actor with the wrong class.
 */
describe('Game_Event (J-Classes-Aptitude)', () =>
{
  beforeAll(async () =>
  {
    await installClassAptRealm();

    await import('../../../../../../src/plugins/class/ext/apt/objects/Game_Actor.js');
    await import('../../../../../../src/plugins/class/ext/apt/objects/Game_Event.js');
  });

  beforeEach(() =>
  {
    // by default the page's other conditions are met, so mastery gets to decide on its own.
    globalThis.J.CLASS.EXT.APT.Aliased.Game_Event.set('meetsConditions', () => true);

    // both actors start having learned nothing at all.
    [ 1, 2 ].forEach(actorId =>
    {
      const actor = globalThis.$gameActors.actor(actorId);
      actor.initAptitudeMembers();
      actor.initClassMembers();
    });
  });

  /**
   * Wraps a comment string in the event command shape RMMZ produces for it.
   * @param {string} text The comment's text.
   * @returns {object} A comment command.
   */
  const comment = text => ({
    code: 108,
    indent: 0,
    parameters: [ text ],
  });

  /**
   * Builds an event page whose command list holds the given comments.
   * @param {string[]} comments The text of each comment, in order.
   * @returns {object} A page carrying only those comments.
   */
  const pageWith = comments => ({ list: comments.map(comment) });

  /**
   * An event to ask about pages. Nothing about which event it is matters to the condition, so the engine's
   * constructor, which needs a loaded map, is skipped.
   * @returns {Game_Event} A bare event.
   */
  const anEvent = () => Object.create(globalThis.Game_Event.prototype);

  /**
   * Has an actor learn every skill a class teaches, which is what mastering it means.
   * @param {number} actorId The id of the actor doing the learning.
   * @param {number} classId The id of the class being mastered.
   */
  const master = (actorId, classId) =>
  {
    const actor = globalThis.$gameActors.actor(actorId);
    globalThis.$dataClasses[classId].aptitudeTeachings
      .forEach(({ skillId }) => actor.setAptitudeSkill(skillId, actor.createAptitudeSkill(skillId, true)));
  };

  describe('meetsConditions()', () =>
  {
    it('refuses a page its other conditions already refused, even with its mastery met', () =>
    {
      // Arrange- actor 1 has mastered Scholar, so mastery alone would accept the page.
      globalThis.J.CLASS.EXT.APT.Aliased.Game_Event.set('meetsConditions', () => false);
      master(1, 3);
      const page = pageWith([ '<pageClassMasteredCondition:[1, 3]>' ]);

      // Act
      const result = anEvent()
        .meetsConditions(page);

      // Assert
      expect(result)
        .toBe(false);
    });

    it('accepts a page that names no mastery, whatever other tags it carries', () =>
    {
      // Arrange- a label and another plugin's page condition, neither of which this plugin may read as its own.
      const page = pageWith([ '<text:Scarecrow>', '<pageQuestCondition:[fork-001]>' ]);

      // Act
      const result = anEvent()
        .meetsConditions(page);

      // Assert
      expect(result)
        .toBe(true);
    });

    it('accepts a page once the actor it names has mastered the class it names', () =>
    {
      // Arrange
      master(1, 3);
      const page = pageWith([ '<pageClassMasteredCondition:[1, 3]>' ]);

      // Act
      const result = anEvent()
        .meetsConditions(page);

      // Assert
      expect(result)
        .toBe(true);
    });

    it('refuses a page while only another actor has mastered the class, and the actor named another class', () =>
    {
      // Arrange- actor 2 has mastered Scholar, and actor 1 has mastered Brawler instead.
      master(2, 3);
      master(1, 2);
      const page = pageWith([ '<pageClassMasteredCondition:[1, 3]>' ]);

      // Act
      const result = anEvent()
        .meetsConditions(page);

      // Assert
      expect(result)
        .toBe(false);
    });

    it('accepts a page naming several masteries once every one of them has happened', () =>
    {
      // Arrange
      master(1, 3);
      master(2, 2);
      const page = pageWith([ '<pageClassMasteredCondition:[1, 3]>', '<pageClassMasteredCondition:[2, 2]>' ]);

      // Act
      const result = anEvent()
        .meetsConditions(page);

      // Assert
      expect(result)
        .toBe(true);
    });

    it('refuses a page naming several masteries while any one of them is still to come', () =>
    {
      // Arrange- Scholar is mastered, Brawler is not.
      master(1, 3);
      const page = pageWith([ '<pageClassMasteredCondition:[1, 3]>', '<pageClassMasteredCondition:[1, 2]>' ]);

      // Act
      const result = anEvent()
        .meetsConditions(page);

      // Assert
      expect(result)
        .toBe(false);
    });

    it('reads the tag with or without its optional spaces', () =>
    {
      // Arrange
      master(1, 3);
      const page = pageWith([ '<pageClassMasteredCondition: [1,3]>' ]);

      // Act
      const result = anEvent()
        .meetsConditions(page);

      // Assert
      expect(result)
        .toBe(true);
    });
  });
});
//endregion plugins/class/ext/apt/objects/game-event.test.js