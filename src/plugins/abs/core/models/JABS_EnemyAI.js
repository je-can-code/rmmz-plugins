//region JABS_EnemyAI
import JABS_BattlerRole from './JABS_BattlerRole.js';
import JABS_Battler from './JABS_Battler.js';
import JABS_AiManager from './../managers/JABS_AiManager.js';
import JABS_AI from './JABS_AI.js';
/**
 * An object representing the AI decision-making logic for an enemy {@link JABS_Battler}.
 * Coordination roles (leader/follower/guardian/ward/solo/sentinel) are handled by
 * {@link JABS_AiManager} via {@link JABS_BattlerRole} and are not part of this class.
 */
class JABS_EnemyAI
  extends JABS_AI
{
  //region attack traits
  /**
   * An ai trait that prevents this user from executing skills that are
   * elementally ineffective against their target.
   * Consults memories to avoid previously-resisted skills.
   * Strips a positive state off its target when one of its skills can remove it.
   */
  careful = false;

  /**
   * An ai trait that encourages this user to always use the most elementally
   * effective skill available, choosing evenly among skills that are equally effective.
   * Weights memories toward previously-effective skills.
   * Its pick of the most effective skill is widened by extensions; J-ABS-Shield aims it at a target's shield first.
   */
  executor = false;

  /**
   * An ai trait that forces this user to always use skills rather than basic attacks.
   * Ignores battle memories entirely.
   */
  reckless = false;

  /**
   * An ai trait that prefers skills which apply negative states to the target, unless this user is also an executor,
   * whose equally effective skills stay equally likely.
   * Consults memories for previously-exploited status vulnerabilities.
   * Casts first a skill that follows up on a state its target carries, then a skill that cuts its target's cast
   * when that cast can be cut.
   */
  tactical = false;

  /**
   * An ai trait that causes this user to abandon strategy and use the strongest
   * available skill when their own HP drops below a threshold.
   * Ignores memories when in berserker mode.
   */
  berserker = false;
  //endregion attack traits

  //region support traits
  /**
   * An ai trait that redirects to cleansing negative states from allies
   * before attacking. Falls through when no cleansing is needed.
   */
  cleanser = false;

  /**
   * An ai trait that redirects to restoring HP to allies before attacking.
   * Falls through when all allies are healthy.
   */
  healer = false;

  /**
   * An ai trait that redirects to applying positive states to allies
   * before attacking. Falls through when no buffs are needed.
   */
  buffer = false;
  //endregion support traits

  /**
   * Constructor.
   * @param {boolean} careful Filter elementally ineffective skills; consults memories.
   * @param {boolean} executor Prefer most elementally effective skill.
   * @param {boolean} reckless Always use a skill; ignore memories.
   * @param {boolean} healer Prioritize healing allies.
   * @param {boolean} cleanser Prioritize cleansing negative states from allies.
   * @param {boolean} buffer Prioritize buffing allies.
   * @param {boolean} tactical Prefer status-inflicting skills; consult memories.
   * @param {boolean} berserker Abandon strategy at low HP and use strongest skill.
   */
  constructor(
    careful = false,
    executor = false,
    reckless = false,
    healer = false,
    cleanser = false,
    buffer = false,
    tactical = false,
    berserker = false)
  {
    // perform original initialization.
    super();

    // assign the AI traits.
    this.careful = careful;
    this.executor = executor;
    this.reckless = reckless;
    this.healer = healer;
    this.cleanser = cleanser;
    this.buffer = buffer;
    this.tactical = tactical;
    this.berserker = berserker;
  }

  /**
   * Decides an action based on this battler's AI traits, the target, and available skills.
   * Coordination (leader/follower) is handled upstream by {@link JABS_AiManager}.
   * Priority order: tactical opening → support layer → berserker check → attack layer → generic.
   * @param {JABS_Battler} user The battler of the AI deciding a skill.
   * @param {JABS_Battler} target The target battler to decide an action against.
   * @param {number[]} availableSkills A collection of all skill ids to potentially pick from.
   * @returns {number[]} Exactly one skill id, or empty when no valid choice exists.
   */
  decideAction(user, target, availableSkills)
  {
    // filter out the unusable or invalid skills.
    const castableSkills = this.filterUncastableSkills(user, availableSkills);

    const {
      careful,
      executor,
      reckless,
      tactical,
      berserker,
      cleanser,
      healer,
      buffer,
    } = this;

    // a tactical mind reads the moment before anything else: a state a skill was saved for, or a cast to cut.
    if (tactical)
    {
      const opening = this.decideTacticalOpening(user, target, castableSkills);
      if (opening.length) return opening;
    }

    // a skill saved for a follow-up never comes up any other way.
    const usableSkills = this.filterFollowUpOnlySkills(user, castableSkills);

    // a reckless battler always reaches for a skill over its basic attack, so one that owns nothing else was set up
    // wrong. what is ready plays no part: a skill cooling down still belongs to the battler and comes back around.
    if (reckless && this.hasNothingButBasicAttack(user, availableSkills))
    {
      Diagnostics.warn(__PLUGIN_NAME__, 'a battler with the "reckless" trait was found with no skills.', user);
    }

    // support layer — each method returns [] when nothing is needed for that trait.
    if (cleanser)
    {
      const picked = this.decideCleanserAction(user, usableSkills);
      if (picked.length) return picked;
    }

    if (healer)
    {
      const picked = this.decideHealerAction(user, usableSkills);
      if (picked.length) return picked;
    }

    if (buffer)
    {
      const picked = this.decideBufferAction(user, usableSkills);
      if (picked.length) return picked;
    }

    // berserker overrides normal attack strategy at low HP.
    if (berserker && this.isBerserkerThresholdMet(user))
    {
      return this.decideBerserkerAction(user, usableSkills, target);
    }

    // attack layer — use trait-based skill selection.
    if (careful || executor || reckless || tactical)
    {
      return this.decideAttackAction(user, usableSkills);
    }

    // no traits active — fall back to generic random selection.
    return this.decideGenericAction(user, usableSkills);
  }

  /**
   * Determines whether the only skill an ordinary decision could ever land on is the battler's basic attack.<br/>
   * Skills saved for follow-ups are set aside, since they never come up any other way, and readiness plays no part:
   * a skill on cooldown still belongs to the battler. The basic attack rides along in every pool the
   * {@link JABS_AiManager} hands over, so it says nothing about the skills the battler was given.
   * @param {JABS_Battler} user The battler whose skills are being judged.
   * @param {number[]} availableSkills Every skill id the battler could pick from, its basic attack included.
   * @returns {boolean}
   */
  hasNothingButBasicAttack(user, availableSkills)
  {
    // the basic attack is in every pool, so only something besides it counts as a skill of the battler's own. it comes
    // out before anything is looked up, since a battler given no basic attack carries 0 there, which names no skill.
    const basicAttackSkillId = user.getEnemyBasicAttack();
    const ownSkills = availableSkills.filter(skillId => skillId !== basicAttackSkillId);

    // of those, only the skills an ordinary decision could land on count, ready or not.
    const ordinarySkills = this.filterFollowUpOnlySkills(user, ownSkills);
    return ordinarySkills.length === 0;
  }

  /**
   * The tactical opening: a skill that follows up on a state the target carries, else one that cuts its cast.<br/>
   * A combo underway keeps its rhythm, so no opening is taken while one is due.
   * @param {JABS_Battler} user The battler deciding the action.
   * @param {JABS_Battler} target The battler being targeted.
   * @param {number[]} castableSkills The skills the user can cast right now, saved ones included.
   * @returns {number[]} Exactly one skill id, or empty when the moment offers no opening.
   */
  decideTacticalOpening(user, target, castableSkills)
  {
    // a combo underway is followed through by the ordinary path.
    if (this.shouldFollowWithCombo(user)) return [];

    // the state a skill was saved for comes first: it is the whole reason it was saved.
    const followUp = this.decideFollowUp(user, target, castableSkills);
    if (followUp) return [ followUp ];

    // then a cast that can be cut, never with a skill saved for a follow-up.
    const unsavedSkills = this.filterFollowUpOnlySkills(user, castableSkills);
    const interrupt = this.decideInterrupt(user, target, unsavedSkills);
    if (interrupt) return [ interrupt ];

    return [];
  }

  //region support wrappers
  /**
   * Wraps a base support helper result (0 means none) as a uniform skill-id list.
   * @param {number} skillId The skill id from {@link JABS_AI} support methods, or 0.
   * @returns {number[]}
   */
  wrapSupportSkillId(skillId)
  {
    if (!skillId) return [];
    return [ skillId ];
  }

  /**
   * Handles the combo check and delegates to {@link #decideCleansing} from the base class.
   * @param {JABS_Battler} user The battler choosing the skill.
   * @param {number[]} usableSkills The currently available skills.
   * @returns {number[]} One skill id if cleansing is warranted, or empty if not.
   */
  decideCleanserAction(user, usableSkills)
  {
    if (this.shouldFollowWithCombo(user))
    {
      return [ this.followWithCombo(user) ];
    }

    if (!usableSkills.length) return [];

    return this.wrapSupportSkillId(this.decideCleansing(user, usableSkills));
  }

  /**
   * Handles the combo check and delegates to {@link #decideHealing} from the base class.
   * The healing threshold is widened when the healer is reckless.
   * @param {JABS_Battler} user The battler choosing the skill.
   * @param {number[]} usableSkills The currently available skills.
   * @returns {number[]} One skill id if healing is warranted, or empty if not.
   */
  decideHealerAction(user, usableSkills)
  {
    if (this.shouldFollowWithCombo(user))
    {
      return [ this.followWithCombo(user) ];
    }

    if (!usableSkills.length) return [];

    // reckless healers treat a wider threshold as "low".
    const threshold = this.reckless ? 0.9 : 0.6;
    return this.wrapSupportSkillId(this.decideHealing(user, usableSkills, threshold));
  }

  /**
   * Handles the combo check and delegates to {@link #decideBuffing} from the base class.
   * @param {JABS_Battler} user The battler choosing the skill.
   * @param {number[]} usableSkills The currently available skills.
   * @returns {number[]} One skill id if buffing is warranted, or empty if not.
   */
  decideBufferAction(user, usableSkills)
  {
    if (this.shouldFollowWithCombo(user))
    {
      return [ this.followWithCombo(user) ];
    }

    if (!usableSkills.length) return [];

    return this.wrapSupportSkillId(this.decideBuffing(user, usableSkills));
  }
  //endregion support wrappers

  //region attack actions
  /**
   * Uses the strongest available skill, ignoring memories and normal trait strategy.
   * Triggered when the berserker threshold is met.
   * @param {JABS_Battler} user The battler choosing the skill.
   * @param {number[]} usableSkills The currently available skills.
   * @param {JABS_Battler} target The current target.
   * @returns {number[]}
   */
  decideBerserkerAction(user, usableSkills, target)
  {
    if (this.shouldFollowWithCombo(user))
    {
      return [ this.followWithCombo(user) ];
    }

    if (!usableSkills.length) return [ user.getEnemyBasicAttack() ];

    const strongestSkillId = this.determineStrongestSkill(usableSkills, user, target);
    if (strongestSkillId) return [ strongestSkillId ];
    return [ user.getEnemyBasicAttack() ];
  }

  /**
   * Determines whether this battler's HP has dropped to the berserker activation threshold.
   * @param {JABS_Battler} user The battler to check.
   * @returns {boolean}
   */
  isBerserkerThresholdMet(user)
  {
    const hpPercent = user.getBattler().currentHpPercent();
    return hpPercent <= 0.30;
  }

  /**
   * Decides an attack-oriented action to perform based on active traits.
   * A careful battler first strips a protection off its target when it can; otherwise the careful filter applies, then
   * the executor's judgment, or the tactical preference for a battler that is no executor, before the final pick. An
   * executor's equally effective skills reach that pick untouched, so it chooses evenly among them.
   * @param {JABS_Battler} user The battler to decide the skill for.
   * @param {number[]} usableSkills The available skills to use.
   * @returns {number[]}
   */
  decideAttackAction(user, usableSkills)
  {
    if (this.shouldFollowWithCombo(user))
    {
      return [ this.followWithCombo(user) ];
    }

    if (!usableSkills.length) return [ user.getEnemyBasicAttack() ];

    const target = user.getTarget();

    // careful: a protection on the target is worth stripping before anything is thrown at it.
    if (this.careful)
    {
      const strip = this.decideStrip(user, target, usableSkills);
      if (strip) return [ strip ];
    }

    let filtered = usableSkills;

    // careful: remove elementally ineffective skills.
    if (this.careful)
    {
      filtered = this.filterElementallyIneffectiveSkills(filtered, user, target);
    }

    // executor: the skills most effective against this target, as core and any extension judge it. what it finds
    // equally effective stays equally likely, so no other preference narrows its judgment.
    if (this.executor)
    {
      filtered = this.filterForExecutorSkills(filtered, user, target);
    }
    // tactical, for a battler that is no executor: prefer skills that apply negative states to the target.
    else if (this.tactical)
    {
      filtered = this.filterForTacticalSkills(filtered, user, target);
    }

    return [ this.decideFromNoneToManySkills(user, filtered) ];
  }

  /**
   * Filters the skill list toward skills that apply negative states to the target.
   * Returns the unfiltered list if no status-applying skills are present.
   * @param {number[]} skillsToUse The available skills.
   * @param {JABS_Battler} user The battler performing the action.
   * @param {JABS_Battler} target The battler being targeted.
   * @returns {number[]}
   */
  filterForTacticalSkills(skillsToUse, user, _target)
  {
    if (skillsToUse.length <= 1) return skillsToUse;

    const statusSkills = skillsToUse.filter(skillId =>
    {
      const skill = user.getSkill(skillId);
      // skills with state-adding effects code 21 that target enemies.
      return skill.effects.some(fx => fx.code === 21);
    });

    return statusSkills.length > 0 ? statusSkills : skillsToUse;
  }

  /**
   * Decides an action with no particular AI influence.
   * RNG decides this AI-controlled battler's fate.
   * @param {JABS_Battler} user The battler of the AI deciding the action.
   * @param {number[]} usableSkills The possible skills this AI can choose from.
   * @returns {number[]}
   */
  decideGenericAction(user, usableSkills)
  {
    if (this.shouldFollowWithCombo(user))
    {
      return [ this.followWithCombo(user) ];
    }

    if (!usableSkills.length)
    {
      return [ user.getEnemyBasicAttack() ];
    }

    const randomIndex = Math.randomInt(usableSkills.length);
    const randomSkillId = usableSkills.at(randomIndex);

    // 50% chance of just using the basic attack instead.
    if (RPGManager.chanceIn100(50))
    {
      return [ user.getEnemyBasicAttack() ];
    }

    return [ randomSkillId ];
  }
  //endregion attack actions

  //region leader — these methods stay here; JABS_AiManager calls them via the role system
  /**
   * Decides the next action for all applicable followers.
   * @param {JABS_Battler} leader The leader to make decisions with.
   */
  decideActionsForFollowers(leader)
  {
    const nearbyFollowers = JABS_AiManager.getLeaderFollowers(leader);
    nearbyFollowers.forEach(follower => this.decideFollowerAction(leader, follower));
  }

  /**
   * Decides the next action for a follower.
   * @param {JABS_Battler} leader The leader battler.
   * @param {JABS_Battler} follower The follower battler potentially being led.
   */
  decideFollowerAction(leader, follower)
  {
    if (!this.canDecideActionForFollower(leader, follower)) return;

    if (!follower.hasLeader())
    {
      follower.setLeader(leader.getUuid());
    }

    const decidedFollowerPicks = this.decideActionForFollower(leader, follower);

    if (decidedFollowerPicks.length && this.isSkillIdValid(decidedFollowerPicks[0]))
    {
      follower.setLeaderDecidedAction(decidedFollowerPicks[0]);
    }
  }

  /**
   * Determines whether or not this leader can lead the given follower.
   * @param {JABS_Battler} leader The leader battler.
   * @param {JABS_Battler} follower The follower battler potentially being led.
   * @returns {boolean} True if this leader can lead this follower, false otherwise.
   */
  canDecideActionForFollower(leader, follower)
  {
    if (leader === follower) return false;

    if (!follower) return false;

    // leaders cannot lead other leaders.
    if (follower.getBattlerRole().leader) return false;

    return true;
  }

  /**
   * Decides an action for the designated follower based on the leader's AI traits.
   * @param {JABS_Battler} leaderBattler The leader deciding the action.
   * @param {JABS_Battler} followerBattler The follower executing the decided action.
   * @returns {number[]}
   */
  decideActionForFollower(leaderBattler, followerBattler)
  {
    if (this.shouldFollowWithCombo(followerBattler))
    {
      return [ this.followWithCombo(followerBattler) ];
    }

    const basicAttackSkillId = followerBattler.getEnemyBasicAttack();
    const followerSkills = followerBattler.getSkillIdsFromEnemy();

    // a skill saved for a follow-up never comes up in a leader's directive either.
    let skillsToUse = this.filterFollowUpOnlySkills(followerBattler, followerSkills);

    if (!skillsToUse.length) return [ basicAttackSkillId ];

    const { healer, careful, executor } = this;

    // the leader's sight plus the follower's sight as a combined range for ally scanning.
    const modifiedSightRadius = leaderBattler.getSightRadius() + followerBattler.getSightRadius();

    if (healer)
    {
      const allies = JABS_AiManager.getAlliedBattlersWithinRange(leaderBattler, modifiedSightRadius);
      skillsToUse = this.filterSkillsHealerPriority(followerBattler, skillsToUse, allies);
    }
    else if (careful || executor)
    {
      skillsToUse = this.decideAttackAction(leaderBattler, skillsToUse);
    }

    if (skillsToUse.length === 0)
    {
      return [ basicAttackSkillId ];
    }

    const chosenSkillId = skillsToUse.at(0);

    const followerGameBattler = followerBattler.getBattler();
    const skill = followerGameBattler.skill(chosenSkillId);

    if (!followerGameBattler.canPaySkillCost(skill)) return [ basicAttackSkillId ];

    return [ chosenSkillId ];
  }

  /**
   * Filters skills by a healing priority for follower support decisions.
   * Mirrors the healer support logic for followers coordinated by this leader.
   * @param {JABS_Battler} user The follower battler to decide the skill for.
   * @param {number[]} skillsToUse The available skills to use.
   * @param {JABS_Battler[]} allies The nearby allies to consider for healing.
   * @returns {number[]} The filtered skill list.
   */
  filterSkillsHealerPriority(user, skillsToUse, allies)
  {
    if (skillsToUse.length <= 1) return skillsToUse;

    const { careful, reckless } = this;
    if (!careful && !reckless) return skillsToUse;

    let mostWoundedAlly = null;
    let lowestHpRatio = 1.01;
    let actualHpDifference = 0;
    let alliesMissingAnyHp = 0;

    allies.forEach(ally =>
    {
      const battler = ally.getBattler();
      const hpRatio = battler.hp / battler.mhp;

      if (lowestHpRatio > hpRatio)
      {
        lowestHpRatio = hpRatio;
        mostWoundedAlly = ally;
        actualHpDifference = battler.mhp - battler.hp;
      }

      if (hpRatio < 1)
      {
        alliesMissingAnyHp++;
      }
    });

    if (!alliesMissingAnyHp && !reckless) return skillsToUse;

    user.setAllyTarget(mostWoundedAlly);
    const mostWoundedAllyBattler = mostWoundedAlly.getBattler();

    const healingTypeSkills = skillsToUse.filter(skillId =>
    {
      const testAction = new Game_Action(user.getBattler());
      testAction.setSkill(skillId);
      return (testAction.isForAliveFriend() && testAction.isRecover() && testAction.isHpEffect());
    });

    if (healingTypeSkills.length < 2) return healingTypeSkills;

    let bestSkillId;
    let runningBiggestHealAll = 0;
    let runningBiggestHealOne = 0;
    let runningClosestFitHealAll = 0;
    let runningClosestFitHealOne = 0;
    let runningBiggestHeal = 0;
    let biggestHealSkill = null;
    let biggestHealAllSkill = null;
    let biggestHealOneSkill = null;
    let closestFitHealAllSkill = null;
    let closestFitHealOneSkill = null;
    let firstSkill = false;

    healingTypeSkills.forEach(skillId =>
    {
      // resolve through the battler rather than reading the database row directly- a raw lookup
      // returns the un-extended skill, so a caster carrying an <extend:> overlay for this heal would
      // pick its target using the base formula and then execute the overlaid one.
      const skill = user.getSkill(skillId);
      const testAction = new Game_Action(user.getBattler());
      testAction.setItemObject(skill);
      const healAmount = testAction.makeDamageValue(mostWoundedAllyBattler, false);

      if (Math.abs(runningBiggestHeal) < Math.abs(healAmount))
      {
        biggestHealSkill = skillId;
        runningBiggestHeal = healAmount;
      }

      if (!firstSkill)
      {
        biggestHealAllSkill = skillId;
        runningBiggestHealAll = healAmount;
        closestFitHealAllSkill = skillId;
        runningClosestFitHealAll = healAmount;
        biggestHealOneSkill = skillId;
        runningBiggestHealOne = healAmount;
        closestFitHealOneSkill = skillId;
        runningClosestFitHealOne = healAmount;
        firstSkill = true;
      }

      if (testAction.isForAll())
      {
        // heal amounts arrive as negative damage (rmmz negates recovery formulas), so a bigger heal
        // is a more-negative number. Compare magnitudes- a raw `<` would pick the weakest heal.
        if (Math.abs(runningBiggestHealAll) < Math.abs(healAmount))
        {
          biggestHealAllSkill = skillId;
          runningBiggestHealAll = healAmount;
        }

        // the deficit is a positive hp amount while heals are negative, so the magnitudes have to be
        // taken before differencing- subtracting directly makes every distance |heal| + deficit,
        // which is monotonic in heal size and degrades "closest fit" into "smallest heal".
        const runningDifference = Math.abs(Math.abs(runningClosestFitHealAll) - actualHpDifference);
        const thisDifference = Math.abs(Math.abs(healAmount) - actualHpDifference);
        if (thisDifference < runningDifference)
        {
          closestFitHealAllSkill = skillId;
          runningClosestFitHealAll = healAmount;
        }
      }

      if (testAction.isForOne())
      {
        // same magnitude comparison as the all-target branch above- see the note there.
        if (Math.abs(runningBiggestHealOne) < Math.abs(healAmount))
        {
          biggestHealOneSkill = skillId;
          runningBiggestHealOne = healAmount;
        }

        // same magnitude-before-differencing rule as the all-target branch above.
        const runningDifference = Math.abs(Math.abs(runningClosestFitHealOne) - actualHpDifference);
        const thisDifference = Math.abs(Math.abs(healAmount) - actualHpDifference);
        if (thisDifference < runningDifference)
        {
          closestFitHealOneSkill = skillId;
          runningClosestFitHealOne = healAmount;
        }
      }
    });

    const skillOptions = [ biggestHealAllSkill, biggestHealOneSkill, closestFitHealAllSkill, closestFitHealOneSkill ];
    bestSkillId = skillOptions[Math.randomInt(skillOptions.length)];

    if (careful)
    {
      if (lowestHpRatio <= 0.40)
      {
        bestSkillId = closestFitHealOneSkill;
      }
      else if (alliesMissingAnyHp > 1 && lowestHpRatio < 0.80)
      {
        bestSkillId = closestFitHealAllSkill;
      }
      else if (alliesMissingAnyHp === 1 && lowestHpRatio < 0.80)
      {
        bestSkillId = closestFitHealOneSkill;
      }
    }

    // a non-careful healer that got this far is necessarily reckless- the trait gate above returns
    // early when neither is set- and the reckless override below reassigns bestSkillId for every
    // case a non-careful tier could have handled. There is deliberately no `else` branch here: one
    // used to exist picking biggest-heal-one/all by wounded-ally count, but every assignment it made
    // was immediately discarded by that override, so it never affected a single decision.
    if (reckless && alliesMissingAnyHp > 0)
    {
      bestSkillId = biggestHealSkill;
    }

    return [ bestSkillId ];
  }
  //endregion leader

  //region follower
  /**
   * Handles how a follower decides its next action while engaged.
   * If a leader is ready, waits for their directive. Otherwise basic attacks.
   * @param {JABS_Battler} battler The follower battler deciding an action.
   * @returns {number[]}
   */
  decideFollowerAi(battler)
  {
    if (this.hasLeaderReady(battler))
    {
      return this.decideFollowerAiByLeader(battler);
    }

    return this.decideFollowerAiBySelf(battler);
  }

  /**
   * Determines whether or not this battler has a leader ready to guide them.
   * @param {JABS_Battler} battler The battler deciding the action.
   * @returns {boolean}
   */
  hasLeaderReady(battler)
  {
    if (!battler.hasLeader()) return false;
    if (!battler.getLeaderBattler()) return false;
    if (!battler.getLeaderBattler().isEngaged()) return false;
    return true;
  }

  /**
   * Allows the leader to decide this follower's next action.
   * @param {JABS_Battler} battler The follower deferring to a leader.
   * @returns {number[]}
   */
  decideFollowerAiByLeader(battler)
  {
    battler.showBalloon(J.ABS.Balloons.Check);

    const leaderDecidedSkillId = battler.getNextLeaderDecidedAction();

    if (!this.isSkillIdValid(leaderDecidedSkillId)) return [];

    return [ leaderDecidedSkillId ];
  }

  /**
   * Allows the follower to decide their own next action.
   * Followers with no leader always basic attack.
   * @param {JABS_Battler} battler The follower deciding for themselves.
   * @returns {number[]}
   */
  decideFollowerAiBySelf(battler)
  {
    const basicAttackSkillId = battler.getEnemyBasicAttack();

    if (!this.isSkillIdValid(basicAttackSkillId)) return [];

    return [ basicAttackSkillId ];
  }
  //endregion follower
}

export default JABS_EnemyAI;
//endregion JABS_EnemyAI