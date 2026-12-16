//region Game_Event
import TimeConditional from './../_models/TimeConditional.js';
import TimeMapper from './TimeMapper.js';
/**
 * Extends {@link meetsConditions}.<br/>
 * Also includes the custom conditions that relate to time.
 * @param {any} page The page driving this step.
 * @returns {boolean}
 */
J.TIME.Aliased.Game_Event.set('meetsConditions', Game_Event.prototype.meetsConditions);
Game_Event.prototype.meetsConditions = function(page)
{
  // check original conditions.
  // perform original logic.
  const metOtherPageConditions = J.TIME.Aliased.Game_Event.get('meetsConditions')
    .call(this, page);

  // if other conditions aren't met, then TIME conditions don't override that.
  if (!metOtherPageConditions) return false;

  // grab the list of valid comments.
  const commentCommandList = Game_Event.getValidCommentCommandsFromPage(page);

  // there aren't any comments on this event at all.
  if (commentCommandList.length === 0) return true;

  // gather all conditional comments from the comment commands of this event.
  const timeConditionals = Game_Event.toTimeConditionals(commentCommandList);

  // if there are none, then this event is fine to proceed!
  if (timeConditionals.length === 0) return true;

  // determine if all the TIME conditionals are satisfied.
  return timeConditionals.every(Game_Event.timeConditionalMet, this);
};

/**
 * Filters the comment commands to only TIME conditionals- should any exist in the collection.
 * @param {RPG_EventListCommand[]} commentCommandList The comment commands to potentially convert to conditionals.
 * @returns {TimeConditional[]}
 */
Game_Event.toTimeConditionals = function(commentCommandList)
{
  // gather all TIME comments from the comment commands of this event.
  const timeCommentComands = commentCommandList
    .filter(Game_Event.filterCommentCommandsByEventTimeConditional, this);

  // if there are no TIME conditionals available for parsing, don't bother.
  if (timeCommentComands.length === 0) return [];

  // map all the TIME conditionals from the parsed regex.
  return timeCommentComands.map(Game_Event.toTimeConditional, this);
};

/**
 * A filter function for only including comment event commands relevant to TIME.
 * @param {RPG_EventListCommand} command The command being evaluated.
 * @returns {boolean}
 */
Game_Event.filterCommentCommandsByEventTimeConditional = function(command)
{
  // identify the actual comment being evaluated.
  const [ comment, ] = command.parameters;

  // in case the command isn't even valid for comment-validation.
  if (!comment) return false;

  // extract the types of regex we will be considering.
  const {
    MinutePage,
    HourPage,
    DayPage,
    MonthPage,
    YearPage,
    TimeOfDayPage,
    SeasonOfYearPage,
    DayOfWeekPage,
    TimeRangePage,
    MinuteRangePage,
    HourRangePage,
    DayRangePage,
    MonthRangePage,
    YearRangePage,
    FullDateRangePage,
  } = J.TIME.RegExp;
  return [
    MinutePage,
    HourPage,
    DayPage,
    MonthPage,
    YearPage,
    TimeOfDayPage,
    SeasonOfYearPage,
    DayOfWeekPage,
    TimeRangePage,
    MinuteRangePage,
    HourRangePage,
    DayRangePage,
    MonthRangePage,
    YearRangePage,
    FullDateRangePage, ].some(regex => regex.test(comment));
};

/**
 * A filter function for only including comment event commands relevant to TIME.
 * @param {RPG_EventListCommand} command The command being evaluated.
 * @returns {boolean}
 */
Game_Event.filterCommentCommandsByChoiceTimeConditional = function(command)
{
  // identify the actual comment being evaluated.
  const [ comment, ] = command.parameters;

  // in case the command isn't even valid for comment-validation.
  if (!comment) return false;

  // extract the types of regex we will be considering.
  const {
    MinuteChoice,
    HourChoice,
    DayChoice,
    MonthChoice,
    YearChoice,
    TimeOfDayChoice,
    SeasonOfYearChoice,
    DayOfWeekChoice,
    TimeRangeChoice,
    MinuteRangeChoice,
    HourRangeChoice,
    DayRangeChoice,
    MonthRangeChoice,
    YearRangeChoice,
    FullDateRangeChoice,
  } = J.TIME.RegExp;
  return [
    MinuteChoice,
    HourChoice,
    DayChoice,
    MonthChoice,
    YearChoice,
    TimeOfDayChoice,
    SeasonOfYearChoice,
    DayOfWeekChoice,
    TimeRangeChoice,
    MinuteRangeChoice,
    HourRangeChoice,
    DayRangeChoice,
    MonthRangeChoice,
    YearRangeChoice,
    FullDateRangeChoice, ].some(regex => regex.test(comment));
};

/**
 * Converts a known comment event command into a conditional for TIME control.
 * @param {RPG_EventListCommand} commentCommand The comment command to parse into a conditional.
 * @returns {TimeConditional}
 */
Game_Event.toTimeConditional = function(commentCommand)
{
  // shorthand the comment into a variable.
  const [ comment, ] = commentCommand.parameters;

  // the kinds of conditional, and the order they are tested in, belong to TimeMapper- it owns every
  // mapper this used to name one by one, and it is where a plugin registers a conditional of its own.
  const conditional = TimeMapper.toConditional(comment);

  // a comment reaching here has already been identified as a TIME tag, so failing to parse it means
  // the tag and the table that reads it have drifted apart. say so rather than silently handing back
  // an empty conditional that would evaluate as an unmet requirement forever.
  if (conditional === null)
  {
    Diagnostics.warn(__PLUGIN_NAME__, `a time conditional was not generated for an identified TIME tag; ${comment}`);
    return new TimeConditional();
  }

  return conditional;
};

