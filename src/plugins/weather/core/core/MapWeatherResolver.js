//region MapWeatherResolver
import WeatherPresets from './WeatherPresets.js';

/**
 * Decides what a given map's weather actually is.
 *
 * Every map answers the same question in one of four ways, and the whole design rests on the fourth
 * one being *automatic* rather than *empty*:
 *
 * | The note says | What happens |
 * |---|---|
 * | `<noWeather>` | nothing, whatever the sky is doing |
 * | `<weather:motes>` | that look, at the strength the map names, or moderate when it names none |
 * | nothing, and there is no sky | nothing |
 * | nothing, and there is sky | whatever the sky is doing, strength and all |
 *
 * **Nothing here inherits from anywhere.** A map's weather is a property of that map, resolved fresh
 * on arrival, so it can never depend on the route the player took to get there. That is worth saying
 * out loud because the obvious alternative - letting weather carry across a transfer - reads as
 * simpler and is not: it makes a connecting corridor look different depending on which end you came
 * in from, and it forces every room next to an unusual one to re-assert normality on the way out.
 *
 * The same holds for strength. A map that names its own look owns how hard it comes down, too, so
 * nothing about an authored place is left to chance. Only a map that leaves its weather to the sky
 * rises and falls with it.
 */
class MapWeatherResolver
{
  /**
   * The strength an authored look runs at when its map names none.
   *
   * The middle rung of every look's ladder, so a look tuned to read well at its moderate stop reads
   * exactly as tuned. The same everywhere, indoors and out: a cave's drifting motes and a field's
   * snow both hold here until their map says otherwise.
   * @type {string}
   */
  static DefaultIntensity = WeatherPresets.Intensities.Moderate;

  /**
   * Resolves the look and strength a map should be drawn with.
   * @param {{suppressed: boolean, preset: ?string, intensity: ?string, hasSky: boolean}} declaration
   * What the map said.
   * @param {?{preset: string, intensity: string}} sky What the sky is doing, or null when nothing
   * is driving one - which is the ordinary state of this plugin running without its time extension.
   * @returns {?{preset: string, intensity: string}} What to draw, or null to draw nothing.
   */
  static resolve(declaration, sky)
  {
    // an explicit opt-out outranks everything, including a sky with opinions.
    if (declaration.suppressed === true) return null;

    // an authored look applies wherever it was authored - sky or no sky, indoors or out. somebody
    // typed it on purpose and there is no reading of that which means "unless".
    if (declaration.preset !== null)
    {
      return {
        preset: declaration.preset,
        intensity: MapWeatherResolver.intensityFor(declaration, sky),
      };
    }

    // nothing was authored, so the sky is the only thing left that could have an opinion - and a
    // place with a roof over it cannot see one.
    if (declaration.hasSky === false) return null;

    // nor can a game where nothing is driving the sky in the first place.
    if (sky === null) return null;

    return {
      preset: sky.preset,
      intensity: sky.intensity,
    };
  }

  /**
   * How strongly an authored look runs.
   *
   * The sky is never read here: a map that named its own look decided its strength along with it.
   * It still arrives as an argument so that anything extending this keeps the whole picture.
   * @param {{suppressed: boolean, preset: ?string, intensity: ?string, hasSky: boolean}} declaration
   * What the map said.
   * @param {?{preset: string, intensity: string}} _sky What the sky is doing, or null.
   * @returns {string} One of {@link WeatherPresets.Intensities}.
   */
  static intensityFor(declaration, _sky)
  {
    // a strength the map names is the one it runs at, sky or no sky.
    if (declaration.intensity !== null) return declaration.intensity;

    // a look named without a strength holds its middle rung rather than leaving it to chance.
    return MapWeatherResolver.DefaultIntensity;
  }

  /**
   * Reads what a map's note box has to say about its weather.
   *
   * Sky visibility is read from `noToneChange` rather than from a tag of this plugin's own, because
   * "can you see the sky from here" is one question and two plugins need the answer. Asking it twice
   * guarantees two answers that eventually disagree, and the map that disagrees will be the one
   * nobody looks at for a year.
   * @param {rm.types.Map} dataMap The map being arrived at.
   * @returns {{suppressed: boolean, preset: ?string, intensity: ?string, hasSky: boolean}}
   */
  static declarationFor(dataMap)
  {
    const suppressed = RPGManager.checkForBooleanFromNoteByRegex(dataMap, J.WEATHER.RegExp.NoWeather);
    const preset = RPGManager.getStringFromNoteByRegex(dataMap, J.WEATHER.RegExp.Weather, true);
    const intensity = MapWeatherResolver.namedIntensityOf(dataMap);

    // the tag's mere presence is the opt-out; RMMZ hands back `true` for a bare `<noToneChange>`.
    const hasSky = Boolean(dataMap.meta['noToneChange']) === false;

    return {
      suppressed,
      preset,
      intensity,
      hasSky,
    };
  }

  /**
   * The strength a map's note names for its own look.
   *
   * The tag matches without regard to case, so `Heavy` and `heavy` are one strength; the rungs
   * themselves are lowercase, which is how every look's stops are keyed.
   * @param {rm.types.Map} dataMap The map being arrived at.
   * @returns {?string} One of {@link WeatherPresets.Intensities}, or null when the map names none.
   */
  static namedIntensityOf(dataMap)
  {
    const named = RPGManager.getStringFromNoteByRegex(dataMap, J.WEATHER.RegExp.WeatherIntensity, true);

    // most maps name no strength, and that is the default rather than a fault.
    if (named === null) return null;

    return named.toLowerCase();
  }
}

export default MapWeatherResolver;
//endregion MapWeatherResolver