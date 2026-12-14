//region JABS_Engine
import JABS_TeamRules from './JABS_TeamRules.js';
import JABS_SkillExecution from '../models/JABS_SkillExecution.js';
import JABS_State from '../models/JABS_State.js';
import JABS_Timer from '../models/JABS_Timer.js';
import JABS_LootDrop from '../models/JABS_LootDrop.js';
import JABS_Location from '../models/JABS_Location.js';
import JABS_InputAdapter from '../models/JABS_InputAdapter.js';
import JABS_GlobalCooldown from '../models/JABS_GlobalCooldown.js';
import JABS_Battler from '../models/JABS_Battler.js';
import JABS_AiManager from './JABS_AiManager.js';
import JABS_ActionOptions from '../models/JABS_ActionOptions.js';
import JABS_Action from '../models/JABS_Action.js';
import JABS_Aabb from '../models/JABS_Aabb.js';
import JABS_DeathContext from '../models/JABS_DeathContext.js';
import JABS_RespawnManager from './JABS_RespawnManager.js';
/**
 * This class is the engine that manages JABS and how JABS actions interact
 * with the `JABS_Battler`s on the map.
 */
class JABS_Engine
{
  /**
   * The direction handed to an action sprite when nothing better can be worked out.
   *
   * Two is the row every RMMZ character sheet has, so it is the safe answer rather than a chosen
   * one- a sprite pointed the wrong way reads as a bug, and a sprite pointed at a fractional row
   * reads as a corrupted sheet.
   * @type {2}
   */
  static DefaultSpritePatternDirection = 2;

  /**
   * The axis each cardinal direction travels along, keyed by direction.
   *
   * Doubles as the test for "is this a cardinal at all", since the diagonals and direction five are
   * simply absent from it.
   * @type {Object<number, string>}
   */
  static CardinalAxes = {
    2: 'vertical',
    4: 'horizontal',
    6: 'horizontal',
    8: 'vertical',
  };

  /**
   * The cardinal a diagonal reduces to, keyed first by the axis being reduced onto and then by the
   * diagonal itself.
   *
   * A diagonal carries one component on each axis, so choosing an axis chooses the component: a
   * caster facing up or down keeps the vertical half of the diagonal, and one facing left or right
   * keeps the horizontal half. That is why this is keyed by axis rather than by the caster's exact
   * facing- up and down are the same question, and answering it twice is what made the original
   * four nested switches look like sixteen unrelated cases.
   *
   * A movement plugin working in a different scheme registers its own axis and components here
   * rather than reaching into the reduction itself.
   * @type {Object<string, Object<number, number>>}
   */
  static DiagonalCardinalComponents = {
    vertical: {
      1: 2,
      3: 2,
      7: 8,
      9: 8,
    },
    horizontal: {
      1: 4,
      7: 4,
      3: 6,
      9: 6,
    },
  };

  /**
   * The knockback resistance, as a percent, at which a target refuses being forcibly moved at all.
   *
   * Pushes and pulls both answer to it: a pull is knockback aimed back toward the caster, so a target
   * that resists every knockback resists every pull with the same number. At or above it the target
   * does not even hop in place.
   * @type {100}
   */
  static FullKnockbackResist = 100;

  //region properties
  /**
   * Gets the action events.
   * @returns {JABS_Action[]} The actionEvents.
   */
  actionEvents()
  {
    // hand back the action events.
    return this._actionEvents;
  }

  /**
   * Sets the action events.
   * @param {JABS_Action[]} newActionEvents The new actionEvents.
   */
  setActionEvents(newActionEvents)
  {
    // assign the action events.
    this._actionEvents = newActionEvents;
  }

  /**
   * Gets the active actions.
   * @returns {RPG_MapEvent[]} The activeActions.
   */
  activeActions()
  {
    // hand back the active actions.
    return this._activeActions;
  }

  /**
   * Gets the jabs states.
   * @returns {Map<string, Map<number, JABS_State>>} The jabsStates.
   */
  jabsStates()
  {
    // hand back the jabs states.
    return this._jabsStates;
  }

  /**
   * Gets the skill execution log.
   * @returns {Map<string, JABS_SkillExecution[]>} The skillExecutionLog.
   */
  skillExecutionLog()
  {
    // hand back the skill execution log.
    return this._skillExecutionLog;
  }

  /**
   * Gets the skill execution timer.
   * @returns {JABS_Timer} The skillExecutionTimer.
   */
  skillExecutionTimer()
  {
    // hand back the skill execution timer.
    return this._skillExecutionTimer;
  }
  //endregion properties

  /**
   * The events array of the enemy cloning map.
   * @type {RPG_MapEvent[]|null}
   */

  static #enemyCloneList = null;

  /**
   * A cached collection of actions keyed by their uuids.
   */
  cachedActions = new Map();
/**/
  //region properties
  /**
   * Retrieves whether or not the ABS is currently enabled.
   * @returns {boolean} True if enabled, false otherwise.
   */
  absEnabled = true;

  /**
   * Retrieves whether or not the ABS is currently paused.
   * @returns {boolean} True if paused, false otherwise.
   */
  absPause = false;

  /**
   * Gets whether or not there is a request to cycle through party members.
   * @returns {boolean}
   */
  requestPartyRotation = false;

  /**
   * Checks whether or not we have a need to request rendering for new actions.
   * @returns {boolean} True if needing to render actions, false otherwise.
   */
  requestActionRendering = false;

  /**
   * Checks whether or not we have a need to request rendering for new loot sprites.
   * @returns {boolean} True if needing to render loot, false otherwise.
   */
  requestLootRendering = false;

  /**
   * Checks whether or not we have a need to request a clearing of the action sprites
   * on the current map.
   * @returns {boolean} True if clear map requested, false otherwise.
   */
  requestClearMap = false;

  /**
   * Checks whether or not we have a need to request a clearing of the loot sprites
   * on the current map.
   * @returns {boolean} True if clear loot requested, false otherwise.
   */
  requestClearLoot = false;

  /**
   * Checks whether or not we have a need to refresh all character sprites on the current map.
   * @returns {boolean} True if refresh is requested, false otherwise.
   */
  requestSpriteRefresh = false;

  /**
   * Whether or not there is a request issued for rendering newly generated battler sprites.
   * @type {boolean}
   */
  requestBattlerRendering = false;

  /**
   * Whether or not there is a request issued for toggling the visibility of the hitbox overlays.
   * @type {boolean}
   */
  requestToggleHitboxOverlays = false;

  /**
   * Whether or not the hitbox overlays are presently visible.
   * Starts `null` (not `false`) so initialize()'s own `?? metadataDefault` fallback can actually
   * seed it from the configured plugin parameter on first construction- a `false` default here
   * would already be non-nullish and permanently mask that fallback.
   * @type {boolean|null}
   */
  hitboxOverlaysVisible = null;

  /**
   * When `true`, all non‑enemies are considered in combat (UI and mechanics that consult the engine).
   * Useful for boss phases or scripted moments.
   * @type {boolean}
   */
  forcedCombat = false;

  /**
   * The countdown until the next respawn registry sweep, in frames.
   * Sweeping every frame buys nothing- a respawn landing within the same second is invisible.
   * @type {number}
   */
  respawnSweepCountdown = JABS_Engine.RESPAWN_SWEEP_INTERVAL;

  //endregion properties

