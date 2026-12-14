//region JabsBossManager
import JabsBossReaction from '../models/JabsBossReaction.js';

/**
 * The opacities a blinking body passes through as it fades out of sight.
 * @type {number[]}
 */
const BLINK_FADE_OUT = [ 200, 150, 100, 50, 0 ];

/**
 * The opacities a blinking body passes through as it fades back in.
 * @type {number[]}
 */
const BLINK_FADE_IN = [ 50, 100, 150, 200, 255 ];

/**
 * How many frames each opacity of a blink's fade holds before the next.
 * @type {number}
 */
const BLINK_FADE_STEP_FRAMES = 3;

/**
 * How many frames a blinking body is away: its fade out plays during them, so it is out of sight for most.
 * @type {number}
 */
const BLINK_AWAY_FRAMES = 60;

/**
 * How many frames a blinking body holds still once it has faded back in, before whatever follows it.
 * @type {number}
 */
const BLINK_SETTLE_FRAMES = 30;

/**
 * The facings a blink may leave a body with: zero keeps the one it had, and the rest are down, left, right and up.
 * @type {number[]}
 */
const BLINK_DIRECTIONS = [ 0, 2, 4, 6, 8 ];

/**
 * The facings a facing step may turn a body to: down, left, right and up. Unlike a blink's, these have no zero,
 * since turning to keep the facing a body already has is no turn at all.
 * @type {number[]}
 */
const FACE_DIRECTIONS = [ 2, 4, 6, 8 ];

/**
 * The authority on boss encounters: which one is running, who is in it, and what recurs while it
 * does.
 *
 * This lives with the battle system rather than the HUD on purpose. What a boss *is* is combat
 * knowledge- a battler, a health pool, a set of behaviors. A frame drawn around a health bar is a
 * view of that knowledge, and views do not own the thing they render. Anything wanting to display
 * a boss asks here; nothing here knows a window exists.
 */
class JabsBossManager
{
  //region properties
  /**
   * The verbs a boss step may perform.
   *
   * Only verbs a shipped fight actually uses are listed. The vocabulary observed across the
   * existing hand-evented fights is considerably larger, and the rest land as the fights that need
   * them are converted- an implemented verb with no consumer is untested surface.
   */
  static Verbs = {
    /**
     * Makes the boss perform a skill.
     */
    ForceSkill: 'forceSkill',

    /**
     * Puts a state on a participant, such as a seal that holds it still and turns every hit to nothing.
     */
    AddState: 'addState',

    /**
     * Takes a state off a participant again.
     */
    RemoveState: 'removeState',

    /**
     * Changes what a participant looks like, such as a statue coming to life.
     */
    ChangeImage: 'changeImage',

    /**
     * Shortens how long a routine waits between executions, so the fight gets faster.
     */
    QuickenRoutine: 'quickenRoutine',

    /**
     * Puts something on the map that is part of the fight without being a body it has to fell, such as a
     * hazard that wakes as the boss is worn down.
     */
    Spawn: 'spawn',

    /**
     * Shifts the color of the whole screen, such as the room reddening as the boss's temper rises.
     */
    Tint: 'tint',

    /**
     * Plays an animation over a participant, such as the boss flaring up.
     */
    Animation: 'animation',

    /**
     * Has a participant say a line, holding the fight still until the player has read it.
     */
    Dialogue: 'dialogue',

    /**
     * Has a participant vanish from where it stands and reappear on another tile, such as a boss taking its place
     * on each of the room's platforms in turn.
     */
    Blink: 'blink',

    /**
     * Holds the steps behind it for a while, such as a boss gathering itself between one blast and the next.
     */
    Wait: 'wait',

    /**
     * Teaches a participant a skill its own AI uses from then on, such as a summon learned partway through.
     */
    LearnSkill: 'learnSkill',

    /**
     * Wakes a dormant routine, so something the fight keeps doing only starts once the fight reaches a moment.
     */
    StartRoutine: 'startRoutine',

    /**
     * Turns a participant to face a given way, such as a boss spinning in place to fire every way in turn.
     */
    Face: 'face',

    /**
     * Writes a line to the dialogue log on the map without holding the fight for it, such as a shriek, or a
     * word called from the sidelines.
     */
    Log: 'log',

    /**
     * Brings a participant the fight held back onto its tile, such as a masterwork its maker calls down the moment
     * the last one falls.
     */
    Summon: 'summon',

    /**
     * Has a participant leap onto another tile, such as a boss hopping down from a ledge nobody else can reach.
     */
    Jump: 'jump',

    /**
     * Turns a switch on, such as one the story reads to keep a door shut for as long as the fight runs. A switch is
     * how a fight tells the world outside it what is going on, without anything out there knowing the fight exists.
     */
    TurnOnSwitch: 'turnOnSwitch',

    /**
     * Turns a switch off again, such as that same door's switch as the fight ends.
     */
    TurnOffSwitch: 'turnOffSwitch',
  };

  /**
   * Every encounter known to the game, keyed by its author-facing name.
   * @type {Map<string, JabsBossEncounter>}
   */
  static encounters = new Map();

  /**
   * The encounter currently being fought, if any.
   * @type {JabsBossEncounter|null}
   */
  static #activeEncounter = null;

  /**
   * How many frames remain before each of the active encounter's routines comes due, keyed by
   * routine name. Cadence is measured from the moment the encounter starts, so every routine's
   * first execution is a full interval away rather than landing on frame one.
   * @type {Map<string, number>}
   */
  static #routineCountdowns = new Map();

  /**
   * How many frames each of the active encounter's routines currently waits between executions, keyed by
   * routine name.
   *
   * Every routine starts at the cadence it was authored with, and a quickening shortens it as the fight
   * goes on. That is fight state, so it lives here rather than on the routine: the next attempt at the
   * same fight starts back at the authored cadence.
   * @type {Map<string, number>}
   */
  static #routineCadences = new Map();

  /**
   * The reactions to bodies falling that have already fired in the active encounter. Each fires once per
   * fight. Reactions to the fight beginning or ending are never kept here, because each fires at that one
   * moment and at no other.
   * @type {Set<JabsBossReaction>}
   */
  static #firedReactions = new Set();

  /**
   * The bodies the active encounter spawned, keyed by the name of the participant each one plays. A summoned
   * participant has no entry until the step that summons it has played.
   *
   * These are held as the events themselves rather than as their ids. A spawned body's slot is freed
   * once it leaves the map, and the next thing dropped there- loot, most often- can move into it, so an
   * id kept here could quietly start naming something that is not the boss at all.
   * @type {Map<string, Game_Event>}
   */
  static #participantBodies = new Map();

  /**
   * Whether every body the active encounter spawned has fallen and finished its death scene.
   *
   * A fight is won exactly once. The defeat switch turns on at the moment this settles rather than on
   * every frame after it, since each switch change makes the whole map refresh.
   * @type {boolean}
   */
  static #bossDefeated = false;

  /**
   * One firing of a reaction, or one execution of a routine, playing its steps in order.
   *
   * A step that takes time- a line being said, a blink across the room, a leap, a pause- plays out as a scene: the same
   * event commands an event would run, run by an interpreter belonging to the participant's own event, so
   * anything that reads who is acting, such as a message floating above whoever speaks, finds them exactly as it
   * would during a scene. Every step behind a scene waits until it is over.
   * @typedef {Object} JabsBossLane
   * @property {JabsBossRoutine|JabsBossReaction} owner The routine or reaction whose steps these are.
   * @property {JabsBossStep[]} steps The steps it has yet to take, oldest first.
   * @property {Game_Interpreter|null} scene The scene the step it is on is playing, or null when it plays none.
   */

  /**
   * Every lane still playing, in the order they began.
   *
   * Lanes play side by side, the way a fight's separate events would: a boss blinking around the room on one
   * routine does not hold up the spawner on another, or the turning point its health just passed. A scene holds
   * only the lane playing it. Steps in a lane with nothing to wait on all play in the same frame.
   * @type {JabsBossLane[]}
   */
  static #lanes = [];

  /**
   * The bodies the active encounter's steps spawned that are no part of its win condition, such as hazards.
   *
   * Held as the events themselves for the same reason the participants' bodies are: a slot can be handed to
   * something else once its body leaves the map. When the fight is won or ended, whichever of these are
   * still standing leave with it.
   * @type {Game_Event[]}
   */
  static #extraBodies = [];

  /**
   * The screen tone the active encounter found when it first tinted the screen, or empty when it has not.
   *
   * A fight's tint is the fight's own. Ending the fight hands the screen back the way the fight found it,
   * so whatever the story does next starts from the room as it was.
   * @type {number[]}
   */
  static #toneBeforeFight = [];

  /**
   * Every cast the active encounter forced that has not been fired yet, by the battler winding it up, with the
   * actions it was told to cast.
   *
   * A forced cast is fired the way any decided action is: by its battler's own AI, once the windup ends. But J-ABS
   * only runs AI for battlers near the player, and a boss in a wide arena can stand further off than that, so the
   * fight keeps watch on each windup and fires it itself when the AI is not there to.
   * @type {Map<JABS_Battler, JABS_Action[]>}
   */
  static #forcedCasts = new Map();

  //endregion properties

  /**
   * Registers every encounter parsed from configuration.
   * @param {JabsBossEncounter[]} encounters The encounters to register.
   */
  static registerEncounters(encounters)
  {
    encounters.forEach(encounter => this.encounters.set(encounter.key(), encounter));
  }

  /**
   * Gets the encounter currently being fought.
   * @returns {JabsBossEncounter|null} The active encounter, or null when no fight is running.
   */
  static activeEncounter()
  {
    return this.#activeEncounter;
  }

  /**
   * Determines whether a boss encounter is currently being fought.
   * @returns {boolean}
   */
  static hasActiveEncounter()
  {
    return this.#activeEncounter !== null;
  }

  /**
   * Determines whether the active encounter has been won: every body it spawned has fallen, and each
   * one's death scene has finished playing.
   *
   * A fight won away from its arena turns no switch on, so this is how a test hall learns its fight is
   * over.
   * @returns {boolean}
   */
  static isBossDefeated()
  {
    return this.#bossDefeated;
  }

