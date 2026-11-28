//region Window_ClassActorRibbon
/**
 * The class scene's ribbon: the face of whoever's classes are listed, and their name beside it, the way the other
 * actor scenes name whoever they show.
 */
class Window_ClassActorRibbon
  extends Window_ActorRibbon
{
  /**
   * Extends {@link Window_ActorRibbon#drawContent}.<br/>
   * Also names the actor beside their face.
   */
  drawContent()
  {
    // perform original logic, which draws the face.
    super.drawContent();

    // and name them beside it.
    this.drawActorName();
  }
}

export default Window_ClassActorRibbon;
//endregion Window_ClassActorRibbon