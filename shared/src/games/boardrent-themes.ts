import { msg } from '../i18n';
import { BOARD_RENT_CARDS, BOARD_RENT_SQUARES, type BoardRentDeck } from './boardrent-board';

/*
 * Themes of Board Rent: other names for the same squares and cards. Prices,
 * rents and effects are always those of `boardrent-board.ts`. The look of each
 * theme (icons, colours, the other words) is in the client.
 */

export type BoardRentThemeId = 'classic' | 'japan';

export interface BoardRentTheme {
  label: string;
  /** Name of each square, in the order of the board. */
  squares: readonly string[];
  /** Text of each card, in the order of `BOARD_RENT_CARDS`. */
  cards: Readonly<Record<BoardRentDeck, readonly string[]>>;
  /** Pawns to choose from (more than the players). */
  pawns: number;
}

const classic: BoardRentTheme = {
  label: msg('Classico'),
  squares: BOARD_RENT_SQUARES.map((sq) => sq.name),
  cards: {
    chance: BOARD_RENT_CARDS.chance.map((c) => c.text),
    chest: BOARD_RENT_CARDS.chest.map((c) => c.text),
  },
  pawns: 10,
};

const japan: BoardRentTheme = {
  label: msg('Viaggio in Giappone'),
  squares: [
    msg('Stazione Centrale'),
    msg('Vicolo delle Lanterne'),
    msg('Curiosità del Giappone'),
    msg('Chiosco dei Takoyaki'),
    msg('Offerta al Tempio'),
    msg('Linea Sakura'),
    msg('Parco Ueno'),
    msg('Imprevisti Metropolitani'),
    msg('Libreria Antica'),
    msg('Viale dei Ciliegi'),
    msg('In Attesa / Smarrito nella Metro'),
    msg('Caffè dei Gatti'),
    msg('Mercato del Pesce'),
    msg('Sala Karaoke'),
    msg('Museo degli Origami'),
    msg('Linea Fuji'),
    msg('Mercato dei Fiori'),
    msg('Curiosità del Giappone'),
    msg('Strada dello Shopping'),
    msg("Piazza dell'Orologio"),
    msg('Giardino Zen'),
    msg('Quartiere dei Manga'),
    msg('Imprevisti Metropolitani'),
    msg('Tempio del Vento'),
    msg('Ponte Rosso'),
    msg('Linea Kyoto'),
    msg('Atelier di Ceramica'),
    msg('Teatro Kabuki'),
    msg('Onsen (Terme)'),
    msg('Giardino dei Bonsai'),
    msg('Treno perso! Smarrito nella Metro'),
    msg('Castello del Drago'),
    msg('Terrazza sulla Baia'),
    msg('Curiosità del Giappone'),
    msg('Palazzo delle Arti'),
    msg('Linea Baia'),
    msg('Imprevisti Metropolitani'),
    msg('Torre di Tokyo'),
    msg("Pedaggio dell'Autostrada"),
    msg('Santuario Imperiale'),
  ],
  cards: {
    chance: [
      msg("Vai alla Stazione Centrale! (Incassi 200 Koban d'oro)."),
      msg(
        "Treno perso! Finisci direttamente in Smarrito nella Metro senza passare dalla Stazione Centrale e senza incassare i 200 Koban d'oro.",
      ),
      msg(
        'Mappa della Metro (Esci gratis da Smarrito nella Metro): conserva questa carta finché non ti serve (puoi anche venderla).',
      ),
      msg("Pausa rilassante: vai al Caffè dei Gatti. (Se passi dalla Stazione Centrale, incassa 200 Koban d'oro)."),
      msg("Corri al Santuario Imperiale! (Se passi dalla Stazione Centrale, incassa 200 Koban d'oro)."),
      msg(
        'Treno espresso: avanza fino alla Linea del Treno Proiettile più vicina. Se è libera puoi comprarla; se ha già un proprietario, paga il doppio del normale affitto.',
      ),
      msg('Uscita sbagliata: torna indietro di 3 caselle.'),
      msg("Multa per biglietto dimenticato: paga 15 Koban d'oro."),
      msg("Lanterne accese a festa: la banca ti paga un dividendo di 50 Koban d'oro."),
      msg(
        'Manutenzione insegne e vetrine: paga 25 Koban per ogni Chiosco di Ramen e 100 Koban per ogni Grattacielo Neon che possiedi.',
      ),
      msg("Sei stato eletto Sindaco del Quartiere: paga 50 Koban d'oro a ciascun altro giocatore."),
      msg("La tua mostra d'arte è un successo: incassa 150 Koban d'oro."),
      msg("Passeggiata serale: vai al Ponte Rosso. (Se passi dalla Stazione Centrale, incassa 200 Koban d'oro)."),
      msg(
        'Cambio di binario: avanza fino alla Linea del Treno Proiettile più vicina. Se è libera puoi comprarla; se ha già un proprietario, paga il doppio del normale affitto.',
      ),
      msg(
        "Sosta in città: avanza fino al Mercato del Pesce o alle Onsen (Terme) (il più vicino). Se è libero puoi comprarlo; se ha già un proprietario, tira i dadi e paga 10 volte il risultato in Koban d'oro.",
      ),
      msg("Viaggio veloce: vai alla Linea Sakura. (Se passi dalla Stazione Centrale, incassa 200 Koban d'oro)."),
    ],
    chest: [
      msg("Vai alla Stazione Centrale! (Incassi 200 Koban d'oro)."),
      msg(
        "Treno perso! Finisci direttamente in Smarrito nella Metro senza passare dalla Stazione Centrale e senza incassare i 200 Koban d'oro.",
      ),
      msg(
        'Mappa della Metro (Esci gratis da Smarrito nella Metro): conserva questa carta finché non ti serve (puoi anche venderla).',
      ),
      msg("Errore di cassa al negozio: incassa 200 Koban d'oro."),
      msg("Spese per una visita medica: paga 50 Koban d'oro."),
      msg("Vendita di una stampa ukiyo-e rara: incassa 50 Koban d'oro."),
      msg("Cena di compleanno al ristorante: ricevi 10 Koban d'oro da ogni altro giocatore."),
      msg("Rimborso abbonamento ferroviario: incassa 20 Koban d'oro."),
      msg("Corso di cerimonia del tè: paga 50 Koban d'oro."),
      msg("Eredità di un'antica bottega artigianale: incassa 100 Koban d'oro."),
      msg("Secondo posto alla gara di origami: incassa 10 Koban d'oro."),
      msg(
        'Controllo antisismico e manutenzione: paga 40 Koban per ogni Chiosco di Ramen e 115 Koban per ogni Grattacielo Neon che possiedi.',
      ),
      msg("La tua foto dei ciliegi è virale: incassa 100 Koban d'oro."),
      msg("Acquisto di lanterne e arredi: paga 100 Koban d'oro."),
      msg("Consulenza per un giardino zen: incassa 25 Koban d'oro."),
      msg("Ritorna al Vicolo delle Lanterne (senza incassare i 200 Koban d'oro della Stazione Centrale)."),
    ],
  },
  pawns: 8,
};

export const BOARD_RENT_THEMES: Readonly<Record<BoardRentThemeId, BoardRentTheme>> = { classic, japan };

export const isBoardRentTheme = (id: unknown): id is BoardRentThemeId =>
  typeof id === 'string' && Object.hasOwn(BOARD_RENT_THEMES, id);
