import { ph, plural, t } from '@lingui/core/macro';
import {
  BOARD_RENT_CARDS,
  BOARD_RENT_HOTEL,
  BOARD_RENT_SALARY,
  BOARD_RENT_SQUARES,
  type BoardRentEvent,
} from '@veroplay/shared';
import { listNames, locale, tr } from '../../i18n';
import { money, squareName } from './BoardRentBoard';

/** "3 houses" or "hotel". */
export const levelText = (level: number) =>
  level === BOARD_RENT_HOTEL ? t`albergo` : plural(level, { 0: 'nessuna casa', one: '# casa', other: '# case' });

/** An event in a few words, starting with the player: it reads well with "You" too. */
export function eventText(e: BoardRentEvent, nameOf: (player: number) => string): string {
  const name = 'player' in e ? nameOf(e.player) : '';
  const square = 'at' in e && typeof e.at === 'number' ? squareName(e.at) : '';
  const amount = 'amount' in e ? money(e.amount) : '';
  switch (e.kind) {
    case 'roll':
      return t`${name}: dadi ${ph({ a: e.dice[0] })}+${ph({ b: e.dice[1] })}, verso ${square}`;
    case 'salary':
      return t`${name}: passaggio dal Via!, +${ph({ amount: money(BOARD_RENT_SALARY) })}`;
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
      return t`${name}: niente affitto per ${square}, ${ph({ owner: nameOf(e.to) })} in prigione`;
    case 'throw':
      return t`${name}: dadi ${ph({ a: e.dice[0] })}+${ph({ b: e.dice[1] })} per l'affitto`;
    case 'tax':
      return t`${name}: ${square}, -${amount}`;
    case 'card':
      return t`${name}: ${ph({ deck: deckName(e.deck) })}. ${ph({ text: tr(BOARD_RENT_CARDS[e.deck][e.card].text) })}`;
    case 'jailed':
      return t`${name}: in prigione`;
    case 'stuck':
      return t`${name}: dadi ${ph({ a: e.dice[0] })}+${ph({ b: e.dice[1] })}, ancora in prigione`;
    case 'freed':
      if (e.how === 'double') return t`${name}: fuori di prigione con un doppio`;
      return e.how === 'fee' ? t`${name}: fuori di prigione a pagamento` : t`${name}: fuori di prigione con la carta`;
    case 'build':
      return t`${name}: costruzione su ${square}, ora ${ph({ level: levelText(e.level) })}`;
    case 'sell':
      return t`${name}: vendita su ${square}, ora ${ph({ level: levelText(e.level) })}`;
    case 'mortgage':
      return t`${name}: ipoteca su ${square}, +${amount}`;
    case 'redeem':
      return t`${name}: ipoteca tolta da ${square}, -${amount}`;
    case 'raise': {
      const what = [
        e.houses ? plural(e.houses, { one: '# casa venduta', other: '# case vendute' }) : '',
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

/** Name of a deck, from its squares. */
export const deckName = (deck: 'chance' | 'chest') =>
  tr(BOARD_RENT_SQUARES.find((sq) => sq.kind === 'card' && sq.deck === deck)!.name);
