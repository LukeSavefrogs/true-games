import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { MOLE_BUNNY_PENALTY, MOLE_COMBO_MAX, MOLE_COMBO_STEP, MOLE_LIVES, MOLE_LIVES_STEP } from '@veroplay/shared';
import { RulesSections } from '../../components/RulesLayout';
import { Legend } from './Legend';
import './mole.css';

export function RulesMole() {
  return (
    <RulesSections
      goal={
        <p>{t`Acchiappare più talpe possibile mentre spuntano dalle buche del prato, e battere il proprio record.`}</p>
      }
      play={
        <>
          <p>{t`Le talpe escono dalle 9 buche per un attimo e poi si rinascondono: toccale prima che spariscano. Su un computer puoi usare anche i tasti da 1 a 9, disposti come sul tastierino numerico.`}</p>
          <div className="rules-mole">
            <Legend />
          </div>
          <ul>
            <li>{t`La talpa vale 1 punto.`}</li>
            <li>{t`La talpa d'oro vale 3 punti, ma resta fuori meno delle altre.`}</li>
            <li>{t`La talpa col casco va colpita due volte: al primo colpo perde il casco, al secondo vale 2 punti.`}</li>
            <li>
              <Trans>
                Il coniglio non va colpito: a tempo costa {MOLE_BUNNY_PENALTY} punti, nella modalità Tre vite costa una
                vita.
              </Trans>
            </li>
          </ul>
          <p>
            <Trans>
              Ogni {MOLE_COMBO_STEP} talpe colpite di fila i punti si moltiplicano: ×2, poi ×3, fino a ×{MOLE_COMBO_MAX}
              . La combo riparte da ×1 se tocchi una buca vuota, se colpisci il coniglio o se una talpa scappa.
            </Trans>
          </p>
          <p>{t`Prima della partita si sceglie la modalità:`}</p>
          <ul>
            <li>{t`A tempo: hai 60 secondi, in tre difficoltà (Facile, Medio, Difficile). Più è difficile, più le talpe sono svelte e numerose; verso la fine del minuto vanno ancora un po' più veloci.`}</li>
            <li>
              <Trans>
                Tre vite: nessun limite di tempo, ma hai {MOLE_LIVES} vite. Ogni talpa che scappa ne costa una (la talpa
                d'oro no). Ogni {MOLE_LIVES_STEP} talpe colpite si va più veloci.
              </Trans>
            </li>
          </ul>
          <p>{t`In due si gioca 60 secondi, con la difficoltà scelta:`}</p>
          <ul>
            <li>{t`Online: un solo prato per entrambi. Ogni talpa va a chi la colpisce per primo, e i punti compaiono nel suo colore.`}</li>
            <li>{t`Sullo stesso dispositivo: un prato a testa, con le stesse talpe. Sul telefono i prati sono uno sopra l'altro e quello in alto è girato, per giocare uno di fronte all'altro.`}</li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`In due vince chi ha più punti allo scadere del minuto; a pari punti è pareggio.`}</p>
          <p>{t`Da soli non si vince né si perde: conta il punteggio. Il migliore di ogni modalità e difficoltà resta salvato su questo dispositivo come record. Le partite da soli non danno punti in classifica, che si guadagnano solo con le missioni.`}</p>
        </>
      }
    />
  );
}
