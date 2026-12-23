//region plugin commands
import JABS_FoodChainResolver from '../models/JABS_FoodChainResolver.js';

/**
 * Feeds the party leader one of a food item from the party's bag.
 *
 * This is the seam a story event uses when somebody eats on screen. A Change State cannot stand in for
 * it: a food chain's states only advance when J-ABS applies them, and the food bar only shows a chain the
 * resolver started.
 */
PluginManager.registerCommand(
  J.ABS.EXT.FOOD.Metadata.name,
  'eat-food',
  args =>
  {
    const { itemId } = args;

    // the editor hands every argument over as text, and the database is indexed by number.
    const foodItemId = parseInt(itemId, 10);

    JABS_FoodChainResolver.feedLeader(foodItemId);
  });
//endregion plugin commands