  /**
   * @constructor
   */
  constructor()
  {
    // initialize the engine.
    this.initialize();

    // check if we've yet to initialize the enemy map.
    if (!JABS_Engine.#isEnemyMapInitialized())
    {
      // also initialize the enemy map if necessary.
      JABS_Engine.initializeEnemyMap();
    }
  }

  //region static
  /**
   * The number of frames between respawn registry sweeps.
   * @type {number}
   */
  static RESPAWN_SWEEP_INTERVAL = 60;

  /**
   * Gets the collection of enemy clone events currently tracked, indexed by event id.<br/>
   * The enemy map is fetched asynchronously when the engine is first built, so this is null until
   * that fetch lands, for the first moments of a session.
   * @returns {RPG_MapEvent[]|null}
   */
  static getEnemyCloneList()
  {
    return this.#enemyCloneList;
  }

  /**
   * Sets the enemy clone collection to the given collection.
   * @param {RPG_MapEvent[]} enemies The enemy events from the enemy clone map.
   */
  static setEnemyCloneList(enemies)
  {
    this.#enemyCloneList = enemies;
  }

  /**
   * Determines if the enemy clone list has yet to be populated.
   * @returns {boolean}
   */
  static #isEnemyMapInitialized()
  {
    return !!this.#enemyCloneList;
  }

  /**
   * Initializes the enemy clone data from the configured map.
   */
  static initializeEnemyMap()
  {
    // determine the map that is configured for enemy clones.
    const mapFilename = 'Map%1.json'.format(J.ABS.Metadata.DefaultEnemyMapId.padZero(3));

    // fetch the data and update the data into the enemy clone tracker list.
    fetch(`data/${mapFilename}`)
      .then(data => data.json())
      .then(dataMap => JABS_Engine.setEnemyCloneList(dataMap.events));
  }

  /**
   * Computes the battler’s Axis-Aligned Bounding Box (AABB) model in screen pixels,
   * using the “bottom-at-feet” convention (one tile above the feet).
   * @param {Game_CharacterBase} character The character whose AABB is being queried.
   * @returns {JABS_Aabb}
   */
  static getBattlerAabbModel(character)
  {
    // guard against missing character; provide empty rect model.
    if (!character)
    {
      return new JABS_Aabb(0, 0, 0, 0);
    }

    // tile and feet info.
    const tw = $gameMap.tileWidth();
    const th = $gameMap.tileHeight();
    const feetX = character.screenX();
    const feetY = character.screenY();

    // build AABB one tile above feet.
    return JABS_Aabb.fromFeet(feetX, feetY, tw, th);
  }

  /**
   * Builds screen-space melee px offsets from plugin defaults plus facing-aware vertical trims.
   * Lateral offsets stay global; up/down cardinals (and blended diagonals) get extra Y so wedges track torso motion.
   * Left/right facings (4 and 6) bypass the base Y offset entirely: for those directions the perpendicular
   * axis of the line hitbox is Y, so any global oy would skew the vertical hit window off-center. Keeping
   * oy = 0 for L/R pins the breadth band symmetrically to the character's visual center (th/2 lift only).
   * @param {number} facing Logical travel dir8 from the {@link JABS_Action} (2 down … 8 up).
   * @returns {{ ox:number, oy:number }}
   */
  static resolveMeleeOriginPixelOffsetsForFacing(facing)
  {
    const baseX = J.ABS.Metadata.HitboxMeleeOriginOffsetPxX;
    const baseY = J.ABS.Metadata.HitboxMeleeOriginOffsetPxY;
    const extraDown = J.ABS.Metadata.HitboxMeleeOriginExtraPxYFacingDown;
    const extraUp = J.ABS.Metadata.HitboxMeleeOriginExtraPxYFacingUp;

    // for pure left/right facings, suppress the global Y offset so the perpendicular
    // breadth band stays centered on the character's visual midpoint rather than drifting up.
    if (facing === 4 || facing === 6)
    {
      return {
        ox: baseX,
        oy: 0,
      };
    }

    let addY = 0;

    if (facing === 2)
    {
      addY = extraDown;
    }
    else if (facing === 8)
    {
      addY = extraUp;
    }
    else if (facing === 1 || facing === 3)
    {
      addY = extraDown * 0.5;
    }
    else if (facing === 7 || facing === 9)
    {
      addY = extraUp * 0.5;
    }

    return {
      ox: baseX,
      oy: baseY + addY,
    };
  }

  /**
   * Vertical lift from {@link Game_CharacterBase#screenY} for melee origins (normally half a tile).
   * Down-facing swings need less lift so the wedge pivot sits nearer the feet instead of above the head on-screen.
   * @param {number} facing Logical travel dir8.
   * @returns {number} Pixels to subtract from {@link Game_CharacterBase#screenY} before px offsets.
   */
  static resolveMeleeVerticalLiftPxForFacing(facing)
  {
    const th = $gameMap.tileHeight();
    let liftPx = th / 2;
    const reduction = J.ABS.Metadata.HitboxMeleeOriginLiftReductionPxFacingDown;

    if (facing === 2)
    {
      liftPx -= reduction;
    }
    else if (facing === 1 || facing === 3)
    {
      liftPx -= reduction * 0.5;
    }

    const minLift = Math.max(8, th * 0.18);

    return Math.max(minLift, liftPx);
  }

  /**
   * Computes the on-screen pixel origin for an action event (feet anchor minus facing-aware lift plus offsets).
   * @param {Game_Event} actionEvent The action event to compute the origin for.
   * @returns {{ x:number, y:number }} The origin in screen pixels.
   */
  static getActionOriginPixels(actionEvent)
  {
    // guard against missing action event; return neutral origin.
    if (!actionEvent)
    {
      return {
        x: 0,
        y: 0
      };
    }

    // get the action's recorded facing direction to orient the origin offset.
    let facing = 2;
    const ja = actionEvent.getJabsAction();
    if (ja)
    {
      facing = ja.direction();
    }

    const { ox, oy } = JABS_Engine.resolveMeleeOriginPixelOffsetsForFacing(facing);
    const liftPx = JABS_Engine.resolveMeleeVerticalLiftPxForFacing(facing);

    // lift pulls the pivot off the feet anchor; down-facing uses less lift so swings stay in front of the actor.
    const x = actionEvent.screenX() + ox;
    const y = actionEvent.screenY() - liftPx + oy;

    return {
      x,
      y
    };
  }

  /**
   * Screen-space melee visual origin for a map character when no action event exists.
   * Matches {@link #getActionOriginPixels} lift + offsets so pulses align with collision math.
   * @param {Game_CharacterBase} character The caster’s character.
   * @returns {{ x:number, y:number }}
   */
  static getMeleeVisualOriginPixelsFromCharacter(character)
  {
    // guard against missing character; return neutral origin.
    if (!character)
    {
      return {
        x: 0,
        y: 0
      };
    }

    const facing = character.direction();
    const { ox, oy } = JABS_Engine.resolveMeleeOriginPixelOffsetsForFacing(facing);
    const liftPx = JABS_Engine.resolveMeleeVerticalLiftPxForFacing(facing);

    return {
      x: character.screenX() + ox,
      y: character.screenY() - liftPx + oy
    };
  }

  /**
   * Picks when AI may attempt this combo link: random point between
   * {@link J.ABS.Metadata.AiComboHumanizeWindowMinPercent} and
   * {@link J.ABS.Metadata.AiComboHumanizeWindowMaxPercent} through the window from combo delay through cooldown tag,
   * with the window capped at {@link J.ABS.Metadata.AiComboHumanizeWindowMaxFrames}.
   * @param {RPG_Skill} skill The skill that just unlocked the next link.
   * @returns {number} Global frame ({@link Graphics#frameCount}) when AI follow-up attempts become fair game.
   */
  static computeAiComboHumanizedReadyFrameForSkill(skill)
  {
    const delayFrames = skill.jabsComboDelay | 0;
    const cooldownFrames = skill.jabsCooldown | 0;

    // maxFrames is always at least delayFrames + 1 (one of the two Math.max candidates), so
    // windowWidth can never be <= 0- there is no untagged/misconfigured case to guard against here.
    const maxFrames = Math.max(cooldownFrames, delayFrames + 1);
    const windowWidth = Math.min(maxFrames - delayFrames, J.ABS.Metadata.AiComboHumanizeWindowMaxFrames);
    const minPct = J.ABS.Metadata.AiComboHumanizeWindowMinPercent;
    const maxPct = J.ABS.Metadata.AiComboHumanizeWindowMaxPercent;

    const pct = minPct + (Math.random() * (maxPct - minPct));
    const offset = delayFrames + Math.round(pct * windowWidth);

    return Graphics.frameCount + offset;
  }

  /**
   * Builds the attacker pressure (A) and defender pressure (D) used by all defensive-event formulas.
   * Both values incorporate the baseline floor, per-level ramp, stat contributions, and the
   * ignore-parry factor that skills can apply to weaken the defender's guard rating.
   * @param {JABS_Battler} caster The attacker on the map.
   * @param {JABS_Battler} target The defender on the map.
   * @param {number} ignoreParryPercent Defender GRD pressure ignored (0–100).
   * @returns {{ A: number, D: number }} The resolved attacker and defender pressure values.
   */
  static #defensivePressure(caster, target, ignoreParryPercent)
  {
    const targetBattler = target.getBattler();
    const casterBattler = caster.getBattler();

    const ignoreRaw = ignoreParryPercent ?? 0;
    const parryIgnoredFactor = (100 - ignoreRaw) / 100;

    // local helpers for stat scaling.
    const hundredX = value => parseFloat((value * 100).toFixed(3));
    const tenPercent = value => parseFloat((value * 0.1).toFixed(3));

    // build the symmetric baseline for both sides; levels past 1 add a small ramp.
    const baselineFloor = J.ABS.Metadata.ImplicitParryBaselineFloor;
    const baselinePerLevel = J.ABS.Metadata.ImplicitParryBaselinePerLevel;
    const baselineA = baselineFloor + baselinePerLevel * Math.max(0, casterBattler.level - 1);
    const baselineD = baselineFloor + baselinePerLevel * Math.max(0, targetBattler.level - 1);

    // grd is 1.0-based; subtract 1 before scaling to extract the flat integer delta.
    const baseGrd = baselineD + hundredX(targetBattler.grd - 1);
    const bonusGrdFromAgi = tenPercent(targetBattler.agi);
    const bonusGrdFromLuk = tenPercent(targetBattler.luk);
    const D = (baseGrd + bonusGrdFromAgi + bonusGrdFromLuk) * parryIgnoredFactor;

    // build the attacker pressure from hit rate plus secondary stat bonuses.
    const baseHit = hundredX(casterBattler.hit) + baselineA;
    const bonusHitFromAgi = tenPercent(casterBattler.agi);
    const bonusHitFromLuk = tenPercent(casterBattler.luk);
    let A = baseHit + bonusHitFromAgi + bonusHitFromLuk;

    // apply the level-scaling multiplier when that plugin is active.
    if (J.LEVEL && $gameSystem.isLevelScalingEnabled())
    {
      const levelMul = LevelScaling.multiplier(
        casterBattler.level,
        targetBattler.level,
        LevelScaling.Scope.COMBAT
      );
      A *= levelMul;
    }

    return { A, D };
  }

  /**
   * Converts a resolved A/D pressure pair and a dominance multiplier M into a 0–100 percent chance.
   * The band is [1/M, M]: at or below 1/M the defender fully dominates (100%); at or above M
   * the attacker fully dominates (0%); between them the chance interpolates linearly.
   * @param {number} A The attacker pressure value.
   * @param {number} D The defender pressure value.
   * @param {number} M The dominance multiplier (must be > 1; clamped to 2 if invalid).
   * @returns {number} Rounded percent chance (0–100).
   */
  static #dominanceBandChance(A, D, M)
  {
    // guard against an invalid M that would break the band math.
    const safeM = (Number.isFinite(M) && M > 1) ? M : 2;

    const defenderFloor = 1;
    const ratio = A / Math.max(D, defenderFloor);
    const invM = 1 / safeM;

    // attacker so dominant the defensive event cannot occur.
    if (ratio >= safeM)
    {
      return 0;
    }

    // defender so dominant the defensive event always occurs.
    if (ratio <= invM)
    {
      return 100;
    }

    // linear interpolation across the dominance band.
    const span = safeM - invM;
    const t = (ratio - invM) / span;

    return Math.round(100 * (1 - t));
  }

  /**
   * Implicit passive parry chance (0–100) from attacker/defender pressure vs the dominance band.
   * Does not apply facing, GRD &gt; 0, or attacker ignore-parry state gates ({@link #isParryPossible}).
   * Multiply the result by {@link J.ABS.Metadata.ImplicitParryScaleFactor} before rolling to get
   * the effective full-negate chance used in {@link #checkImplicitFullParry}.
   * @param {JABS_Battler} caster The attacker on the map.
   * @param {JABS_Battler} target The defender on the map.
   * @param {number} ignoreParryPercent Defender GRD pressure ignored (0–100); same as skill tag
   * {@code jabsIgnoreParry}.
   * @returns {number} Rounded percent chance the implicit parry roll succeeds (same rounding as combat).
   */
  static implicitParryChancePercent(caster, target, ignoreParryPercent)
  {
    const { A, D } = JABS_Engine.#defensivePressure(caster, target, ignoreParryPercent);
    const M = J.ABS.Metadata.ImplicitParryDominanceMultiplier;

    return JABS_Engine.#dominanceBandChance(A, D, M);
  }

  /**
   * Glancing blow chance (0–100) from attacker/defender pressure vs the glancing dominance band.
   * Uses the same baseline pressure as {@link #implicitParryChancePercent} but reads
   * {@link J.ABS.Metadata.GlancingBlowDominanceMultiplier} for its band width, allowing the two
   * systems to be tuned independently.
   * @param {JABS_Battler} caster The attacker on the map.
   * @param {JABS_Battler} target The defender on the map.
   * @param {number} ignoreParryPercent Defender GRD pressure ignored (0–100).
   * @returns {number} Rounded percent chance a glancing blow occurs (0–100).
   */
  static glancingBlowChancePercent(caster, target, ignoreParryPercent)
  {
    const { A, D } = JABS_Engine.#defensivePressure(caster, target, ignoreParryPercent);
    const M = J.ABS.Metadata.GlancingBlowDominanceMultiplier;

    return JABS_Engine.#dominanceBandChance(A, D, M);
  }

  //endregion static

  //region init
  /**
   * Creates all members available in this class.
   */
  initialize(isMapTransfer = true)
  {
    /**
     * The `JABS_Battler` representing the player.
     * @type {JABS_Battler}
     */
    this._player1 = null;

    /**
     * A collection to manage all JABS actions on this battle map.
     * @type {JABS_Action[]}
     */
    this._actionEvents = [];

    /**
     * A collection of the metadata of all action-type events.
     * @type {RPG_MapEvent[]}
     */
    this._activeActions = Array.empty;

    /**
     * A collection of all ongoing states that are affecting battlers on the map.
     * @type {Map<string, Map<number, JABS_State>>}
     */
    this._jabsStates = isMapTransfer
      ? this._jabsStates ?? new Map()
      : new Map();

    /**
     * A log of recent skill executions per battler, keyed by battler uuid.
     * Survives map transfer so that cooldown-asymmetric history rewards are not lost mid-transition.
     * @type {Map<string, JABS_SkillExecution[]>}
     */
    this._skillExecutionLog = isMapTransfer
      ? this._skillExecutionLog ?? new Map()
      : new Map();

    /**
     * The once-per-second throttle timer for aging and pruning skill execution log entries.
     * @type {JABS_Timer}
     */
    this._skillExecutionTimer = this._skillExecutionTimer ?? new JABS_Timer(60);

    // assign hitbox overlays visible on this instance for callers.
    this.hitboxOverlaysVisible = isMapTransfer
      ? this.hitboxOverlaysVisible ?? J.ABS.Metadata.HitboxOverlaysInitiallyVisible
      : J.ABS.Metadata.HitboxOverlaysInitiallyVisible;
  }

  /**
   * Gets all currently tracked actions on the map.
   * @returns {JABS_Action[]}
   */
  getAllActionEvents()
  {
    return this.actionEvents();
  }

  setAllActionEvents(actionEvents)
  {
    this.setActionEvents(actionEvents);
  }

  /**
   * Adds a new JABS action to this battle map for tracking.
   * The additional metadata is optional, omitted when executing direct actions.
   * @param {JABS_Action} actionEvent The JABS action to add.
   * @param {RPG_MapEvent} actionEventData The event metadata, if anything.
   */
  addActionEvent(actionEvent, actionEventData)
  {
    // grab the current collection of actions.
    const actions = this.getAllActionEvents();

    // add the new event to the list.
    actions.push(actionEvent);

    // if the event is a physical event on the map, track that data too.
    if (actionEventData)
    {
      this.activeActions().push(actionEventData);
    }
  }

  /**
   * Finds the event metadata associated with the given `uuid`.
   * This is used when a given event has an underlying action associated with it and
   * we want that action data.
   * @param {string} uuid The `uuid` to find.
   * @returns {RPG_MapEvent} The event associated with the `uuid`.
   */
  event(uuid)
  {
    return this.activeActions()
      .find(eventData => eventData.uniqueId === uuid);
  }

  /**
   * Clears all currently managed JABS actions on this battle map that are marked
   * for removal.
   */
  clearActionEvents()
  {
    // grab the current collection of actions.
    const actionEvents = this.getAllActionEvents();

    // filter out the events that are on track for removal.
    const updatedActionEvents = actionEvents.filter(action => !action.getNeedsRemoval());

    // check if we have any events that are in need of removal.
    if (updatedActionEvents.length < actionEvents.length)
    {
      // request a refresh of the map.
      this.requestClearMap = true;
    }

    // update the action events to be the filtered events.
    this.setAllActionEvents(updatedActionEvents);
  }

  /**
   * Determines the animation id for this particular attack.
   * -1 as an animation id represents "use normal attack", but enemies don't have that!
   * So for the case of enemies, it'll instead return the default.
   * @param {object} skill The $dataSkills object for this skill.
   * @param {JABS_Battler} caster The caster of this skill.
   */
  getAnimationId(skill, caster)
  {
    // grab the animation id from the skill.
    const { animationId } = skill;

    // check if the animation id indicates we should look to the weapon.
    if (animationId === -1)
    {
      // check if the caster is an enemy.
      if (caster.isEnemy())
      {
        // return the default attack animation id.
        return J.ABS.DefaultValues.AttackAnimationId;
      }
      // the caster was not an enemy.

      // grab the weapons of the caster.
      const weapons = caster.getBattler()
        .weapons();

      // check to make sure we have weapons.
      if (weapons.length > 0)
      {
        // grab the first weapon's attack animation.
        return weapons[0].animationId;
      }
      // we are barefisting it.

      // just return the default attack animation id.
      return J.ABS.DefaultValues.AttackAnimationId;
    }

    return animationId;
  }

  /**
   * Gets the {@link JABS_Battler} associated with the player.
   * @returns {JABS_Battler} The battler associated with the player.
   */
  getPlayer1()
  {
    return this._player1;
  }

  /**
   * Sets the battler associated with the player.
   * @param {JABS_Battler} battler The battler to set as player.
   */
  setPlayer1(battler)
  {
    this._player1 = battler;
  }

  /**
   * Determine whether or not the underlying {@link Game_Battler} is actually player 1.
   * @param {Game_Battler} battler The battler to compare.
   * @returns {boolean} True if this battler is currently player 1, false otherwise.
   */
  isBattlerPlayer1(battler)
  {
    // grab player 1.
    const player1 = this.getPlayer1();

    // if we currently have no player 1, then it must be false.
    if (!player1) return false;

    // if they are not the same battler, then they are not.
    if (player1.getBattler() !== battler) return false;

    // they are the same!
    return true;
  }

  /**
   * Initializes the player properties associated with this battle map.
   */
  initializePlayer1()
  {
    // check if we can initialize the player.
    if (!this.canInitializePlayer1()) return;

    // create a new player object.
    this.refreshPlayer1Data();
  }

  /**
   * Updates player 1 with a new player based off the current data.
   */
  refreshPlayer1Data()
  {
    // created a battler for player1.
    const player1 = JABS_Battler.createPlayer();

    // create a new player object.
    this.setPlayer1(player1);

    // assign the uuid to the player.
    $gamePlayer.setJabsBattlerUuid(player1.getUuid());

    // update player 1 in the tracker.
    JABS_AiManager.addOrUpdateBattler(player1);
  }

  /**
   * Determines whether or not the player should be initialized.
   * @returns {boolean}  True if the player should, false otherwise.
   */
  canInitializePlayer1()
  {
    // if the player doesn't exist, initialize it.
    if (this.getPlayer1() === null) return true;

    // check if the player is currently assigned a battler.
    if (!this.getPlayer1().getBattlerId()) return true;

    // initialize the player!
    return false;
  }

  //endregion init

  //region update
  /**
   * Updates all the battlers on the current map.
   * Also, this includes managing player input and updating active JABS actions.
   */
  update()
  {
    // update the player and things related to the player.
    this.updatePlayers();

    // update the AI of non-player battlers.
    this.updateAiBattlers();

    // rebuild the spatial index once per frame before action processing.
    JABS_AiManager.rebuildSpatialIndex();

    // update all active actions on the map.
    this.updateActions();

    // age the loot lying on the map, wherever it lies.
    this.updateLootDrops();

    // update all JABS states being tracked.
    this.updateJabsStates();

    // age and prune the skill execution history log.
    this.updateSkillExecutionLog();

    // return whatever defeated battlers have finished waiting out their respawn.
    this.updateRespawns();

    // handle input from the player(s).
    this.updateInput();
  }

  /**
   * Ticks the respawn sweep throttle, and sweeps the current map's records when it lapses.
   * Respawning must not be a map-transition effect- things return while the player stands there.
   */
  updateRespawns()
  {
    // tick down the throttle.
    this.respawnSweepCountdown--;

    // not yet time to look.
    if (this.respawnSweepCountdown > 0) return;

    // reset the throttle for the next sweep.
    this.respawnSweepCountdown = JABS_Engine.RESPAWN_SWEEP_INTERVAL;

    // sweep the current map for battlers that have come due.
    this.processDueRespawns();
  }

  /**
   * Sweeps the current map's respawn records and revives every battler that has come due.
   */
  processDueRespawns()
  {
    // grab all records tracked for the map the player is standing on.
    const records = $gameSystem.respawnRecordsForMap($gameMap.mapId());

    // iterate over the records and revive whichever have finished waiting.
    records.forEach(entry =>
    {
      // shorthand the pair into variables.
      const [ eventId, record ] = entry;

      // permanent and not-yet-due records stay right where they are.
      if (!JABS_RespawnManager.isDue(record)) return;

      // welcome the battler back to the world.
      this.respawnEnemy(eventId);
    });
  }

  /**
   * Forces every battler in the world back from the dead, ignoring whatever they were waiting on.
   *
   * This is the deliberate counterpart to the respawn tags rather than a bypass of them: a tag says
   * how long a placement stays down if the player simply keeps playing, and this says "something
   * happened that moves the world on". Sleeping at an inn is the shape it was built for, which is
   * also why it ignores the method a record was scheduled with- a night's rest means the same thing
   * to a playtime timer as it does to a calendar appointment.
   *
   * The other maps in the world need nothing beyond a cleared record, because their events rebuild
   * from `$dataMap` the next time the player walks in. The current map is already built, so its
   * placements are rebuilt by hand here.
   *
   * One placement can decline: `respawnEnemy` refuses to materialize a battler underneath the
   * player, and with its record cleared there is no later sweep to catch it. That placement returns
   * on the next map entry, exactly as an untracked one would.
   * @param {boolean} includePermanent Whether `<noRespawn>` placements are forced back as well.
   */
  forceRespawns(includePermanent)
  {
    // capture the current map's records before the wipe; a cleared registry has forgotten who was
    // waiting, and these ids are what the rebuild below walks.
    const records = $gameSystem.respawnRecordsForMap($gameMap.mapId());

    // rebuild the placements standing around the player right now.
    records.forEach(entry =>
    {
      // shorthand the pair into variables.
      const [ eventId, record ] = entry;

      // permanence stays permanent unless the caller explicitly overruled it.
      if (record.isPermanent() && includePermanent === false) return;

      // welcome the battler back to the world.
      this.respawnEnemy(eventId);
    });

    // free everything still waiting anywhere else in the world.
    $gameSystem.clearAllRespawnRecords(includePermanent);
  }

  /**
   * Respawns the battler belonging to the given authored event on the current map.
   *
   * A respawned battler is an existing event whose battler was destroyed, not a clone- so the
   * authored slot is rebuilt in place from `$dataMap`, which restores the authored coordinates
   * regardless of where the battler wandered before it died. This mirrors what a full map
   * re-entry produces, so one mechanic yields one behavior on both paths.
   * @param {number} eventId The id of the authored event to rebuild.
   */
  respawnEnemy(eventId)
  {
    // grab the map id once; everything here happens on the current map.
    const mapId = $gameMap.mapId();

    // grab the stale event still occupying the authored slot.
    const staleEvent = $gameMap.event(eventId);

    // a record whose event no longer exists is a husk from a map edited since the save was
    // written; drop it so it stops being swept forever.
    if (!staleEvent)
    {
      $gameSystem.clearRespawnRecord(mapId, eventId);
      return;
    }

    // grab the authored placement of this event.
    const { x, y } = staleEvent.event();

    // the player standing on the spawn point defers the return to a later sweep- nothing
    // materializes inside the player.
    if ($gamePlayer.pos(x, y)) return;

    // spend the record before anything is rebuilt. the constructor below refreshes the event, which
    // reaches the conversion gate- a record still sitting there would take the fresh event straight
    // back off the map, which is precisely what forceRespawns asks not to happen.
    $gameSystem.clearRespawnRecord(mapId, eventId);

    // rebuild the authored slot with a fresh event; the constructor locates it at the authored
    // coordinates and runs the page refresh that parses its battler comments.
    const freshEvent = new Game_Event(mapId, eventId);

    // replace- never null-then-add- so the hole-reuse in addEvent can't steal the authored id.
    $gameMap.setEventByIndex(eventId, freshEvent);

    // convert the freshly-rebuilt event into a battler again.
    $gameMap.refreshOneBattler(freshEvent);

    // request the sprite be rebuilt for the returned battler.
    freshEvent.flagBattlerForAdding();
    this.requestBattlerRendering = true;

    // announce the arrival visually.
    this.processRespawnAnimation(freshEvent);
  }

  /**
   * Plays the resolved respawn animation on a freshly-respawned event, if any is configured.
   * Resolution follows the usual ladder: global default < enemy note < event comment.
   * @param {Game_Event} freshEvent The event that just respawned.
   */
  processRespawnAnimation(freshEvent)
  {
    // grab the battler that came back with the event.
    const jabsBattler = freshEvent.getJabsBattler();

    // a page that no longer declares a battler has nothing to announce.
    if (!jabsBattler) return;

    // resolve the animation by the usual ladder.
    const animationId = freshEvent.respawnAnimationId();

    // an animation of zero means nobody wants one.
    if (animationId === 0) return;

    // the sprite is only built on the next spriteset update, so the animation request waits a
    // beat- the same delay the Spawn Enemy plugin command uses for the same reason.
    setTimeout(() => freshEvent.requestAnimation(animationId), 50);
  }

  /**
   * Updates all battlers registered as "players" to JABS.
   * "Players" are battlers that are always polling for actions rather
   * than only as a part of {@link JABS_AiManager.aiPhase2}.
   */
  updatePlayers()
  {
    // grab all the players to update.
    const players = this.getPlayers();

    // update all of them.
    players.forEach(this.updatePlayer, this);
  }

  /**
   * Gets all players that are observed as "players" to JABS.
   * @returns {JABS_Battler[]}
   */
  getPlayers()
  {
    // initialize our player collection.
    const players = [];

    // add the only player we know about: player 1.
    players.push(this.getPlayer1());

    // return that collection.
    return players;
  }

  //region update player
  /**
   * Updates this player's current state.
   */
  updatePlayer(player)
  {
    // if we cannot update the player, then do not.
    if (!this.canUpdatePlayer(player)) return;

    // if the player is dead, handle player defeat.
    if (player.isDead())
    {
      // handle the defeat of the player gracefully.
      this.handleDefeatedPlayer();

      // stop processing.
      return;
    }

    // process any queued actions executed in prior frame.
    player.processQueuedActions();

    // perform all battler updates.
    player.update();
  }

  /**
   * Determines whether or not we can update the player battler.
   * @returns {boolean}
   */
  canUpdatePlayer(player)
  {
    // if we don't have a player, do not update.
    if (player === null) return false;

    // update!
    return true;
  }

  //region state tracking
  /**
   * Gets all ongoing states organized by the uuid of a battler being the key,
   * and a map of all states applied to the battler as the value.
   * @returns {Map<string, Map<number, JABS_State>>}
   */
  getJabsStates()
  {
    return this.jabsStates();
  }

  /**
   * Gets the collection of states that are currently tracked for a given battler's uuid.
   * @param {string} uuid The uuid of the battler to get tracked states for.
   * @returns {Map<number, JABS_State>} The currently tracked states for the given battler.
   */
  getJabsStatesByUuid(uuid)
  {
    // grab a reference to the state tracker.
    const jabsStates = this.getJabsStates();

    // check if the battler has never yet been afflicted with a state.
    if (!jabsStates.has(uuid))
    {
      // initialize this battler.
      jabsStates.set(uuid, new Map());
    }

    // return what exists by that uuid.
    return jabsStates.get(uuid);
  }

  /**
   * Gets all positive states currently tracked for a given battler.
   * @param {string} uuid The uuid of the battler to find positive states for.
   * @returns {JABS_State[]} An array of positive tracked states.
   */
  getPositiveJabsStatesByUuid(uuid)
  {
    // a filter function defining what is a "positive" state.
    /**
     * @param {JABS_State} trackedState The tracked state driving this step.
     */
    const filtering = trackedState =>
    {
      // if the state is expired, it is not positive.
      if (trackedState.expired) return false;

      // if the state is the battler's death state, then it is not positive.
      if (trackedState.stateId === trackedState.battler.deathStateId()) return false;

      // grab the state for reference.
      const state = trackedState.battler.state(trackedState.stateId);

      // if it carries the <type:negative> classifier, then it is explicitly negative.
      if (state.isNegativeType()) return false;

      // it is positive!
      return true;
    };

    // grab all of this battler's states.
    const jabsStates = this.getJabsStatesByUuid(uuid);

    // convert them to a proper array.
    const states = Array.from(jabsStates.values());

    // return our positive-only filtered states.
    return states.filter(filtering);
  }

  /**
   * Gets all negative states currently tracked for a given battler.
   * @param {string} uuid The uuid of the battler to find negative states for.
   * @returns {JABS_State[]} An array of negative tracked states.
   */
  getNegativeJabsStatesByUuid(uuid)
  {
    // a filter function defining what is a "negative" state.
    const filtering = trackedState =>
    {
      // if the state is expired, it is not negative.
      if (trackedState.expired) return false;

      // if the state is the battler's death state, then it is not negative.
      if (trackedState.stateId === trackedState.battler.deathStateId()) return false;

      // grab the state for reference.
      const state = trackedState.battler.state(trackedState.stateId);

      // if it does not carry the <type:negative> classifier, then it is implicitly positive.
      if (!state.isNegativeType()) return false;

      // it is negative!
      return true;
    };

    // grab all of this battler's states.
    const jabsStates = this.getJabsStatesByUuid(uuid);

    // convert them to a proper array.
    const states = Array.from(jabsStates.values());

    // return our negative-only filtered states.
    return states.filter(filtering);
  }

  /**
   * Checks whether or not if a given battler has a given state.
   * @param {string} uuid The battler's uuid to check a state for.
   * @param {number} stateId The state id to check if a battler is afflicted with.
   * @returns {boolean} True if the battler is currently afflicted with the given state, false otherwise.
   */
  hasJabsStateByUuid(uuid, stateId)
  {
    // grabs a list of tracked states the battler is currently afflicted with.
    const jabsStates = this.getJabsStatesByUuid(uuid);

    // checks whether or not the state in question has already been applied to the battler.
    return jabsStates.has(stateId);
  }

  /**
   * Gets a tracked state applied against a specific battler.
   * @param {string} uuid The uuid of the battler to find the state for.
   * @param {number} stateId The id of the state to find.
   * @returns {JABS_State|undefined} The tracked state data, or undefined if the battler isn't afflicted.
   */
  getJabsStateByUuidAndStateId(uuid, stateId)
  {
    // grabs a list of tracked states the battler is currently afflicted with.
    const jabsStates = this.getJabsStatesByUuid(uuid);

    // return the tracked state by that id.
    return jabsStates.get(stateId);
  }

  /**
   * Adds anew or updates an existing application of a given state on the given battler.
   * @param {string} uuid The uuid of the battler.
   * @param {JABS_State} jabsState The state in to add or update.
   */
  addOrUpdateStateByUuid(uuid, jabsState)
  {
    // check if the battler has the given state.
    if (this.hasJabsStateByUuid(uuid, jabsState.stateId))
    {
      // reapply the state if its already applied.
      this.updateJabsStateByUuid(uuid, jabsState);

      // stop processing.
      return;
    }

    // add the state anew.
    this.addJabsStateByUuid(uuid, jabsState);
  }

  /**
   * Updates the jabs state applied to a given battler.
   * @param {string} uuid The uuid of the battler.
   * @param {JABS_State} newJabsState The state in to update.
   */
  updateJabsStateByUuid(uuid, newJabsState)
  {
    // get the states afflicted upon this battler.
    const jabsStates = this.getJabsStatesByUuid(uuid);

    // grab the tracked state being updated.
    const oldJabsState = jabsStates.get(newJabsState.stateId);

    // grab the database data of the state being updated.
    const state = oldJabsState.battler.state(oldJabsState.stateId);

    // the type of update to perform on the state.
    const updateType = state.jabsStateReapplyType ?? J.ABS.Metadata.DefaultStateReapplyType;

    // handle the state tracker data update.
    this.handleJabsStateUpdate(updateType, oldJabsState, newJabsState);
  }

  /**
   * Handles the refresh/extend/stack of the tracked state data.
   * @param {string} updateType The type of update to perform on the state.
   * @param {JABS_State} jabsState The previous tracked state data.
   * @param {JABS_State} newJabsState The new tracked state data.
   */
  handleJabsStateUpdate(updateType, jabsState, newJabsState)
  {
    switch (updateType)
    {
      case JABS_State.reapplicationType.Refresh:
        this.refreshJabsState(jabsState, newJabsState);
        break;
      case JABS_State.reapplicationType.Extend:
        this.extendJabsState(jabsState, newJabsState);
        break;
      case JABS_State.reapplicationType.Stack:
        this.stackJabsState(jabsState, newJabsState);
        break;
    }
  }

  /**
   * Refreshes a jabs state with the new duration (typically the same as before).
   * This enables refreshing of a state when afflicted with the same state twice.
   * @param {JABS_State} jabsState The previous tracked state data.
   * @param {JABS_State} newJabsState The new tracked state data.
   */
  refreshJabsState(jabsState, newJabsState)
  {
    // grab the database data of the state being refreshed.
    const state = jabsState.battler.state(jabsState.stateId);

    // calculate the amount to diminish from the refresh.
    const diminishmentAmount = jabsState.timesRefreshed * state.jabsStateRefreshDiminish;

    // calculate the refreshed amount.
    const refreshAmount = newJabsState.duration - diminishmentAmount;

    // safely capture the duration.
    const actualDuration = Math.max(refreshAmount, -1);

    // refresh the refresh reset counter since this state is being refreshed.
    jabsState.refreshRefreshResetCounter(state.jabsStateRefreshReset);

    // refresh the duration of the existing state.
    jabsState.refreshDuration(actualDuration);
  }

  /**
   * Extends a jabs state with the newly added duration.
   * This permits states to last longer and longer if reapplied repeatedly.
   * @param {JABS_State} jabsState The previous tracked state data.
   * @param {JABS_State} newJabsState The new tracked state data.
   */
  extendJabsState(jabsState, newJabsState)
  {
    // grab the database data of the state being extended.
    const state = jabsState.battler.state(newJabsState.stateId);

    // amount to extend the state.
    const amountToExtend = state.jabsStateExtendAmount;

    // calculate the new duration.
    const newDuration = jabsState.duration + amountToExtend;

    // determine the capped extended duration.
    const actualDuration = Math.min(newDuration, state.jabsStateExtendMax);

    // refresh the duration of the state.
    jabsState.refreshDuration(actualDuration);
  }

  /**
   * Adds a stack of the given state onto the running tally for this state if available.
   * Also refreshes duration.
   * @param {JABS_State} jabsState The previous tracked state data.
   * @param {JABS_State} newJabsState The new tracked state data.
   */
  stackJabsState(jabsState, newJabsState)
  {
    // use the stack count from the incoming jabsState, which already reflects any skill-authored
    // override; falling back to the database default only happens when no override was specified.
    const addedStackAmount = newJabsState.stackCount;

    // gain the stack(s) and roll for stack-conversion.
    jabsState.applyStackGain(addedStackAmount);

    // update the underlying base duration to the latest stack's duration.
    jabsState.setBaseDuration(newJabsState.duration);

    // refresh the state as well.
    this.refreshJabsState(jabsState, newJabsState);
  }

  /**
   * Checks whether the current stack count on a state triggers a conversion to a new state.
   * Fires when the stack count meets or exceeds the threshold defined by
   * {@code <stacksConvertToState:[NEW_STATE_ID, STACKS_REQUIRED]>} on the source state.
   * If {@code <removeOnConvert>} is also present, the source state is removed after conversion.
   * @param {JABS_State} jabsState The state whose stack count was just updated.
   */
  checkStackConversion(jabsState)
  {
    // get the caster's perceived version of the state to check for the caster-direction flag.
    // the flag lives on the caster's extension passive, so only the caster's view will have it.
    const casterPerceivedState = jabsState.source.state(jabsState.stateId);

    // determine which battler's perceived version of the state to read conversion data from.
    // if the caster's view carries <convertUsesCaster>, use theirs; otherwise fall back to the target's.
    const conversionPerceivedState = casterPerceivedState.jabsConvertUsesCaster
      ? casterPerceivedState
      : jabsState.battler.state(jabsState.stateId);

    // get the conversion data from the resolved state note.
    const conversionData = conversionPerceivedState.jabsStacksConvertToState;

    // if no conversion is defined on the resolved state, there is nothing to do.
    if (!conversionData) return;

    // if the stack count hasn't reached the required threshold yet, nothing to do.
    if (jabsState.stackCount < conversionData.stacksRequired) return;

    // apply the converted state to the battler; the battler is its own attacker for this self-transformation,
    // but the originating skill (if any) still carries over from the state that triggered the conversion.
    jabsState.battler.addState(conversionData.stateId, jabsState.battler, jabsState.sourceSkill);

    // if the resolved state is configured to be removed on conversion, remove it now.
    if (conversionPerceivedState.jabsRemoveOnConvert)
    {
      // remove the source state from the battler, fully expiring the tracked instance.
      jabsState.removeFromBattler();
    }
  }

  /**
   * Adds the state tracker anew of a given state on the given battler.
   * @param {string} uuid The uuid of the battler.
   * @param {JABS_State} jabsState The state in to add.
   */
  addJabsStateByUuid(uuid, jabsState)
  {
    // get the states afflicted upon this battler.
    const jabsStates = this.getJabsStatesByUuid(uuid);

    // set the state anew.
    jabsStates.set(jabsState.stateId, jabsState);
  }

  /**
   * Removes the tracker for a given state from a given battler's JABS state map.
   * Called on forced removal so expired entries do not pollute the map and
   * cause reapplication to go through the update path instead of the add path.
   * @param {string} uuid The uuid of the battler.
   * @param {number} stateId The id of the state to remove from the tracker.
   */
  removeJabsStateByUuid(uuid, stateId)
  {
    // get the states afflicted upon this battler.
    const jabsStates = this.getJabsStatesByUuid(uuid);

    // delete the entry entirely so hasJabsStateByUuid returns false on next application.
    jabsStates.delete(stateId);
  }

  /**
   * Updates all JABS states for all battlers that are afflicted.
   */
  updateJabsStates()
  {
    // grab all the battlers and their states being tracked.
    const allBattlersAndStates = this.getJabsStates();

    // iterate over all the battlers and their states.
    allBattlersAndStates.forEach(battlerAndStates =>
    {
      // grab a proper array of the tracked states for this battler.
      const jabsStates = Array.from(battlerAndStates.values());

      // iterate over each of them and update them.
      jabsStates.forEach(jabsState => jabsState.update());
    });
  }

  //endregion state tracking

  //region skill execution log
  /**
   * Gets the full skill execution log for all battlers.
   * @returns {Map<string, JABS_SkillExecution[]>}
   */
  getSkillExecutionLog()
  {
    return this.skillExecutionLog();
  }

  /**
   * Gets the skill execution log entries for a specific battler by uuid.
   * Lazily initializes the entry array if the battler has no log yet.
   * @param {string} uuid The uuid of the battler to retrieve the log for.
   * @returns {JABS_SkillExecution[]}
   */
  getSkillExecutionLogByUuid(uuid)
  {
    // grab a reference to the full execution log.
    const log = this.getSkillExecutionLog();

    // lazily initialize the array for this battler if it does not yet exist.
    if (!log.has(uuid))
    {
      // start with an empty history for this battler.
      log.set(uuid, []);
    }

    // return the battler's execution log.
    return log.get(uuid);
  }

  /**
   * Records a skill execution in the given battler's history log.
   * Skills whose type id is in the excluded set are silently ignored.
   * @param {string} uuid The uuid of the battler that executed the skill.
   * @param {number} skillId The id of the skill executed.
   * @param {number} skillTypeId The skill type id of the executed skill.
   */
  logSkillExecution(uuid, skillId, skillTypeId)
  {
    // check whether this skill type is excluded from history tracking.
    if (J.ABS.Metadata.SkillExecutionExcludedSkillTypeSet.has(skillTypeId)) return;

    // grab the battler's log and append the new execution entry.
    const log = this.getSkillExecutionLogByUuid(uuid);

    // push the new execution entry to the end of the log.
    log.push(new JABS_SkillExecution(skillId, skillTypeId));
  }

  /**
   * Queries the skill execution log for a battler and returns a count based on
   * the given filters and count mode.
   *
   * COUNT_MODE values:
   *  'all'            — total entries matching the scope filter within the window.
   *  'unique'         — distinct skill ids matching the filter within the window.
   *  'streak'         — consecutive matching entries from the tail of the log backward.
   *  'distinct_types' — distinct skill type ids matching the filter within the window.
   *
   * @param {string} uuid The uuid of the battler to query.
   * @param {number} skillId The skill id scope filter (0 = any skill).
   * @param {number} typeId The skill type id filter (0 = any type).
   * @param {number} windowSeconds The number of seconds to look back.
   * @param {string} countMode One of: all | unique | streak | distinct_types
   * @returns {number} The count result for the given parameters.
   */
  querySkillExecutionLog(uuid, skillId, typeId, windowSeconds, countMode)
  {
    // grab the log for this battler.
    const log = this.getSkillExecutionLogByUuid(uuid);

    // streak is computed directly from the log tail — no pre-filter needed.
    if (countMode === 'streak')
    {
      return this.#countSkillExecutionStreak(log, skillId, typeId, windowSeconds);
    }

    // build the working set: entries within the window that match the scope filter.
    const workingSet = log.filter(entry =>
      entry.isWithinWindow(windowSeconds) &&
      entry.matchesSkillId(skillId) &&
      entry.matchesTypeId(typeId));

    // apply the appropriate count mode to the working set.
    switch (countMode)
    {
      case 'unique':
        // count how many distinct skill ids appear in the filtered window.
        return new Set(workingSet.map(entry => entry.skillId)).size;
      case 'distinct_types':
        // count how many distinct skill type ids appear in the filtered window.
        return new Set(workingSet.map(entry => entry.skillTypeId)).size;
      case 'all':
      default:
        // count every entry in the filtered window.
        return workingSet.length;
    }
  }

  /**
   * Counts consecutive matching entries from the tail of the log backward.
   * Iteration stops at the first entry that does not match all filters or
   * falls outside the window.
   * @param {JABS_SkillExecution[]} log The full execution log for this battler.
   * @param {number} skillId The skill id scope filter (0 = any skill).
   * @param {number} typeId The skill type id filter (0 = any type).
   * @param {number} windowSeconds The number of seconds to look back.
   * @returns {number} The length of the consecutive matching streak.
   */
  #countSkillExecutionStreak(log, skillId, typeId, windowSeconds)
  {
    // track the count of consecutive matching entries.
    let streak = 0;

    // iterate from the most recent entry backward.
    for (let i = log.length - 1; i >= 0; i--)
    {
      const entry = log[i];

      // stop if this entry is outside the time window.
      if (entry.isWithinWindow(windowSeconds) === false) break;

      // stop if this entry does not match the scope filters.
      if (entry.matchesSkillId(skillId) === false) break;

      // stop if this entry does not match the type filter.
      if (entry.matchesTypeId(typeId) === false) break;

      // this entry is consecutive and valid — count it.
      streak++;
    }

    return streak;
  }

  /**
   * Ages all skill execution log entries by one second and prunes expired ones.
   * Gated by a once-per-second throttle timer to avoid per-frame overhead.
   */
  updateSkillExecutionLog()
  {
    // tick the throttle timer forward by one frame.
    this.skillExecutionTimer().update();

    // only process the log once per second when the timer completes.
    if (this.skillExecutionTimer().isTimerComplete() === false) return;

    // grab the maximum window from metadata for pruning decisions.
    const maxWindow = J.ABS.Metadata.SkillExecutionMaxWindowSeconds;

    // grab the full log for all battlers.
    const log = this.getSkillExecutionLog();

    // iterate over each battler's log.
    log.forEach((entries, uuid) =>
    {
      // age every entry by one second.
      entries.forEach(entry => entry.tick());

      // remove entries that have exceeded the global max window.
      const pruned = entries.filter(entry => entry.isExpired(maxWindow) === false);

      // write the pruned array back to the log for this battler.
      log.set(uuid, pruned);
    });

    // reset the throttle timer for the next one-second interval.
    this.skillExecutionTimer().reset();
  }
  //endregion skill execution log
  //endregion update player

  //region update ai battlers
  /**
   * Updates all battler's
   */
  updateAiBattlers()
  {
    // if we cannot update the battlers controlled by AI, then do not.
    if (!this.canUpdateAiBattlers()) return;

    // gate on the camera rather than on the player: cooldowns and regen freezing is only ever a
    // problem when the player can watch it happen, and on a map too small to scroll the player is
    // nowhere near the center of what they can see.
    const onScreenBattlers = JABS_AiManager.getBattlersNearTheScreen();

    // update each of them.
    onScreenBattlers.forEach(this.performAiBattlerUpdate, this);
  }

  /**
   * Determines whether or not we can update the ai-controlled battlers.
   * @returns {boolean}
   */
  canUpdateAiBattlers()
  {
    return true;
  }

  /**
   * Performs the update against this non-player battler.
   *
   * NOTE: The player's battler gets duplicated once into the "all battlers"
   * collection after the first party cycle. The initial check prevents updating
   * the player battler twice if they are in that collection.
   * @param {JABS_Battler} battler The battler driving this step.
   */
  performAiBattlerUpdate(battler)
  {
    // if this battler is the player, do not update.
    if (battler === this.getPlayer1()) return;

    // update the battler.
    battler.update();

    // check if the battler was defeated and needs handling.
    if (this.shouldHandleDefeatedTarget(battler))
    {
      // render battler invincible while processing defeat.
      battler.setInvincible();

      // credit whoever/whatever actually landed the last hit, falling back to the active player
      // only when nothing was ever recorded (e.g. environmental/scripted deaths).
      const caster = this.resolveCasterFromLastHit(battler) ?? this.getPlayer1();

      // process defeat.
      this.handleDefeatedTarget(battler, caster);
    }
  }

  /**
   * Resolves the {@link JABS_Battler} that most recently dealt damage to the given target, using
   * the target's own last-hit record rather than assuming the active player character.
   * @param {JABS_Battler} target The battler to resolve a killer/hitter for.
   * @returns {JABS_Battler|undefined} The resolved battler, or undefined if nothing is on record or
   * the recorded battler is no longer resolvable (e.g. it has since been removed from the map).
   */
  resolveCasterFromLastHit(target)
  {
    // pull the last-hit record off the underlying battler.
    const targetBattler = target.getBattler();
    const lastHitSource = targetBattler.getLastHitSource();

    // nothing has ever hit this battler; there is nothing to resolve.
    if (!lastHitSource) return undefined;

    // resolve the recorded uuid back to a live map battler.
    return JABS_AiManager.getBattlerByUuid(lastHitSource.uuid);
  }

  /**
   * Determines whether or not a battler should be handled as defeated.
   * @param {JABS_Battler} target The potentially defeated battler.
   * @returns {boolean} true if the battler should be handled for defeat, false otherwise.
   */
  shouldHandleDefeatedTarget(target)
  {
    // target is not considered defeated if not dead.
    if (!target.isDead()) return false;

    // target is not considered defeated while dying.
    if (target.isDying()) return false;

    // do not re-handle defeated targets.
    if (target.isEnemy() && target.getCharacter()
      .isErased())
    {
      return false;
    }

    // target is defeated!
    return true;
  }

  //endregion update ai battlers

  //region update input
  /**
   * Handles the player input.
   */
  updateInput()
  {
    // do not process input if we cannot process it.
    if (!this.canUpdateInput()) return;

    // update the input.
    if (!JABS_InputAdapter.hasControllers())
    {
      // the remedy belongs in the message: whoever sees this is almost always someone who wrote
      // their own controller and never registered it.
      const remedy = 'if you built your own controller, run "JABS_InputAdapter.register(controller)".';
      Diagnostics.warn(__PLUGIN_NAME__, `no input managers have been registered with the input adapter. ${remedy}`);
    }
  }

  /**
   * Determines whether or not to process JABS input.
   * @returns {boolean}
   */
  canUpdateInput()
  {
    // if an event is executing on the map, do not update.
    if ($gameMap.isEventRunning()) return false;

    // if the message window is up, do not update.
    if ($gameMessage.isBusy()) return false;

    // if the JABS engine is paused, do not update.
    if ($jabsEngine.absPause) return false;

    // if the JABS engine is disabled, do not update.
    if (!$jabsEngine.absEnabled) return false;

    // update!
    return true;
  }

  /**
   * Actually executes the party cycling and swaps to the next living member.
   */
  performPartyCycling()
  {
    // if we cannot party cycle, then do not.
    if (!this.canPerformPartyCycling()) return;

    // a hook for things to do immediately before party cycling.
    this.prePartyCycling();

    // the management of party rearrangement during party cycling.
    this.handlePartyCycleMemberChanges();

    // perform hook for party cycling.
    this.onPartyCycling();

    // perform hook for post party cycling.
    this.postPartyCycling();
  }

  /**
   * Determines whether or not party cycling can be performed with any of the
   * current members of the party.
   * @returns {boolean} True if party cycling can be performed, false otherwise.
   */
  canPerformPartyCycling()
  {
    // determine which battler in the party is the next living battler.
    const nextAllyIndex = $gameParty._actors.findIndex(this.canCycleToAlly);

    // if we have no next ally index, we cannot party cycle.
    if (nextAllyIndex === -1) return false;

    // lets party cycle!
    return true;
  }

  /**
   * A hook for things to do prior to party cycling.
   */
  prePartyCycling()
  {
    // do nothing.
  }

  /**
   * Handles the shift or changes in party line up when party cycling.
   */
  handlePartyCycleMemberChanges()
  {
    for (let partyIndex = 0; partyIndex < $gameParty._actors.length; partyIndex++)
    {
      // and swap them to the end.
      $gameParty._actors.push($gameParty._actors.shift());

      // identify the newly swapped actorId. the rotation above already promoted the next member, so
      // this is the candidate- skipping the first pass would step straight over the member standing
      // immediately behind the leader, who is the one the player is most likely expecting.
      const [ currentActorId ] = $gameParty._actors;

      // grab the actor we are attempting to cycle to.
      const actor = $gameActors.actor(currentActorId);

      // don't switch to a dead member.
      if (actor.isDead()) continue;

      // don't switch with a member that is locked.
      if (actor.switchLocked()) continue;

      // we can stop cycling!
      break;
    }

    $gamePlayer.refresh();

    // also trigger an update against the new leader.
    $gameParty.leader()
      .onBattlerDataChange();

    // recreate the JABS player battler and set it to the player character.
    this.refreshPlayer1Data();
  }

  /**
   * A hook for things to do upon party cycling successfully.
   */
  onPartyCycling()
  {
    // perform the various effects for party cycling.
    this.partyCyclingEffects();
  }

  /**
   * The various effects of party cycling, such as animations and logging.
   */
  partyCyclingEffects()
  {
    // perform the party cycle animation.
    this.partyCycleAnimation();

    // handle the party cycle logging.
    this.partyCycleLogging();
  }

  /**
   * Handle the animation for party cycling.
   */
  partyCycleAnimation()
  {
    // grab the current player 1.
    const player1 = this.getPlayer1();

    // perform the party cycle animation.
    player1.getCharacter()
      .requestAnimation(40);
  }

  /**
   * Handle logging for party cycling.
   */
  partyCycleLogging()
  {
    // if we are not logging, then do not.
    if (!J.LOG) return;

    // grab the current player 1.
    const player1 = this.getPlayer1();

    // build and write the log.
    const partyCycleLog = new ActionLogBuilder()
      .setupPartyCycle(player1.battlerName())
      .build();
    $mapLogs.action.addLog(partyCycleLog);
  }

  /**
   * Handle actions to perform after party cycling, such as flagging the engine for refresh.
   */
  postPartyCycling()
  {
    // request the scene overlord to take notice and react accordingly (refresh hud etc).
    this.requestPartyRotation = true;

    // request a map-wide sprite refresh on cycling.
    this.requestSpriteRefresh = true;
  }

  /**
   * Determines whether or not this member can be party cycled to.
   * @param {number} actorId The id of the actor.
   * @param {number} partyIndex The index of the member in the party.
   * @returns
   */
  canCycleToAlly(actorId, partyIndex)
  {
    // ignore switching to self.
    if (partyIndex === 0) return false;

    // grab the actor we are attempting to cycle to.
    const actor = $gameActors.actor(actorId);

    // don't switch to a dead member.
    if (actor.isDead()) return false;

    // don't switch with a member that is locked.
    if (actor.switchLocked()) return false;

    // perform!
    return true;
  }

  //endregion update input

  //region update actions
  /**
   * Updates all tracked actions currently on the battle map.
   */
  updateActions()
  {
    // grab the current collection of actions.
    const actionEvents = this.getAllActionEvents();

    // if we have no actions currently tracked, then do not process them.
    if (actionEvents.length === 0) return;

    // update each of the actions.
    actionEvents.forEach(action => action.update());
  }

  //endregion update actions

  //region update loot
  /**
   * Ages every loot drop lying on the map by one frame, and flags the ones whose time ran out.
   *
   * A drop's lifetime is game state, so it is counted here with everything else the battle map
   * advances each frame, rather than by the sprite that draws it. That matters because sprites far
   * from the screen are put to sleep and stop updating, and a drop left behind three screens away
   * still has to run out on time instead of waiting for somebody to come back and look at it.
   */
  updateLootDrops()
  {
    $gameMap.lootEvents()
      .forEach(this.updateLootDrop, this);
  }

  /**
   * Ages one loot drop by a frame, and flags it for removal once its time has run out.
   *
   * The drop decides for itself whether it is aging at all: one that never expires, or one already
   * claimed by somebody, simply ignores the countdown. Flagging is what hands it to the spriteset,
   * which sweeps up every flagged drop on the next frame.
   * @param {Game_Event} lootEvent The event carrying the loot drop.
   */
  updateLootDrop(lootEvent)
  {
    const lootDrop = lootEvent.getJabsLoot();

    // a frame of the drop's life passes.
    lootDrop.countdownDuration();

    // a drop with time left needs nothing more.
    if (lootDrop.isExpired() === false) return;

    // a drop already flagged for removal is not flagged twice.
    if (lootEvent.getLootNeedsRemoving() === true) return;

    // flag it, and ask for the sweep that clears it away.
    lootEvent.setLootNeedsRemoving(true);
    this.requestClearLoot = true;
  }

  //endregion update loot
  //endregion update

  //region actions
  /**
   * Generates a new JABS action based on a skillId, and executes the skill.
   * This overrides the need for costs or cooldowns.<br/>
   * This is intended to be used for programmatically forcing battlers to execute skills, and can be
   * used from within an event's move route, or anywhere else you have a reference to a {@link JABS_Battler}.
   * @param {JABS_Battler} caster The battler executing the skill.
   * @param {number} skillId The skill to be executed.
   * @param {boolean=} isRetaliation Whether or not this skill is from a retaliation; defaults to false.
   * @param {number=} targetX The target's `x` coordinate; defaults to null.
   * @param {number=} targetY The target's `y` coordinate; defaults to null.
   * @param {boolean=} isMapDamage Whether or not this skill is from an environmental hazard.
   */
  forceMapAction(caster, skillId, isRetaliation = false, targetX = null, targetY = null, isMapDamage = false)
  {
    // build options based on inputs.
    const actionLocation = JABS_Location.Builder()
      .setX(targetX)
      .setY(targetY)
      .build();
    const actionOptions = JABS_ActionOptions.Builder()
      .setIsRetaliation(isRetaliation)
      .setLocation(actionLocation)
      .setIsTerrainDamage(isMapDamage)
      .build();

    // generate the forced actions based on the given skill id.
    const actions = caster.createJabsActionFromSkill(skillId, actionOptions);

    // if we cannot execute map actions, then do not.
    if (!this.canExecuteMapActions(caster, actions)) return;

    // iterate over each action and execute them as the caster.
    actions.forEach(action => this.executeMapAction(caster, action, targetX, targetY));
  }

  /**
   * Executes all provided actions at the given coordinates if possible.
   * @param {JABS_Battler} caster The battler executing the action.
   * @param {JABS_Action[]} actions All actions to perform.
   * @param {number|null} targetX The target's `x` coordinate, if applicable.
   * @param {number|null} targetY The target's `y` coordinate, if applicable.
   */
  executeMapActions(caster, actions, targetX = null, targetY = null)
  {
    // if we cannot execute map actions, then do not.
    if (!this.canExecuteMapActions(caster, actions)) return;

    // offensive skills drop held guard so melee allies are not stuck in block while trying to strike.
    const [ primaryStrike ] = actions;

    if (primaryStrike && caster.guarding())
    {
      const strikeSkillId = primaryStrike.getBaseSkill().id;

      if (!JABS_Battler.isGuardSkillById(strikeSkillId))
      {
        caster.executeGuard(false);
      }
    }

    // apply on-execution effects for this action.
    this.applyOnExecutionEffects(caster, actions[0]);

    // assign locally because overwriting input args is bad etiquette.
    let actualX = targetX;
    let actualY = targetY;

    // if coordinates were not provided, consult the decision-time location captured in options.
    if (targetX === null || targetY === null)
    {
      // grab the primary action from the collection.
      const [ primary ] = actions;

      // retrieve the options from the primary action.
      const options = primary.getActionOptions();

      // attempt to read a frozen location from the options.
      const loc = options
        ? options.getTargetLocation()
        : null;

      // if available, extract coordinates and override null inputs.
      if (loc)
      {
        // assign the frozen x coordinate.
        actualX = loc.getX();

        // assign the frozen y coordinate.
        actualY = loc.getY();
      }
    }

    // iterate over each action and execute them as the caster.
    actions.forEach(action => this.executeMapAction(caster, action, actualX, actualY));
  }

  /**
   * Determines whether or not the given map actions can be executed by the caster.
   * @param {JABS_Battler} caster The battler executing the action.
   * @param {JABS_Action[]} actions All actions to perform.
   * @returns {boolean} True if the actions can be executed, false otherwise.
   */
  canExecuteMapActions(caster, actions)
  {
    // if there are no actions to execute, then do not execute.
    if (!actions.length) return false;

    // execute!
    return true;
  }

  /**
   * Applies any on-execution effects to the caster based on the actions.
   * Also records the skill in the caster's execution history log for skill history bonuses.
   * @param {JABS_Battler} caster The battler executing the skill.
   * @param {JABS_Action} primaryAction The 0th index action.
   */
  applyOnExecutionEffects(caster, primaryAction)
  {
    // retaliation skills are exempt from execution effects and history tracking.
    if (primaryAction.isRetaliation()) return;

    // pay the primary action's skill costs.
    this.paySkillCosts(caster, primaryAction);

    // apply the necessary cooldowns for the action against the caster.
    this.applyCooldownCounters(caster, primaryAction);

    // record this execution in the caster's skill history for history-based bonuses.
    const skill = primaryAction.getBaseSkill();
    this.logSkillExecution(caster.getUuid(), skill.id, skill.stypeId);
  }

  /**
   * Executes the provided JABS action.
   * It generates a copy of an event from the "ActionMap" and fires it off
   * based on it's move route.
   * @param {JABS_Battler} caster The `JABS_Battler` executing the JABS action.
   * @param {JABS_Action} action The JABS action to execute.
   * @param {number?} targetX The target's `x` coordinate, if applicable.
   * @param {number?} targetY The target's `y` coordinate, if applicable.
   */
  executeMapAction(caster, action, targetX, targetY)
  {
    // handle the possibility of "freecombo".
    this.handleActionCombo(caster, action);

    // fire all on-execute actions.
    this.onExecuteMapAction(caster, action);

    // handle the generation of the action on the map.
    this.handleActionGeneration(caster, action, targetX, targetY);
  }

  /**
   * Handles the combo functionality behind this action.
   * @param {JABS_Battler} caster The `JABS_Battler` executing the JABS action.
   * @param {JABS_Action} action The JABS action to execute.
   */
  handleActionCombo(caster, action)
  {
    // check if this action has the "freecombo" tag.
    if (action.getBaseSkill().jabsFreeCombo)
    {
      // trigger the free combo effect for this action.
      this.checkComboSequence(caster, action);
    }
  }

  /**
   * Handles actions that happen as a side effect of executing an action.
   * @param {JABS_Battler} caster The JABS_Battler executing the JABS action.
   * @param {JABS_Action} action The JABS action to execute.
   */
  onExecuteMapAction(caster, action)
  {
    // handle the cast animation for this action.
    this.handleActionCastAnimation(caster, action);

    // handle the one-off on-cast animation on the caster at execution time.
    this.handleActionOnCastAnimation(caster, action);

    // handle the on-cast effects like adding or removing a state.
    this.handleOnCastStateEffects(caster, action);
  }

  /**
   * Handles the cast animation functionality behind this action.
   * @param {JABS_Battler} caster The `JABS_Battler` executing the JABS action.
   * @param {JABS_Action} action The JABS action to execute.
   */
  handleActionCastAnimation(caster, action)
  {
    // check if a cast animation exists.
    const casterAnimation = action.getCastAnimation();
    if (casterAnimation)
    {
      // execute the cast animation.
      caster.getCharacter()
        .requestAnimation(casterAnimation);
    }
  }

  /**
   * Handles the single-fire, on-cast animation on the caster at execution time.
   * @param {JABS_Battler} caster The `JABS_Battler` executing the JABS action.
   * @param {JABS_Action} action The JABS action to execute.
   */
  handleActionOnCastAnimation(caster, action)
  {
    // only perform if an on-cast animation id is configured.
    if (action.hasOnCastAnimationId())
    {
      // play it once on the caster’s character.
      action.performOnCastAnimation(caster);
    }
  }

  /**
   * A hook fired once for a JABS action as it executes- after any cast time has run out- rather than once per target
   * hit, for the effects a cast has on its own caster the moment it goes off.<br/>
   * Does nothing on its own. J-ABS has no on-cast effects of its own to apply here; extensions alias this to add
   * theirs.
   * @param {JABS_Battler} _caster The JABS_Battler executing the JABS action.
   * @param {JABS_Action} _action The JABS action being executed.
   */
  handleOnCastStateEffects(_caster, _action)
  {
    // deliberately empty: this is the extension point extensions alias to add their own on-cast effects.
  }

  /**
   * Handles adding this action to the map if applicable.
   * @param {JABS_Battler} caster The `JABS_Battler` executing the JABS action.
   * @param {JABS_Action} action The JABS action to execute.
   * @param {number|null} x The target's `x` coordinate, if applicable.
   * @param {number|null} y The target's `y` coordinate, if applicable.
   */
  handleActionGeneration(caster, action, x, y)
  {
    // all actions start with null.
    let actionEventData = null;

    // determine if this action should create an event on the map.
    // non-direct actions always create events; direct actions only do so if coords are provided.
    const shouldCreateEvent = (!action.isDirectAction()) || (x !== null && y !== null);

    // a direct action generated at real coordinates is anchored to that tile; record it.
    if (action.isDirectAction() && x !== null && y !== null)
    {
      this.anchorDirectActionToTile(action, x, y);
    }

    // check if we determined we should create an event.
    if (shouldCreateEvent)
    {
      // construct the action event data to appear visually on the map.
      actionEventData = this.buildActionEventData(caster, action, x, y);

      // add the event to the map and bind it to the action.
      this.addJabsActionToMap(actionEventData, action);
    }

    // add the action to the tracker regardless of whether an event was created.
    this.addActionEvent(action, actionEventData);
  }

  /**
   * Records the tile a direct action was generated at onto its own options, so the per-frame
   * sprite sync leaves the hitbox there rather than body-anchoring it to the caster.
   * @param {JABS_Action} action The direct action being anchored.
   * @param {number} x The resolved `x` coordinate the action was generated at.
   * @param {number} y The resolved `y` coordinate the action was generated at.
   */
  anchorDirectActionToTile(action, x, y)
  {
    // describe the tile this action was generated at.
    const anchor = JABS_Location.Builder()
      .setX(x)
      .setY(y)
      .build();

    // swap it onto the options, preserving every other option already assigned.
    const anchoredOptions = action.getActionOptions()
      .withLocation(anchor);

    // assign the anchored options back onto the action.
    action.setActionOptions(anchoredOptions);
  }

  /**
   * It generates a copy of an event from the "ActionMap".
   * @param {JABS_Battler} caster The `JABS_Battler` executing the JABS action.
   * @param {JABS_Action} action The JABS action to execute.
   * @param {number|null} x The target's `x` coordinate, if applicable.
   * @param {number|null} y The target's `y` coordinate, if applicable.
   * @returns {RPG_MapEvent}
   */
  buildActionEventData(caster, action, x, y)
  {
    // reference the action event id defined on the action.
    const eventId = action.getActionId();

    // copy the event data from the action map for this action.
    const actionEventData = JsonEx.makeDeepCopy($actionMap.events[eventId]);

    // assign the spawn coordinates to the action event.
    const [ spawnX, spawnY ] = this.determineActionSpawnCoordinates(caster, action, x, y);
    actionEventData.x = spawnX;
    actionEventData.y = spawnY;

    // flag this event data as an action for downstream handling.
    actionEventData.isAction = true;

    // bump id to avoid conflicts.
    actionEventData.id += 1000;

    // attach the action uuid for cross-referencing.
    actionEventData.uniqueId = action.getUuid();

    // default the deletion flag.
    // not deleted by default.
    actionEventData.actionDeleted = false;

    // return the mutated copy.
    return actionEventData;
  }

  /**
   * Determines where on the map an action appears: on the given coordinates when there are any,
   * otherwise on its caster, either way shifted by whatever offset its place in a volley gave it.
   * @param {JABS_Battler} caster The `JABS_Battler` executing the JABS action.
   * @param {JABS_Action} action The JABS action being placed.
   * @param {number|null} x The target's `x` coordinate, if applicable.
   * @param {number|null} y The target's `y` coordinate, if applicable.
   * @returns {[number, number]} The `[x, y]` coordinates the action spawns at.
   */
  determineActionSpawnCoordinates(caster, action, x, y)
  {
    // derive spawn coordinates from provided or caster position.
    let spawnX = x ?? caster.getX();

    // this aligns with AABB/collision using `screenY() - (th / 2)` for origin.
    let spawnY = (y ?? caster.getY());

    // apply per-projectile lateral offset if present; defaults are 0 so single-projectile
    // skills are unaffected. for multi-projectile volleys, the delta was stored at decision
    // time and is applied here against the caster's fire-time position.
    const options = action.getActionOptions();
    if (options)
    {
      spawnX += options.getSpawnOffsetX();
      spawnY += options.getSpawnOffsetY();
    }

    return [ spawnX, spawnY ];
  }

  /**
   * Determines the directions of all projectiles for a given formation and count.
   * @param {number} facing The base direction the battler is facing (2/4/6/8 and diagonals).
   * @param {string} formation The formation name.
   * @param {number} count The projectile count per direction.
   * @returns {number[]} The flat collection of directions to fire projectiles.
   */
  determineActionDirections(facing, formation, count = 1)
  {
    // resolve the spokes for the requested formation.
    const spokes = this.resolveFormationSpokes(facing, formation);

    // determine whether count is per spoke or total.
    const perSpoke = this.isPerSpokeFormation(formation);

    // initialize the collection of directions.
    const directions = [];

    // if count is per-spoke, repeat each spoke count times.
    if (perSpoke)
    {
      // iterate over each spoke direction.
      spokes.forEach(dir =>
      {
        // push this spoke direction once per count.
        for (let i = 0; i < count; i++)
        {
          // add the direction.
          directions.push(dir);
        }
      });
    }
    // otherwise, count is total for a single spoke.
    else
    {
      // use the first (and only) spoke when not per-spoke.
      const forward = spokes[0] ?? facing;

      // push the single spoke direction once per count.
      for (let i = 0; i < count; i++)
      {
        // add the direction.
        directions.push(forward);
      }
    }

    // return the built collection of directions.
    return directions;
  }

  /**
   * Resolves the spoke directions for a formation relative to a given facing.
   * Assumes `formation` is a valid token from `J.ABS.ProjectileFormations`.
   * @param {number} facing The base direction the battler is facing.
   * @param {string} formation One of the `J.ABS.ProjectileFormations.*` values.
   * @returns {number[]} The ordered list of spoke directions.
   */
  resolveFormationSpokes(facing, formation)
  {
    // initialize the canonical spokes as if facing were up.
    let canonical;

    // choose spokes based on the provided formation constant.
    switch (formation)
    {
      case J.ABS.ProjectileFormations.Spray:
      {
        // forward, forward-right, forward-left (relative to up).
        canonical = [
          J.ABS.Directions.UP,
          J.ABS.Directions.UPPERRIGHT,
          J.ABS.Directions.UPPERLEFT,
        ];
        break;
      }
      case J.ABS.ProjectileFormations.Cross:
      {
        // the four cardinals.
        canonical = [
          J.ABS.Directions.UP,
          J.ABS.Directions.RIGHT,
          J.ABS.Directions.DOWN,
          J.ABS.Directions.LEFT,
        ];
        break;
      }
      case J.ABS.ProjectileFormations.Xburst:
      {
        // diagonals only.
        canonical = [
          J.ABS.Directions.UPPERRIGHT,
          J.ABS.Directions.LOWERRIGHT,
          J.ABS.Directions.LOWERLEFT,
          J.ABS.Directions.UPPERLEFT,
        ];
        break;
      }
      case J.ABS.ProjectileFormations.Nova:
      {
        // all eight directions.
        canonical = [
          J.ABS.Directions.UP,
          J.ABS.Directions.UPPERRIGHT,
          J.ABS.Directions.RIGHT,
          J.ABS.Directions.LOWERRIGHT,
          J.ABS.Directions.DOWN,
          J.ABS.Directions.LOWERLEFT,
          J.ABS.Directions.LEFT,
          J.ABS.Directions.UPPERLEFT,
        ];
        break;
      }
      case J.ABS.ProjectileFormations.Line:
      default:
      {
        // single forward spoke.
        canonical = [ J.ABS.Directions.UP ];
        break;
      }
    }

    // rotate the canonical spokes such that canonical forward(UP) becomes the actual facing.
    const rotated = canonical.map(dir => this.rotateSpokeFromUpToFacing(dir, facing));

    // return the rotated spokes.
    return rotated;
  }

  /**
   * Determines if a formation interprets `count` as per-spoke multiplier.
   * @param {string} formation The formation name.
   * @returns {boolean} True if per-spoke, false if total.
   */
  isPerSpokeFormation(formation)
  {
    // multi-spoke formations use per-spoke counts; line is total.
    if (formation === J.ABS.ProjectileFormations.Spray) return true;
    if (formation === J.ABS.ProjectileFormations.Cross) return true;
    if (formation === J.ABS.ProjectileFormations.Xburst) return true;
    if (formation === J.ABS.ProjectileFormations.Nova) return true;

    // otherwise, interpreted as total (line, default).
    return false;
  }

  /**
   * Rotates a canonical direction (defined relative to UP) to the provided facing.
   * Composes 45° steps so cardinals and diagonals share one code path.
   * @param {number} canonicalDir The canonical direction (as-if facing were UP).
   * @param {number} facing The actual facing to rotate into.
   * @returns {number} The rotated direction code.
   */
  rotateSpokeFromUpToFacing(canonicalDir, facing)
  {
    // no twist when already aligned with the canonical "up" forward axis.
    if (facing === J.ABS.Directions.UP)
    {
      return canonicalDir;
    }

    // clockwise order of 8-direction codes starting at UP (map space, Y-down).
    const clockwiseFromUp = [
      J.ABS.Directions.UP,
      J.ABS.Directions.UPPERRIGHT,
      J.ABS.Directions.RIGHT,
      J.ABS.Directions.LOWERRIGHT,
      J.ABS.Directions.DOWN,
      J.ABS.Directions.LOWERLEFT,
      J.ABS.Directions.LEFT,
      J.ABS.Directions.UPPERLEFT,
    ];

    const steps = clockwiseFromUp.indexOf(facing);

    // guard unknown facings so we never rotate into garbage.
    if (steps === -1)
    {
      return canonicalDir;
    }

    // each step is 45° clockwise; compose with the existing helper.
    let rotated = canonicalDir;
    for (let i = 0; i < steps; i++)
    {
      rotated = this.rotate45degrees(rotated, true);
    }

    return rotated;
  }

  /**
   * Converts logical travel facing into a direction safe for RMMZ character sheet rows.
   * {@link Sprite_Character#characterPatternY} uses `(direction - 2) / 2`, which only works for
   * cardinals; diagonals yield fractional rows and corrupt `$` single-character sheets.
   * @param {number} travelDir The JABS / map travel direction (1–9).
   * @param {number} castedCardinal The caster's facing at fire time (expects 2/4/6/8).
   * @returns {2|4|6|8} A cardinal for {@link Game_Character#setDirection} on action sprites.
   */
  actionTravelDirectionToSpritePatternDirection(travelDir, castedCardinal)
  {
    // a cardinal already indexes a real row on the sheet, so it needs no translation at all.
    if (JABS_Engine.CardinalAxes[travelDir] !== undefined) return travelDir;

    const axis = JABS_Engine.CardinalAxes[castedCardinal];

    // a caster facing something that is not a cardinal cannot say which half of a diagonal it
    // meant, so fall back to the one row every character sheet is guaranteed to have.
    if (axis === undefined) return JABS_Engine.DefaultSpritePatternDirection;

    const component = JABS_Engine.DiagonalCardinalComponents[axis][travelDir];

    // the travel direction was neither cardinal nor diagonal- direction 5, or something off the
    // keypad entirely. the caster's own facing is the closest thing to an answer left.
    if (component === undefined) return castedCardinal;

    return component;
  }

  /**
   * Resolves the projectile formation for a given skill.
   * Parsing is responsible for validation; engine code assumes correctness.
   * Defaults to `line` when not provided.
   * @param {RPG_Skill} skill The skill being executed.
   * @returns {string} The formation name.
   */
  resolveProjectileFormationForSkill(skill)
  {
    // default to line if nothing is specified on the skill.
    const formation = skill.jabsProjectileFormation ?? J.ABS.ProjectileFormations.Line;

    // return the resolved formation.
    return formation;
  }

  /**
   * Resolves the projectile count for a given skill.
   * Defaults to `1` when not provided.
   * @param {RPG_Skill} skill The skill being executed.
   * @returns {number} The projectile count.
   */
  resolveProjectileCountForSkill(skill)
  {
    // default to 1 if nothing is specified on the skill.
    const count = skill.jabsProjectile ?? 1;

    // return the resolved projectile count.
    return count;
  }

  /**
   * Rotates the direction provided 45 degrees.
   * @param {number} direction The base direction to rotate from.
   * @param {boolean} clockwise True if rotating clockwise, false otherwise.
   * @returns {number} The direction after rotation.
   */
  rotate45degrees(direction, clockwise)
  {
    let newDirection = direction;
    switch (direction)
    {
      case J.ABS.Directions.UP:
        newDirection = clockwise
          ? J.ABS.Directions.UPPERRIGHT
          : J.ABS.Directions.UPPERLEFT;
        break;
      case J.ABS.Directions.RIGHT:
        newDirection = clockwise
          ? J.ABS.Directions.LOWERRIGHT
          : J.ABS.Directions.UPPERRIGHT;
        break;
      case J.ABS.Directions.LEFT:
        newDirection = clockwise
          ? J.ABS.Directions.UPPERLEFT
          : J.ABS.Directions.LOWERLEFT;
        break;
      case J.ABS.Directions.DOWN:
        newDirection = clockwise
          ? J.ABS.Directions.LOWERLEFT
          : J.ABS.Directions.LOWERRIGHT;
        break;
      case J.ABS.Directions.LOWERLEFT:
        newDirection = clockwise
          ? J.ABS.Directions.LEFT
          : J.ABS.Directions.DOWN;
        break;
      case J.ABS.Directions.LOWERRIGHT:
        newDirection = clockwise
          ? J.ABS.Directions.DOWN
          : J.ABS.Directions.RIGHT;
        break;
      case J.ABS.Directions.UPPERLEFT:
        newDirection = clockwise
          ? J.ABS.Directions.UP
          : J.ABS.Directions.LEFT;
        break;
      case J.ABS.Directions.UPPERRIGHT:
        newDirection = clockwise
          ? J.ABS.Directions.RIGHT
          : J.ABS.Directions.UP;
        break;
    }
    return newDirection;
  }

  /**
   * Rotates the direction provided 90 degrees.
   * @param {number} direction The base direction to rotate from.
   * @param {boolean} clockwise True if rotating clockwise, false otherwise.
   * @returns {number} The direction after rotation.
   */
  rotate90degrees(direction, clockwise)
  {
    let newDirection = direction;
    switch (direction)
    {
      case J.ABS.Directions.UP:
        newDirection = clockwise
          ? 6
          : 4;
        break;
      case J.ABS.Directions.RIGHT:
        newDirection = clockwise
          ? 2
          : 8;
        break;
      case J.ABS.Directions.LEFT:
        newDirection = clockwise
          ? 8
          : 2;
        break;
      case J.ABS.Directions.DOWN:
        newDirection = clockwise
          ? 4
          : 6;
        break;
      case J.ABS.Directions.LOWERLEFT:
        newDirection = clockwise
          ? 7
          : 3;
        break;
      case J.ABS.Directions.LOWERRIGHT:
        newDirection = clockwise
          ? 1
          : 9;
        break;
      case J.ABS.Directions.UPPERLEFT:
        newDirection = clockwise
          ? 9
          : 1;
        break;
      case J.ABS.Directions.UPPERRIGHT:
        newDirection = clockwise
          ? 3
          : 7;
        break;
      default:
        Diagnostics.warn(__PLUGIN_NAME__, 'a non-dir8 direction was provided; no rotation was performed.');
        break;
    }

    return newDirection;
  }

  /**
   * Rotates the direction provided 180 degrees.
   * @param {number} direction The base direction to rotate from.
   * @returns {number} The direction after rotation.
   */
  rotate180degrees(direction)
  {
    let newDirection = direction;
    switch (direction)
    {
      case J.ABS.Directions.UP:
        newDirection = 2;
        break;
      case J.ABS.Directions.RIGHT:
        newDirection = 4;
        break;
      case J.ABS.Directions.LEFT:
        newDirection = 6;
        break;
      case J.ABS.Directions.DOWN:
        newDirection = 8;
        break;
      case J.ABS.Directions.LOWERLEFT:
        newDirection = 9;
        break;
      case J.ABS.Directions.LOWERRIGHT:
        newDirection = 7;
        break;
      case J.ABS.Directions.UPPERLEFT:
        newDirection = 3;
        break;
      case J.ABS.Directions.UPPERRIGHT:
        newDirection = 1;
        break;
      default:
        Diagnostics.warn(__PLUGIN_NAME__, 'a non-dir8 direction was provided; no rotation was performed.');
        break;
    }

    return newDirection;
  }

  /**
   * Checks whether or not this skill is a basic attack.
   * @param {string} cooldownKey The cooldown key to check.
   * @returns {boolean} True if the skill is a basic attack, false otherwise.
   */
  isBasicAttack(cooldownKey)
  {
    const isMainHand = cooldownKey === JABS_Button.Mainhand;
    const isOffHand = cooldownKey === JABS_Button.Offhand;
    return (isMainHand || isOffHand);
  }

  /**
   * Pays the costs for the skill (mp/tp default) if applicable.
   * @param {JABS_Battler} caster The battler casting the action.
   * @param {JABS_Action} action The action(skill) to pay the cost for.
   */
  paySkillCosts(caster, action)
  {
    const battler = caster.getBattler();
    const skill = action.getBaseSkill();
    battler.paySkillCost(skill);
  }

  /**
   * Applies the cooldowns to the battler.
   * @param {JABS_Battler} caster The `JABS_Battler` executing the JABS action.
   * @param {JABS_Action} action The JABS action to execute.
   */
  applyCooldownCounters(caster, action)
  {
    this.applyCasterCooldowns(caster, action);
  }

  /**
   * Applies per-slot (or unique) skill cooldowns for the caster after an action, then optionally stamps the
   * battler-wide GCD. When global cooldown is enabled and the skill is subject to it,
   * {@link J.ABS.Globals.GlobalCooldownKey} is set to the computed duration so other GCD-subject skills cannot fire
   * until it elapses.
   * @param {JABS_Battler} caster The battler (player or enemy) that executed the action.
   * @param {JABS_Action} action The JABS action to execute.
   */
  applyCasterCooldowns(caster, action)
  {
    const skill = action.getBaseSkill();

    // stamp the skill's own normal effective cooldown onto whichever slot(s) it occupies.
    this.applyCooldownValueForSkill(caster, action, action.getCooldown());

    if (JABS_GlobalCooldown.skillIsSubjectToGlobalCooldown(skill))
    {
      const gcdFrames = JABS_GlobalCooldown.framesForSkill(skill);
      const reducedFrames = JABS_GlobalCooldown.reducedFramesForCaster(caster, gcdFrames);
      caster.setCooldownCounter(J.ABS.Globals.GlobalCooldownKey, reducedFrames);
    }
  }

  /**
   * Stamps a specific cooldown value onto whichever slot(s) the given action's skill occupies.
   * Shared between normal post-execution cooldown application (using the skill's own effective
   * cooldown) and interrupt cooldown penalties (using a scaled value)- both need the identical
   * unique-vs-shared-cooldown slot resolution, just with a different value to apply.
   * @param {JABS_Battler} caster The battler whose cooldown(s) to stamp.
   * @param {JABS_Action} action The JABS action whose skill/cooldown-type is being stamped.
   * @param {number} cooldownValue The cooldown duration, in frames, to apply.
   */
  applyCooldownValueForSkill(caster, action, cooldownValue)
  {
    const cooldownType = action.getCooldownType();
    const skill = action.getBaseSkill();

    // if the skill has a unique cooldown functionality,
    // then each slot will have an independent cooldown.
    if (skill.jabsUniqueCooldown || this.isBasicAttack(cooldownType))
    {
      // if the skill is unique, only apply the cooldown to the slot assigned.
      caster.setCooldownCounter(cooldownType, cooldownValue);

      // stamp the overlay mode so the HUD knows how to display the lock icon for this cycle.
      this.applyComboModeForSkill(caster, cooldownType, skill);
    }
    else
    {
      // the cooldown applies to every slot whose resolved (post-transform) skill matches
      // the executed skill. comparing raw slot ids would miss slots where a transform
      // mapped a different base skill onto the same executed skill id.
      const battler = caster.getBattler();
      const equippedSkills = battler.getAllEquippedSkills();
      equippedSkills.forEach(skillSlot =>
      {
        // resolve the slot's effective skill id before comparing to the executed skill.
        if (battler.resolveEquippedSkillId(skillSlot.id) === skill.id)
        {
          caster.setCooldownCounter(skillSlot.key, cooldownValue);

          // stamp the overlay mode on each affected slot.
          this.applyComboModeForSkill(caster, skillSlot.key, skill);
        }
      });
    }
  }

  /**
   * Stamps the HUD overlay combo mode on a cooldown from the skill that just fired.
   * Called once per affected slot key immediately after the slot's cooldown counter is set.
   *
   * Modes (written to {@link JABS_Cooldown.comboMode}):
   *   'none'     — skill has no combo link; the lock icon shows immediately.
   *   'expiring' — skill has a combo link with an authored expire window; lock shows after the window closes.
   *   'infinite' — skill has a combo link with no expire window; lock never shows (the whole CD is the window).
   *
   * @param {JABS_Battler} caster The battler whose cooldown to stamp.
   * @param {string} cooldownKey The slot key of the cooldown to stamp.
   * @param {RPG_Skill} skill The skill that was just executed.
   */
  applyComboModeForSkill(caster, cooldownKey, skill)
  {
    // fetch the cooldown object for this slot.
    const cooldown = caster.getCooldown(cooldownKey);

    // bail if the cooldown somehow does not exist for this key.
    if (!cooldown) return;

    // determine the mode from the skill's authored combo data.
    // jabsComboSkillId and jabsComboExpire both dereference jabsComboAction, which is null when the
    // skill has no <combo> tag — guard against null before touching any of the sub-properties.
    if (!skill.jabsComboAction)
    {
      // no combo tag on this skill; show the lock icon right away.
      cooldown.setComboMode('none');
    }
    else if (skill.jabsComboExpire > 0)
    {
      // combo with a hard expiry window; show the lock icon once the window closes.
      cooldown.setComboMode('expiring');

      // pre-arm both the delay and the expiry window at fire time so the HUD has no gap between
      // "button pressed" and "hitbox registers its first collision."
      // updateComboSequence will overwrite these with the same values on hit — harmless redundancy.
      cooldown.setComboFrames(skill.jabsComboDelay);
      cooldown.setComboExpireFrames(skill.jabsComboExpire);
    }
    else
    {
      // combo with no expiry; the entire cooldown acts as the window.
      cooldown.setComboMode('infinite');

      // pre-arm the delay so the HUD knows the combo is incoming even before the first hit.
      cooldown.setComboFrames(skill.jabsComboDelay);
    }
  }

  /**
   * Creates a new JABS action and adds it to the map and tracking.
   * @param {RPG_MapEvent} actionEventData An object representing the data of a `Game_Event`.
   * @param {JABS_Action} action An object representing the data of a `Game_Event`.
   */
  addJabsActionToMap(actionEventData, action)
  {
    // find the first available hole in the data map event list.
    // the index we will insert at.
    let index = -1;
    for (let i = 0; i < $dataMap.events.length; i++)
    {
      // if an empty spot is found, use that.
      if (!$dataMap.events[i])
      {
        // capture the hole index.
        index = i;
        // stop searching.
        break;
      }
    }

    // if no hole was found, append to the end.
    if (index === -1)
    {
      // assign next index.
      index = $dataMap.events.length;
    }

    // add the data to the $dataMap.events at the chosen index.
    // keep array dense.
    $dataMap.events[index] = actionEventData;
    // persist the action index.
    actionEventData.actionIndex = index;

    // assign this so it exists, but isn't valid.
    // not a loot event.
    actionEventData.lootIndex = 0;

    // create the event by hand with this new data.
    // construct sprite.
    const actionEventSprite = new Game_Event(J.ABS.DefaultValues.ActionMap, index);

    const {
      x: actionX,
      y: actionY
      // extract coordinates.
    } = actionEventData;
    // align position.
    actionEventSprite._realX = actionX;
    // align position.
    actionEventSprite._realY = actionY;
    // align grid x.
    actionEventSprite._x = actionX;
    // align grid y.
    actionEventSprite._y = actionY;

    // give it a name.
    // get skill name.
    const skillName = action.getBaseSkill().name;
    const casterName = action.getCaster()
      // get caster name.
      .battlerName();
    // tag for debugging/tools.
    actionEventSprite.__actionName = `_${casterName}-${skillName}-${index}`;

    // on rare occasions, the timing of adding an action to the map coincides with the removal of the caster.
    if (!actionEventData || !actionEventData.pages.length)
    {
      // the comment above says what this is; the message now says it too, because "that rare
      // error" tells a reader staring at a console nothing about which rare error they hit.
      Diagnostics.error(
        'J-ABS',
        'an action was added to the map after its caster was removed; it has no event data to render.',
        {
          skillName,
          casterName,
          index,
        });
      // stop if invalid.
      return;
    }

    // resolve page index.
    const pageIndex = actionEventSprite.findProperPageIndex();
    const {
      characterIndex,
      characterName
      // extract image data.
    } = actionEventData.pages[pageIndex].image;

    // flag to add sprite.
    actionEventSprite.setActionSpriteNeedsAdding();
    // NOTE: the event id is deliberately left as the constructor set it - the index its data was
    // just written to. `actionEventData.id` carries the authored id plus a thousand, which exists to
    // keep this copy from colliding with an authored event inside `$dataMap.events`; it is not an
    // address. Assigning it here pointed the event at a slot holding nothing, so every `event()`
    // lookup for the rest of its life came back empty - which is what `Game_Event#page` had to be
    // overridden to survive. The loot and enemy spawns beside this one never did it.
    // assign sprite name.
    actionEventSprite._characterName = characterName;
    // assign sprite index.
    actionEventSprite._characterIndex = characterIndex;
    // get page.
    const pageData = actionEventData.pages[pageIndex];
    // stamp synthetic note once from template event + this page so Comment `<vis*>` tags merge with skill notes later.
    action.stampActionMapVisualNoteFromActionEvent(actionEventData, pageData);
    // frequency.
    actionEventSprite.setMoveFrequency(pageData.moveFrequency);
    // route.
    actionEventSprite.setMoveRoute(pageData.moveRoute);
    // stamp which way the caster was facing at fire time (cardinal row hint for $ sheets).
    const casterDirection = action.getCaster()
      .getCharacter()
      .direction();

    actionEventSprite.setCastedDirection(casterDirection);

    this.applyActionToActionEventSprite(actionEventSprite, action);

    // prevent player interaction with the action event.
    // no-op start.
    actionEventSprite.start = () => false;

    // associate back.
    action.setActionSprite(actionEventSprite);
    // add to map, with hole reuse.
    $gameMap.addEvent(actionEventSprite);
    // trigger render.
    this.requestActionRendering = true;
  }

  /**
   * Applies the {@link JABS_Action} to the {@link Game_Event}
   * @param {Game_Event} actionEventSprite The event being created for the action.
   * @param {JABS_Action} action The action being applied.
   */
  applyActionToActionEventSprite(actionEventSprite, action)
  {
    // wire action.
    actionEventSprite.setJabsAction(action);

    // logical travel can be diagonal (8-dir projectiles), but RMMZ sprite framing
    // only supports four rows — keep map facing cardinal for the bitmap slice.
    const travel = action.direction();
    const casted = actionEventSprite.getCastedDirection();
    const patternDir = this.actionTravelDirectionToSpritePatternDirection(travel, casted);
    actionEventSprite.setDirection(patternDir);
  }

  /**
   * Adds the loot to the map.
   * @param {number} x The `x` coordinate of the battler dropping the loot.
   * @param {number} y The `y` coordinate of the battler dropping the loot.
   * @param {RPG_EquipItem|RPG_Item} item The loot's raw data object.
   */
  addLootDropToMap(x, y, item)
  {
    // clone the loot data from the action map event id of 1.
    // base template.
    const lootEventData = JsonEx.makeDeepCopy($actionMap.events[1]);

    // position x.
    lootEventData.x = x;
    // position y.
    lootEventData.y = y;

    // find the first available hole in the data map event list.
    // the index we will insert at.
    let index = -1;
    for (let i = 0; i < $dataMap.events.length; i++)
    {
      // if an empty spot is found, use that.
      if (!$dataMap.events[i])
      {
        // capture the hole index.
        index = i;
        // stop searching.
        break;
      }
    }

    // if no hole was found, append to the end.
    if (index === -1)
    {
      // assign next index.
      index = $dataMap.events.length;
    }

    // add the loot event to the datamap list of events.
    // keep array dense.
    $dataMap.events[index] = lootEventData;
    // persist the loot index.
    lootEventData.lootIndex = index;

    // create the loot event by hand with this new data.
    // create loot model.
    const jabsLootData = new JABS_LootDrop(item);
    // associate unique id.
    lootEventData.uuid = jabsLootData.uuid();

    // set the duration of this loot drop
    // if a custom time is available, then use that, otherwise use the default.
    // lifetime.
    jabsLootData.setDuration(item.jabsExpiration ?? J.ABS.Metadata.DefaultLootExpiration);

    // generate a new event to visually represent the loot drop and flag it for adding.
    // use the reused/appended index.
    const eventId = index;
    // construct sprite.
    const lootEvent = new Game_Event($gameMap.mapId(), eventId);
    // attach loot.
    lootEvent.setJabsLoot(jabsLootData);

    // loot is put here at runtime like any spawn, so it needs the same way back from a map reload.
    lootEvent.flagAsDynamicSpawn(lootEventData);

    // flag for adding a character sprite later via HUD/spriteset integration (unchanged elsewhere).
    // if your code uses such a flag.
    lootEvent.setLootNeedsAdding();

    // add to the map, reusing holes in the live event list as well.
    // will reuse holes per updated addEvent().
    $gameMap.addEvent(lootEvent);

    // trigger the spriteset to scan and add loot sprites.
    // ensure loot renders this frame.
    this.requestLootRendering = true;

    // return the loot drop that was added.
    return lootEvent;
  }

  /**
   * Generates an enemy and transplants it in the place of the corresponding index
   * of the eventId on the battle map.
   *
   * Hands back the new event, or undefined when the clone id names no event on the enemy clone map-
   * which is reported as an error before returning.
   * @param {number} x The x coordinate of where to place the enemy on the map.
   * @param {number} y The y coordinate of where to place the enemy on the map.
   * @param {number} enemyCloneEventId The eventId from the enemy clone map identifying the enemy to clone.
   * @returns {Game_Event|undefined}
   */
  addEnemyToMap(x, y, enemyCloneEventId)
  {
    // check if we've initialized the enemy map, yet.
    if (!JABS_Engine.#isEnemyMapInitialized())
    {
      // if not, then initialize the enemy map data and load it up for use.
      JABS_Engine.initializeEnemyMap();
    }

    // grab the enemy event data to clone from.
    const originalEnemyData = JABS_Engine.getEnemyCloneList()
      .at(enemyCloneEventId);

    // if there is no data, then we can't clone that id.
    if (!originalEnemyData)
    {
      Diagnostics.error(
        'J-ABS',
        `the enemy id of [ ${enemyCloneEventId} ] did not align with an event on the enemy clone map.`);
      return;
    }

    // clone the enemy data from the enemy map.
    const enemyData = JsonEx.makeDeepCopy(originalEnemyData);

    // assign our cloned event the original event's x and y coordinates.
    enemyData.x = x;
    enemyData.y = y;

    // for usage in the arrays around the database, the 1st item of the arrays are null.
    const normalizedIndex = $dataMap.events.length;

    // update the metadata of the map with our data instead.
    $dataMap.events[normalizedIndex] = enemyData;

    // generate a new event based on this JABS enemy.
    const newEnemy = new Game_Event($gameMap.mapId(), normalizedIndex);

    // clones take appended indices that evaporate on the next map setup, so respawn tracking
    // must be able to tell them apart from authored events and ignore them. they also hold onto
    // their data, because the map file reloading mid-session would otherwise take it with it.
    newEnemy.flagAsDynamicSpawn(enemyData);

    // add the enemy to the map and flag it for adding (visually).
    $gameMap.addEvent(newEnemy);
    newEnemy.flagBattlerForAdding();
    this.requestBattlerRendering = true;

    // return the event in case callers need it.
    return newEnemy;
  }

  /**
   * Applies an action against a designated target battler.
   *
   * This is the orchestration method that manages the execution of an action against
   * a given target.
   * @param {JABS_Action} action The JABS action containing the action data.
   * @param {JABS_Battler} target The target having the action applied against.
   */
  applyPrimaryBattleEffects(action, target)
  {
    // execute the action against the target.
    this.executeSkillEffects(action, target);

    // apply effects that require landing a successful hit.
    this.applyOnHitEffects(action, target);

    // applies additional effects that come after the skill execution.
    this.continuedPrimaryBattleEffects(action, target);

    // run any additional functionality that we needed to run after a skill is executed.
    this.postPrimaryBattleEffects(action, target);
  }

  /**
   * Attempts to execute the skill effects of this action against the target.
   * @param {JABS_Action} action The action being executed.
   * @param {JABS_Battler} target The target to apply skill effects against.
   * @returns {Game_ActionResult}
   */
  executeSkillEffects(action, target)
  {
    // grab the battler of the target.
    const targetBattler = target.getBattler();

    // grab the result.
    const result = targetBattler.result();

    // first thing's first, clear the action from any historical action data.
    result.clear();

    // handle any pre-execution effects.
    this.preExecuteSkillEffects(action, target);

    // get whether or not this action was unparryable.
    let isUnparryable = action.isUnparryable();

    // check if this is for healing.
    if (action.isHealing())
    {
      // targets cannot parry healing-exclusive abilities.
      isUnparryable = true;
    }

    // check whether or not this action triggers a defensive outcome.
    const caster = action.getCaster();

    if (isUnparryable === false && this.canAttemptImplicitParry(target))
    {
      // full implicit parry is checked first; it is the rarer, more powerful outcome.
      const willFullParry = this.checkImplicitFullParry(caster, target, action);
      if (willFullParry)
      {
        // a full implicit parry completely negates the action.
        result.clear();
        result.parried = true;
      }
      else
      {
        // only check for a glancing blow when the full parry did not fire.
        const willGlance = this.checkGlancingBlow(caster, target, action);
        if (willGlance)
        {
          // a glancing blow still lands but deals reduced damage; handled in executeJabsAction.
          result.glancing = true;
        }
      }
    }

    // check if the action was guarded.
    if (target.guarding())
    {
      // grab the result.
      const nextResult = targetBattler.result();

      // flag that the action was guarded.
      nextResult.guarded = true;
    }

    // apply the action to the target.
    const gameAction = action.getAction();
    gameAction.apply(targetBattler);

    // record this as the last thing that hit the target, provided it actually dealt damage- a miss
    // or full parry should not overwrite an earlier, real hit.
    const dealtDamage = result.hpDamage > 0 || result.mpDamage > 0 || result.tpDamage > 0;
    if (dealtDamage)
    {
      const casterUuid = action.getCaster()
        .getBattler()
        .getUuid();
      targetBattler.setLastHitSource('skill', casterUuid, gameAction.item().id);
    }

    // if the action killed the target, snapshot the death context while the action is still live.
    if (targetBattler.isDead())
    {
      const elementIds = gameAction.getApplicableElements(targetBattler);
      let hitType;
      if (gameAction.isPhysical())      hitType = 'physical';
      else if (gameAction.isMagical())  hitType = 'magical';
      else                              hitType = 'certain';
      const { stypeId } = gameAction.item();
      const killerUuid = action.getCaster()
        .getBattler()
        .getUuid();
      targetBattler.setDeathContext(new JABS_DeathContext(elementIds, hitType, stypeId, killerUuid));
    }

    // handle any post-execution effects.
    this.postExecuteSkillEffects(action, target);
  }

  /**
   * Execute any pre-execution effects.<br>
   * This occurs before the actual skill is applied against the target battler to get the `Game_ActionResult` that is
   * then used throughout execution.
   * @param {JABS_Action} action The JABS action containing the action data.
   * @param {JABS_Battler} target The target having the action applied against.
   */
  // eslint-disable-next-line no-unused-vars
  preExecuteSkillEffects(action, target)
  {
  }

  /**
   * Execute any post-execution effects.
   * This occurs after the actual skill is executed against the target battler.
   * @param {JABS_Action} action The action being executed.
   * @param {JABS_Battler} target The target to apply skill effects against.
   */
  postExecuteSkillEffects(action, target)
  {
    // apply aggro regardless of successful hit.
    this.applyAggroEffects(action, target);
  }

  /**
   * Applies all aggro effects against the target.
   * @param {JABS_Action} action The JABS action containing the action data.
   * @param {JABS_Battler} target The target having the action applied against.
   */
  applyAggroEffects(action, target)
  {
    // grab the attacker.
    const attacker = action.getCaster();

    // don't aggro your allies against you! That's dumb.
    if (JABS_TeamRules.isFriendly(attacker.getTeam(), target.getTeam())) return;

    // grab the result on the target, from the action executed.
    const result = target.getBattler()
      .result();

    // the default/base aggro.
    let aggro = J.ABS.Metadata.BaseAggro;

    // hp damage counts for 1.
    if (result.hpDamage > 0)
    {
      aggro += result.hpDamage * J.ABS.Metadata.AggroPerHp;
    }

    // mp damage counts for 2.
    if (result.mpDamage > 0)
    {
      aggro += result.mpDamage * J.ABS.Metadata.AggroPerMp;
    }

    // tp damage counts for 10.
    if (result.tpDamage > 0)
    {
      aggro += result.tpDamage * J.ABS.Metadata.AggroPerTp;
    }

    // if the attacker also healed from it, extra aggro for each point healed!
    if (result.drain)
    {
      aggro += result.hpDamage * J.ABS.Metadata.AggroDrain;
    }

    // if the attacker was parried, reduce aggro on this battler...
    if (result.parried)
    {
      aggro += J.ABS.Metadata.AggroParryFlatAmount;
      // ...and also increase the aggro of the attacking battler!
      attacker.addUpdateAggro(target.getUuid(), J.ABS.Metadata.AggroParryUserGain);
    }

    // apply any bonus aggro from the underlying skill.
    aggro += action.bonusAggro();

    // apply the aggro multiplier from the underlying skill.
    aggro *= action.aggroMultiplier();

    // apply any aggro amplification from states.
    attacker.getBattler()
      .states()
      .forEach(state =>
      {
        if (state.jabsAggroOutAmp >= 0)
        {
          aggro *= state.jabsAggroOutAmp;
        }
      });

    // apply any aggro reduction from states.
    target.getBattler()
      .states()
      .forEach(state =>
      {
        if (state.jabsAggroInAmp >= 0)
        {
          aggro *= state.jabsAggroInAmp;
        }
      });

    // apply the TGR multiplier from the attacker.
    aggro *= attacker.getBattler().tgr;

    // the player can attack tremendously faster than the AI can...
    // ...so reduce the aggro dealt to compensate.
    if (attacker.isPlayer())
    {
      aggro *= J.ABS.Metadata.AggroPlayerReduction;
    }

    // apply the aggro to the target.
    target.addUpdateAggro(attacker.getUuid(), aggro);

    // apply any percent scaling of the attacker's own now-current standing aggro.
    this.applyAggroPercentEffect(action, attacker, target);

    // apply any "not my aggro" redirection from the underlying skill.
    this.applyNotMyAggroEffects(action, attacker, target);
  }

  /**
   * Applies any {@code <aggroPercent:VAL>} scaling from the underlying skill to the attacker's own
   * already-standing aggro entry on the target. Unlike {@code <aggroMultiplier>}, which scales the
   * newly-computed chain result for just this hit, this scales the entry's full current total-
   * including everything accumulated from prior hits.
   * @param {JABS_Action} action The JABS action containing the action data.
   * @param {JABS_Battler} attacker The battler that executed the action.
   * @param {JABS_Battler} target The target having the action applied against.
   */
  applyAggroPercentEffect(action, attacker, target)
  {
    // grab the percent scaling amount from the underlying skill.
    const percent = action.aggroPercent();

    // if it's not present, there is nothing to scale.
    if (percent === 0) return;

    // usually already exists- addUpdateAggro() just created or updated it- but a locked aggro that
    // never previously existed is skipped by addUpdateAggro entirely, so this can still be absent.
    const ownAggro = target.aggroExists(attacker.getUuid());
    if (!ownAggro) return;

    // scale the entry's current total: aggro *= (1 + percent/100).
    ownAggro.modAggro(ownAggro.aggro * (percent / 100));
  }

  /**
   * Applies any {@code <notMyAggro:VAL>}/{@code <notMyAggroPercent:VAL>} redirection from the
   * underlying skill to every OTHER battler's standing aggro on the target- same team as the
   * attacker, attacker's own entry excluded. Unlike {@code <aggroMultiplier>} (a single scalar
   * applied once to the attacker's own newly-computed aggro), this walks N distinct existing
   * aggro entries and adjusts each independently off its own current value.
   * @param {JABS_Action} action The JABS action containing the action data.
   * @param {JABS_Battler} attacker The battler that executed the action.
   * @param {JABS_Battler} target The target having the action applied against.
   */
  applyNotMyAggroEffects(action, attacker, target)
  {
    // grab the flat and percent redirection amounts from the underlying skill.
    const flat = action.notMyAggro();
    const percent = action.notMyAggroPercent();

    // if neither is present, there is nothing to redirect.
    if (flat === 0 && percent === 0) return;

    // walk every aggro entry currently tracked on the target.
    target.getAllAggros()
      .forEach(otherAggro =>
      {
        // skip the attacker's own entry- this effect only touches OTHER battlers' aggro.
        if (otherAggro.uuid() === attacker.getUuid()) return;

        // resolve the battler behind this aggro entry to check team membership.
        const otherBattler = JABS_AiManager.getBattlerByUuid(otherAggro.uuid());

        // skip stale entries whose battler no longer exists.
        if (!otherBattler) return;

        // only redirect aggro belonging to the attacker's own team.
        if (JABS_TeamRules.isFriendly(attacker.getTeam(), otherBattler.getTeam()) === false) return;

        // apply the flat adjustment first.
        if (flat !== 0)
        {
          otherAggro.modAggro(flat);
        }

        // apply the percent adjustment against the now-current value: aggro *= (1 + percent/100).
        if (percent !== 0)
        {
          otherAggro.modAggro(otherAggro.aggro * (percent / 100));
        }
      });
  }

  /**
   * Applies on-hit effects against the target.
   * @param {JABS_Action} action The JABS action containing the action data.
   * @param {JABS_Battler} target The target having the action applied against.
   */
  applyOnHitEffects(action, target)
  {
    // if the result isn't a hit or a parry, then we don't process on-hit effects.
    const result = target.getBattler()
      .result();
    if (!result.isHit() && !result.parried) return;

    // it was a hit, so process the on-hit effects.
    this.processOnHitEffects(action, target);
  }

  /**
   * Processes the various on-hit effects against the target.
   * @param {JABS_Action} action The JABS action containing the action data.
   * @param {JABS_Battler} target The target having the action applied against.
   */
  processOnHitEffects(action, target)
  {
    // grab some shorthand variables for local use.
    const caster = action.getCaster();
    const targetCharacter = target.getCharacter();
    const skill = action.getBaseSkill();

    // get the animation id associated with this skill.
    const targetAnimationId = this.getAnimationId(skill, caster);

    const result = target.getBattler()
      .result();

    // if the skill should animate on the target, then animate as normal.
    const animationId = result.parried
      ? 122
      : targetAnimationId;
    targetCharacter.requestAnimation(animationId);

    // if there is a self-animation id, apply that to yourself for every hit.
    if (action.hasSelfAnimationId())
    {
      action.performSelfAnimation();
    }

    // if freecombo-ing, then we already checked for combo when executing the action.
    if (!skill.jabsFreeCombo)
    {
      this.checkComboSequence(caster, action);
    }

    this.checkKnockback(action, target);
    this.checkInterrupt(action, target);
    this.triggerAlert(caster, target);

    // if the attacker and the target are the same team, then don't set that as "last hit".
    if (JABS_TeamRules.isOpposed(caster.getTeam(), target.getTeam()))
    {
      caster.setBattlerLastHit(target);

      // and remember it for good, which is how a battler ignoring the caster's team learns it was provoked.
      caster.recordStruckBattler(target);

      // refresh in‑combat timers on real engagements only.
      const isHealing = action.isHealing();
      const hitOrParry = (result.isHit() || result.parried);
      if (hitOrParry && isHealing === false && target.isInanimate() === false)
      {
        // both sides are considered engaged.
        caster.enterCombat();
        target.enterCombat();
      }
    }
  }

  /**
   * The displacement a single step of forced movement produces, keyed by direction.
   *
   * Built on demand rather than held in a static field, because the direction constants are seeded
   * during plugin bootstrap and a field on this class would be evaluated before that has happened.
   * @returns {Object<number, [number, number]>}
   */
  static displacementVectors()
  {
    const {
      UP,
      DOWN,
      LEFT,
      RIGHT
    } = J.ABS.Directions;

    return {
      [ UP ]: [ 0, -1 ],
      [ DOWN ]: [ 0, 1 ],
      [ LEFT ]: [ -1, 0 ],
      [ RIGHT ]: [ 1, 0 ],
    };
  }

  /**
   * Converts a direction and a distance into the displacement the two produce together.
   *
   * Shared rather than private because every kind of forced displacement asks this same question-
   * knockback, pull-forward and terrain-respecting gap-close all need a direction turned into a
   * tile offset, and each having its own copy is how they drift apart.
   * @param {number} direction The direction being displaced along.
   * @param {number} distance The distance being travelled, rounded up to whole tiles.
   * @returns {[number, number]} The [x, y] tile offset.
   */
  static toDisplacement(direction, distance)
  {
    const vector = JABS_Engine.displacementVectors()[direction];

    // a direction with no vector is a diagonal or an unset facing, and displacing along a guessed
    // axis is worse than not displacing at all.
    if (vector === undefined) return [ 0, 0 ];

    const [ unitX, unitY ] = vector;
    const tiles = Math.ceil(distance);

    return [ unitX * tiles, unitY * tiles ];
  }

  /**
   * Resolves how strongly the given target resists being forcibly moved, as a percent.
   *
   * Summed from `<knockbackResist:PCT>` across every note source the target has. Knockback and
   * pull-forward both read it from here, so a plugin granting a resistance of its own- J-ABS-Boss
   * makes every participant of a boss fight immovable- aliases this one method and both kinds of
   * forced movement agree on it.
   * @param {JABS_Battler} target The map battler whose resistance is being resolved.
   * @returns {number} The resistance percent; {@link JABS_Engine.FullKnockbackResist} or more refuses
   * every push and every pull.
   */
  resolveKnockbackResist(target)
  {
    const targetNotes = target.getBattler()
      .getAllNotes();

    // every source of resistance the target carries adds together.
    return RPGManager.getSumFromAllNotesByRegex(targetNotes, J.ABS.RegExp.KnockbackResist);
  }

  /**
   * Resolves how far an action should knock its target back, after the target's resistance and the
   * caster's amplification have both been applied.
   *
   * Separated from the displacement itself so a plugin can alias this to introduce a knockback
   * modifier of its own without touching how the resulting movement is carried out.
   * @param {JABS_Action} action The action potentially knocking the target back.
   * @param {JABS_Battler} target The map battler to potentially knockback.
   * @returns {number|null} The distance, or null when the target should not move at all- which is
   * deliberately distinct from a zero distance, since zero still hops in place.
   */
  resolveKnockbackDistance(action, target)
  {
    // determine the current knockback resist of the target.
    const targetKnockbackResist = this.resolveKnockbackResist(target);

    // don't even knock them up or around at all, they are immune to knockback.
    // having full resistance means they don't even hop in place.
    if (targetKnockbackResist >= JABS_Engine.FullKnockbackResist) return null;

    // get the knockback value from the skill if applicable.
    let knockback = action.getKnockback();

    // check to make sure the skill has knockback before processing.
    if (knockback === null) return null;

    // multiply the knockback by the remaining effectiveness (100 - resistance).
    knockback *= ((100 - targetKnockbackResist) / 100);

    // amplify by the caster's unconditional flat amp, this skill's own amp, and however many
    // nearby enemies the caster's own proximity tags detect- all three sum into one multiplier.
    const caster = action.getCaster();
    const totalAmpPct = this.getKnockbackAmplificationPct(caster, action);
    if (totalAmpPct !== 0)
    {
      knockback *= (1 + (totalAmpPct / 100));
    }

    return knockback;
  }

  /**
   * Forces the target hit to be knocked back, announcing it through {@link #announceKnockback} once
   * the target is on its way.<br/>
   * A hop in place moves nobody and announces nothing.
   * @param {JABS_Action} action The action potentially knocking the target back.
   * @param {JABS_Battler} target The map battler to potentially knockback.
   */
  checkKnockback(action, target)
  {
    // if we can't be knocked back, don't process.
    if (!this.canBeKnockedBack(action, target)) return;

    // you cannot be knocked back by healing-exclusive actions.
    if (action.isHealing()) return;

    const knockback = this.resolveKnockbackDistance(action, target);

    // a null distance means either the skill grants no knockback or the target refuses all of it.
    // both mean nothing moves at all, which is distinct from a zero that still hops in place.
    if (knockback === null) return;

    const targetSprite = target.getCharacter();

    // check if the knockback is 0, or the action is direct.
    if (knockback === 0 || action.isDirectAction())
    {
      // hop in place.
      targetSprite.jump(0, 0);

      // stop processing.
      return;
    }

    // calculate where the knockback would send the target.
    const actionSprite = action.getActionSprite();
    const knockbackDirection = actionSprite.direction();
    const [ xPlus, yPlus ] = JABS_Engine.toDisplacement(knockbackDirection, knockback);

    // a skill tagged with <ignoreTerrain> sails straight to the computed destination,
    // crossing pits/gaps/whatever else would normally halt the tile-by-tile walk below.
    if (action.getBaseSkill().jabsIgnoreTerrain)
    {
      targetSprite.jump(xPlus, yPlus);

      // the target is sailing to its destination, so announce the knockback.
      this.announceKnockback(action, target, xPlus, yPlus);
      return;
    }

    // otherwise, walk tile-by-tile toward the destination, stopping at the last passable tile-
    // shared with pull-forward and terrain-respecting gap-close so this behavior is consistent
    // everywhere forced displacement happens.
    const knockbackDistance = Math.max(Math.abs(xPlus), Math.abs(yPlus));
    const [ dx, dy ] = targetSprite.walkInDirectionClamped(knockbackDirection, knockbackDistance);

    // execute the jump to the new destination.
    targetSprite.jump(dx, dy);

    // announce the knockback, which terrain may have cut down to nothing.
    this.announceKnockback(action, target, dx, dy);
  }

  /**
   * Announces a knockback through {@link #onKnockback}, but only when it actually moved its target.<br/>
   * Terrain can cut a knockback down to nothing, and a facing with no cardinal meaning sends it along
   * no axis at all; either way the target is still standing where it was, and a knockback that moved
   * nobody is no knockback. A pull is knockback aimed back toward the caster, so the plugins that pull
   * announce through here as well.
   * @param {JABS_Action} action The action whose hit moved the target.
   * @param {JABS_Battler} target The map battler that was moved.
   * @param {number} dx The horizontal tiles the target was sent.
   * @param {number} dy The vertical tiles the target was sent.
   */
  announceKnockback(action, target, dx, dy)
  {
    // a knockback that went nowhere moved nobody.
    if (dx === 0 && dy === 0) return;

    // the target is on its way to a new tile.
    this.onKnockback(action, target);
  }

  /**
   * Lifecycle event: a hit has just knocked its target off the tile it stood on, pushed away or pulled
   * in.<br/>
   * Reached only through {@link #announceKnockback}, so a hit that leaves its target where it stood- one
   * that healed, was parried, struck a target already airborne, carried no knockback, met a target that
   * refuses all of it, or only hopped it in place- never calls this. Extended by optional plugins (e.g.
   * J-Passive-Conditional, whose onKnockback rules fire from here).
   * @param {JABS_Action} _action The action whose hit moved the target.
   * @param {JABS_Battler} _target The map battler that was moved.
   */
  onKnockback(_action, _target)
  {
  }

  /**
   * Checks whether this landed hit should interrupt the target's in-flight cast/channel.
   * Requires the attacking skill to carry `<interrupt:MAGNIFIER>`, and the target to be neither
   * skill-specifically immune (`<thisCannotBeInterrupted>` on its own in-flight skill) nor
   * battler-wide immune (`<cannotBeInterrupted>` from any of its own note sources).
   * @param {JABS_Action} action The action that just landed a hit.
   * @param {JABS_Battler} target The map battler that was hit.
   */
  checkInterrupt(action, target)
  {
    // the attacking skill must actually carry interrupt capability.
    const magnifier = action.getBaseSkill().jabsInterruptMagnifier;
    if (!magnifier) return;

    // the target has to be mid-cast, with nothing making that cast immune.
    if (target.isInterruptible() === false) return;

    target.interrupt(magnifier, false);
  }

  canBeKnockedBack(action, target)
  {
    // don't knockback if already being knocked back.
    if (target.getCharacter()
      .isJumping())
    {
      return false;
    }

    // don't knockback if the attack was parried with finesse.
    if (target.getBattler()
      .result().parried)
    {
      return false;
    }

    // being knocked back is possible.
    return true;
  }

  /**
   * Computes the total outgoing knockback percent bonus from every amplification source: the
   * caster's unconditional `<knockbackAmp:PCT>` tags, this specific skill's `<thisKnockbackAmp:PCT>`
   * tag, and the caster's conditional `<proximityKnockback:[RADIUS, PCT]>` tags. All three sum
   * into one final multiplier applied once to outgoing knockback.
   * @param {JABS_Battler} caster The battler executing the knockback-dealing action.
   * @param {JABS_Action} action The action potentially knocking the target back.
   * @returns {number} The total percent bonus to apply to outgoing knockback; 0 if untagged.
   */
  getKnockbackAmplificationPct(caster, action)
  {
    return this.getFlatKnockbackAmpPct(caster)
      + this.getThisKnockbackAmpPct(action)
      + this.getProximityKnockbackBonusPct(caster);
  }

  /**
   * Sums every `<knockbackAmp:PCT>` tag from the caster's own note sources- an unconditional
   * amplifier with no proximity requirement, unlike `<proximityKnockback>`.
   * @param {JABS_Battler} caster The battler executing the knockback-dealing action.
   * @returns {number} The total flat percent bonus to apply to outgoing knockback; 0 if untagged.
   */
  getFlatKnockbackAmpPct(caster)
  {
    const casterNotes = caster.getBattler()
      .getAllNotes();

    return RPGManager.getSumFromAllNotesByRegex(casterNotes, J.ABS.RegExp.KnockbackAmp) ?? 0;
  }

  /**
   * Reads the `<thisKnockbackAmp:PCT>` tag from the executing skill's own note only- fires only
   * when this specific skill is the one dealing the knockback, independent of the caster-wide
   * `<knockbackAmp>` tag.
   * @param {JABS_Action} action The action potentially knocking the target back.
   * @returns {number} The percent bonus to apply to outgoing knockback; 0 if untagged.
   */
  getThisKnockbackAmpPct(action)
  {
    const pct = RPGManager.getNumberFromNoteByRegex(
      action.getBaseSkill(),
      J.ABS.RegExp.ThisKnockbackAmp,
      true
    );

    return pct ?? 0;
  }

  /**
   * Computes the total knockback percent bonus from every `<proximityKnockback:[RADIUS, PCT]>`
   * tag on the caster's own notes, each scaled by however many opposing battlers are currently
   * within that specific tag's radius. Multiple tags (different sources, different radii) all
   * contribute independently and sum together.
   * @param {JABS_Battler} caster The battler executing the knockback-dealing action.
   * @returns {number} The total percent bonus to apply to outgoing knockback; 0 if untagged.
   */
  getProximityKnockbackBonusPct(caster)
  {
    // collect every [RADIUS, PCT] pair from all of the caster's note sources.
    const allPairs = caster.getBattler()
      .getAllNotes()
      .flatMap(note => RPGManager.getArraysFromNotesByRegex(note, J.ABS.RegExp.ProximityKnockback));

    // no tags anywhere means no bonus to apply.
    if (!allPairs.length) return 0;

    // sum each tag's contribution: its own percent, times however many opposing battlers
    // are within that tag's own radius right now.
    let totalPct = 0;
    allPairs.forEach(([ radius, percent ]) =>
    {
      const nearbyEnemyCount = JABS_AiManager.getOpposingBattlersWithinRange(caster, radius).length;
      totalPct += percent * nearbyEnemyCount;
    });

    return totalPct;
  }

  /**
   * Determines if there is a combo action that should succeed this skill.
   * @param {JABS_Battler} caster The battler that casted this skill.
   * @param {JABS_Action} action The action that contains the skill to check for combos.
   */
  checkComboSequence(caster, action)
  {
    // advance the chain when the skill authorizes a follow-up the battler can use.
    if (this.canUpdateComboSequence(caster, action))
    {
      this.updateComboSequence(caster, action);

      // exit early without a payload.
      return;
    }

    // no `<combo>` link from this skill (finisher), or next skill not learned — still clear the queued step so the slot
    // does not keep resolving to the finisher id forever (infinite end-hit spam).
    this.tryClearComboWhenChainCannotAdvance(caster, action);
  }

  /**
   * Clears pending combo state when this execution consumed the queued combo skill id but {@link #updateComboSequence}
   * did not run — terminal hits and blocked branches both leave stale combo ids otherwise.
   * @param {JABS_Battler} caster The caster.
   * @param {JABS_Action} action The action that resolved.
   */
  tryClearComboWhenChainCannotAdvance(caster, action)
  {
    const cooldownKey = action.getCooldownType();
    const executedId = action.getBaseSkill().id;
    const pendingId = caster.getComboNextActionId(cooldownKey);

    // nothing queued or this action did not spend the queued combo step — leave slot combo alone.
    if (pendingId !== executedId) return;

    // drop back to starter routing on this cooldown key; AI pacing latch dies with the chain.
    caster.setComboNextActionId(cooldownKey, 0);
    caster.clearAiComboHumanizedReadyFrame();

    // clear any active expiry window; the chain is over so the window is no longer meaningful.
    caster.setComboExpireFrames(cooldownKey, 0);
  }

  /**
   * Determines whether or not the caster can update their combo data based on
   * the given action.
   * @param {JABS_Battler} caster The caster of the action.
   * @param {JABS_Action} action The action executed.
   * @returns {boolean} True if the combo action should be updated, false otherwise.
   */
  canUpdateComboSequence(caster, action)
  {
    // grab the skill out of the action.
    const skill = action.getBaseSkill();

    // if we do not have a combo, we cannot combo.
    if (!skill.jabsComboAction) return false;

    // if the battler doesn't know the combo skill, we cannot combo.
    if (!caster.getBattler()
      .hasSkill(skill.jabsComboSkillId))
    {
      return false;
    }

    // execute combo actions!
    return true;
  }

  /**
   * Updates the combo action data for the caster.
   * The next time the appropriate slot is executed, the combo skill will execute instead.
   * @param {JABS_Battler} caster The caster of the action.
   * @param {JABS_Action} action The action executed.
   */
  updateComboSequence(caster, action)
  {
    // extract the combo data out of the skill.
    const skill = action.getBaseSkill();
    const {
      jabsComboSkillId,
      jabsComboDelay,
      jabsComboExpire
    } = skill;

    // determine which slot to apply cooldowns to.
    const cooldownKey = action.getCooldownType();

    // advancing to a new step in the combo chain — signal the AI state machine to move to the action phase.
    if (caster.getComboNextActionId(cooldownKey) !== jabsComboSkillId)
    {
      caster.setPhase(2);
    }

    // update the next combo data.
    caster.setComboFrames(cooldownKey, jabsComboDelay);
    caster.setComboNextActionId(cooldownKey, jabsComboSkillId);

    // apply an expiry window if one was authored; zero means no deadline (cleared immediately if set).
    caster.setComboExpireFrames(cooldownKey, jabsComboExpire);

    // arm fair pacing so AI does not mash the follow-up at the earliest legal frame every time.
    caster.setAiComboHumanizedReadyFrame(JABS_Engine.computeAiComboHumanizedReadyFrameForSkill(skill));
  }

  /**
   * Whether implicit (facing + GRD vs HIT) parry may roll for this target.
   * While guarding, only explicit timed parry applies; casting/channeling and dashing
   * suppress implicit parry only.
   * @param {JABS_Battler} target The defender.
   * @returns {boolean} True if implicit parry is allowed this frame.
   */
  canAttemptImplicitParry(target)
  {
    if (target.guarding()) return false;

    if (target.isCastingOrChanneling()) return false;

    const character = target.getCharacter();
    if (character && character.isDashing()) return false;

    return true;
  }

  /**
   * Computes how much of the defender's guard pressure does not apply, summing the caster's
   * unconditional `<ignoreParry:PCT>` tags with this specific skill's `<thisIgnoreParry:PCT>`.
   *
   * The total is capped at 100 because the pressure formula scales guard by `(100 - pct) / 100`-
   * past 100 that factor inverts and hands the defender negative pressure, making the attacker
   * easier to parry the more parry-ignore they stacked.
   * @param {JABS_Battler} caster The battler performing the action.
   * @param {JABS_Action} action The action being executed.
   * @returns {number} The percent of guard pressure ignored, 0 through 100.
   */
  getIgnoreParryPct(caster, action)
  {
    const total = this.getFlatIgnoreParryPct(caster) + this.getThisIgnoreParryPct(action);

    return Math.min(100, total);
  }

  /**
   * Sums every `<ignoreParry:PCT>` tag across the caster's own note sources- a weapon or accessory
   * that always cuts through some of the defender's guard, no matter which skill is swinging.
   * @param {JABS_Battler} caster The battler performing the action.
   * @returns {number} The total percent of guard pressure ignored; 0 if untagged.
   */
  getFlatIgnoreParryPct(caster)
  {
    const casterNotes = caster.getBattler()
      .getAllNotes();

    return RPGManager.getSumFromAllNotesByRegex(casterNotes, J.ABS.RegExp.IgnoreParry) ?? 0;
  }

  /**
   * Reads the `<thisIgnoreParry:PCT>` tag from the executing skill's own note only, so it applies
   * while this skill is swinging and at no other time.
   * @param {JABS_Action} action The action being executed.
   * @returns {number} The percent of guard pressure ignored; 0 if untagged.
   */
  getThisIgnoreParryPct(action)
  {
    return action.getBaseSkill().jabsIgnoreParry ?? 0;
  }

  /**
   * Calculates whether or not the attack was parried by implicit (passive) parry.
   * Calculates whether the implicit parry roll succeeds as a full negate.
   * Uses the standard A/D pressure formula scaled down by {@link J.ABS.Metadata.ImplicitParryScaleFactor},
   * so full negation is rarer than the broad defensive-event chance. Prerequisites are checked
   * via {@link #isParryPossible} first; active timed parry while guarding is separate
   * ({@link Game_Action.handleGuardEffects}).
   * @param {JABS_Battler} caster The battler performing the action.
   * @param {JABS_Battler} target The target the action is against.
   * @param {JABS_Action} action The action being executed.
   * @returns {boolean} True if the action was fully parried (complete negate), false otherwise.
   */
  checkImplicitFullParry(caster, target, action)
  {
    // prerequisites must be met before rolling for either defensive outcome.
    if (this.isParryPossible(caster, target) === false)
    {
      return false;
    }

    const ignoreParryPercent = this.getIgnoreParryPct(caster, action);

    // the base formula gives the raw chance; scale it down so full negation is rare.
    const rawChance = JABS_Engine.implicitParryChancePercent(caster, target, ignoreParryPercent);
    const scaleFactor = J.ABS.Metadata.ImplicitParryScaleFactor;
    const parryChancePercent = Math.round(rawChance * scaleFactor);

    // roles are reversed from an offensive roll: the defender is the one rolling, to parry.
    const defenderBattler = target.getBattler();
    const [ positiveRolls, negativeRolls ] = this.defensiveFateRolls(caster, target, action);

    // chanceIn100 already treats <=0 as an automatic failure and a 100+ roll always succeeds
    // (every 1-100 roll qualifies), so no separate edge-case branches are needed here.
    return RPGManager.fateOf100(defenderBattler, parryChancePercent, positiveRolls, negativeRolls);
  }

  /**
   * The rolls a defender brings to parrying or glancing an attacker's hit, as the positive and negative counts
   * {@link RPGManager.fateOf100} takes.<br/>
   * The defender is the one rolling, so its own luck adds chances to turn the hit aside and its own curse adds rolls
   * it has to pass as well. The attacker's curse is the attacker's bad fate: one more chance for the defender to turn
   * the hit aside for every curse the attacker carries, its skill's own included.
   * @param {JABS_Battler} caster The battler performing the action.
   * @param {JABS_Battler} target The battler defending against it.
   * @param {JABS_Action} action The action being defended against.
   * @returns {number[]} The positive rolls, the baseline one included, then the negative rolls.
   */
  defensiveFateRolls(caster, target, action)
  {
    // the defender's own luck and curse speak for and against its own roll.
    const defenderBattler = target.getBattler();
    const defenderPositiveRolls = defenderBattler.getPositiveRolls();
    const defenderNegativeRolls = defenderBattler.getNegativeRolls();

    // the attacker's curse is one more chance for its hit to be turned aside, per curse it carries.
    const attackerCurse = caster.getBattler()
      .getNegativeRollsForSkill(action.getBaseSkill());

    return [ 1 + defenderPositiveRolls + attackerCurse, defenderNegativeRolls ];
  }

  /**
   * Calculates whether the implicit parry roll succeeds as a glancing blow.
   * Uses the glancing blow dominance band (separate M from full parry) so the two checks
   * can be tuned independently. Only called when {@link #checkImplicitFullParry} did not fire.
   * @param {JABS_Battler} caster The battler performing the action.
   * @param {JABS_Battler} target The target the action is against.
   * @param {JABS_Action} action The action being executed.
   * @returns {boolean} True if the hit is a glancing blow, false otherwise.
   */
  checkGlancingBlow(caster, target, action)
  {
    // prerequisites must be met (same gates as full parry; glancing is also a defensive outcome).
    if (this.isParryPossible(caster, target) === false)
    {
      return false;
    }

    const ignoreParryPercent = this.getIgnoreParryPct(caster, action);
    const glancingChancePercent = JABS_Engine.glancingBlowChancePercent(caster, target, ignoreParryPercent);

    // same role reversal as checkImplicitFullParry: the defender is the one rolling, to glance.
    const defenderBattler = target.getBattler();
    const [ positiveRolls, negativeRolls ] = this.defensiveFateRolls(caster, target, action);

    // chanceIn100 already treats <=0 as an automatic failure and a 100+ roll always succeeds.
    return RPGManager.fateOf100(defenderBattler, glancingChancePercent, positiveRolls, negativeRolls);
  }

  /**
   * Prerequisites for implicit defensive events: {@link #checkImplicitFullParry} and
   * {@link #checkGlancingBlow} (facing, GRD > 0, attacker ignore-parry states).
   * @param {JABS_Battler} caster The one executing the skill against the target.
   * @param {JABS_Battler} target The one being attacked by the caster.
   */
  isParryPossible(caster, target)
  {
    // cannot parry if not facing target.
    const isFacing = caster.isFacingTarget(target.getCharacter());
    if (!isFacing) return false;

    // if the target battler has 0 GRD, they can't parry.
    if (target.getBattler().grd <= 0) return false;

    // if the attacker has a state that ignores all parry, then skip parrying.
    if (caster.getBattler()
      .ignoreAllParry())
    {
      return false;
    }

    // parrying is possible!
    return true;
  }

  /**
   * If the battler is hit from outside of it's engagement range,
   * trigger the alert state.
   * @param {JABS_Battler} attacker The battler triggering the alert.
   * @param {JABS_Battler} target The battler entering the alert state.
   */
  triggerAlert(attacker, target)
  {
    // check if the target can actually be alerted first.
    if (!this.canBeAlerted(attacker, target)) return;

    // alert the target!
    target.showBalloon(J.ABS.Balloons.Question);
    target.setAlertedCoordinates(attacker.getX(), attacker.getY());
    const alertDuration = target.getAlertDuration();
    target.setAlertedCounter(alertDuration);

    // a brief pause the first time entering the alerted state.
    if (!target.isAlerted())
    {
      target.setWaitCountdown(45);
    }
  }

  /**
   * Checks if the battler can even be alerted in the first place.
   * @param {JABS_Battler} attacker The battler that initiated the alert.
   * @param {JABS_Battler} battler The battler to be alerted.
   * @return {boolean} True if they can be alerted, false otherwise.
   */
  canBeAlerted(attacker, battler)
  {
    // cannot be alerted by inanimate battlers.
    if (attacker.isInanimate()) return false;

    // cannot alert your own allies.
    if (JABS_TeamRules.isFriendly(attacker.getTeam(), battler.getTeam())) return false;

    // cannot alert the player.
    if (battler.isPlayer()) return false;

    // cannot alert battlers that are already engaged.
    if (battler.isEngaged()) return false;

    // cannot alert inanimate objects.
    if (battler.isInanimate()) return false;

    return true;
  }

  /**
   * Applies all effects to the target that occur after the skill execution is complete.
   * @param {JABS_Action} action The JABS action containing the action data.
   * @param {JABS_Battler} target The target having the action applied against.
   */
  continuedPrimaryBattleEffects(action, target)
  {
    // checks for retaliation from the target.
    this.checkRetaliate(action, target);
  }

  /**
   * Executes a retalation if necessary on receiving a hit.
   * @param {JABS_Action} action The action affecting the target.
   * @param {JABS_Battler} targetBattler The target having the action applied against.
   */
  checkRetaliate(action, targetBattler)
  {
    // do not retaliate against other battler's retaliations.
    if (action.isRetaliation()) return;

    // do not retaliate against being targeted by battlers of the same team.
    const casterTeam = action.getCaster()
      .getTeam();

    if (JABS_TeamRules.isFriendly(casterTeam, targetBattler.getTeam()))
    {
      return;
    }

    // check if the target battler is an actor.
    if (targetBattler.isActor())
    {
      // handle player retaliations.
      this.handleActorRetaliation(targetBattler, action);
    }
    // they must be an enemy.
    else
    {
      // handle non-player retaliations.
      this.handleEnemyRetaliation(targetBattler, action);
    }
  }

  /**
   * Executes any retaliation the player may have when receiving a hit.
   * @param {JABS_Battler} battler The battler doing the retaliating.
   * @param {JABS_Action} triggeringAction The action that struck the battler.
   */
  handleActorRetaliation(battler, triggeringAction)
  {
    // grab the action result.
    const actionResult = battler.getBattler()
      .result();

    // for tracking to prevent both counterguarding AND counterparrying simultaneously.
    let didCounterParry = false;

    // check if the action was parried and the battler isn't guarding.
    if (actionResult.parried || battler.parrying())
    {
      // handle the battler's parry reaction.
      didCounterParry = this.handleCounterParry(battler);
    }

    // handle counter-guarding next.
    const didCounterGuard = this.handleCounterGuard(battler, didCounterParry);

    // if we have autocounter, trigger those if we haven't already done the other.
    if (!didCounterParry && !didCounterGuard)
    {
      // TODO: is it unbalanced to auto-counter with every hit?
      this.handleAutoCounter(battler);
    }

    // grab all the retaliation skills for this battler.
    const retaliationSkills = battler.getBattler()
      .retaliationSkills();

    // if there are any passive retaliation skills to perform...
    if (retaliationSkills.length)
    {
      // ...perform them!
      this.executeRetaliationSkills(battler, retaliationSkills, triggeringAction);
    }
  }

  /**
   * Handles the parry actions.
   * @param {JABS_Battler} battler The battler to parry with.
   */
  handleCounterParry(battler)
  {
    // validate the battler can parry.
    if (!this.canBattlerParry(battler)) return false;

    // execute the counterparry.
    this.doCounterParry(battler);

    // indicate we did a counterparry.
    return true;
  }

  /**
   * Executes any retaliation the player may have when receiving a hit.
   * @param {JABS_Battler} battler The battler doing the retaliating.
   * @returns {boolean} True if the battler can parry, false otherwise.
   */
  canBattlerParry(battler)
  {
    // there is nothing to parry with if the battler has no parry ids.
    if (battler.counterParry().length === 0) return false;

    // the battler can parry!
    return true;
  }

  handleCounterGuard(battler, alreadyCounterParried)
  {
    // do nothing if the battler already counter-parried, no double-dipping!
    if (alreadyCounterParried) return false;

    // NOTE: you cannot perform both a counterguard AND a counterparry- counterparry takes priority!
    const needsCounterGuard = battler.guarding() && battler.counterGuard().length;

    // if we should be counter-guarding.
    if (needsCounterGuard)
    {
      // execute the counterguard.
      this.doCounterGuard(battler);

      // indicate we did counterguard.
      return true;
    }

    // we did not counterguard.
    return false;
  }

  /**
   * If the counter rate is sufficient, then automatically perform your counterskills on any
   * incoming passive parry!
   * @param {JABS_Battler} battler The battler performing the counter.
   */
  handleAutoCounter(battler)
  {
    // stop processing if we cannot autocounter.
    if (!this.canAutoCounter(battler)) return;

    // this is a purely self-scoped proc- the counter-user is both the roller and the recipient.
    const counterBattler = battler.getBattler();
    const positiveRolls = 1 + counterBattler.getPositiveRolls();
    const negativeRolls = counterBattler.getNegativeRolls();

    // check if RNG favors you.
    const autoCounterChance = counterBattler.cnt * 100;
    const shouldAutoCounter = RPGManager.fateOf100(counterBattler, autoCounterChance, positiveRolls, negativeRolls);

    // if RNG did actually favor you, then proceed.
    if (shouldAutoCounter)
    {
      // perform the autocounter.
      this.doAutoCounter(battler);
    }
  }

  /**
   * Commands the {@link JABS_Battler} to perform an autocounter.
   * This will attempt to execute all counterguard/counterparry skill ids available
   * to the battler's currently resolved guard skill.
   * @param {JABS_Battler} battler The battler doing the autocounter.
   */
  doAutoCounter(battler)
  {
    // execute counterparrying.
    this.doCounterParry(battler);

    // execute counterguarding.
    this.doCounterGuard(battler);
  }

  /**
   * Executes any counterguard skills available to the given battler.
   * @param {JABS_Battler} battler The battler to perform the skills.
   */
  doCounterGuard(battler)
  {
    // destructure out the guard and parry ids.
    const { counterGuardIds } = battler.getGuardData();

    // check if we even have any skills to counterguard with.
    if (counterGuardIds.length)
    {
      // iterate over each of them and auto-counterguard!
      counterGuardIds.forEach(id => this.forceMapAction(battler, id, true));
    }
  }

  /**
   * Executes any counterparry skills available to the given battler.
   * @param {JABS_Battler} battler The battler to perform the skills.
   */
  doCounterParry(battler)
  {
    // destructure out the parry ids.
    const { counterParryIds } = battler.getGuardData();

    // check if we even have any skills to counterparry with.
    if (counterParryIds.length)
    {
      // iterate over each of them and auto-counterparry!
      counterParryIds.forEach(id => this.forceMapAction(battler, id, true));
    }
  }

  /**
   * Determines whether or not the battler can perform any sort of autocountering.
   * @param {JABS_Battler} battler The battler to potentially autocounter.
   * @returns {boolean} True if we should try to autocounter, false otherwise.
   */
  canAutoCounter(battler)
  {
    // shorthand the guard data currently resolved for this battler.
    const guardData = battler.getGuardData();

    // if we have no guard data, don't try to autocounter.
    if (!guardData) return false;

    // if we are unable to perform a counter, don't try to autocounter.
    if (!guardData.canCounter()) return false;

    // we should try to autocounter.
    return true;
  }

  /**
   * Executes any retaliation the enemy may have when receiving a hit at any time.
   * @param {JABS_Battler} enemy The enemy's `JABS_Battler`.
   */
  /**
   * Executes any retaliation an enemy may have when receiving a hit.
   * @param {JABS_Battler} enemy The enemy doing the retaliating.
   * @param {JABS_Action} triggeringAction The action that struck the enemy.
   */
  handleEnemyRetaliation(enemy, triggeringAction)
  {
    // assumes enemy battler is enemy.
    const retaliationSkills = enemy.getBattler()
      .retaliationSkills();

    // if there are any passive retaliation skills to perform...
    if (retaliationSkills.length)
    {
      // ...perform them!
      this.executeRetaliationSkills(enemy, retaliationSkills, triggeringAction);
    }
  }

  /**
   * Fires all retaliation skills that pass their chance roll and hit type filter,
   * stamping the triggering damage onto each outgoing action so payload formulas
   * can reference `d` (HP), `m` (MP), and `t` (TP).
   * @param {JABS_Battler} retaliator The battler firing the retaliation skills.
   * @param {JABS_OnChanceEffect[]} retaliationSkills The retaliation skill candidates.
   * @param {JABS_Action} triggeringAction The action that struck the retaliator.
   */
  executeRetaliationSkills(retaliator, retaliationSkills, triggeringAction)
  {
    // grab the incoming skill's hit type for filtering.
    const incomingHitType = triggeringAction.getBaseSkill().hitType;

    // grab the result of the hit that struck the retaliator, and the damage it dealt to stamp onto outgoing actions.
    const triggeringResult = retaliator.getBattler()
      .result();
    const { hpDamage, mpDamage, tpDamage } = triggeringResult;

    retaliationSkills.forEach(skillChance =>
    {
      // skip if the hit type filter doesn't match.
      if (!skillChance.matchesHitType(incomingHitType)) return;

      // skip if the outcome filter doesn't match how the hit landed.
      if (!skillChance.matchesOutcome(triggeringResult)) return;

      // this is a purely self-scoped proc- the retaliator is both the roller and the recipient
      // of "do I retaliate"; the retaliation attack itself gets its own hit/crit/state rolls.
      const retaliatorBattler = retaliator.getBattler();
      const skill = skillChance.baseSkill(retaliatorBattler);
      const positiveRolls = 1 + retaliatorBattler.getPositiveRollsForSkill(skill);
      const negativeRolls = retaliatorBattler.getNegativeRollsForSkill(skill);

      // resolve how many times this proc's action should execute (Accumulate Mode/Encore aware).
      const procCount = skillChance.resolveProcCount(positiveRolls, negativeRolls, retaliatorBattler);

      // fire the whole retaliation once per success- each iteration builds fresh actions, since
      // a JABS_Action is single-use once executed.
      for (let i = 0; i < procCount; i++)
      {
        // build the outgoing retaliation actions.
        const retaliationOptions = JABS_ActionOptions.Builder()
          .setIsRetaliation(true)
          .build();

        const retaliationActions = retaliator.createJabsActionFromSkill(
          skillChance.skillId,
          retaliationOptions);

        // stamp the triggering damage onto each action so formulas can use d/m/t.
        retaliationActions.forEach(retaliationAction =>
          retaliationAction.getAction().setTriggerDamage(hpDamage, mpDamage, tpDamage));

        // for direct retaliations, enforce proximity before firing — the normal skill-use gate
        // is bypassed by retaliations, so without this check a direct skill hits at any range.
        const attackerBattler = triggeringAction.getCaster();
        const attackerDistance = retaliator.distanceToDesignatedTarget(attackerBattler);
        const directRetaliationActions = retaliationActions.filter(a => a.isDirectAction());
        const blockedByProximity = directRetaliationActions.some(
          a => attackerDistance > a.getProximity()
        );

        if (blockedByProximity) continue;

        // for direct actions, freeze the target location on the action options so
        // syncDirectActionSpriteToCaster leaves the sprite at the attacker's tile
        // instead of body-anchoring it to the retaliator every frame.
        const isAnyDirect = retaliationActions.some(a => a.isDirectAction());
        if (isAnyDirect)
        {
          const attackerX = triggeringAction.getCaster().getX();
          const attackerY = triggeringAction.getCaster().getY();
          const frozenLocation = JABS_Location.Builder().setX(attackerX).setY(attackerY).build();
          const frozenOptions = JABS_ActionOptions.Builder()
            .setIsRetaliation(true)
            .setLocation(frozenLocation)
            .setRetaliationTarget(triggeringAction.getCaster())
            .build();
          retaliationActions.forEach(a => a.setActionOptions(frozenOptions));
        }

        const targetX = isAnyDirect ? triggeringAction.getCaster().getX() : null;
        const targetY = isAnyDirect ? triggeringAction.getCaster().getY() : null;

        // fire each action if executable.
        if (this.canExecuteMapActions(retaliator, retaliationActions))
        {
          retaliationActions.forEach(retaliationAction =>
            this.executeMapAction(retaliator, retaliationAction, targetX, targetY));
        }
      }
    });
  }

  /**
   * Executes a retalation if necessary on receiving a hit.
   * @param {JABS_Action} action The action affecting the target.
   * @param {JABS_Battler} target The target having the action applied against.
   */
  postPrimaryBattleEffects(action, target)
  {
    // generate log for this action.
    this.createAttackLog(action, target);

    // apply any purge-states effects defined on the skill.
    this.processPurgeStates(action, target);
  }

  /**
   * Processes the {@code <purgeStates>} tag on the executed skill, removing states from the target
   * by priority order according to the tag parameters.
   *
   * This only fires when the action landed a hit. Parried and evaded actions are skipped.
   *
   * @param {JABS_Action} action - The action being executed.
   * @param {JABS_Battler} target - The target having states removed.
   */
  processPurgeStates(action, target)
  {
    // only process on a real hit.
    const result = target.getBattler()
      .result();

    if (result.isHit() === false)
    {
      return;
    }

    // read the purgeStates tag params from the base skill.
    const skill = action.getBaseSkill();
    const params = skill.jabsPurgeStatesParams;

    // if the tag is absent, nothing to do.
    if (params === null)
    {
      return;
    }

    // destructure tag params: [type, allowDeath, count].
    const [ rawType, rawAllowDeath, rawCount ] = params;

    // resolve each parameter with its default when omitted.
    const type = rawType ?? 'negative';
    const allowDeath = rawAllowDeath === true;
    const count = rawCount !== undefined ? parseInt(rawCount) : 1;

    // perform the state removal and collect what was actually purged.
    const purged = target.getBattler()
      .removeStatesByPriority(type, allowDeath, count);

    // log each purged state as its own entry.
    this.createPurgeStateLogs(target, purged);
  }

  /**
   * Generates one log entry per purged state, naming the target and the state that was removed.
   * Only fires when J.LOG is active and at least one state was actually removed.
   * @param {JABS_Battler} target - The battler that had states removed.
   * @param {RPG_State[]} purged - The states that were removed.
   */
  createPurgeStateLogs(target, purged)
  {
    // skip if logging is not enabled or nothing was purged.
    if (!J.LOG) return;
    if (purged.length === 0) return;

    // grab the target's display name once for all entries.
    const targetName = target.getBattlerDatabaseData().name;

    // emit one log entry per removed state.
    purged.forEach(state =>
    {
      // if the state explicitly forbids logging, then do not log its removal.
      if (state.jabsNoLogs === true) return;

      const log = new ActionLogBuilder()
        .setupStatePurged(targetName, state.id)
        .build();
      $mapLogs.action.addLog(log);
    });
  }

  /**
   * Generates a log in the `Map_TextLog` if applicable.
   * It is important to note that only HP damage is published to the log.
   * @param {JABS_Action} action The action affecting the target.
   * @param {JABS_Battler} target The `JABS_Battler` who was the target of the action.
   */
  createAttackLog(action, target)
  {
    // if not enabled, skip this.
    if (!J.LOG) return;

    // gather shorthand variables for use.
    const targetBattler = target.getBattler();
    const result = targetBattler.result();
    const caster = action.getCaster();
    const skill = action.getBaseSkill();

    const casterName = caster.getBattlerDatabaseData().name;
    const targetName = target.getBattlerDatabaseData().name;

    // create parry logs if it was parried.
    if (result.parried)
    {
      const parryLog = new ActionLogBuilder()
        .setupParry(targetName, casterName, skill.id, target.parrying())
        .build();
      $mapLogs.action.addLog(parryLog);
      return;
    }
    // create evasion logs if it was evaded.
    else if (result.evaded)
    {
      const dodgeLog = new ActionLogBuilder()
        .setupDodge(targetName, casterName, skill.id)
        .build();
      $mapLogs.action.addLog(dodgeLog);
      return;
    }
    // create retaliation logs if it was a retaliation.
    else if (action.isRetaliation())
    {
      const retaliationLog = new ActionLogBuilder()
        .setupRetaliation(casterName)
        .build();
      $mapLogs.action.addLog(retaliationLog);
    }
    // if no damage of any kind was dealt, and no states were applied, then you get a special message!
    // skills with no damage type (support skills) skip this — they have their own log paths.
    else if (!result.hpDamage && !result.mpDamage && !result.tpDamage && !result.addedStates.length)
    {
      // damage.type 0 = None — a support skill with no damage formula; suppress the undamaged entry.
      if (skill.damage.type === 0) return;

      const undamagedLog = new ActionLogBuilder()
        .setupUndamaged(targetName, casterName, skill.id)
        .build();
      $mapLogs.action.addLog(undamagedLog);
      return;
    }
    if (result.hpDamage)
    {
      // otherwise, it must be a regular damage type log.
      // get the base damage dealt and clean that up.
      let roundedDamage = Math.round(result.hpDamage);
      const isNotHeal = roundedDamage > 0;
      roundedDamage = roundedDamage >= 0
        ? roundedDamage
        : roundedDamage.toString()
          .replace('-', String.empty);
      const damageReduction = Math.round(result.reduced);
      let reducedAmount = String.empty;
      if (damageReduction)
      {
        reducedAmount = `(${parseInt(damageReduction)})`;
      }

      // when its terrain damage slapping you, show the logs a bit differently.
      if (action.isTerrainDamage())
      {
        const terrainAttackLog = new ActionLogBuilder()
          .setupTerrainDamage(targetName, skill.id, roundedDamage, reducedAmount, !isNotHeal, result.critical)
          .build();
        $mapLogs.action.addLog(terrainAttackLog);
      }
      else
      {
        const actionExecutedLog = new ActionLogBuilder()
          .setupExecution(targetName, casterName, skill.id, roundedDamage, reducedAmount, !isNotHeal, result.critical)
          .build();
        $mapLogs.action.addLog(actionExecutedLog);
      }

      // fall through in case there were states that were also applied, such as defeating the target.
    }

    // also publish any logs regarding application of states against the target.
    if (result.addedStates.length)
    {
      result.addedStates.forEach(stateId =>
      {
        // show a custom line when an enemy is defeated.
        if (stateId === targetBattler.deathStateId())
        {
          const targetDefeatedLog = new ActionLogBuilder()
            .setupTargetDefeated(targetName)
            .build();
          $mapLogs.action.addLog(targetDefeatedLog);
          return;
        }

        // grab the state itself.
        const targetAfflictedState = targetBattler.state(stateId);

        // if the state explicitly forbids logging, then do not log its addition.
        if (targetAfflictedState.jabsNoLogs === true) return;

        // show all the rest of the non-death states.
        const stateAfflictedLog = new ActionLogBuilder()
          .setupStateAfflicted(targetName, stateId)
          .build();
        $mapLogs.action.addLog(stateAfflictedLog);
      });
    }
  }

  /**
   * Translates a skill's elemental affiliation into the icon id representing it.
   * @param {RPG_Skill} skill The skill reference data itself.
   * @param {JABS_Battler} caster The battler performing the action.
   * @returns {number} The icon index to use for this popup.
   */
  determineElementalIcon(skill, caster)
  {
    // if not using the elemental icons, don't return one.
    if (!J.ABS.Metadata.UseElementalIcons) return 0;

    let { elementId } = skill.damage;

    // if the battler is an actor and the action is based on the weapon's elements
    // probe the weapon's traits for its actual element.
    if (elementId === -1 && caster.isActor())
    {
      const attackElements = caster.getBattler()
        .attackElements();
      if (attackElements.length)
      {
        // we pick only the first element!
        [ elementId, ] = attackElements;
      }
      else
      {
        elementId = 0;
      }
    }

    // if its an item, then use the item's icon index.
    if (DataManager.isItem(skill))
    {
      return $dataItems[skill.id].iconIndex;
    }

    const iconData = J.ABS.Metadata.ElementalIcons;
    const elementalIcon = iconData.find(data => data.element === elementId);
    return elementalIcon
      ? elementalIcon.icon
      : 0;
  }

  //endregion actions

  //region collision
  /**
   * Checks this JABS action against all map battlers to determine collision.
   * If there is a collision, then a `Game_Action` is applied.
   * @param {JABS_Action} jabsAction The JABS action to check against all battlers.
   * @returns {JABS_Battler[]} A collection of `JABS_Battler`s that this action hit.
   */
  getCollisionTargets(jabsAction)
  {
    // start by grabbing the action and running through priority of collision.
    const gameAction = jabsAction.getAction();
    const casterJabsBattler = jabsAction.getCaster();

    // self-targeting takes FIRST PRIORITY, and skips every check below on purpose. A user-scope skill has exactly one
    // possible target, so there is nothing to search for: the search below picks among the battlers it finds and
    // answers with whoever it meets first, which for a self-scope skill is only ever right by accident. Nor does the
    // caster's own targetability matter- a battler nobody else can touch can still heal or buff itself.
    if (gameAction.isForUser())
    {
      // return only the caster as the target.
      return [ casterJabsBattler ];
    }

    // grab the allied target selected by the caster of this action.
    const allyTarget = casterJabsBattler.getAllyTarget();

    // ally targeting takes SECOND PRIORITY.
    if (allyTarget && gameAction.isForOne())
    {
      // validate the action can connect with the targeted ally.
      if (allyTarget.canActionConnect() && allyTarget.isWithinScope(jabsAction, allyTarget, false))
      {
        // hit the ally only.
        return [ allyTarget ];
      }
    }

    // retaliation target takes THIRD PRIORITY.
    // direct one-enemy retaliations stamp the triggering attacker so spatial sorting cannot
    // redirect the counter to a bystander.
    const actionOptions = jabsAction.getActionOptions();
    const retaliationTarget = actionOptions === null
      ? null
      : actionOptions.getRetaliationTarget();
    if (retaliationTarget !== null && gameAction.isForOne())
    {
      if (retaliationTarget.canActionConnect() && retaliationTarget.isWithinScope(jabsAction, retaliationTarget, false))
      {
        return [ retaliationTarget ];
      }
    }

    // filter to only the battlers that can connect with this action.
    const canActionConnectWithBattler = battler =>
    {
      // this battler is untargetable.
      if (!battler.canActionConnect()) return false;

      // the action's scopes don't meet the criteria for this target.
      // excludes the "single"-hitonce check.
      if (!battler.isWithinScope(jabsAction, battler)) return false;

      // if the attacker is an enemy, do not consider inanimate targets.
      if (casterJabsBattler.isEnemy() && battler.isInanimate()) return false;

      return true;
    };

    // a few definitions used within collision processing.
    const actionSprite = jabsAction.getActionSprite();

    const range = jabsAction.getCollisionRange();
    const shape = jabsAction.getShape();

    // the universal dead zone- 0 when untagged, meaning no exclusion ever triggers below.
    const innerRadius = jabsAction.getInnerRadius();

    const targetsHit = [];
    let hitOne = false;

    // define a helper to query spatial candidates by AABB in tile-space.
    const queryCandidates = () =>
    {
      // direct actions that have an action sprite (spatialized) use sprite position.
      if (jabsAction.isDirectAction() && actionSprite)
      {
        // continuous map coords — `.x`/`.y` getters round and skew spatial queries under pixel movement.
        const cx = actionSprite._realX;
        const cy = actionSprite._realY;

        // build the inclusive bounds using the action range.
        const minX = Math.floor(cx - range);
        const minY = Math.floor(cy - range);
        const maxX = Math.ceil(cx + range);
        const maxY = Math.ceil(cy + range);

        return JABS_AiManager.queryBattlersInAabb(minX, minY, maxX, maxY);
      }

      // direct actions without a sprite use caster proximity and/or target coordinates.
      if (jabsAction.isDirectAction() && !actionSprite)
      {
        // grab the caster location in continuous tile coords (same units as spatial buckets).
        const cx = casterJabsBattler.getX();
        const cy = casterJabsBattler.getY();

        // use proximity radius for the AABB.
        const radius = jabsAction.getProximity();

        // build the inclusive bounds using the proximity value.
        const minX = cx - radius;
        const minY = cy - radius;
        const maxX = cx + radius;
        const maxY = cy + radius;

        return JABS_AiManager.queryBattlersInAabb(minX, minY, maxX, maxY);
      }

      // non-direct actions will have an action sprite; anchor on sprite.
      if (!jabsAction.isDirectAction() && actionSprite)
      {
        // read continuous map coords so AoE spatial queries track pixel movement.
        const cx = actionSprite._realX;
        const cy = actionSprite._realY;

        // build the bounds using the action range.
        const minX = Math.floor(cx - range);
        const minY = Math.floor(cy - range);
        const maxX = Math.ceil(cx + range);
        const maxY = Math.ceil(cy + range);

        // return the candidates from the spatial index.
        return JABS_AiManager.queryBattlersInAabb(minX, minY, maxX, maxY);
      }

      // fallback if no anchor is available; return all battlers.
      return JABS_AiManager.getAllBattlers();
    };

    // grab the candidate battlers from the spatial index.
    const candidates = queryCandidates();

    // actually process the collision for each candidate.
    const battlerCollisionProccessor = battler =>
    {
      // this time, it is effectively checking for the single-scope.
      if (!battler.isWithinScope(jabsAction, battler, hitOne)) return;

      // if the action is a direct-targeting action,
      // then choose collision method based on whether it is spatialized.
      if (jabsAction.isDirectAction())
      {
        // direct actions that have an action sprite (spatialized) use spatial collision.
        if (actionSprite)
        {
          // perform standard spatial collision against the action's event.
          const sprite = battler.getCharacter();
          const actionDirection = actionSprite.getJabsAction()
            .direction();
          const result = this.isTargetWithinRange(actionDirection, sprite, actionSprite, range, shape, innerRadius);
          if (result)
          {
            // add this battler to the list of targets hit.
            targetsHit.push(battler);

            // if we only hit one, ensure subsequent single-scope checks respect that.
            hitOne = true;
          }

          // stop processing for this battler either way.
          return;
        }

        // check caster-to-target proximity for direct actions without a sprite.
        const maxDistance = jabsAction.getProximity();
        const distance = casterJabsBattler.distanceToDesignatedTarget(battler);
        if (distance <= maxDistance)
        {
          // add this battler to the list of targets hit.
          targetsHit.push(battler);
          hitOne = true;
        }

        // finished with this battler for direct actions.
        return;
      }

      // check to see if this battler is now in range for non-direct actions.
      const sprite = battler.getCharacter();
      const actionDirection = actionSprite.getJabsAction()
        .direction();
      const result = this.isTargetWithinRange(actionDirection, sprite, actionSprite, range, shape, innerRadius);
      if (result)
      {
        // add this battler to the list of targets hit.
        targetsHit.push(battler);

        // if we only hit one, ensure subsequent single-scope checks respect that.
        hitOne = true;
      }
    };

    // LAST PRIORITY is just regular "did I get hit" sort of stuff.
    candidates
      .filter(canActionConnectWithBattler, this)
      .forEach(battlerCollisionProccessor, this);

    // return the list of targets hit.
    return targetsHit;
  }

  /**
   * Determines collision of a given shape vs coordinates.
   * @param {1|2|3|4|6|7|8|9} facing Logical dir8 travel direction for the action.
   * @param {Game_Event|Game_Player|Game_Character} targetCharacter The target being hit.
   * @param {Game_Event} actionEvent The action sprite against the target.
   * @param {number} range How big the collision shape is.
   * @param {string} shape The collision formula based on shape.
   * @param {number} [innerRadius=0] The universal dead zone in tiles; 0 disables it.
   */
  isTargetWithinRange(facing, targetCharacter, actionEvent, range, shape, innerRadius = 0)
  {
    // the inner radius is a dead zone applied uniformly ahead of every shape below- a target
    // centered within it is excluded outright, regardless of what the shape's own math would say.
    if (innerRadius > 0)
    {
      // same pixel conversion collisionCircle already uses, so both radii share one scale.
      const innerRadiusPx = innerRadius * $gameMap.tileWidth();

      // the same unified origin and AABB model every other shape check below relies on.
      const { x: originCx, y: originCy } = JABS_Engine.getActionOriginPixels(actionEvent);
      const targetRect = JABS_Engine.getBattlerAabbModel(targetCharacter);

      // keyed off the target's center point, not full-hitbox overlap- every other shape check
      // below (collisionSector's outer range/angle gates, etc.) is lenient and counts a hit the
      // moment any corner of the target's AABB qualifies. Excluding on any-overlap here would be
      // the opposite philosophy: a target's near corner would clip the dead zone long before its
      // center cleared it, shrinking a deliberately thin ring (e.g. innerRadius close to range)
      // down to a sliver nothing could actually stand in.
      const dx = targetRect.cx - originCx;
      const dy = targetRect.cy - originCy;
      if ((dx * dx) + (dy * dy) <= (innerRadiusPx * innerRadiusPx)) return false;
    }

    // determine collision based on the selected shape.
    switch (shape)
    {
      // shapes that do not care about direction by default.
      case J.ABS.Shapes.Circle:
        // full circle collision.
        return this.collisionCircle(targetCharacter, actionEvent, range);

      case J.ABS.Shapes.Rhombus:
        // diamond (Manhattan/L1) semantics; see upgraded AABB-aware implementation below.
        return this.collisionRhombus(targetCharacter, actionEvent, range);

      case J.ABS.Shapes.Square:
        // full square centered at the action origin.
        return this.collisionSquare(targetCharacter, actionEvent, range);

      case J.ABS.Shapes.Cross:
        // cross union (vertical + horizontal bars).
        return this.collisionCross(targetCharacter, actionEvent, range);

      // shapes that require action direction.
      case J.ABS.Shapes.Line:
        // directional bar extending outward from the origin.
        return this.collisionLine(targetCharacter, actionEvent, range, facing);

      case J.ABS.Shapes.Arc:
      {
        // Arc is the sector/wedge. Default to 180° if not specified.
        const degrees = this.getActionDegrees(actionEvent) ?? 180;
        return this.collisionSector(targetCharacter, actionEvent, range, facing, degrees);
      }

      case J.ABS.Shapes.Wall:
        // shallow depth, broad breadth wall immediately in front.
        return this.collisionWall(targetCharacter, actionEvent, range, facing);
      default:
        // null/unknown shape — fall back to circle so direct skills without <hitbox> still land.
        return this.collisionCircle(targetCharacter, actionEvent, range);
    }
  }

  /**
   * Checks a small circular radius around the action sprite for potential targets
   * solely to determine whether an action should arm during its delay phase.
   *
   * This does not apply damage; it only identifies whether any valid battlers are
   * within the supplied radius.
   *
   * @param {JABS_Action} jabsAction The action to evaluate.
   * @param {number} radius The trigger radius in tiles.
   * @returns {JABS_Battler[]} A list of potential targets inside the trigger radius.
   */
  getTriggerTouchTargets(jabsAction, radius)
  {
    // read core references for filtering.
    const casterJabsBattler = jabsAction.getCaster();

    // we only support spatial checks around an action sprite.
    const actionSprite = jabsAction.getActionSprite();
    if (!actionSprite)
    {
      return [];
    }

    /**
     * Basic candidate filter: can be hit, in-scope for the action, and not
     * an inanimate target (when the caster is an enemy).
     * @param {JABS_Battler} battler The candidate battler.
     * @returns {boolean} True if valid for proximity trigger, false otherwise.
     */
    const canActionConnectWithBattler = battler =>
    {
      // this battler is untargetable.
      if (!battler.canActionConnect())
      {
        return false;
      }

      // respect core scope constraints (friend/enemy/grounding, etc.).
      if (!battler.isWithinScope(jabsAction, battler, false))
      {
        return false;
      }

      // enemies should not react to inanimate targets.
      if (casterJabsBattler.isEnemy() && battler.isInanimate())
      {
        return false;
      }

      // this candidate is valid.
      return true;
    };

    // anchor the AABB on the action sprite’s continuous map coords (tile getters round under pixel movement).
    const cx = actionSprite._realX;
    const cy = actionSprite._realY;

    // compute inclusive bounds for the spatial index query.
    const minX = Math.floor(cx - radius);
    const minY = Math.floor(cy - radius);
    const maxX = Math.ceil(cx + radius);
    const maxY = Math.ceil(cy + radius);

    // query spatial candidates from the index.
    const candidates = JABS_AiManager.queryBattlersInAabb(minX, minY, maxX, maxY);

    // check circle distance for each candidate relative to the action sprite.
    const targets = [];
    // circle collision ignores facing, but keep logical dir8 for parity with shaped actions.
    const actionDirection = jabsAction.direction();
    candidates
      .filter(canActionConnectWithBattler, this)
      .forEach(battler =>
      {
        // retrieve the battler's character for spatial testing.
        const sprite = battler.getCharacter();

        // reuse the engine's circle collision helper.
        const inCircle = this.isTargetWithinRange(
          actionDirection,
          sprite,
          actionSprite,
          radius,
          J.ABS.Shapes.Circle,
        );

        // collect if inside the trigger radius.
        if (inCircle)
        {
          targets.push(battler);
        }
      }, this);

    // return any battlers that were inside the trigger radius.
    return targets;
  }

  /**
   * Reads the <degrees:N> tag from the action’s underlying skill notes.
   * Will return null if nothing is found.
   * @param {Game_Event} actionEvent The action event that carries the JABS_Action.
   * @returns {number|null} The degrees sweep (0–360), defaults to null if not found.
   */
  getActionDegrees(actionEvent)
  {
    // attempt to retrieve the underlying JABS_Action model.
    const jabsAction = actionEvent.getJabsAction();

    // retrieve the base skill for this action.
    const baseSkill = jabsAction.getBaseSkill();

    // read the capture from the notes.
    const found = RPGManager.getNumberFromNoteByRegex(baseSkill, J.ABS.RegExp.Degrees, true);

    // if we found nothing, or found nonsense, we return nothing.
    if (found === null || found === 0) return null;

    // validate the found value and clamp to [0, 360].
    return Math.max(0, Math.min(360, found));
  }

  /**
   * Reads the thickness tag from the action’s underlying skill notes.
   * Will return null if nothing is found.
   * @param {Game_Event} actionEvent The action event that carries the JABS_Action.
   * @returns {number|null} The thickness in tiles; null if not specified.
   */
  getActionThicknessTiles(actionEvent)
  {
    // delegate to the canonical JABS_Action accessor, which applies range modifiers.
    // callers already do ?? 1 on the result so the untagged default of 1 is safe.
    return actionEvent.getJabsAction().getThicknessTiles();
  }

  /**
   * Performs Euclidean sector (wedge) collision.
   * Range is in tiles and is converted to pixels via tile width; this matches circle behavior.
   * The target is checked via a circle-fast reject followed by an angle gate.
   * @param {Game_Event|Game_Player|Game_Character} target The target being hit.
   * @param {Game_Event} action The action event representing the origin.
   * @param {number} range The size in tiles (converted to px radius for the circle test).
   * @param {2|4|6|8} facing The action’s facing (cardinals only for gate).
   * @param {number} degrees The wedge sweep in degrees (0–360); <360 enables angle gate.
   * @returns {boolean} True if the sector overlaps the target.
   */
  collisionSector(target, action, range, facing, degrees)
  {
    // derive pixel radius from tiles.
    // tile width in px.
    const tw = $gameMap.tileWidth();
    // tile height in px.
    const th = $gameMap.tileHeight();
    // convert to pixels (use tw for circles/sectors).
    const rPx = range * tw;

    // get the unified, corrected origin for the action.
    const {
      x: cx,
      y: cy
    } = JABS_Engine.getActionOriginPixels(action);

    // compute the target’s AABB.
    const targetRect = JABS_Engine.getBattlerAabbModel(target);

    // quick reject: outside circle area means outside wedge.
    if (!targetRect.intersectsCircle(cx, cy, rPx))
    {
      // no overlap with circle → no overlap with wedge.
      return false;
    }

    // a full 360° wedge is equivalent to the circle; we’ve already passed the circle test.
    if (degrees >= 360)
    {
      // immediate success for full sweep.
      return true;
    }

    // build a unit facing vector from the numeric direction (supports diagonals).
    const { x: fx, y: fy } = this.dir8ToUnitVector(facing);

    // compute cosine threshold for the half-angle.
    // half-angle in radians.
    const halfAngleRad = (degrees * 0.5) * (Math.PI / 180);
    // cosine threshold.
    const cosHalf = Math.cos(halfAngleRad);

    // test all four corners and the center against the wedge angle.
    // the circle fast-reject already bounds the range; here we check if any sample
    // point on the AABB lies within the angular sweep. using corners + center correctly
    // handles large enemies whose AABB center falls outside the wedge while an edge does not.
    const samplePoints = [
      { px: targetRect.cx, py: targetRect.cy },
      { px: targetRect.x, py: targetRect.y },
      { px: targetRect.x + targetRect.w, py: targetRect.y },
      { px: targetRect.x, py: targetRect.y + targetRect.h },
      { px: targetRect.x + targetRect.w, py: targetRect.y + targetRect.h },
    ];

    for (let pIdx = 0; pIdx < samplePoints.length; pIdx++)
    {
      const { px, py } = samplePoints[pIdx];
      const vx = px - cx;
      const vy = py - cy;

      // degenerate: sample point at the arc origin is inside any wedge.
      if (vx === 0 && vy === 0)
      {
        return true;
      }

      const vLen = Math.hypot(vx, vy);
      const dot = (fx * (vx / vLen)) + (fy * (vy / vLen));

      if (dot >= cosHalf)
      {
        return true;
      }
    }

    // no sample point was inside the wedge.
    return false;
  }

  /**
   * A circle-shaped collision in pixel space.
   * Range is in tiles; converted to pixels using tile width.
   * @param {Game_Event|Game_Player|Game_Character} target The target being hit.
   * @param {Game_Event} action The action sprite against the target.
   * @param {number} range How big the collision shape is (tiles).
   * @returns {boolean}
   */
  collisionCircle(target, action, range)
  {
    // derive circle parameters in pixels.
    // assume square tiles unless specified otherwise.
    const tw = $gameMap.tileWidth();
    // radius in pixels.
    const rPx = range * tw;

    // centralized, corrected origin for action.
    const {
      x: originCx,
      y: originCy
      // unified origin.
    } = JABS_Engine.getActionOriginPixels(action);

    // build the target’s AABB.
    // target rect.
    const targetRect = JABS_Engine.getBattlerAabbModel(target);

    // circle-vs-rect test.
    // overlap?
    return targetRect.intersectsCircle(originCx, originCy, rPx);
  }

  /**
   * A rhombus-shaped (diamond) collision using AABB-aware Manhattan (L1) distance in pixel space.
   * Range is specified in tiles; we normalize pixel gaps by tile size to preserve N-tile semantics.
   * @param {Game_Event|Game_Player|Game_Character} target The target being hit.
   * @param {Game_Event} action The action sprite against the target.
   * @param {number} range How big the collision shape is (tiles).
   * @returns {boolean} True if the target is within the diamond.
   */
  collisionRhombus(target, action, range)
  {
    // grab tile dimensions for normalization.
    // tile width in px.
    const tw = $gameMap.tileWidth();
    // tile height in px.
    const th = $gameMap.tileHeight();

    // unified action origin in pixels.
    const {
      x: cx,
      y: cy
      // action origin.
    } = JABS_Engine.getActionOriginPixels(action);

    // target’s AABB in pixels.
    // target rect.
    const rect = JABS_Engine.getBattlerAabbModel(target);

    // initialize the unsigned horizontal pixel gap from origin point to rect.
    let dxPx = 0;

    // if the origin is left of the rect, gap is the distance to the left edge.
    if (cx < rect.x)
    {
      dxPx = rect.x - cx;
    }
    // if the origin is right of the rect, gap is the distance to the right edge.
    else if (cx > (rect.x + rect.w))
    {
      dxPx = cx - (rect.x + rect.w);
    }

    // initialize the unsigned vertical pixel gap from origin point to rect.
    let dyPx = 0;

    // if the origin is above the rect, gap is the distance to the top edge.
    if (cy < rect.y)
    {
      dyPx = rect.y - cy;
    }
    // if the origin is below the rect, gap is the distance to the bottom edge.
    else if (cy > (rect.y + rect.h))
    {
      dyPx = cy - (rect.y + rect.h);
    }

    // convert pixel gaps to tile distances.
    // x in tiles.
    const dxTiles = dxPx / tw;
    // y in tiles.
    const dyTiles = dyPx / th;

    // inside the diamond if L1 distance in tile units is within range.
    return (dxTiles + dyTiles) <= range;
  }

  /**
   * A square-shaped collision area centered on the action origin in pixel space.
   * Range N tiles creates a (2N+1)×(2N+1) tile square.
   * @param {Game_Event|Game_Player|Game_Character} target The target being hit.
   * @param {Game_Event} action The action sprite against the target.
   * @param {number} range The range in tiles.
   * @returns {boolean}
   */
  collisionSquare(target, action, range)
  {
    // compute action-centered square size in pixels.
    // tile width.
    const tw = $gameMap.tileWidth();
    // tile height.
    const th = $gameMap.tileHeight();
    // width in tiles.
    const tilesW = (2 * range + 1);
    // height in tiles.
    const tilesH = (2 * range + 1);
    // width in px.
    const wPx = tilesW * tw;
    // height in px.
    const hPx = tilesH * th;

    // centralized, corrected origin for action.
    const {
      x: originCx,
      y: originCy
      // unified origin.
    } = JABS_Engine.getActionOriginPixels(action);

    // build action area rect centered at the corrected origin.
    // action rect.
    const actionRect = JABS_Aabb.centerSized(originCx, originCy, wPx, hPx);

    // build target AABB.
    // target rect.
    const targetRect = JABS_Engine.getBattlerAabbModel(target);

    // rect-rect test.
    // overlap?
    return actionRect.intersectsRect(targetRect);
  }

  /**
   * A line-shaped collision approximated as a thin rectangle extending from the action origin.
   * Range in tiles is converted to pixels. Thickness defaults to one tile, or <thickness:N> tiles if provided.
   * @param {Game_Event|Game_Player|Game_Character} target The target.
   * @param {Game_Event} action The action sprite.
   * @param {number} range Range in tiles.
   * @param {2|4|6|8} facing Facing direction.
   * @returns {boolean}
   */
  collisionLine(target, action, range, facing)
  {
    // acquire tile dimensions.
    // tile width in px.
    const tw = $gameMap.tileWidth();
    // tile height in px.
    const th = $gameMap.tileHeight();

    // line length in pixels (use major axis for length, matching visualization elsewhere).
    // length in px.
    const lengthPx = range * Math.max(tw, th);

    // determine configured thickness in tiles, fallback to default of 1 tile.
    // tiles.
    // getActionThicknessTiles already guarantees 1 (never null) when untagged- see
    // JABS_Action#getThicknessTiles's own `if (base === null) return 1;`.
    const thicknessTiles = this.getActionThicknessTiles(action);

    // clamp to a very small positive minimum in pixels to ensure the AABB has area.
    // small positive safeguard.
    const minPx = 1;

    // compute thickness in pixels along each orientation.
    // horizontal thickness.
    const thicknessX = Math.max(minPx, thicknessTiles * tw);
    // vertical thickness.
    const thicknessY = Math.max(minPx, thicknessTiles * th);

    // centralized, corrected origin.
    const {
      x: originCx,
      y: originCy
      // unified origin.
    } = JABS_Engine.getActionOriginPixels(action);

    // build target AABB.
    const targetRect = JABS_Engine.getBattlerAabbModel(target);

    // treat the line as an oriented rectangle extending from the origin.
    // forward length includes a small extra half-tile pad, matching cardinal behavior.
    const lengthWithPad = lengthPx + (Math.max(tw, th) / 2);

    // thickness is expressed per-axis for cardinals; convert to a symmetric half-breadth in pixels for
    // diagonal support.
    const halfBreadth = Math.max(thicknessX, thicknessY) / 2;

    return this.collisionOrientedRectFromOrigin(targetRect, originCx, originCy, facing, lengthWithPad, halfBreadth);
  }

  /**
   * A wall-shaped collision approximated as a wide/long rect immediately in front of the origin.
   * Breadth spans (2*range+1) tiles perpendicular to facing. Depth uses <thickness:N> tiles (default 1).
   * @param {Game_Event|Game_Player|Game_Character} target The target.
   * @param {Game_Event} action The action sprite.
   * @param {number} range Range in tiles.
   * @param {2|4|6|8} facing Facing direction.
   * @returns {boolean}
   */
  collisionWall(target, action, range, facing)
  {
    const tw = $gameMap.tileWidth();
    const th = $gameMap.tileHeight();

    // resolve thickness (depth) in tiles (default 1 tile if not specified).
    // getActionThicknessTiles already guarantees 1 (never null) when untagged- see
    // JABS_Action#getThicknessTiles's own `if (base === null) return 1;`.
    const thicknessTiles = this.getActionThicknessTiles(action);
    const minPx = 1;
    // depth when vertical.
    const depthW = Math.max(minPx, thicknessTiles * tw);
    // depth when horizontal.
    const depthH = Math.max(minPx, thicknessTiles * th);

    // unified origin consistent with other shapes.
    const {
      x: originCx,
      y: originCy
    } = JABS_Engine.getActionOriginPixels(action);

    // breadth spans perpendicular axis.
    const breadthTiles = (2 * range + 1);
    const breadthW = breadthTiles * tw;
    const breadthH = breadthTiles * th;

    const targetRect = JABS_Engine.getBattlerAabbModel(target);

    // wall is also an oriented rectangle: small depth along forward, wide breadth perpendicular.
    const depthPx = Math.max(depthW, depthH);
    const halfBreadth = Math.max(breadthW, breadthH) / 2;

    return this.collisionOrientedRectFromOrigin(targetRect, originCx, originCy, facing, depthPx, halfBreadth);
  }

  /**
   * Collision helper: tests a target AABB against an oriented rectangle that starts at the origin and extends forward.
   * This supports diagonal facings by projecting into the forward/perpendicular basis and padding by the target AABB
   * extents.
   * @param {JABS_Aabb} targetRect The target's AABB in pixel space.
   * @param {number} originCx Origin X in pixels.
   * @param {number} originCy Origin Y in pixels.
   * @param {1|2|3|4|6|7|8|9} facing Dir8 facing.
   * @param {number} lengthPx The forward length in pixels.
   * @param {number} halfBreadthPx Half-width in pixels along the perpendicular axis.
   * @returns {boolean} True if the target overlaps the oriented rectangle.
   */
  collisionOrientedRectFromOrigin(targetRect, originCx, originCy, facing, lengthPx, halfBreadthPx)
  {
    // derive forward unit vector from dir8.
    const { x: fx, y: fy } = this.dir8ToUnitVector(facing);

    // perpendicular unit vector (rotate 90° clockwise).
    const px = fy;
    const py = -fx;

    // delta from origin to target center.
    const dx = targetRect.cx - originCx;
    const dy = targetRect.cy - originCy;

    // target center in local forward/perp frame.
    const u = (dx * fx) + (dy * fy);
    const v = (dx * px) + (dy * py);

    // target half extents in world space.
    const hx = targetRect.w / 2;
    const hy = targetRect.h / 2;

    // project the target AABB half-extents into the local frame (conservative).
    const extU = (Math.abs(fx) * hx) + (Math.abs(fy) * hy);
    const extV = (Math.abs(px) * hx) + (Math.abs(py) * hy);

    // overlap if within breadth band and within forward span [0, length].
    const withinBreadth = Math.abs(v) <= (halfBreadthPx + extV);
    const withinForward = (u >= -extU) && (u <= (lengthPx + extU));

    return withinBreadth && withinForward;
  }

  /**
   * Converts a dir8 code into a normalized unit vector in map space (RMMZ Y-down).
   * @param {1|2|3|4|6|7|8|9} dir8 The direction code.
   * @returns {{x: number, y: number}} The unit vector.
   */
  dir8ToUnitVector(dir8)
  {
    let x = 0;
    let y = 0;

    switch (dir8)
    {
      case J.ABS.Directions.DOWN:
        y = 1;
        break;
      case J.ABS.Directions.UP:
        y = -1;
        break;
      case J.ABS.Directions.RIGHT:
        x = 1;
        break;
      case J.ABS.Directions.LEFT:
        x = -1;
        break;
      case J.ABS.Directions.LOWERRIGHT:
        x = 1;
        y = 1;
        break;
      case J.ABS.Directions.LOWERLEFT:
        x = -1;
        y = 1;
        break;
      case J.ABS.Directions.UPPERRIGHT:
        x = 1;
        y = -1;
        break;
      case J.ABS.Directions.UPPERLEFT:
        x = -1;
        y = -1;
        break;
      default:
        y = 1;
        break;
    }

    const len = Math.hypot(x, y);
    return {
      x: x / len,
      y: y / len,
    };
  }

  /**
   * A cross-shaped collision approximated as the union of a vertical and horizontal bar.
   * Thickness for both bars uses <thickness:N> tiles (default 1).
   * @param {Game_Event|Game_Player|Game_Character} target The target.
   * @param {Game_Event} action The action sprite.
   * @param {number} range Range in tiles (extends out from origin on each arm).
   * @returns {boolean}
   */
  collisionCross(target, action, range)
  {
    const tw = $gameMap.tileWidth();
    const th = $gameMap.tileHeight();

    // resolve thickness in tiles (default 1 tile if not specified).
    // getActionThicknessTiles already guarantees 1 (never null) when untagged- see
    // JABS_Action#getThicknessTiles's own `if (base === null) return 1;`.
    const thicknessTiles = this.getActionThicknessTiles(action);
    const minPx = 1;
    const thicknessX = Math.max(minPx, thicknessTiles * tw);
    const thicknessY = Math.max(minPx, thicknessTiles * th);

    // unified origin consistent with other shapes.
    const {
      x: originCx,
      y: originCy
    } = JABS_Engine.getActionOriginPixels(action);

    // total arm extents include the center tile.
    const totalW = (2 * range + 1) * tw;
    const totalH = (2 * range + 1) * th;

    // horizontal bar centered at corrected origin.
    const horiz = new JABS_Aabb(originCx - (totalW / 2), originCy - (thicknessY / 2), totalW, thicknessY);

    // vertical bar centered at corrected origin.
    const vert = new JABS_Aabb(originCx - (thicknessX / 2), originCy - (totalH / 2), thicknessX, totalH);

    const targetRect = JABS_Engine.getBattlerAabbModel(target);
    return horiz.intersectsRect(targetRect) || vert.intersectsRect(targetRect);
  }

  //endregion collision

  //region defeated target aftermath
  /**
   * Handles the defeat of a given `Game_Battler` on the map.
   * @param {JABS_Battler} target The `Game_Battler` that was defeated.
   * @param {JABS_Battler} caster The `Game_Battler` that defeated the target.
   */
  handleDefeatedTarget(target, caster)
  {
    // handle on-defeat effects, but before the battler is actually removed.
    this.predefeatHandler(target, caster);

    // switch over all the options.
    switch (true)
    {
      // handle a dying player.
      case (target.isPlayer()):
        this.handleDefeatedPlayer();
        break;
      // handle a dying actor.
      case (target.isActor() && !target.isPlayer() && !target.isDying()):
        this.handleDefeatedAlly(target);
        break;
      // handle a dying enemy.
      case (target.isEnemy()):
        this.handleDefeatedEnemy(target, caster);
        break;
    }

    this.postDefeatHandler(target, caster);
  }

  /**
   * Handles the effects that occur before a target's defeat is processed,
   * such as "executes skill on death".
   * @param {JABS_Battler} target The `Game_Battler` that was defeated.
   * @param {JABS_Battler} caster The `Game_Battler` that defeated the target.
   */
  predefeatHandler(target, caster)
  {
    target.performPredefeatEffects(caster);
  }

  /**
   * Handles the effects that occur after a target's defeat is processed.
   * @param {JABS_Battler} target The `Game_Battler` that was defeated.
   * @param {JABS_Battler} caster The `Game_Battler` that defeated the target.
   */
  postDefeatHandler(target, caster)
  {
    target.performPostdefeatEffects(caster);
  }

  /**
   * Handles the defeat of the battler the player is currently controlling.
   */
  handleDefeatedPlayer()
  {
    // the party will party cycle upon death of the player.
    this.performPartyCycling();

    // if there are no other members, then this will automatically gameover.
  }

  /**
   * Handles a non-player ally that was defeated.
   * @param {JABS_Battler} defeatedAlly The ally that was defeated.
   */
  // eslint-disable-next-line no-unused-vars
  handleDefeatedAlly(defeatedAlly)
  {
  }

  /**
   * Handles an enemy that was defeated, including dolling out exp/gold and loot drops.
   * @param {JABS_Battler} defeatedTarget The `JABS_Battler` that was defeated.
   * @param {JABS_Battler} caster The `JABS_Battler` that defeated the target.
   */
  handleDefeatedEnemy(defeatedTarget, caster)
  {
    // remove all leader/follower data the battler may have.
    defeatedTarget.clearFollowers();
    defeatedTarget.clearLeader();

    // perform the death cry if they are dunzo.
    const targetCharacter = defeatedTarget.getCharacter();
    if (!defeatedTarget.isInanimate())
    {
      SoundManager.playEnemyCollapse();
    }

    // if the defeated target is an enemy, check for death controls.
    if (defeatedTarget.hasEventActions())
    {
      targetCharacter.start();
    }

    // if the caster is player/actor, gain aftermath.
    if (caster && caster.isActor())
    {
      const targetBattler = defeatedTarget.getBattler();
      this.gainBasicRewards(targetBattler, caster);
      this.createLootDrops(defeatedTarget, caster);
    }

    // record when- if ever- this battler returns to the map.
    this.processRespawnTracking(defeatedTarget);

    // remove the target's character from the map.
    defeatedTarget.setDying(true);
  }

  /**
   * Records the respawn schedule for a defeated enemy, if it declares one.
   * The timer starts on death, immediately- a player who wants to stand there and wait is
   * welcome to; that is their time to spend.
   * @param {JABS_Battler} defeatedTarget The `JABS_Battler` that was defeated.
   */
  processRespawnTracking(defeatedTarget)
  {
    // grab the event that carried the defeated battler.
    const character = defeatedTarget.getCharacter();

    // dynamically-spawned clones have ids that can belong to something else after the next map
    // setup, so only originally-authored events are ever tracked.
    if (character.isDynamicSpawn()) return;

    // grab the underlying enemy for note-based resolution.
    const enemy = defeatedTarget.getBattler();

    // resolve the respawn declaration into a record, if there is any declaration at all.
    const record = JABS_RespawnManager.createRecord(character, enemy);

    // no declaration anywhere means the battler returns on map re-entry, as it always has.
    if (record === null) return;

    // grab the event's id for registration.
    const eventId = character.eventId();

    // track the record against this event's place in the world.
    $gameSystem.setRespawnRecord($gameMap.mapId(), eventId, record);
  }

  /**
   * Grants experience/gold/loot rewards to the battler that defeated the target.
   * If the level scaling plugin is available, both experience and gold are scaled.
   * @param {Game_Enemy} enemy The target battler that was defeated.
   * @param {JABS_Battler} actor The map battler that defeated the target.
   */
  gainBasicRewards(enemy, actor)
  {
    // identify the character who defeated the enemy.
    const actorCharacter = actor.getCharacter();

    // determine and gain the experience.
    const experience = this.determineExperienceGained(enemy, actor.getBattler());
    this.gainExperienceReward(experience, actorCharacter);

    // determine and gain the gold.
    const gold = this.determineGoldGained(enemy, actor.getBattler());
    this.gainGoldReward(gold, actorCharacter);

    // TODO: extract this logging reference out of this plugin and into the J.LOG plugin.
    this.createRewardsLog(experience, gold, actor);
  }

  /**
   * Determines whether the victorious actor is eligible to gain rewards from the defeated enemy.
   * This is the central policy gate for all four reward types (EXP, gold, SDP, AP).
   * Every defeated enemy grants rewards unless its row says `<noRewardPoints>`, which refuses all four
   * at once. Loot never consults this gate, so drops still fall either way. Alias this method to
   * introduce game-specific exclusion conditions (e.g. kill-type filters).
   * @param {Game_Enemy} defeatedEnemy The enemy that was defeated.
   * @param {Game_Actor} victoriousActor The actor that defeated the enemy.
   * @returns {boolean} True if rewards should be granted, false to skip all reward calculation.
   */
  // eslint-disable-next-line no-unused-vars
  canGainReward(defeatedEnemy, victoriousActor)
  {
    // an enemy that refuses every reward point grants none, whoever defeated it.
    return defeatedEnemy.hasNoRewardPoints() === false;
  }

  /**
   * Determines how much experience the defeated enemy yielded.
   * @param {Game_Enemy} defeatedEnemy The enemy that was defeated.
   * @param {Game_Actor} victoriousActor The actor that defeated the enemy.
   */
  determineExperienceGained(defeatedEnemy, victoriousActor)
  {
    // check the reward policy gate before doing any calculation.
    if (this.canGainReward(defeatedEnemy, victoriousActor) === false) return 0;

    // an enemy that refuses experience grants none, whatever its row's experience says.
    if (defeatedEnemy.hasNoExp() === true) return 0;

    // identify the amount the enemy yielded.
    const experience = defeatedEnemy.exp();

    // determine the scaling multiplier.
    const rewardScalingMultiplier = this.getRewardScalingMultiplier(defeatedEnemy, victoriousActor);

    // apply the reward scaling.
    const scaledExperience = Math.ceil(experience * rewardScalingMultiplier);

    // normalize it.
    const normalizedExperience = Math.max(scaledExperience, 0);

    // return the amount.
    return normalizedExperience;
  }

  /**
   * Determines how much gold the defeated enemy yielded.
   * @param {Game_Enemy} defeatedEnemy The enemy that was defeated.
   * @param {Game_Actor} victoriousActor The actor that defeated the enemy.
   */
  determineGoldGained(defeatedEnemy, victoriousActor)
  {
    // check the reward policy gate before doing any calculation.
    if (this.canGainReward(defeatedEnemy, victoriousActor) === false) return 0;

    // an enemy that refuses gold grants none, whatever its row's gold says.
    if (defeatedEnemy.hasNoGold() === true) return 0;

    // identify the amount the enemy yielded.
    const gold = defeatedEnemy.gold();

    // determine the scaling multiplier.
    const rewardScalingMultiplier = this.getRewardScalingMultiplier(defeatedEnemy, victoriousActor);

    // apply the reward scaling.
    const scaledGold = Math.ceil(gold * rewardScalingMultiplier);

    // normalize it.
    const normalizedGold = Math.max(scaledGold, 0);

    // return the amount.
    return normalizedGold;
  }

  /**
   * Gets the multiplier based on difference in level between attacker and
   * target to determine if the battle was "too easy" or "very hard", resulting
   * in reduced or increased numeric rewards (excludes loot drops).
   * @param {Game_Enemy} enemy The enemy that was defeated.
   * @param {Game_Actor} actor The actor that defeated the target.
   */
  getRewardScalingMultiplier(enemy, actor)
  {
    // default the multiplier to 1x.
    let multiplier = 1.0;

    // check if we are using the level scaling functionality.
    if (J.LEVEL && $gameSystem.isLevelScalingEnabled())
    {
      // calculate the reverse multiplier using scaling based on enemy and actor.
      // if the enemy is higher, then the rewards will be greater.
      // if the actor is higher, then the rewards will be lesser.
      multiplier = LevelScaling.multiplier(
        enemy.level,
        actor.level,
        LevelScaling.Scope.REWARD
      );
    }

    // return the findings.
    return multiplier;
  }

  /**
   * Gains experience from battle rewards.
   * @param {number} experience The experience to be gained as a reward.
   * @param {Game_Character} casterCharacter The character who defeated the target.
   */
  // eslint-disable-next-line no-unused-vars
  gainExperienceReward(experience, casterCharacter)
  {
    // don't do anything if the enemy didn't grant any experience.
    if (!experience) return;

    $gameParty.battleMembers()
      .forEach(member => member.gainExp(experience));
  }

  /**
   * Gains gold from battle rewards.
   * @param {number} gold The gold to be gained as a reward.
   * @param {Game_Character} character The character who defeated the target.
   */
  // eslint-disable-next-line no-unused-vars
  gainGoldReward(gold, character)
  {
    // don't do anything if the enemy didn't grant any gold.
    if (!gold) return;

    // actually gain the gold.
    $gameParty.gainGold(gold);
  }

  /**
   * Create a log entry for both experience earned and gold dropped.
   * @param {number} experience The amount of experience gained.
   * @param {number} gold The gold to be gained as a reward.
   * @param {JABS_Battler} caster The ally gaining the experience and gold.
   */
  createRewardsLog(experience, gold, caster)
  {
    if (!J.LOG) return;

    if (experience !== 0)
    {
      const expLog = new ActionLogBuilder()
        .setupExperienceGained(caster.getBattlerDatabaseData().name, experience)
        .build();
      $mapLogs.action.addLog(expLog);
    }

    if (gold !== 0)
    {
      const goldLog = new LootLogBuilder()
        .setupGoldFound(gold)
        .build();
      $mapLogs.loot.addLog(goldLog);
    }
  }

  /**
   * Create all drops for a defeated enemy and gain them.
   * @param {JABS_Battler} target The enemy dropping the loot.
   * @param {JABS_Battler} caster The ally that defeated the enemy.
   */
  createLootDrops(target, caster)
  {
    // actors don't drop loot.
    if (target.isActor()) return;

    // if we have no drops, don't bother. the killer contributes their own luck/curse to the roll.
    const items = target.getBattler()
      .makeDropItems(caster.getBattler());
    if (items.length === 0) return;

    items.forEach(item => this.addLootDropToMap(target.getX(), target.getY(), item));
  }

  /**
   * Creates a log for an item earned as a loot drop from an enemy.
   * @param {object} item The reference data for the item loot that was picked up.
   */
  createLootLog(item)
  {
    if (!J.LOG) return;

    let lootType = String.empty;
    if (item.atypeId)
    {
      lootType = 'armor';
    }
    // otherwise when item.wtypeId, use this branch.
    else if (item.wtypeId)
    {
      lootType = 'weapon';
    }
    else if (item.itypeId)
    {
      lootType = 'item';
    }

    // the player is always going to be the one collecting the loot- for now.
    const lootLog = new LootLogBuilder()
      .setupLootObtained(lootType, item.id)
      .build();
    $mapLogs.loot.addLog(lootLog);
  }

  /**
   * Lifecycle event: items were picked up by a character on the map.
   * Extended by optional plugins (e.g. J-Popups-ABS) to surface map feedback.
   * @param {RPG_BaseItem[]} itemDataList All items picked up.
   * @param {Game_Character} character The character who picked them up.
   */
  // eslint-disable-next-line no-unused-vars
  onItemPickedUp(itemDataList, character)
  {
  }

  /**
   * Handles a level up for the leader while on the map.
   * @param {string} uuid The uuid of the battler leveling up.
   */
  battlerLevelup(uuid)
  {
    const battler = JABS_AiManager.getBattlerByUuid(uuid);
    if (battler)
    {
      const character = battler.getCharacter();
      this.playLevelUpAnimation(character);
      this.createLevelUpLog(battler);
    }
  }

  /**
   * Creates a level up log for the given battler.
   * @param {JABS_Battler} jabsBattler The given JABS battler.
   */
  createLevelUpLog(jabsBattler)
  {
    if (!J.LOG) return;

    const battler = jabsBattler.getBattler();
    const log = this.configureLevelUpLog(battler.name(), battler.level);
    $mapLogs.action.addLog(log);
  }

  /**
   * Configures the log for the actor reaching a new level.
   * @param {string} targetName The name of the battler leveling up.
   * @param {number} newLevel The level being reached.
   * @returns {ActionLog}
   */
  configureLevelUpLog(targetName, newLevel)
  {
    return new ActionLogBuilder()
      .setupLevelUp(targetName, newLevel)
      .build();
  }

  /**
   * Plays the level up animation on the character.
   * @param {Game_Character} character The player's `Game_Character`.
   */
  playLevelUpAnimation(character)
  {
    character.requestAnimation(49);
  }

  /**
   * Handles a skill being learned for a battler while on the map.
   * @param {RPG_Skill} skill The skill being learned.
   * @param {string} uuid The uuid of the battler leveling up.
   */
  battlerSkillLearn(skill, uuid)
  {
    const battler = JABS_AiManager.getBattlerByUuid(uuid);
    if (battler)
    {
      const character = battler.getCharacter();
      this.createSkillLearnLog(skill, battler);
    }
  }

  /**
   * Creates a skill learning log for the player.
   * @param {RPG_Skill} skill The skill being learned.
   * @param {JABS_Battler} player The player's `JABS_Battler`.
   */
  createSkillLearnLog(skill, player)
  {
    if (!J.LOG) return;

    const log = this.configureSkillLearnLog(player.getBattlerDatabaseData().name, skill.id);
    $mapLogs.action.addLog(log);
  }

  /**
   * Configures the log for the skill learned.
   * @param {string} targetName The name of the target learning the skill.
   * @param {number} learnedSkillId The id of the skill learned.
   * @returns {ActionLog}
   */
  configureSkillLearnLog(targetName, learnedSkillId)
  {
    return new ActionLogBuilder()
      .setupSkillLearn(targetName, learnedSkillId)
      .build();
  }

//endregion defeated target aftermath
}

export default JABS_Engine;
//endregion JABS_Engine