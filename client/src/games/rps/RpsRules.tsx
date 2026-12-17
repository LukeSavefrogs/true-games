import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { RPS_CLASSIC, RPS_EXTENDED, RPS_TIMER_SECONDS } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { BeatsChart, SignIcon } from './signs';
import './rps.css';

export function RpsRules() {
  const seconds = RPS_TIMER_SECONDS;
  return (
    <RulesSections
      goal={<p>{t`Battere l'avversario scegliendo il simbolo giusto, round dopo round.`}</p>}
      play={
        <>
          <p>
            <Trans>
              A ogni round tutti e due scelgono <b>in segreto</b> un simbolo: dell'avversario vedi solo che ha scelto.
              Quando avete confermato, al grido di «Sasso… Carta… Forbice!» i simboli si scoprono insieme.
            </Trans>
          </p>
          <BeatsChart signs={RPS_CLASSIC} />
          <RulesExample caption={t`Sasso rompe Forbice: il round è tuo.`}>
            <SignIcon sign="rock" className="win" />
            <SignIcon sign="scissors" className="lose" />
          </RulesExample>
          <p>{t`Con lo stesso simbolo il round è pari e si ripete, senza contare.`}</p>

          <h4>{t`Lucertola & Spock`}</h4>
          <p>
            <Trans>
              Si aggiungono <b>Lucertola</b> e <b>Spock</b>: con 5 simboli ognuno ne batte due e perde con gli altri
              due, così i pareggi sono più rari.
            </Trans>
          </p>
          <BeatsChart signs={RPS_EXTENDED} />

          <h4>{t`Opzioni prima della partita`}</h4>
          <ul>
            <li>
              <Trans>
                <b>Lunghezza</b>: al meglio di 3 round (vince chi ne vince 2), di 5 (3 vinti) o di 7 (4 vinti).
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Vittorie consecutive</b>: vince chi vince 2 o 3 round di fila. Se perdi un round la tua serie riparte
                da zero; un pareggio non la interrompe.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Divieto di ripetizione</b>: non puoi giocare lo stesso simbolo per due round di fila (anche dopo un
                pareggio). Il simbolo appena usato resta disattivato per un round.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Senza limiti</b> di tempo, oppure <b>a tempo</b>: {seconds} secondi per scegliere, poi viene giocato
                un simbolo a caso tra quelli disponibili.
              </Trans>
            </li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`Vince la partita chi arriva per primo ai round richiesti (o alla serie di vittorie di fila).`}</p>
          <p>{t`Le partite online assegnano i punti in classifica. Quelle contro il computer sono solo allenamento.`}</p>
        </>
      }
    />
  );
}