/**
 * Evaluates a {@link TimeConditional} to see if its requirements are currently met.
 * @param {TimeConditional} timeConditional The TIME conditional to evaluate satisfaction of.
 * @returns {boolean}
 */
Game_Event.timeConditionalMet = function(timeConditional)
{
  // if this is a full date range, then use the full date range checking functionality.
  if (timeConditional.isFullDateRange) return Game_Event._timeConditionalFullDateRangeMet(timeConditional);

  // if this is a time range, then use the time range checking functionality.
  if (timeConditional.isTimeRange) return Game_Event._timeConditionalTimeRangeMet(timeConditional);

  // otherwise, use the direct checking.
  return Game_Event._timeConditionalDirectMet(timeConditional);
};

/**
 * Determines if the conditional comparison was equal.
 * @param {TimeConditional} timeConditional The time conditional driving this step.
 * @returns {boolean}
 * @private
 */
Game_Event._timeConditionalDirectMet = function(timeConditional)
{
  // grab the current time snapshot.
  const currentTime = $gameTime.currentTime();

  // extract the various data points from the conditional.
  const {
    years,
    months,
    days,
    hours,
    minutes,
    seconds,
    timeOfDay,
    seasonOfYear,
    dayOfWeek,
  } = timeConditional;

  // validate if the data points are something other than -1, that they match.
  if (years !== -1 && years !== currentTime.years) return false;
  if (months !== -1 && months !== currentTime.months) return false;
  if (days !== -1 && days !== currentTime.days) return false;
  if (hours !== -1 && hours !== currentTime.hours) return false;
  if (minutes !== -1 && minutes !== currentTime.minutes) return false;
  if (seconds !== -1 && seconds !== currentTime.seconds) return false;
  if (timeOfDay !== -1 && timeOfDay !== currentTime._timeOfDayId) return false;
  if (seasonOfYear !== -1 && seasonOfYear !== currentTime._seasonOfYearId) return false;

  // the weekday is derived from the date rather than stored on the snapshot, so it is asked for.
  if (dayOfWeek !== -1 && dayOfWeek !== currentTime.dayOfWeekId()) return false;

  // everything that isn't -1 must match, so conditional met!
  return true;
};

/**
 * Determines if the current time was within the conditional time range.
 * @param {TimeConditional} timeConditional The time conditional driving this step.
 * @returns {boolean}
 * @private
 */
Game_Event._timeConditionalTimeRangeMet = function(timeConditional)
{
  // grab the current time snapshot.
  const {
    years,
    months,
    days
  } = $gameTime.currentTime();

  // extract the start and end ranges for time comparison.
  const {
    startRange,
    endRange
  } = timeConditional;

  // identify the hour markers.
  const startHour = startRange.at(0);
  const endHour = endRange.at(0);

  // if the end hour is less than the starting hour, then its intended to be overnight.
  const isOvernight = startHour > endHour;

  // identify the minute markers.
  const startMinute = startRange.at(1);
  const endMinute = endRange.at(1);

  // if the end minute is less than the starting minute, then its intended to be the next hour.
  const isOverhour = startMinute > endMinute;

  // build a starting date based on the "start" time.
  const fakeStartTimeArray = [ years, months - 1, days, startHour, startMinute, 0 ];
  const fakeStartDate = new Date(...fakeStartTimeArray);

  // build an ending date based on "end" time.
  const fakeEndTimeArray = [ years, months - 1, days, endHour, endMinute, 0 ];
  let fakeEndDate = new Date(...fakeEndTimeArray);

  // if the time difference translates to overnight, then add a day.
  if (isOvernight)
  {
    // NOTE: addDays hands back a new date rather than mutating in place, unlike addHours below, so
    // its result has to be captured. discarding it left overnight ranges ending before they began,
    // which made a range like 22-6 an empty window that could never be satisfied.
    fakeEndDate = fakeEndDate.addDays(1);
  }

  // if the time difference translates to the next hour, then add an hour.
  if (isOverhour)
  {
    fakeEndDate.addHours(1);
  }

  // the window built above is the one that OPENS today. for a range inside a single day that is the
  // only window there is, so the answer is simply whether we are in it.
  if (isOvernight === false)
  {
    return $gameTime.currentTime()
      .isBetweenDates(fakeStartDate, fakeEndDate);
  }

  // an overnight range is different: at any moment there are two of its windows in play, and being
  // inside either one satisfies it. Once past midnight we are no longer before the window that opens
  // this evening - we are in the tail of the one that opened last night, and only shifting the whole
  // span back a day can see it. Checking today's alone is what put every torch out at midnight.
  if ($gameTime.currentTime()
    .isBetweenDates(fakeStartDate, fakeEndDate))
  {
    return true;
  }

  // the same window, as it stood when it opened yesterday.
  const yesterdayStartDate = fakeStartDate.addDays(-1);
  const yesterdayEndDate = fakeEndDate.addDays(-1);

  return $gameTime.currentTime()
    .isBetweenDates(yesterdayStartDate, yesterdayEndDate);
};

/**
 * Determines if the current full date time was within the conditional full date time range.
 * @param {TimeConditional} timeConditional The time conditional driving this step.
 * @returns {boolean}
 * @private
 */
Game_Event._timeConditionalFullDateRangeMet = function(timeConditional)
{
  // grab the current time snapshot.
  const currentSnapshot = $gameTime.currentTime();

  // build snapshots based on the start and end range.
  const startSnapshot = $gameTime.toTimeSnapshot(timeConditional.startRange);
  const endSnapshot = $gameTime.toTimeSnapshot(timeConditional.endRange);

  return currentSnapshot.isBetweenSnapshots(startSnapshot, endSnapshot);
};
//endregion Game_Event