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
      return t`${name}: dadi ${ph({ a: e.dice[0] })}+${ph({ b: e.dice[1] })}, verso ${square}`;
    case 'salary':
      return words.salary(name, money(BOARD_RENT_SALARY));
    case 'buy':
      return t`${name}: acquisto di ${square} per ${amount}`;
    case 'auction':
      return t`Asta per ${square}`;
    case 'won':
      return t`${name}: ${square} vinta all'asta per ${amount}`;
    case 'unsold':
      return t`${square} resta alla banca`;
    case 'rent':
      return t`${name}: affitto di ${square}, ${amount} → ${ph({ owner: nameOf(e.to) })}`;
    case 'spared':
      return words.spared(name, square, nameOf(e.to));
    case 'throw':
      return t`${name}: dadi ${ph({ a: e.dice[0] })}+${ph({ b: e.dice[1] })} per l'affitto`;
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
      return t`${name}: costruzione su ${square}, ora ${ph({ level: words.level(e.level) })}`;
    case 'sell':
      return t`${name}: vendita su ${square}, ora ${ph({ level: words.level(e.level) })}`;
    case 'mortgage':
      return t`${name}: ipoteca su ${square}, +${amount}`;
    case 'redeem':
      return t`${name}: ipoteca tolta da ${square}, -${amount}`;
    case 'raise': {
      const what = [
        e.houses ? words.housesSold(e.houses) : '',
        e.mortgages.length ? t`ipoteca su ${ph({ squares: listNames(e.mortgages.map(squareName)) })}` : '',
      ];
      return t`${name}: ${ph({ what: what.filter(Boolean).join(', ') })}, +${amount}`;
    }
    case 'trade':
      return t`Scambio fatto tra ${name} e ${ph({ other: nameOf(e.to) })}`;
    case 'refused':
      return t`Scambio non riuscito tra ${name} e ${ph({ other: nameOf(e.to) })}`;
    case 'bankrupt':
      return t`${name}: bancarotta!`;
    case 'timeout':
      return t`${name}: tempo scaduto`;
    case 'dealt':
      return t`${name}: in regalo ${ph({ squares: listNames(e.properties.map(squareName)) })}`;
    case 'rents':
      return rentsText(e.laps, e.times);
    case 'redeemed':
      return t`${name}: ipoteca tolta da ${ph({ squares: listNames(e.at.map(squareName)) })}, -${amount}`;
    case 'drawOffer':
      return t`${name}: propone la patta`;
    case 'drawRefused':
      return t`Patta rifiutata: si continua`;
    case 'drawn':
      return t`Patta accettata da tutti`;
  }
}

/** A multiplier of the rents, as "1.5×". */
export const timesText = (times: number) => `${new Intl.NumberFormat(locale()).format(times)}×`;

/** The rents have grown, after everyone completed `laps` laps. */
export const rentsText = (laps: number, times: number) =>
  laps === 1
    ? t`Tutti hanno completato il primo giro: affitti ora a ${ph({ times: timesText(times) })}!`
    : t`Tutti hanno completato ${ph({ laps })} giri: affitti ora a ${ph({ times: timesText(times) })}!`;
