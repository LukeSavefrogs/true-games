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
        <p>{t`Comprare proprietà, costruirci sopra e far pagare l'affitto agli altri, fino a restare l'unico in gioco.`}</p>
      }
      play={
        <>
          <p>
            {t`Si gioca da 2 a 6, ognuno parte con ${ph({ cash: money(BOARD_RENT_CASH) })}. A turno lanci i due dadi e muovi la pedina. Ogni volta che passi dal Via! ritiri ${salary}.`}
          </p>
          <p>
            {t`Prima di iniziare ognuno sceglie pedina e colore: quelli scelti da un altro giocatore non si possono prendere.`}
          </p>
          <ul>
            <li>
              <Trans>
                <b>Doppio</b>: tiri ancora, ma al terzo doppio di fila vai in prigione.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Proprietà libera</b>: la compri al suo prezzo, oppure va all'asta tra tutti. Ogni offerta fa
                ripartire {seconds} secondi per rilanciare.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Proprietà di un altro</b>: paghi l'affitto solo se ti ci fermi sopra, e mai se è ipotecata.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Stazioni</b>: l'affitto cresce con quante ne ha il proprietario ({stations}).
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Società</b>: l'affitto è {one} volte i dadi, {two} volte se il proprietario le ha entrambe.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Imprevisti e Probabilità</b>: peschi una carta e fai quello che dice.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Prigione</b>: esci con un doppio, pagando {fee} o con la carta. Al tentativo numero {tries} senza
                doppio paghi e ti muovi. Chi ci passa sopra è solo in transito. Finché sei dentro non incassi affitti:
                le tue proprietà hanno le sbarre.
              </Trans>
            </li>
          </ul>
          <p>
            {t`All'asta, con «Rilancia…» scrivi la cifra che vuoi offrire: intanto il tempo si ferma, fino a ${hold} secondi, e gli altri aspettano. Puoi farlo una volta per ogni offerta.`}
          </p>
          <h4>{t`Costruire`}</h4>
          <p>
            {t`Con tutte le proprietà di un colore l'affitto dei terreni raddoppia e puoi costruire: fino a 4 case, poi l'albergo, sempre in modo uniforme nel gruppo. Alla banca le rivendi a metà prezzo. Se nelle opzioni avete scelto di costruire solo dove ci si ferma, conta la casella del tuo ultimo lancio e non serve essere uniformi. Tocca una casella per vedere il contratto con tutti gli affitti.`}
          </p>
          <h4>{t`Scambi`}</h4>
          <p>
            {t`Nel tuo turno puoi proporre fino a ${trades} scambi di soldi, proprietà e uscite gratis di prigione. Chi ne riceve uno può accettare, rifiutare o rilanciare cambiando soldi e proprietà. I gruppi con delle case non si scambiano.`}
          </p>
          <h4>{t`Ipoteche e debiti`}</h4>
          <p>
            {t`Un'ipoteca ti dà metà del prezzo, se sul gruppo non ci sono case. Per toglierla paghi il 10% in più. Se non riesci a pagare un debito nemmeno vendendo e ipotecando tutto vai in bancarotta: quello che hai passa a chi dovevi pagare, oppure torna libero, come avete scelto nelle opzioni. Con un limite di tempo, va in bancarotta anche chi salta ${skips} turni di fila.`}
          </p>
          <p>
            {t`Da «Vendi e ipoteca», nelle tue proprietà, scegli più case e ipoteche e le confermi insieme. Puoi farlo anche quando non hai abbastanza soldi per comprare la proprietà su cui ti sei fermato.`}
          </p>
          <p>
            {t`Con «Togli ipoteche» ne togli più di una insieme: vedi il totale e confermi solo se hai i soldi per tutte.`}
          </p>
          <h4>{t`Temi`}</h4>
          <p>
            {t`Con «Scegli tema» il tabellone cambia nomi e aspetto, le regole no. Nel Regno dei Dolci si paga in Gocce di cioccolato, le case sono Cupcake, gli alberghi Torte nuziali a 3 piani, le stazioni mezzi di consegna e la prigione è il Frigo.`}
          </p>
          <p>
            {t`Nell'Arcade Retrogame si paga in Gettoni, le case sono Cabinati, gli alberghi Sale Giochi, le stazioni Warp Zone e la prigione è il Game Over.`}
          </p>
          <p>
            {t`Nel Viaggio in Giappone si paga in yen, le case sono Chioschi di Ramen, gli alberghi Grattacieli Neon, le stazioni Linee del Treno Proiettile e la prigione è Smarrito nella Metro.`}
          </p>
          <h4>{t`Partita veloce`}</h4>
          <p>
            {t`Due opzioni accorciano la partita, anche in due. Con «Assegna casualmente metà delle proprietà» metà delle proprietà va gratis ai giocatori fin dall'inizio, lo stesso numero a testa. Con «Affitti progressivi» gli affitti diventano 1,5 volte quando tutti hanno fatto un giro, e il doppio dopo 5 giri.`}
          </p>
        </>
      }
      win={
        <>
          <p>{t`Vince l'ultimo giocatore che non è andato in bancarotta.`}</p>
          <p>
            {t`Con «Proponi patta» chiedi agli altri di chiudere la partita in pareggio: finisce solo se accettano tutti. Dopo ogni proposta aspetti ${gap} turni prima di farne un'altra.`}
          </p>
        </>
      }
    />
  );
}