  /**
   * Begins the encounter of the given name, spawning every one of its bodies onto the current map.
   *
   * Starting is explicit rather than automatic on map load because a boss fight almost never
   * begins when the player walks into the room- it begins when the story scene in front of it
   * ends. The bodies arrive at that same moment, which is why the map staging the fight holds no
   * event for the boss at all.
   * @param {string} encounterKey The name of the encounter to begin.
   */
  static startEncounter(encounterKey)
  {
    const encounter = this.encounters.get(encounterKey);

    // an unknown encounter name is an authoring error, and a silent no-op here would present as a
    // boss that simply never does anything- the single hardest failure to diagnose from in-game.
    if (!encounter)
    {
      throw new Error(`Unknown boss encounter: [ ${encounterKey} ].`);
    }

    // every database reference is checked before a single frame of the fight runs. Ids drift when
    // the database is rebalanced, and a drifted id is invisible at runtime- the boss simply casts
    // the wrong skill forever and nothing complains. Checking here converts that silence into a
    // crash at the one moment an author can act on it.
    this.#validateEncounter(encounter);

    // a fight started over the top of another takes nothing of the old one with it: no hazard it woke, nobody
    // standing by in it, no step it was still waiting to take, no scene it was in the middle of playing.
    this.#clearExtraBodies();
    this.#clearBystanders();
    this.#lanes = [];
    this.#forcedCasts.clear();

    // nor any memory of who stood in it. A participant the old fight summoned, and saw fall, would otherwise read
    // as summoned and fallen in this one before it had even arrived, and everything waiting on it would fire at once.
    this.#participantBodies.clear();

    // the bodies arrive only once every name has checked out, so a drifted id never puts the wrong
    // enemy on the map- and all of them arrive before the fight counts as running.
    this.#spawnParticipants(encounter);

    this.#activeEncounter = encounter;

    // a fight starts unwon, even one started over the top of a fight already won- which is exactly how
    // a test hall stages a rematch.
    this.#bossDefeated = false;

    // every routine starts at the cadence it was authored with, and a full interval away so nothing
    // fires on the frame the fight begins.
    this.#seedRoutines(encounter);

    // a fight starts with none of its reactions spent, and its opening moves land the moment its
    // bodies arrive, before a single frame of the fight is drawn.
    this.#firedReactions.clear();
    this.#fireStartReactions(encounter);
  }

  /**
   * Seeds each of an encounter's routines with the cadence it was authored with, a full interval away.
   *
   * A dormant routine gets a cadence but no countdown: it is not running until a step starts it, and a routine
   * with no countdown is one the fight never advances.
   * @param {JabsBossEncounter} encounter The encounter whose routines to seed.
   */
  static #seedRoutines(encounter)
  {
    this.#routineCountdowns.clear();
    this.#routineCadences.clear();
    encounter.routines()
      .forEach(routine =>
      {
        this.#routineCadences.set(routine.key(), routine.cadenceFrames());

        // a routine waiting for the fight to reach some moment does not start counting with it.
        if (routine.isDormant()) return;

        this.#routineCountdowns.set(routine.key(), routine.cadenceFrames());
      });
  }

  /**
   * Fires every one of an encounter's reactions to the fight beginning.
   * @param {JabsBossEncounter} encounter The encounter that just began.
   */
  static #fireStartReactions(encounter)
  {
    this.#fireReactionsTo(encounter, JabsBossReaction.Triggers.Start);
  }

  /**
   * Fires every one of the active encounter's reactions to the fight ending, when a fight is running at all.
   *
   * Only switches change here, and changing one holds nothing up, so every step lands at once: nothing is left
   * waiting in a lane for a fight that is about to be forgotten.
   */
  static #fireEndReactions()
  {
    // every map change ends whatever fight is running, and most of them have none to end.
    if (this.hasActiveEncounter() === false) return;

    this.#fireReactionsTo(this.#activeEncounter, JabsBossReaction.Triggers.End);
  }

