import { ph, t } from '@lingui/core/macro';
import { BOARD_RENT_SALARY, type BoardRentEvent } from '@veroplay/shared';
import { listNames, locale } from '../../i18n';
import type { BoardRentSkin } from './skins';

/** An event in a few words, starting with the player: it reads well with "You" too. */
export function eventText(
  e: BoardRentEvent,
  nameOf: (player: number) => string,
  { money, squareName, deckName, cardText, words }: BoardRentSkin,
): string {
  const name = 'player' in e ? nameOf(e.player) : '';
  const square = 'at' in e && typeof e.at === 'number' ? squareName(e.at) : '';
  const amount = 'amount' in e ? money(e.amount) : '';
  switch (e.kind) {
    case 'roll':
      return t`${name}: dice ${ph({ a: e.dice[0] })}+${ph({ b: e.dice[1] })}, to ${square}`;
    case 'salary':
      return words.salary(name, money(BOARD_RENT_SALARY));
    case 'buy':
      return t`${name}: purchase of ${square} for ${amount}`;
    case 'auction':
      return t`Auction for ${square}`;
    case 'won':
      return t`${name}: ${square} won at auction for ${amount}`;
    case 'unsold':
      return t`${square} stays with the bank`;
    case 'rent':
      return t`${name}: rent for ${square}, ${amount} → ${ph({ owner: nameOf(e.to) })}`;
    case 'spared':
      return words.spared(name, square, nameOf(e.to));
    case 'throw':
      return t`${name}: dice ${ph({ a: e.dice[0] })}+${ph({ b: e.dice[1] })} for the rent`;
    case 'tax':
      return t`${name}: ${square}, -${amount}`;
    case 'card':
      return t`${name}: ${ph({ deck: deckName(e.deck) })}. ${ph({ text: cardText(e.deck, e.card) })}`;
    case 'jailed':
      return words.jailed(name);
    case 'stuck':
      return words.stuck(name, e.dice);
    case 'freed':
      return words.freed(name, e.how);
    case 'build':
      return t`${name}: building on ${square}, now ${ph({ level: words.level(e.level) })}`;
    case 'sell':
      return t`${name}: sale on ${square}, now ${ph({ level: words.level(e.level) })}`;
    case 'mortgage':
      return t`${name}: mortgage on ${square}, +${amount}`;
    case 'redeem':
      return t`${name}: ${square} redeemed, -${amount}`;
    case 'raise': {
      const what = [
        e.houses ? words.housesSold(e.houses) : '',
        e.mortgages.length ? t`mortgage on ${ph({ squares: listNames(e.mortgages.map(squareName)) })}` : '',
      ];
      return t`${name}: ${ph({ what: what.filter(Boolean).join(', ') })}, +${amount}`;
    }
    case 'trade':
      return t`Trade made: ${name} and ${ph({ other: nameOf(e.to) })}`;
    case 'refused':
      return t`Trade not made: ${name} and ${ph({ other: nameOf(e.to) })}`;
    case 'bankrupt':
      return t`${name}: bankrupt!`;
    case 'resigned':
      return t`${name}: resigns`;
    case 'timeout':
      return t`${name}: time's up`;
    case 'dealt':
      return t`${name}: given ${ph({ squares: listNames(e.properties.map(squareName)) })}`;
    case 'rents':
      return rentsText(e.laps, e.times);
    case 'redeemed':
      return t`${name}: mortgage lifted from ${ph({ squares: listNames(e.at.map(squareName)) })}, -${amount}`;
    case 'drawOffer':
      return t`${name}: offers a draw`;
    case 'drawRefused':
      return t`Draw refused: the game goes on`;
    case 'drawn':
      return t`Draw accepted: the game is over`;
  }
}

/** A multiplier of the rents, as "1.5×". */
export const timesText = (times: number) => `${new Intl.NumberFormat(locale()).format(times)}×`;

/** The rents have grown, after everyone completed `laps` laps. */
export const rentsText = (laps: number, times: number) =>
  laps === 1
    ? t`Everyone has completed the first lap: rents now at ${ph({ times: timesText(times) })}!`
    : t`Everyone has completed ${ph({ laps })} laps: rents now at ${ph({ times: timesText(times) })}!`;
