import { ph, t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import {
  BOARD_RENT_BID_MS,
  BOARD_RENT_CASH,
  BOARD_RENT_DRAW_GAP,
  BOARD_RENT_HOLD_MS,
  BOARD_RENT_JAIL_FEE,
  BOARD_RENT_JAIL_TRIES,
  BOARD_RENT_MAX_SKIPS,
  BOARD_RENT_MAX_TRADES,
  BOARD_RENT_SALARY,
  BOARD_RENT_STATION_RENT,
  BOARD_RENT_UTILITY_RENT,
} from '@veroplay/shared';
import { RulesSections } from '../../components/RulesLayout';
import { skinOf } from './skins';

export function BoardRentRules() {
  const { money } = skinOf('classic');
  const fee = money(BOARD_RENT_JAIL_FEE);
  const tries = BOARD_RENT_JAIL_TRIES;
  const salary = money(BOARD_RENT_SALARY);
  const seconds = BOARD_RENT_BID_MS / 1000;
  const stations = BOARD_RENT_STATION_RENT.map(money).join(', ');
  const [one, two] = BOARD_RENT_UTILITY_RENT;
  const trades = BOARD_RENT_MAX_TRADES;
  const skips = BOARD_RENT_MAX_SKIPS;
  const hold = BOARD_RENT_HOLD_MS / 1000;
  const gap = BOARD_RENT_DRAW_GAP;
  return (
    <RulesSections
      goal={
        <p>{t`Buy properties, build on them and charge the others rent, until you are the only one left in the game.`}</p>
      }
      play={
        <>
          <p>
            {t`For 2 to 6 players, each starting with ${ph({ cash: money(BOARD_RENT_CASH) })}. On your turn you roll the two dice and move your pawn. Every time you pass Go! you collect ${salary}.`}
          </p>
          <p>
            {t`Before starting, everyone chooses a pawn and a colour: those chosen by another player can't be taken.`}
          </p>
          <ul>
            <li>
              <Trans>
                <b>Double</b>: you roll again, but the third double in a row sends you to prison.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Unowned property</b>: you buy it at its price, or it goes to auction among everyone. Each bid
                restarts {seconds} seconds to raise.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Someone else's property</b>: you pay rent only if you stop on it, and never if it's mortgaged.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Stations</b>: the rent grows with how many the owner has ({stations}).
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Companies</b>: the rent is {one} times the dice, {two} times if the owner has both.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Chance and Chest</b>: you draw a card and do what it says.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Prison</b>: you leave with a double, by paying {fee} or with the card. At try number {tries} without
                a double you pay and move. Who passes over it is just passing by. While you are inside you collect no
                rent: your properties have bars.
              </Trans>
            </li>
          </ul>
          <p>
            {t`At an auction, with “Raise…” you write the amount you want to bid: meanwhile the time stops, for up to ${hold} seconds, and the others wait. You can do it once for every bid.`}
          </p>
          <h4>{t`Building`}</h4>
          <p>
            {t`With all the properties of a colour the rent of bare land doubles and you can build: up to 4 houses, then the hotel, always evenly in the group. The bank buys them back at half price. If you chose in the options to build only where you stop, the square of your last roll counts and you don't need to build evenly. Tap a square to see the contract with all the rents.`}
          </p>
          <h4>{t`Trades`}</h4>
          <p>
            {t`In your turn you can propose up to ${trades} trades of money, properties and free exits from prison. Who gets one can accept, refuse or make a counter-offer with different money and properties. Groups with houses can't be traded.`}
          </p>
          <h4>{t`Mortgages and debts`}</h4>
          <p>
            {t`A mortgage gives you half the price, if there are no houses on the group. To redeem it you pay 10% more. If you can't pay a debt even by selling and mortgaging everything you go bankrupt: what you have goes to whoever you owed, or is free again, as chosen in the options. With a time limit, whoever skips ${skips} turns in a row goes bankrupt too.`}
          </p>
          <p>
            {t`With “Sell and mortgage”, among your properties, you pick several houses and mortgages and confirm them together. You can also do it when you don't have enough money to buy the property you stopped on.`}
          </p>
          <p>
            {t`With “Lift mortgages” you lift several at once: you see the total and can confirm only if you have the money for all of them.`}
          </p>
          <h4>{t`Themes`}</h4>
          <p>
            {t`With “Choose a theme” the board changes its names and look, not its rules. In the Kingdom of Sweets you pay in Chocolate Drops, houses are Cupcakes, hotels are 3-tier Wedding Cakes, stations are delivery vehicles and the prison is the Fridge.`}
          </p>
          <p>
            {t`In Retro Arcade you pay in Tokens, houses are Cabinets, hotels are Arcades, stations are Warp Zones and the prison is Game Over.`}
          </p>
          <p>
            {t`In the Journey to Japan you pay in yen, houses are Ramen Stalls, hotels are Neon Skyscrapers, stations are Bullet Train Lines and the prison is Lost in the Metro.`}
          </p>
          <p>
            {t`In the Enchanted Forest you pay in Golden Acorns, houses are Mushroom Cottages, hotels are Tree Houses, stations are trails and bridges and the prison is the Cobweb.`}
          </p>
          <p>
            {t`In the Italy theme you pay in Lire, houses are Trattorias, hotels are Historic Palaces, stations are Transports and the prison is Stuck in Traffic.`}
          </p>
          <h4>{t`Quick game`}</h4>
          <p>
            {t`Two options make the game shorter, also with two players. With “Deal half the properties at random” half the properties go to the players for free from the start, the same number each. With “Progressive rents” rents become 1.5 times as much once everyone has completed a lap, and double after 5 laps.`}
          </p>
        </>
      }
      win={
        <>
          <p>{t`The last player who hasn't gone bankrupt wins.`}</p>
          <p>
            {t`With “Offer a draw” you ask the others to end the game in a tie: it ends if more than half of the players agree, you included. After each offer you wait ${gap} turns before making another one.`}
          </p>
        </>
      }
    />
  );
}