  /**
   * Fires every one of an encounter's reactions to a moment that comes exactly once in a fight: its beginning, or
   * its ending. Neither is spent among the fired reactions, since neither moment can come around again.
   * @param {JabsBossEncounter} encounter The encounter whose moment it is.
   * @param {string} trigger The moment that has come, one of {@link JabsBossReaction.Triggers}.
   */
  static #fireReactionsTo(encounter, trigger)
  {
    encounter.reactions()
      .filter(reaction => reaction.trigger() === trigger)
      .forEach(reaction => this.#performReaction(reaction));
  }

  /**
   * Ends the active encounter and discards its runtime state.
   *
   * Any participant still standing is left where it is. Ending a fight is bookkeeping, and whatever the
   * story wants done with a survivor belongs to the scene that ends it. What the fight put on the map for
   * itself is different: a hazard it woke, a bystander it stood at the edge of the room, or a tint it laid
   * over the screen, is the fight's own and leaves with it.
   *
   * The fight answers its own ending here too, won or not, however it ended: the story ending it, or the party
   * leaving its map. Whatever it held on for as long as it ran, such as a switch keeping a door shut, lets go.
   */
  static endEncounter()
  {
    // hand back what the fight put on the map and over the screen, while it is still known what that was.
    this.#clearExtraBodies();
    this.#clearBystanders();
    this.#restoreTone();

    // the fight answers its own ending while it is still known what it answers it with.
    this.#fireEndReactions();

    // then forget the fight itself.
    this.discardEncounter();
  }

  /**
   * Forgets the active encounter without touching anything it left in the world.
   *
   * This is for a fight whose game ended underneath it. This manager is static, so it outlives the game it was
   * keeping score for: a party that wipes mid-fight goes back to the title with the fight still on the books, and
   * the first enemy to fall in whatever game comes next would be checked against a boss that no longer exists. A
   * new game and a loaded save each build a world of their own, and the bodies, hazards and tint belonged to the
   * one that ended. There is nothing of theirs left to take off the map or hand back to the screen, and doing
   * either would reach into the new world instead. All that is left to undo is this manager's memory of the fight.
   *
   * Its reactions to ending never fire either. Every switch they would set belongs to the game that ended, and the
   * game replacing it arrives with switches of its own.
   */
  static discardEncounter()
  {
    // which fight this was, and whether it was ever won.
    this.#activeEncounter = null;
    this.#bossDefeated = false;

    // where its routines stood, what had already happened in it, and what it was still in the middle of doing.
    this.#routineCountdowns.clear();
    this.#routineCadences.clear();
    this.#firedReactions.clear();
    this.#lanes = [];
    this.#forcedCasts.clear();

    // who stood in it and what it put in the world, so a fight started later finds none of it.
    this.#participantBodies.clear();
    this.#extraBodies = [];
    this.#toneBeforeFight = [];
  }

  /**
   * Takes every extra body the active encounter spawned off the map, and forgets them all.
   *
   * Taking a body off the map is erasing it, the same way J-ABS itself takes an enemy away while it waits
   * to respawn.
   */
  static #clearExtraBodies()
  {
    this.#extraBodies
      .filter(body => this.#isStillStanding(body))
      .forEach(body => body.erase());

    this.#extraBodies = [];
  }

  /**
   * Takes every bystander of the active encounter that is still standing off the map.
   *
   * A bystander is part of the fight without being part of winning it, so it leaves when the fight is won or
   * ended, the same way whatever the fight spawned for itself does. The participants the fight is won by
   * felling are another matter: a survivor of an ended fight is the story's to deal with.
   */
  static #clearBystanders()
  {
    // no fight running means nobody standing by in one.
    if (!this.#activeEncounter) return;

    // a bystander still waiting to be summoned has no body to take away.
    this.#activeEncounter.participants()
      .filter(participant => participant.isBystander())
      .filter(participant => this.#participantBodies.has(participant.key()))
      .map(participant => this.#participantBodies.get(participant.key()))
      .filter(body => this.#isStillStanding(body))
      .forEach(body => body.erase());
  }

  /**
   * Determines whether a spawned body is still on the map and still standing.
   * @param {Game_Event} body The body to check.
   * @returns {boolean}
   */
  static #isStillStanding(body)
  {
    // a body the map no longer holds left on its own, and its slot may hold something else by now.
    if ($gameMap.event(body.eventId()) !== body) return false;

    // a body already erased- felled, most often- has nothing left to take off the map.
    return body.isErased() === false;
  }

  /**
   * Puts the screen back the way the active encounter found it, if the encounter ever tinted it.
   */
  static #restoreTone()
  {
    // a fight that never tinted the screen has nothing to hand back.
    if (this.#toneBeforeFight.length === 0) return;

    // at once rather than over time: a fight ends under a scene that takes over the screen from here.
    $gameScreen.startTint(this.#toneBeforeFight, 0);

    this.#toneBeforeFight = [];
  }

  //region spawning
  /**
   * Puts every participant of an encounter that is there from its first frame onto the current map. A summoned
   * participant waits off the map for the step that summons it.
   * @param {JabsBossEncounter} encounter The encounter whose bodies to spawn.
   */
  static #spawnParticipants(encounter)
  {
    encounter.participants()
      .filter(participant => participant.isSummoned() === false)
      .forEach(participant => this.#spawnParticipant(encounter, participant));
  }

  /**
   * Spawns a single participant from the enemy clone map onto its tile, and remembers the body.
   * @param {JabsBossEncounter} encounter The encounter owning the participant, named for errors.
   * @param {JabsBossParticipant} participant The participant to spawn.
   * @returns {Game_Event} The body it spawned as.
   */
  static #spawnParticipant(encounter, participant)
  {
    // the participant knows which template on the enemy clone map it comes from: its enemy's own slot,
    // unless it names one dressed for this fight alone.
    const body = $jabsEngine.addEnemyToMap(participant.x(), participant.y(), participant.templateId());

    // the body has to be exactly who the configuration says it is.
    const who = this.#describeParticipant(encounter, participant);
    this.#confirmBody(body, participant.enemyId(), participant.templateId(), who);

    this.#participantBodies.set(participant.key(), body);
    return body;
  }

  /**
   * Confirms a spawn produced a body at all, and that the body is the enemy it was spawned to be.
   *
   * A slot holding no event spawns nothing, and a boss that never shows up is the hardest failure there is
   * to diagnose from in-game. A slot can also hold an event and still produce the wrong body: the clone
   * map's slots are only expected to match their enemy ids, and nothing enforces it. A slot that drifted, or
   * a placeholder slot with no enemy on it, would otherwise put a body on the map that fights as something
   * else- or does not fight at all- without a word.
   * @param {Game_Event|undefined} body The event the spawn produced, if it produced one.
   * @param {number} enemyId The enemy the body was spawned to be.
   * @param {number} templateId The clone map slot the body was copied from, named for the errors.
   * @param {string} who Whatever the body was spawned for, named for the errors.
   */
  static #confirmBody(body, enemyId, templateId, who)
  {
    if (!body)
    {
      throw new Error(`Boss ${who} could not spawn: the enemy clone map holds no event [ ${templateId} ].`);
    }

    // a page that names no enemy produces an event with no battler at all, which reads as enemy zero.
    const jabsBattler = body.getJabsBattler();
    const spawnedEnemyId = jabsBattler ? jabsBattler.getBattler().enemyId() : 0;

    // the body is exactly who the configuration says it is.
    if (spawnedEnemyId === enemyId) return;

    throw new Error(
      `Boss configuration drift: ${who} spawned enemy [ ${spawnedEnemyId} ] from clone event [ ${templateId} ].`);
  }

  /**
   * Names a participant the way the spawning errors refer to it.
   * @param {JabsBossEncounter} encounter The encounter owning the participant.
   * @param {JabsBossParticipant} participant The participant being described.
   * @returns {string}
   */
  static #describeParticipant(encounter, participant)
  {
    return `encounter [ ${encounter.key()} ] participant [ ${participant.key()} ]`;
  }

  //endregion spawning

  //region validation
  /**
   * Confirms every database reference in an encounter still means what it meant when authored.
   * @param {JabsBossEncounter} encounter The encounter to check.
   */
  static #validateEncounter(encounter)
  {
    this.#validateBoss(encounter);

    encounter.participants()
      .forEach(participant => this.#validateReference(
        $dataEnemies[participant.enemyId()],
        participant.enemyId(),
        participant.expect(),
        `encounter [ ${encounter.key()} ] participant [ ${participant.key()} ] enemy`));

    encounter.routines()
      .forEach(routine => this.#validateRoutine(encounter, routine));

    encounter.reactions()
      .forEach(reaction => this.#validateReaction(encounter, reaction));

    this.#validateSummons(encounter);
    this.#validateDefeatSwitch(encounter);
  }

  /**
   * Confirms an encounter has a boss: a first participant that the fight is won by felling, there from the
   * fight's first frame.
   *
   * The first participant is who a step naming nobody acts on, whose health a reaction naming nobody watches,
   * and whose turn every routine waits for. A fight with nobody in it would count as won on its very first
   * frame, and a bystander in the boss's place would hand all of that to a body the fight never needs felled.
   * A summoned participant in the boss's place would leave the fight with no boss at all until it arrived:
   * nothing for the boss frame to show as the fight opens, and nobody for a routine to wait on.
   * @param {JabsBossEncounter} encounter The encounter to check.
   */
  static #validateBoss(encounter)
  {
    const where = `encounter [ ${encounter.key()} ]`;

    // a fight with nobody in it to fell is won before it begins.
    if (encounter.participants().length === 0)
    {
      throw new Error(`Boss ${where} has no participants, so it would be won the moment it began.`);
    }

    // the boss is whoever comes first, and it has to be a body the fight is won by felling.
    const boss = encounter.primaryParticipant();
    if (boss.isBystander())
    {
      throw new Error(`Boss ${where} lists bystander [ ${boss.key()} ] first, where its boss belongs.`);
    }

    // and it has to be there as the fight opens, rather than waiting to be summoned partway through.
    if (boss.isSummoned() === false) return;

    const summoned = `lists summoned participant [ ${boss.key()} ] first, where its boss belongs`;
    throw new Error(`Boss ${where} ${summoned}, but a boss is there from the start.`);
  }

  /**
   * Confirms every participant held back to be summoned is summoned exactly once over the fight.
   *
   * Every summon lives in a reaction, since a routine never may, and every reaction fires once per fight, so the
   * summons among the reactions' steps are every arrival the fight will ever have. A participant none of them
   * summons never arrives, and a fight waiting on it to fall could never be won. One summoned twice would arrive
   * twice, and its first body would be left standing with nothing in the fight watching it.
   * @param {JabsBossEncounter} encounter The encounter to check.
   */
  static #validateSummons(encounter)
  {
    const summonedKeys = encounter.reactions()
      .flatMap(reaction => reaction.steps())
      .filter(step => step.verb() === JabsBossManager.Verbs.Summon)
      .map(step => step.participantKey());

    encounter.participants()
      .filter(participant => participant.isSummoned())
      .forEach(participant => this.#validateSummonCount(encounter, participant, summonedKeys));
  }

  /**
   * Confirms a single summoned participant is summoned by exactly one step.
   * @param {JabsBossEncounter} encounter The encounter owning the participant.
   * @param {JabsBossParticipant} participant The participant held back to be summoned.
   * @param {string[]} summonedKeys The participant named by every summon among the encounter's reactions.
   */
  static #validateSummonCount(encounter, participant, summonedKeys)
  {
    const where = `encounter [ ${encounter.key()} ] participant [ ${participant.key()} ]`;
    const summons = summonedKeys.filter(key => key === participant.key()).length;

    // a participant nothing summons never arrives at all.
    if (summons === 0)
    {
      throw new Error(`Boss ${where} waits to be summoned, but no reaction ever summons it.`);
    }

    // one arrival is the whole point of being summoned.
    if (summons === 1) return;

    throw new Error(`Boss ${where} is summoned by [ ${summons} ] steps, but a participant arrives only once.`);
  }

  /**
   * Confirms the switch an encounter turns on when it is won is one the game actually has.
   *
   * The engine quietly ignores a switch past the end of its list, so a mistyped id would let the boss
   * fall while the story waited on it forever, with nothing anywhere saying why.
   * @param {JabsBossEncounter} encounter The encounter to check.
   */
  static #validateDefeatSwitch(encounter)
  {
    const switchId = encounter.defeatSwitchId();

    // a fight that turns no switch on has nothing to check.
    if (switchId === 0) return;

    const where = `encounter [ ${encounter.key()} ]`;
    this.#validateSwitch(switchId, `${where} turns on switch [ ${switchId} ] when won`);
  }

  /**
   * Confirms a switch something in an encounter turns on or off is one the game actually has.
   *
   * The engine quietly ignores a switch it does not have, so a mistyped id would change nothing at all, with
   * nothing anywhere saying why: a story waiting on a boss that already fell, or a door a fight meant to hold
   * shut standing open.
   * @param {number} switchId The switch to check.
   * @param {string} failure Where in the configuration the switch is named and what is done with it, for the error.
   */
  static #validateSwitch(switchId, failure)
  {
    // the switch has to be somewhere on the game's own list, which starts at one.
    const lastSwitchId = $dataSystem.switches.length - 1;
    if (switchId > 0 && switchId <= lastSwitchId) return;

    throw new Error(`Boss ${failure}, but the game only has switches 1-${lastSwitchId}.`);
  }

  /**
   * Confirms every step within a single routine still refers to things that exist, and that none of them summons.
   *
   * A routine runs over and over, and a summoned participant arrives once. A summon in a routine would bring the same
   * participant in again on every run, each new body leaving the last one standing with nothing watching it.
   * @param {JabsBossEncounter} encounter The encounter owning the routine.
   * @param {JabsBossRoutine} routine The routine to check.
   */
  static #validateRoutine(encounter, routine)
  {
    const where = `encounter [ ${encounter.key()} ] routine [ ${routine.key()} ]`;
    routine.steps()
      .forEach(step => this.#validateStep(encounter, step, where));

    // whatever comes over and over is a spawn's to bring; a summon is for a participant that arrives once.
    const summons = routine.steps()
      .some(step => step.verb() === JabsBossManager.Verbs.Summon);
    if (summons === false) return;

    const reason = 'a routine runs over and over, and a participant arrives once';
    throw new Error(`Boss ${where} summons a participant, but ${reason}.`);
  }

  /**
   * Confirms a reaction answers a moment a fight actually has, waits on bodies the fight actually has,
   * and that each of its steps refers to things that exist.
   * @param {JabsBossEncounter} encounter The encounter owning the reaction.
   * @param {JabsBossReaction} reaction The reaction to check.
   */
  static #validateReaction(encounter, reaction)
  {
    const where = `encounter [ ${encounter.key()} ] reaction [ ${reaction.key()} ]`;
    this.#validateTrigger(encounter, reaction, where);
    reaction.steps()
      .forEach(step => this.#validateStep(encounter, step, where));
  }

  /**
   * Confirms a reaction's trigger is one a fight has, and that whatever it waits on is real.
   * @param {JabsBossEncounter} encounter The encounter owning the reaction.
   * @param {JabsBossReaction} reaction The reaction to check.
   * @param {string} where Where in the configuration the reaction lives, named for the error.
   */
  static #validateTrigger(encounter, reaction, where)
  {
    switch (reaction.trigger())
    {
      // the fight beginning waits on nobody.
      case JabsBossReaction.Triggers.Start:
        return;
      case JabsBossReaction.Triggers.Fallen:
        this.#validateFallenTrigger(encounter, reaction, where);
        return;
      case JabsBossReaction.Triggers.Health:
        this.#validateHealthTrigger(encounter, reaction, where);
        return;
      case JabsBossReaction.Triggers.End:
        this.#validateEndTrigger(reaction, where);
        return;
      default:
        // a misspelled trigger would otherwise sit unanswered for the whole fight without a word.
        throw new Error(`Boss ${where} answers [ ${reaction.trigger()} ], which is not a moment a fight has.`);
    }
  }

  /**
   * Confirms a fallen trigger waits on somebody, and only on participants the encounter has.
   * @param {JabsBossEncounter} encounter The encounter owning the reaction.
   * @param {JabsBossReaction} reaction The reaction to check.
   * @param {string} where Where in the configuration the reaction lives, named for the error.
   */
  static #validateFallenTrigger(encounter, reaction, where)
  {
    // a reaction waiting on nobody falling is satisfied from the first frame, so it would fire at once.
    if (reaction.participantKeys().length === 0)
    {
      throw new Error(`Boss ${where} waits on nobody falling, so it would fire the moment the fight began.`);
    }

    reaction.participantKeys()
      .forEach(key => this.#validateParticipantKey(encounter, key, where));
  }

  /**
   * Confirms a health trigger waits on a percent a fight actually passes through, and only on participants
   * the encounter has. Naming nobody is allowed: it watches the boss.
   * @param {JabsBossEncounter} encounter The encounter owning the reaction.
   * @param {JabsBossReaction} reaction The reaction to check.
   * @param {string} where Where in the configuration the reaction lives, named for the error.
   */
  static #validateHealthTrigger(encounter, reaction, where)
  {
    const percent = reaction.belowPercent();

    // at a hundred the boss is there before the fight begins, and at zero it has already fallen, which a
    // health reaction never answers. Either way the turning point it was written for never comes.
    if (percent <= 0 || percent >= 100)
    {
      const threshold = `waits for health at or below [ ${percent}% ]`;
      throw new Error(`Boss ${where} ${threshold}, which is no turning point a fight has.`);
    }

    reaction.participantKeys()
      .forEach(key => this.#validateParticipantKey(encounter, key, where));
  }

  /**
   * Confirms a reaction to the fight ending does nothing but turn switches on or off. Like the fight beginning, the
   * fight ending waits on nobody, so whatever it lists is never read.
   *
   * A fight can end because the party left the map it was fought on, and that ending is answered once the next map
   * is already in place. The fight's bodies are gone by then, and a line said, a body moved or a hazard woken would
   * land in a room the fight was never in. A switch belongs to no map, so it is the one thing an ending can still
   * change. Only switch steps are let through, rather than the rest being turned away by name, so a misspelled verb
   * is refused here as well: a step failing as the map changed would leave its fight unforgotten, to fail again on
   * every map change after it.
   * @param {JabsBossReaction} reaction The reaction to check.
   * @param {string} where Where in the configuration the reaction lives, named for the error.
   */
  static #validateEndTrigger(reaction, where)
  {
    const strayVerbs = reaction.steps()
      .filter(step => this.#isSwitchStep(step) === false)
      .map(step => step.verb());

    // an ending made of nothing but switches can always be answered.
    if (strayVerbs.length === 0) return;

    const reason = 'a fight that has ended can only turn switches on or off';
    throw new Error(`Boss ${where} answers the fight ending with [ ${strayVerbs.join(', ')} ], but ${reason}.`);
  }

  /**
   * Determines whether a step does nothing but turn a switch on or off.
   * @param {JabsBossStep} step The step to check.
   * @returns {boolean}
   */
  static #isSwitchStep(step)
  {
    const verb = step.verb();

    return verb === JabsBossManager.Verbs.TurnOnSwitch || verb === JabsBossManager.Verbs.TurnOffSwitch;
  }

  /**
   * Confirms a single step refers only to things that exist, judged by what its verb reads.
   * @param {JabsBossEncounter} encounter The encounter owning the step.
   * @param {JabsBossStep} step The step to check.
   * @param {string} where Where in the configuration the step lives, named for the error.
   */
  static #validateStep(encounter, step, where)
  {
    // a verb nothing implements is left alone here: it fails loudly the moment it is performed, which
    // names it just as plainly.
    switch (step.verb())
    {
      case JabsBossManager.Verbs.ForceSkill:
        this.#validateStepParticipant(encounter, step, where);
        this.#validateReference($dataSkills[step.skillId()], step.skillId(), step.expect(), `${where} skill`);
        return;
      case JabsBossManager.Verbs.AddState:
      case JabsBossManager.Verbs.RemoveState:
        this.#validateStepParticipant(encounter, step, where);
        this.#validateReference($dataStates[step.stateId()], step.stateId(), step.expect(), `${where} state`);
        return;
      case JabsBossManager.Verbs.ChangeImage:
        this.#validateStepParticipant(encounter, step, where);
        return;
      case JabsBossManager.Verbs.QuickenRoutine:
        this.#validateRoutineKey(encounter, step.routineKey(), where);
        return;
      case JabsBossManager.Verbs.Spawn:
        this.#validateReference($dataEnemies[step.enemyId()], step.enemyId(), step.expect(), `${where} spawned enemy`);
        return;
      case JabsBossManager.Verbs.Tint:
        this.#validateTone(step, where);
        return;
      case JabsBossManager.Verbs.Animation:
        this.#validateStepParticipant(encounter, step, where);
        this.#validateReference(
          $dataAnimations[step.animationId()], step.animationId(), step.expect(), `${where} animation`);
        return;
      case JabsBossManager.Verbs.Dialogue:
        this.#validateStepParticipant(encounter, step, where);
        this.#validateLines(step, where, 'has a participant say nothing at all');
        return;
      case JabsBossManager.Verbs.Blink:
        this.#validateStepParticipant(encounter, step, where);
        this.#validateDirection(step, where);
        return;
      case JabsBossManager.Verbs.LearnSkill:
        this.#validateStepParticipant(encounter, step, where);
        this.#validateReference($dataSkills[step.skillId()], step.skillId(), step.expect(), `${where} skill`);
        return;
      case JabsBossManager.Verbs.StartRoutine:
        this.#validateRoutineKey(encounter, step.routineKey(), where);
        return;
      case JabsBossManager.Verbs.Face:
        this.#validateStepParticipant(encounter, step, where);
        this.#validateFacing(step, where);
        return;
      case JabsBossManager.Verbs.Log:
        this.#validateLines(step, where, 'writes nothing at all to the dialogue log');
        return;
      case JabsBossManager.Verbs.Summon:
        this.#validateSummonStep(encounter, step, where);
        return;
      case JabsBossManager.Verbs.Jump:
        this.#validateStepParticipant(encounter, step, where);
        return;
      case JabsBossManager.Verbs.TurnOnSwitch:
        this.#validateSwitch(step.switchId(), `${where} turns on switch [ ${step.switchId()} ]`);
        return;
      case JabsBossManager.Verbs.TurnOffSwitch:
        this.#validateSwitch(step.switchId(), `${where} turns off switch [ ${step.switchId()} ]`);
        return;
    }
  }

  /**
   * Confirms a summon names a participant the encounter has, and one held back to be summoned.
   *
   * A summon naming nobody would mean the boss, and the boss is there from the start. Summoning a participant that
   * is also there from the start would put a second body for it on the map, leaving the first standing with nothing
   * in the fight watching it.
   * @param {JabsBossEncounter} encounter The encounter owning the step.
   * @param {JabsBossStep} step The step to check.
   * @param {string} where Where in the configuration the step lives, named for the error.
   */
  static #validateSummonStep(encounter, step, where)
  {
    const key = step.participantKey();

    // a summon brings in somebody in particular.
    if (key === String.empty)
    {
      throw new Error(`Boss ${where} summons nobody: a summon names the participant it brings in.`);
    }

    this.#validateParticipantKey(encounter, key, where);

    // only a participant held back from the start is there to be brought in.
    const participant = encounter.participants()
      .find(candidate => candidate.key() === key);
    if (participant.isSummoned()) return;

    const summons = `summons participant [ ${key} ]`;
    throw new Error(`Boss ${where} ${summons}, but it is there from the start and needs no summoning.`);
  }

  /**
   * Confirms a blink faces a way a character can face: down, left, right or up, or none to keep its facing.
   *
   * The engine reads any other number as a facing too, and a body facing nowhere fires whatever it fires next
   * at nothing.
   * @param {JabsBossStep} step The step to check.
   * @param {string} where Where in the configuration the step lives, named for the error.
   */
  static #validateDirection(step, where)
  {
    if (BLINK_DIRECTIONS.includes(step.direction())) return;

    const facing = `blinks to face [ ${step.direction()} ]`;
    throw new Error(`Boss ${where} ${facing}, which is not down (2), left (4), right (6) or up (8).`);
  }

  /**
   * Confirms a facing step turns its participant a way a character can face: down, left, right or up.
   *
   * Unlike a blink, a facing step has no "keep the way it faced" to fall back on: turning to face nowhere in
   * particular is no turn at all, and the engine reads any other number as a facing anyway, leaving the body
   * to fire whatever it fires next at nothing.
   * @param {JabsBossStep} step The step to check.
   * @param {string} where Where in the configuration the step lives, named for the error.
   */
  static #validateFacing(step, where)
  {
    if (FACE_DIRECTIONS.includes(step.direction())) return;

    const facing = `turns to face [ ${step.direction()} ]`;
    throw new Error(`Boss ${where} ${facing}, which is not down (2), left (4), right (6) or up (8).`);
  }

  /**
   * Confirms a tint names a whole screen tone: red, green, blue and gray.
   *
   * The engine reads a tone by position, so one with a value missing would not fail- it would settle on a
   * color nobody chose.
   * @param {JabsBossStep} step The step to check.
   * @param {string} where Where in the configuration the step lives, named for the error.
   */
  static #validateTone(step, where)
  {
    if (step.tone().length === 4) return;

    throw new Error(`Boss ${where} tints the screen to [ ${step.tone()} ], which is not red, green, blue and gray.`);
  }

  /**
   * Confirms a line says something, whether it is said aloud or written to the dialogue log.
   *
   * An empty message still opens a window and still holds the fight until the player dismisses it, which
   * reads as the game stalling for no reason. An empty entry in the log is a blank row that means nothing.
   * @param {JabsBossStep} step The step to check.
   * @param {string} where Where in the configuration the step lives, named for the error.
   * @param {string} failure What the step would do with no lines, named for the error.
   */
  static #validateLines(step, where, failure)
  {
    if (step.lines().length > 0) return;

    throw new Error(`Boss ${where} ${failure}.`);
  }

  /**
   * Confirms the participant a step acts on is one the encounter has. A step naming nobody acts on the
   * boss, who always exists.
   * @param {JabsBossEncounter} encounter The encounter owning the step.
   * @param {JabsBossStep} step The step to check.
   * @param {string} where Where in the configuration the step lives, named for the error.
   */
  static #validateStepParticipant(encounter, step, where)
  {
    const key = step.participantKey();
    if (key === String.empty) return;

    this.#validateParticipantKey(encounter, key, where);
  }

  /**
   * Confirms an encounter has a participant answering to the given name.
   *
   * A misspelled name is not an error anything else would catch: a reaction waiting on it would never
   * fire, and a step acting on it would act on nobody, and the fight would simply play wrong.
   * @param {JabsBossEncounter} encounter The encounter to look in.
   * @param {string} key The participant name to find.
   * @param {string} where Where in the configuration the name was given, named for the error.
   */
  static #validateParticipantKey(encounter, key, where)
  {
    const isKnown = encounter.participants()
      .some(participant => participant.key() === key);
    if (isKnown) return;

    throw new Error(`Boss ${where} names participant [ ${key} ], but the encounter has nobody by that name.`);
  }

  /**
   * Confirms an encounter has a routine answering to the given name.
   * @param {JabsBossEncounter} encounter The encounter to look in.
   * @param {string} key The routine name to find.
   * @param {string} where Where in the configuration the name was given, named for the error.
   */
  static #validateRoutineKey(encounter, key, where)
  {
    const isKnown = encounter.routines()
      .some(routine => routine.key() === key);
    if (isKnown) return;

    throw new Error(`Boss ${where} names routine [ ${key} ], but the encounter has no routine by that name.`);
  }

  /**
   * Confirms one database row still carries the name it was authored against.
   * @param {RPG_Base} databaseEntry The row the id currently resolves to.
   * @param {number} id The id being checked, named for the error.
   * @param {string} expected The name recorded when the encounter was authored.
   * @param {string} description Where in the configuration this reference lives.
   */
  static #validateReference(databaseEntry, id, expected, description)
  {
    // an author who did not record a name gets no tripwire, which is their choice to make.
    if (expected === String.empty) return;

    const actual = databaseEntry ? databaseEntry.name : '<nothing>';
    if (actual === expected) return;

    const drift = `was authored as [ ${expected} ] but is now [ ${actual} ]`;
    throw new Error(`Boss configuration drift: ${description} id [ ${id} ] ${drift}.`);
  }

  //endregion validation

  //region boss resolution
  /**
   * Gets the {@link JABS_Battler} for the given participant of the active encounter.
   * @param {JabsBossParticipant} participant The participant to resolve.
   * @returns {JABS_Battler|null} The battler, or null when its body is not currently on the map.
   */
  static getParticipantJabsBattler(participant)
  {
    const body = this.#participantBodies.get(participant.key());

    // a participant has a body only while a fight that spawned it is running.
    if (!body) return null;

    // a body that has left the map no longer answers to its old slot: the slot may sit empty, or hold
    // whatever was dropped there since. Absence is normal rather than exceptional- bodies despawn on
    // defeat- so the map has to still hold this very body for it to count.
    if ($gameMap.event(body.eventId()) !== body) return null;

    // a fallen body keeps its slot for a while once its death scene ends, but no longer carries a battler.
    if (body.isErased()) return null;

    return body.getJabsBattler();
  }

  /**
   * Determines whether a battler is the body of one of the active encounter's participants: the boss, any other
   * body the fight is won by felling, or a bystander standing in it, whether it was there from the start or has
   * since been summoned.
   *
   * What a fight spawns for itself, such as a hazard, is no participant, and neither is anything that was on the
   * map before the fight began.
   * @param {JABS_Battler} jabsBattler The battler to check.
   * @returns {boolean}
   */
  static isParticipant(jabsBattler)
  {
    const body = jabsBattler.getCharacter();

    return [ ...this.#participantBodies.values() ].includes(body);
  }

  /**
   * Gets the {@link Game_Battler} for the primary body of the active encounter.
   * @returns {Game_Battler|null} The battler, or null when no encounter is running.
   */
  static getBossGameBattler()
  {
    const jabsBattler = this.getBossJabsBattler();
    if (!jabsBattler) return null;

    return jabsBattler.getBattler();
  }

  /**
   * Gets the {@link JABS_Battler} for the primary body of the active encounter.
   * @returns {JABS_Battler|null} The battler, or null when no encounter is running.
   */
  static getBossJabsBattler()
  {
    if (!this.#activeEncounter) return null;

    const primary = this.#activeEncounter.primaryParticipant();

    return this.getParticipantJabsBattler(primary);
  }

  /**
   * Gets the primary boss's current health as a whole-number percent.
   * @returns {number} The percent, or zero when there is no boss to measure.
   */
  static getBossHpPercent()
  {
    const gameBattler = this.getBossGameBattler();
    if (!gameBattler) return 0;

    return gameBattler.currentHpPercent100();
  }

  /**
   * Determines whether the primary boss is at or below a given health percent.
   * @param {number} hpPercentThreshold The percent to compare inclusively against.
   * @returns {boolean} True when the boss is at or below the threshold, false otherwise.
   */
  static isBossBelowHpThreshold(hpPercentThreshold)
  {
    const gameBattler = this.getBossGameBattler();
    if (!gameBattler) return false;

    return gameBattler.currentHpPercent100() <= hpPercentThreshold;
  }

  /**
   * Determines whether the primary boss is at or above a given health percent.
   * @param {number} hpPercentThreshold The percent to compare inclusively against.
   * @returns {boolean} True when the boss is at or above the threshold, false otherwise.
   */
  static isBossAboveHpThreshold(hpPercentThreshold)
  {
    const gameBattler = this.getBossGameBattler();
    if (!gameBattler) return false;

    return gameBattler.currentHpPercent100() >= hpPercentThreshold;
  }

  //endregion boss resolution

  //region update
  /**
   * Advances the active encounter by one frame.
   */
  static update()
  {
    if (!this.hasActiveEncounter()) return;

    // a scene the map is playing holds the whole fight, the boss's own scenes included, so that a line never
    // talks over the story.
    if ($gameMap.isEventRunning()) return;

    // every scene a lane is playing moves on before anything else in the fight does.
    this.#lanes.forEach(lane => this.#updateScene(lane));

    // only fight time counts. While a message is on screen the battle system holds every battler still, and a
    // routine that kept counting through it would spring on the player the moment the message closed.
    if (this.#isFightHeld()) return;

    // steps held behind a scene take their turn now that it is over. Every lane has just played as far as it can,
    // so one still holding steps is one waiting on a scene, and a lane playing no scene has nothing left at all.
    this.#lanes.forEach(lane => this.#runLane(lane));
    this.#lanes = this.#lanes.filter(lane => this.#isScenePlaying(lane));

    // whatever just happened in the fight is answered before anything else moves.
    this.#updateReactions();

    // a fight whose every body has fallen tells the story so, once.
    this.#updateDefeat();

    // a forced cast lands the moment its windup ends, whether or not its battler's own AI is there to fire it.
    this.#forcedCasts.forEach((actions, jabsBattler) => this.#landForcedCast(jabsBattler, actions));

    this.#activeEncounter.routines()
      .forEach(routine => this.#updateRoutine(routine));
  }

  /**
   * Fires a cast the fight forced once its windup has ended, if its battler's own AI has not fired it already.
   *
   * It is fired by the AI's own hand, through the same checks and the same firing a decided action always gets,
   * so a forced cast lands exactly as it would have with the AI there to fire it.
   * @param {JABS_Battler} jabsBattler The battler winding the cast up.
   * @param {JABS_Action[]} actions The actions it was told to cast.
   */
  static #landForcedCast(jabsBattler, actions)
  {
    // a cast the battler's own AI already fired, or traded for another, is no longer the fight's to land.
    if (jabsBattler.getDecidedAction() !== actions)
    {
      this.#forcedCasts.delete(jabsBattler);
      return;
    }

    // a fallen battler lands nothing.
    if (jabsBattler.getBattler()
      .isDead())
    {
      this.#forcedCasts.delete(jabsBattler);
      return;
    }

    // the windup is still playing, or a battler free to move has yet to walk into position.
    if (JABS_AiManager.needsActionExecution(jabsBattler) === false) return;

    JABS_AiManager.executeAiPhase2Action(jabsBattler);
    this.#forcedCasts.delete(jabsBattler);
  }

  /**
   * Advances the scene a lane is playing, if it is playing one.
   * @param {JabsBossLane} lane The lane whose scene to advance.
   */
  static #updateScene(lane)
  {
    if (this.#isScenePlaying(lane) === false) return;

    lane.scene.update();
  }

  /**
   * Determines whether a lane is in the middle of playing a scene.
   * @param {JabsBossLane} lane The lane to check.
   * @returns {boolean}
   */
  static #isScenePlaying(lane)
  {
    // a lane that has played no scene yet is not playing one.
    if (lane.scene === null) return false;

    return lane.scene.isRunning();
  }

  /**
   * Fires every reaction whose moment has just arrived.
   */
  static #updateReactions()
  {
    // a fight already won answers nothing more: winning takes its bystanders off the map, and leaving that way is not
    // falling.
    if (this.#bossDefeated) return;

    // the fight beginning was answered as it began, and its ending is answered as it ends. Everything in between is
    // watched for from here.
    this.#activeEncounter.reactions()
      .filter(reaction => this.#isMidFightReaction(reaction))
      .filter(reaction => this.#isReactionDue(reaction))
      .forEach(reaction => this.#fireReaction(reaction));
  }

  /**
   * Determines whether a reaction answers something that happens partway through a fight: bodies falling, or bodies
   * worn down. Those are watched for on every frame. The fight beginning and the fight ending each come exactly once,
   * and are answered at that moment instead.
   * @param {JabsBossReaction} reaction The reaction to check.
   * @returns {boolean}
   */
  static #isMidFightReaction(reaction)
  {
    const trigger = reaction.trigger();

    return trigger === JabsBossReaction.Triggers.Fallen || trigger === JabsBossReaction.Triggers.Health;
  }

  /**
   * Determines whether a reaction is due: not yet spent this fight, and its moment has arrived.
   * @param {JabsBossReaction} reaction The reaction to check.
   * @returns {boolean}
   */
  static #isReactionDue(reaction)
  {
    // a reaction answers its moment once per fight.
    if (this.#firedReactions.has(reaction)) return false;

    // a health reaction's moment is a body worn down far enough.
    if (reaction.trigger() === JabsBossReaction.Triggers.Health) return this.#isHealthReached(reaction);

    // a fallen reaction's moment is every body it waits on having fallen.
    return reaction.participantKeys()
      .every(key => this.#hasFallen(key));
  }

  /**
   * Determines whether the participant of the given name has fallen and finished dying.
   *
   * J-ABS erases a body only once its last words are said, so an erased body is one that has finished falling. A
   * participant still waiting to be summoned has not fallen, since it has yet to arrive.
   * @param {string} key The participant's author-facing name.
   * @returns {boolean}
   */
  static #hasFallen(key)
  {
    // a participant with no body yet has not so much as stood.
    if (this.#participantBodies.has(key) === false) return false;

    return this.#participantBodies.get(key)
      .isErased();
  }

  /**
   * Determines whether every participant a health reaction watches is standing at or below its percent.
   * @param {JabsBossReaction} reaction The health reaction to check.
   * @returns {boolean}
   */
  static #isHealthReached(reaction)
  {
    return this.#watchedParticipants(reaction)
      .every(participant => this.#isWornDownTo(participant, reaction.belowPercent()));
  }

  /**
   * Gets the participants a health reaction watches: the ones it names, or the boss when it names nobody.
   * @param {JabsBossReaction} reaction The health reaction.
   * @returns {JabsBossParticipant[]}
   */
  static #watchedParticipants(reaction)
  {
    // naming nobody watches the boss, the same way a step naming nobody acts on it.
    if (reaction.participantKeys().length === 0) return [ this.#activeEncounter.primaryParticipant() ];

    return reaction.participantKeys()
      .map(key => this.#participantByKey(key));
  }

  /**
   * Determines whether a participant is still standing, at or below a percent of its health.
   * @param {JabsBossParticipant} participant The participant to measure.
   * @param {number} percent The percent to compare inclusively against.
   * @returns {boolean}
   */
  static #isWornDownTo(participant, percent)
  {
    const jabsBattler = this.getParticipantJabsBattler(participant);

    // a body gone from the map has no health left to pass through.
    if (!jabsBattler) return false;

    // a body already falling is past every turning point it had: its fight is ending, not changing.
    const battler = jabsBattler.getBattler();
    if (battler.isDead()) return false;

    return battler.currentHpPercent100() <= percent;
  }

  /**
   * Spends a reaction, then performs it.
   * @param {JabsBossReaction} reaction The reaction to fire.
   */
  static #fireReaction(reaction)
  {
    // spent before anything it does, so nothing it sets in motion can fire it a second time.
    this.#firedReactions.add(reaction);

    this.#performReaction(reaction);
  }

  /**
   * Performs each of a reaction's steps, in order.
   * @param {JabsBossReaction} reaction The reaction to perform.
   */
  static #performReaction(reaction)
  {
    this.#performSteps(reaction, reaction.steps());
  }

  /**
   * Opens a lane for steps, then plays as many of them as may play right now.
   * @param {JabsBossRoutine|JabsBossReaction} owner The routine or reaction whose steps these are.
   * @param {JabsBossStep[]} steps The steps to perform, in order.
   */
  static #performSteps(owner, steps)
  {
    const lane = { owner, steps: [ ...steps ], scene: null };
    this.#lanes.push(lane);

    this.#runLane(lane);
  }

  /**
   * Plays a lane's steps in order, stopping at a scene: every step behind one waits until it is over.
   * @param {JabsBossLane} lane The lane to play.
   */
  static #runLane(lane)
  {
    while (lane.steps.length > 0 && this.#isScenePlaying(lane) === false)
    {
      const step = lane.steps.shift();
      this.#executeStep(step, lane);
    }
  }

  /**
   * Settles the active encounter as won on the first frame every one of its bodies has fallen, and lets
   * the story know.
   */
  static #updateDefeat()
  {
    // a fight is only ever won once.
    if (this.#bossDefeated) return;

    // a body still standing, or still saying its last words, means the fight is not over.
    if (!this.#isEveryBodyGone()) return;

    this.#bossDefeated = true;

    // whatever the fight woke goes quiet with it, whoever stood by leaves with it, and nothing it was still in
    // the middle of plays on.
    this.#clearExtraBodies();
    this.#clearBystanders();
    this.#lanes = [];

    this.#announceDefeat();
  }

  /**
   * Determines whether every body the active encounter is won by felling has fallen and finished dying.
   *
   * J-ABS erases a fallen body only once its death scene has played out, so an erased body is one whose
   * last words have all been said. Each body is asked directly rather than looked up on the map: a fallen
   * body's slot is freed once it leaves the map, and whatever is dropped next can move into it, so the map
   * can no longer say whether the boss fell. The body still can. A bystander is never asked at all, since the
   * fight is not won by felling it, and a participant still waiting to be summoned keeps the fight going until
   * it has arrived and fallen too.
   * @returns {boolean}
   */
  static #isEveryBodyGone()
  {
    return this.#winningParticipants()
      .every(participant => this.#hasFallen(participant.key()));
  }

  /**
   * Gets the participants the active encounter is won by felling: every one of them but its bystanders.
   * @returns {JabsBossParticipant[]}
   */
  static #winningParticipants()
  {
    return this.#activeEncounter.participants()
      .filter(participant => participant.isBystander() === false);
  }

  /**
   * Answers an enemy falling while a fight is on. The moment the last body the fight is won by felling goes down,
   * whatever the fight spawned for itself leaves the map with it, before any death scene can play: a hazard has
   * no business striking at the player through the boss's last words. The win itself is still told to the story
   * once every death scene has played out.<br/>
   * J-ABS calls this from the very handler that starts a defeated enemy's death scene, because the fight's own
   * update stands still for as long as a scene is playing, and would only notice once the scene was over.
   */
  static onEnemyDefeated()
  {
    // no fight on, so nothing of a fight's to take away.
    if (!this.hasActiveEncounter()) return;

    // a body the fight is won by felling is still standing.
    const isEveryWinningBodyDown = this.#winningParticipants()
      .every(participant => this.#isDown(participant.key()));
    if (isEveryWinningBodyDown === false) return;

    // whatever the fight spawned goes with its last winning body.
    this.#clearExtraBodies();
  }

  /**
   * Determines whether the participant of the given name is down: dead, whether or not its death scene has
   * played out yet. A participant still waiting to be summoned is not down, since it has yet to arrive.
   * @param {string} key The participant's author-facing name.
   * @returns {boolean}
   */
  static #isDown(key)
  {
    // a participant with no body yet has not so much as stood.
    if (this.#participantBodies.has(key) === false) return false;

    const body = this.#participantBodies.get(key);

    // a body erased once its last words were said has finished falling.
    if (body.isErased()) return true;

    // a body still on the map is down the moment its battler dies, though its death scene may be yet to play.
    return body.getJabsBattler()
      .getBattler()
      .isDead();
  }

  /**
   * Turns on the active encounter's defeat switch, when it names one and the fight was won in its arena.
   */
  static #announceDefeat()
  {
    // the story only hears of a fight won where the story put it. A test hall staging the same fight on
    // a map of its own can be won over and over without the game ever believing the boss is dead.
    if ($gameMap.mapId() !== this.#activeEncounter.mapId()) return;

    // a fight whose ending the story learns some other way names no switch.
    const switchId = this.#activeEncounter.defeatSwitchId();
    if (switchId === 0) return;

    $gameSwitches.setValue(switchId, true);
  }

  /**
   * Determines whether the fight is being held still for a message, the way the battle system holds every
   * battler while one is on screen. A participant's own line counts: by the time this is asked, any line
   * being said has already been put on screen.
   * @returns {boolean}
   */
  static #isFightHeld()
  {
    return $gameMessage.isBusy();
  }

  /**
   * Advances a single routine by one frame, executing it when it comes due.
   * @param {JabsBossRoutine} routine The routine to advance.
   */
  static #updateRoutine(routine)
  {
    // a dormant routine has no countdown until a step starts it, and until then the fight never advances it.
    if (this.#routineCountdowns.has(routine.key()) === false) return;

    const remaining = this.#routineCountdowns.get(routine.key());

    // not due yet; burn a frame and wait.
    if (remaining > 0)
    {
      this.#routineCountdowns.set(routine.key(), remaining - 1);
      return;
    }

    // a routine still playing its last run waits for it to finish, rather than starting a second run over the top.
    if (this.#isRoutinePlaying(routine)) return;

    // a boss that cannot act right now- off the map, fallen, or already casting- holds its turn at zero and takes it
    // the first frame it can, once, rather than queuing. Queueing would mean a long cast releases into every missed
    // execution firing back to back, which reads as a bug to the player even though the arithmetic is correct.
    if (this.#canExecuteRoutine() === false) return;

    this.#executeRoutine(routine);

    // the next wait is however long this routine waits now, which a quickening may have shortened.
    this.#routineCountdowns.set(routine.key(), this.#routineCadences.get(routine.key()));
  }

  /**
   * Determines whether the active encounter's boss is in a state where a routine may execute.
   *
   * A routine's turn is judged by the boss, whichever participant its steps act on: the boss is who the
   * fight's rhythm belongs to.
   * @returns {boolean}
   */
  static #canExecuteRoutine()
  {
    const jabsBattler = this.getBossJabsBattler();

    // no body on the map means nothing to drive.
    if (!jabsBattler) return false;

    // a dead boss is mid-collapse and its fight is effectively over.
    if (jabsBattler.getBattler().isDead()) return false;

    // interrupting a cast would delete the telegraph the player is currently reading.
    if (jabsBattler.isCastingOrChanneling()) return false;

    return true;
  }

  /**
   * Determines whether a routine's last run is still playing.
   * @param {JabsBossRoutine} routine The routine to check.
   * @returns {boolean}
   */
  static #isRoutinePlaying(routine)
  {
    return this.#lanes.some(lane => lane.owner === routine);
  }

  /**
   * Performs every step of a routine, in order.
   * @param {JabsBossRoutine} routine The routine to perform.
   */
  static #executeRoutine(routine)
  {
    this.#performSteps(routine, routine.steps());
  }

  /**
   * Performs a single step of a routine or reaction.
   * @param {JabsBossStep} step The step to perform.
   * @param {JabsBossLane} lane The lane playing it, which a step that takes time plays its scene on.
   */
  static #executeStep(step, lane)
  {
    switch (step.verb())
    {
      case JabsBossManager.Verbs.ForceSkill:
        this.#executeForceSkill(step);
        break;
      case JabsBossManager.Verbs.AddState:
        this.#executeAddState(step);
        break;
      case JabsBossManager.Verbs.RemoveState:
        this.#executeRemoveState(step);
        break;
      case JabsBossManager.Verbs.ChangeImage:
        this.#executeChangeImage(step);
        break;
      case JabsBossManager.Verbs.QuickenRoutine:
        this.#executeQuickenRoutine(step);
        break;
      case JabsBossManager.Verbs.Spawn:
        this.#executeSpawn(step);
        break;
      case JabsBossManager.Verbs.Tint:
        this.#executeTint(step);
        break;
      case JabsBossManager.Verbs.Animation:
        this.#executeAnimation(step);
        break;
      case JabsBossManager.Verbs.Dialogue:
        this.#executeDialogue(step, lane);
        break;
      case JabsBossManager.Verbs.Blink:
        this.#executeBlink(step, lane);
        break;
      case JabsBossManager.Verbs.Wait:
        this.#executeWait(step, lane);
        break;
      case JabsBossManager.Verbs.LearnSkill:
        this.#executeLearnSkill(step);
        break;
      case JabsBossManager.Verbs.StartRoutine:
        this.#executeStartRoutine(step);
        break;
      case JabsBossManager.Verbs.Face:
        this.#executeFace(step);
        break;
      case JabsBossManager.Verbs.Log:
        this.#executeLog(step);
        break;
      case JabsBossManager.Verbs.Summon:
        this.#executeSummon(step);
        break;
      case JabsBossManager.Verbs.Jump:
        this.#executeJump(step, lane);
        break;
      case JabsBossManager.Verbs.TurnOnSwitch:
        this.#executeSwitch(step, true);
        break;
      case JabsBossManager.Verbs.TurnOffSwitch:
        this.#executeSwitch(step, false);
        break;
      default:
        throw new Error(`Unrecognized boss step verb: [ ${step.verb()} ].`);
    }
  }

  /**
   * Gets the battler a step acts on: the participant it names, or the boss when it names nobody.
   * @param {JabsBossStep} step The step being performed.
   * @returns {JABS_Battler|null} The battler, or null when that participant has no body on the map.
   */
  static #stepJabsBattler(step)
  {
    const participant = this.#stepParticipant(step);

    return this.getParticipantJabsBattler(participant);
  }

  /**
   * Gets the participant a step acts on: the one it names, or the boss when it names nobody.
   * @param {JabsBossStep} step The step being performed.
   * @returns {JabsBossParticipant}
   */
  static #stepParticipant(step)
  {
    // a step naming nobody acts on the boss itself.
    const key = step.participantKey();
    if (key === String.empty) return this.#activeEncounter.primaryParticipant();

    return this.#participantByKey(key);
  }

  /**
   * Gets the active encounter's participant answering to the given name.
   * @param {string} key The participant's author-facing name.
   * @returns {JabsBossParticipant}
   */
  static #participantByKey(key)
  {
    // starting the encounter already proved somebody answers to the name.
    return this.#activeEncounter.participants()
      .find(participant => participant.key() === key);
  }

  /**
   * Makes a participant perform the skill named by a step.
   *
   * There are two genuinely different ways to make a battler use a skill, and which one is correct
   * depends entirely on whether the skill has a telegraph worth preserving.
   * @param {JabsBossStep} step The step naming the skill to perform.
   */
  static #executeForceSkill(step)
  {
    const jabsBattler = this.#stepJabsBattler(step);

    // a body no longer on the map has nothing left to perform with.
    if (!jabsBattler) return;

    // the instant path bypasses cost, cooldown, and cast time alike. That is what makes it right
    // for scripted set-pieces and wrong for anything the player is meant to react to.
    if (step.isCast() === false)
    {
      $jabsEngine.forceMapAction(jabsBattler, step.skillId(), false);
      return;
    }

    // the deliberate path walks the same road the player's own inputs walk: decide the action,
    // start its cast timer, and let the AI's phase-two handler fire it once the wind-up completes.
    // That wind-up is the telegraph, and it is the only reason a frontal cone is dodgeable.
    const actionOptions = JABS_ActionOptions.Builder()
      .build();
    const actions = jabsBattler.createJabsActionFromSkill(step.skillId(), actionOptions);
    jabsBattler.setDecidedAction(actions);

    const [ primaryAction, ] = actions;
    jabsBattler.setCastCountdown(primaryAction.getCastTime());

    // a decided action only fires once its battler is in position, and only walking there says so. A boss
    // held in place can never take that step, so it casts from where it stands rather than winding up the
    // skill and then waiting forever.
    if (jabsBattler.canBattlerMove() === false)
    {
      jabsBattler.setInPosition(true);
    }

    // phase two is where a decided action is cast and then executed; without this the action would
    // sit decided but unprocessed until the AI happened to arrive there on its own.
    jabsBattler.setPhase(2);

    // the AI fires the finished windup when it can, and the fight fires it when the AI is not there to.
    this.#forcedCasts.set(jabsBattler, actions);
  }

  /**
   * Puts the state named by a step on its participant.
   * @param {JabsBossStep} step The step naming the participant and the state.
   */
  static #executeAddState(step)
  {
    const jabsBattler = this.#stepJabsBattler(step);

    // a body no longer on the map has nothing left to put a state on.
    if (!jabsBattler) return;

    // the participant puts the state on itself. Naming a source is what makes it a JABS state that keeps
    // to its own timing, rather than a vanilla one that silently never expires.
    const battler = jabsBattler.getBattler();
    battler.addState(step.stateId(), battler);
  }

  /**
   * Takes the state named by a step off its participant.
   * @param {JabsBossStep} step The step naming the participant and the state.
   */
  static #executeRemoveState(step)
  {
    const jabsBattler = this.#stepJabsBattler(step);

    // a body no longer on the map has nothing left to take a state off.
    if (!jabsBattler) return;

    const battler = jabsBattler.getBattler();
    battler.removeState(step.stateId());
  }

  /**
   * Changes what a step's participant looks like.
   *
   * A spawned body has a single page, so nothing that refreshes the map can put its old look back: a page
   * is only set up again when the event changes which page it is on.
   * @param {JabsBossStep} step The step naming the participant and its new look.
   */
  static #executeChangeImage(step)
  {
    const jabsBattler = this.#stepJabsBattler(step);

    // a body no longer on the map has nothing left to change.
    if (!jabsBattler) return;

    const body = jabsBattler.getCharacter();
    body.setImage(step.characterName(), step.characterIndex());
  }

  /**
   * Shortens how long the routine named by a step waits between executions.
   * @param {JabsBossStep} step The step naming the routine and by how much.
   */
  static #executeQuickenRoutine(step)
  {
    const key = step.routineKey();

    // a routine quickened past nothing simply runs as often as its boss is able to act, since a wait at
    // or below zero is already due.
    const cadence = this.#routineCadences.get(key);
    this.#routineCadences.set(key, cadence - step.frames());

    // a dormant routine has no wait underway yet; it starts on its shortened cadence once something wakes it.
    if (this.#routineCountdowns.has(key) === false) return;

    // the fight speeds up now rather than one execution from now: the wait already underway shortens too.
    const remaining = this.#routineCountdowns.get(key);
    this.#routineCountdowns.set(key, remaining - step.frames());
  }

  /**
   * Wakes the dormant routine a step names: it plays at once, then keeps its cadence from there.
   *
   * A fight that turns a corner- a summoner starting at two thirds, a tour of the room starting at two fifths- is a
   * routine that sat dormant until a reaction to that moment started it.
   * @param {JabsBossStep} step The step naming the routine.
   */
  static #executeStartRoutine(step)
  {
    const key = step.routineKey();

    // a routine already running carries on at its own pace; starting it again would only throw away its wait.
    if (this.#routineCountdowns.has(key)) return;

    this.#routineCountdowns.set(key, 0);
  }

  /**
   * Puts the body a step names onto its tile, as part of the fight without being a body the fight needs
   * felled.
   * @param {JabsBossStep} step The step naming the enemy, its template, its tile, and how it arrives.
   */
  static #executeSpawn(step)
  {
    const body = $jabsEngine.addEnemyToMap(step.x(), step.y(), step.templateId());

    // the body has to be exactly who the configuration says it is, the same as any participant's.
    const who = `encounter [ ${this.#activeEncounter.key()} ] spawn of enemy [ ${step.enemyId()} ]`;
    this.#confirmBody(body, step.enemyId(), step.templateId(), who);

    this.#extraBodies.push(body);
    this.#flareArrival(body, step.animationId());
  }

  /**
   * Brings the participant a step names onto its own tile, from its own template, exactly the way a participant
   * there from the start arrived. From here on it is a participant like any other.
   * @param {JabsBossStep} step The step naming the participant and the flash it arrives in.
   */
  static #executeSummon(step)
  {
    // starting the encounter already proved the participant exists and was held back for this.
    const participant = this.#participantByKey(step.participantKey());
    const body = this.#spawnParticipant(this.#activeEncounter, participant);

    this.#flareArrival(body, step.animationId());
  }

  /**
   * Plays the flash a body arrives in, so the player sees where the new threat came from.
   * @param {Game_Event} body The body arriving.
   * @param {number} animationId The animation it arrives in, or zero for none.
   */
  static #flareArrival(body, animationId)
  {
    // a body can just as well arrive quietly.
    if (animationId === 0) return;

    $gameTemp.requestAnimation([ body ], animationId);
  }

  /**
   * Teaches the participant a step names the skill it names, so its own AI can use it from now on.
   * @param {JabsBossStep} step The step naming the participant and the skill.
   */
  static #executeLearnSkill(step)
  {
    const jabsBattler = this.#stepJabsBattler(step);

    // a body no longer on the map has nobody left to learn anything.
    if (!jabsBattler) return;

    jabsBattler.getBattler()
      .learnSkill(step.skillId());
  }

  /**
   * Shifts the whole screen toward the tone a step names, over the time it names.
   * @param {JabsBossStep} step The step naming the tone and how long it takes to settle.
   */
  static #executeTint(step)
  {
    // the first tint of a fight remembers the tint the screen was headed for, so ending the fight can hand that
    // back. The destination rather than the colour on screen: partway through a fade that colour is one nobody
    // asked for, and a fight started in the same frame another one ends would mistake the old fight's tint, not
    // yet painted away, for the room's own.
    if (this.#toneBeforeFight.length === 0)
    {
      this.#toneBeforeFight = [ ...$gameScreen.toneTarget() ];
    }

    $gameScreen.startTint(step.tone(), step.frames());
  }

  /**
   * Plays the animation a step names over its participant.
   * @param {JabsBossStep} step The step naming the participant and the animation.
   */
  static #executeAnimation(step)
  {
    const jabsBattler = this.#stepJabsBattler(step);

    // a body no longer on the map has nothing left to play over.
    if (!jabsBattler) return;

    const body = jabsBattler.getCharacter();
    $gameTemp.requestAnimation([ body ], step.animationId());
  }

  /**
   * Has a step's participant say its line, holding the fight until the player has read it.
   * @param {JabsBossStep} step The step naming the participant, their face and name, and their line.
   * @param {JabsBossLane} lane The lane playing it.
   */
  static #executeDialogue(step, lane)
  {
    const jabsBattler = this.#stepJabsBattler(step);

    // a body no longer on the map has nobody left to say the line.
    if (!jabsBattler) return;

    const speaker = jabsBattler.getCharacter();
    const commands = this.#dialogueCommands(step);
    this.#playScene(lane, commands, speaker.eventId());
  }

  /**
   * Builds the event commands that say a step's line: one Show Text with the speaker's face and name, then each
   * of its lines, then the end of the list.
   * @param {JabsBossStep} step The step naming the speaker and the line.
   * @returns {object[]}
   */
  static #dialogueCommands(step)
  {
    // a Show Text in the ordinary window at the bottom of the screen, wearing the speaker's face and name.
    const showText = this.#command(101, [ step.face(), step.faceIndex(), 0, 2, step.speaker() ]);

    // each line of the message is a text line of its own.
    const textLines = step.lines()
      .map(line => this.#command(401, [ line ]));

    return [ showText, ...textLines, this.#endOfList() ];
  }

  /**
   * Has a step's participant blink across the room: it flares and fades from where it stands, and a moment later
   * fades back in on the tile the step names, facing the way it names.
   * @param {JabsBossStep} step The step naming the participant, the tile, the facing, and the flare.
   * @param {JabsBossLane} lane The lane playing it.
   */
  static #executeBlink(step, lane)
  {
    const jabsBattler = this.#stepJabsBattler(step);

    // a body no longer on the map has nowhere left to go.
    if (!jabsBattler) return;

    const body = jabsBattler.getCharacter();
    const commands = this.#blinkCommands(step);
    this.#playScene(lane, commands, body.eventId());
  }

  /**
   * Builds the event commands for a blink, every one of them acting on the event playing it.
   * @param {JabsBossStep} step The step naming the tile, the facing, and the flare.
   * @returns {object[]}
   */
  static #blinkCommands(step)
  {
    const flare = this.#flareCommands(step);
    const fadeOut = this.#fadeRoute(BLINK_FADE_OUT, false);
    const fadeIn = this.#fadeRoute(BLINK_FADE_IN, true);

    // gone: a flare where it stood, and a fade out of sight that plays out while it is away.
    const vanish = [
      ...flare,
      this.#command(205, [ 0, fadeOut ]),
      this.#command(230, [ BLINK_AWAY_FRAMES ]),
    ];

    // back: on the new tile, facing the new way, with a flare and a fade in that it waits out.
    const arrive = [
      this.#command(203, [ 0, 0, step.x(), step.y(), step.direction() ]),
      ...flare,
      this.#command(205, [ 0, fadeIn ]),
      this.#command(230, [ BLINK_SETTLE_FRAMES ]),
    ];

    return [ ...vanish, ...arrive, this.#endOfList() ];
  }

  /**
   * Builds the command that plays a step's flare over the event playing it, when the step names one.
   * @param {JabsBossStep} step The step naming the flare.
   * @returns {object[]} The command, or none when the step names no animation.
   */
  static #flareCommands(step)
  {
    // a blink with no flare is just the fade.
    if (step.animationId() === 0) return [];

    return [ this.#command(212, [ 0, step.animationId(), false ]) ];
  }

  /**
   * Builds a move route that walks a body's opacity through the given values, a few frames apart.
   * @param {number[]} opacities The opacities to pass through, in order.
   * @param {boolean} wait Whether the scene waits for the fade to finish before moving on.
   * @returns {object}
   */
  static #fadeRoute(opacities, wait)
  {
    // each opacity holds for a moment before the next, which is what makes it a fade rather than a cut.
    const fade = opacities.flatMap(opacity => [
      { code: 42, parameters: [ opacity ] },
      { code: 15, parameters: [ BLINK_FADE_STEP_FRAMES ] },
    ]);

    return { list: [ ...fade, { code: 0, parameters: [] } ], repeat: false, skippable: true, wait };
  }

  /**
   * Has a step's participant leap from where it stands onto the tile the step names, the way a boss hops down from a
   * ledge nobody else can reach. It lands facing the way it leapt, and the steps behind it wait until it has landed.
   * @param {JabsBossStep} step The step naming the participant and the tile.
   * @param {JabsBossLane} lane The lane playing it.
   */
  static #executeJump(step, lane)
  {
    const jabsBattler = this.#stepJabsBattler(step);

    // a body no longer on the map has nowhere left to leap from.
    if (!jabsBattler) return;

    const body = jabsBattler.getCharacter();
    const commands = this.#jumpCommands(body, step);
    this.#playScene(lane, commands, body.eventId());
  }

  /**
   * Builds the event commands for a leap: a move route jumping the body playing it onto the step's tile, which the
   * scene waits out.
   * @param {Game_Event} body The body leaping.
   * @param {JabsBossStep} step The step naming the tile.
   * @returns {object[]}
   */
  static #jumpCommands(body, step)
  {
    // a jump is told how far to go rather than where, and a body can stand between tiles, so the distance is
    // measured from wherever it stands as the step plays.
    const leap = { code: 14, parameters: [ step.x() - body.x, step.y() - body.y ] };

    // skippable, because J-ABS counts every move of a body held in place as failed, and a route that is not
    // skippable tries a failed command again forever: a sealed boss would leap again from every tile it lands on.
    const route = { list: [ leap, { code: 0, parameters: [] } ], repeat: false, skippable: true, wait: true };

    return [ this.#command(205, [ 0, route ]), this.#endOfList() ];
  }

  /**
   * Turns a step's participant to face the way the step names.
   *
   * Whatever a participant performs next fires the way it faces, so a boss spinning in place to fire every way
   * in turn is a facing and a forced skill, over and over. The turn is instant and holds nothing up.
   * @param {JabsBossStep} step The step naming the participant and the way to face.
   */
  static #executeFace(step)
  {
    const jabsBattler = this.#stepJabsBattler(step);

    // a body no longer on the map has nowhere left to face.
    if (!jabsBattler) return;

    const body = jabsBattler.getCharacter();
    body.setDirection(step.direction());
  }

  /**
   * Writes a step's line to the dialogue log on the map, wearing the face it names, without holding the fight.
   *
   * A line in the log is chatter: a shriek mid-barrage, or a word called from the sidelines. The fight plays on
   * while it is read, which is the whole difference between it and a line of dialogue.
   * @param {JabsBossStep} step The step naming the line and its face.
   */
  static #executeLog(step)
  {
    // the dialogue log belongs to J-Log, and a game played without it simply has nowhere to write the line.
    if (!J.LOG) return;

    const log = new DiaLogBuilder()
      .setLines(step.lines())
      .setFaceName(step.face())
      .setFaceIndex(step.faceIndex())
      .build();

    $mapLogs.dialog.addLog(log);
  }

  /**
   * Turns the switch a step names on or off.
   *
   * The world outside a fight reads the switch and nothing else, so a door the story keeps shut while the fight runs
   * never has to know the fight exists. Changing a switch is instant and holds nothing up, and it belongs to no map,
   * which makes it the one step a fight that has already ended can still take.
   * @param {JabsBossStep} step The step naming the switch.
   * @param {boolean} turnOn Whether the switch turns on, rather than off.
   */
  static #executeSwitch(step, turnOn)
  {
    $gameSwitches.setValue(step.switchId(), turnOn);
  }

  /**
   * Holds a step's lane for the time the step names, before anything behind it plays.
   * @param {JabsBossStep} step The step naming how long.
   * @param {JabsBossLane} lane The lane to hold.
   */
  static #executeWait(step, lane)
  {
    const commands = [ this.#command(230, [ step.frames() ]), this.#endOfList() ];
    this.#playScene(lane, commands, 0);
  }

  /**
   * Plays event commands on a lane as a scene, run by an interpreter belonging to the given event.
   *
   * Running them the way an event runs them is what lets "this event" in a command, and anything reading who is
   * speaking, mean the participant- exactly as it would during a scene the map plays.
   * @param {JabsBossLane} lane The lane to play the scene on.
   * @param {object[]} commands The event commands, ending with the end of the list.
   * @param {number} eventId The event the scene belongs to, or zero for none.
   */
  static #playScene(lane, commands, eventId)
  {
    const scene = new Game_Interpreter();
    scene.setup(commands, eventId);
    lane.scene = scene;
  }

  /**
   * Builds a single event command at the top level of a list.
   * @param {number} code The command's code.
   * @param {Array} parameters The command's parameters.
   * @returns {object}
   */
  static #command(code, parameters)
  {
    return { code, indent: 0, parameters };
  }

  /**
   * Builds the command that ends an event list, where an interpreter stops.
   * @returns {object}
   */
  static #endOfList()
  {
    return this.#command(0, []);
  }

  //endregion update
}

export default JabsBossManager;
//endregion JabsBossManager