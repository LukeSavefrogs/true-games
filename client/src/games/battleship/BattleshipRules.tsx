import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { BATTLESHIP_FLEET, BATTLESHIP_MAPS, BATTLESHIP_PLACE_SECONDS } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import './battleship.css';

/** Small static sea from rows written top to bottom: # = land, s = ship, x = hit, o = miss. */
function MiniSea({ rows }: { rows: readonly string[] }) {
  const cls: Record<string, string> = { '#': 'land', s: 'ship', x: 'ship hit', o: 'miss' };
  return (
    <div className="rules-bs" style={{ ['--cols' as string]: rows[0].length }} aria-hidden>
      {rows
        .join('')
        .split('')
        .map((c, i) => (
          <span key={i} className={cls[c] ?? ''} />
        ))}
    </div>
  );
}

export function BattleshipRules() {
  const fleet = BATTLESHIP_FLEET.join(', ');
  const placeSeconds = BATTLESHIP_PLACE_SECONDS;
  return (
    <RulesSections
      goal={<p>{t`Affondare tutte le navi dell'avversario prima che lui affondi le tue.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Ognuno ha un mare di <b>10×10</b> caselle, con le colonne da A a J e le righe da 1 a 10, e una flotta di
              cinque navi lunghe {fleet} caselle.
            </Trans>
          </p>
          <p>
            <Trans>
              Prima della battaglia ognuno <b>schiera la flotta</b> di nascosto: scegli una nave e tocca la casella dove
              va la prua, oppure <b>trascinala</b> sul mare (anche per spostarla). Il pulsante <b>Orizzontale</b>/
              <b>Verticale</b> o un <b>doppio tocco</b> sulla nave la ruota. Le navi non possono uscire dalla griglia né
              sovrapporsi. Chi ha fretta usa <b>Posizionamento casuale</b>.
            </Trans>
          </p>
          <p>
            <Trans>
              Da tastiera: con le <b>frecce</b> sposti di una casella la nave su cui sei, con <b>R</b> la ruoti.
            </Trans>
          </p>
          <RulesExample caption={t`Una flotta schierata: le navi stanno in orizzontale o in verticale.`}>
            <MiniSea
              rows={[
                'ssss......',
                '..........',
                '.......s..',
                '.s.....s..',
                '.s.....s..',
                '.s........',
                '.s...sss..',
                '.s........',
                '..........',
                '...ss.....',
              ]}
            />
          </RulesExample>
          <p>
            <Trans>
              Oltre al <b>mare aperto</b> ci sono mappe con delle <b>isole</b>: sulla terraferma non si possono mettere
              navi né sparare. La mappa si sceglie prima della partita, oppure si lascia scegliere al caso.
            </Trans>
          </p>
          <RulesExample
            caption={t`Due mappe con isole: la terraferma (in giallo) è uguale per tutti e due i giocatori.`}
          >
            <MiniSea rows={BATTLESHIP_MAPS.island} />
            <MiniSea rows={BATTLESHIP_MAPS.atoll} />
          </RulesExample>
          <p>
            <Trans>
              Poi, a turno, si spara toccando una casella del mare avversario: se c'è una nave è <b>colpito</b> (✕),
              altrimenti è <b>acqua</b> (•). Quando tutte le caselle di una nave sono colpite, la nave è{' '}
              <b>affondata</b>.
            </Trans>
          </p>
          <RulesExample caption={t`Colpito, colpito... e affondata!`}>
            <MiniSea rows={['....', '.xs.', '..o.']} />
            <RulesArrow />
            <MiniSea rows={['....', '.xx.', '..o.']} />
          </RulesExample>
          <p>{t`Prima della partita si scelgono anche le regole:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Tiro extra su colpo a segno</b> (attivo di base): chi colpisce una nave spara ancora, finché non fa
                acqua. Se è spento, si spara un colpo a testa.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Nascondi le navi rimaste</b>: di solito si vede quali navi dell'avversario sono ancora a galla; con
                questa regola si vede solo quante sono, e quando una nave affonda non si sa quale.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Tempo</b>: senza limiti, oppure pochi secondi per ogni tiro. Se finiscono, si spara in una casella a
                caso; anche per schierare la flotta ci sono {placeSeconds} secondi, poi le navi vengono messe a caso.
              </Trans>
            </li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`Vince chi affonda per primo tutte e cinque le navi dell'avversario.`}</p>
          <p>{t`Online la vittoria fa guadagnare punti in classifica; le partite contro il computer sono solo allenamento.`}</p>
        </>
      }
    />
  );
}
