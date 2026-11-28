//region plugin metadata
/**
 * The metadata for J-Classes-Aptitude: whether classes sell their skills, rather than teach them as AP is earned.
 */
class J_ClassAptPluginMetadata
  extends PluginMetadata
{
  /**
   * Constructor.
   * @param {string} name The name of this plugin.
   * @param {string} version The version of this plugin.
   */
  constructor(name, version)
  {
    super(name, version);
  }

  /**
   * Extends {@link #postInitialize}.<br>
   * Includes translation of plugin parameters.
   */
  postInitialize()
  {
    // perform original logic.
    super.postInitialize();

    // initialize this plugin from configuration.
    this.initializeMetadata();
  }

  /**
   * Initializes the metadata associated with this plugin.
   */
  initializeMetadata()
  {
    /**
     * Whether classes sell their skills for the AP banked with them, rather than teaching each one as AP fills it.
     * Off unless the game turns it on, which leaves classes teaching the way every other aptitude source does.
     * @type {boolean}
     */
    this.buyClassSkills = this.parsedPluginParameters['buy-class-skills'] === 'true';
  }
}

export default J_ClassAptPluginMetadata;
//endregion plugin metadata