import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { AH_GOAL_W, AH_H, AH_MALLET_R, AH_PUCK_R, AH_W } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { LOOKS } from './AirHockeyBoard';
import './airhockey.css';

/** The table seen from above, with the mallets and the puck. */
function MiniTable({ puck, shot = false }: { puck: [number, number]; shot?: boolean }) {
  const look = LOOKS.ice;
  const g0 = (AH_W - AH_GOAL_W) / 2;
  return (
    <svg className="ah-rules-table" viewBox={`-0.05 -0.05 ${AH_W + 0.1} ${AH_H + 0.1}`} aria-hidden>
      <rect x={-0.03} y={-0.03} width={AH_W + 0.06} height={AH_H + 0.06} rx={0.08} fill="#c79a6b" />
      <rect width={AH_W} height={AH_H} fill={look.halves[0]} />
      <line x1={0} x2={AH_W} y1={AH_H / 2} y2={AH_H / 2} stroke={look.centre} strokeWidth={0.012} />
      <circle cx={AH_W / 2} cy={AH_H / 2} r={0.14} fill="none" stroke={look.centre} strokeWidth={0.012} />
      <rect x={g0} y={-0.02} width={AH_GOAL_W} height={0.03} fill="#2d2843" />
      <rect x={g0} y={AH_H - 0.01} width={AH_GOAL_W} height={0.03} fill="#2d2843" />
      <circle cx={0.5} cy={0.25} r={AH_MALLET_R} fill={look.mallets[1]} stroke="#2d2843" strokeWidth={0.01} />
      <circle cx={0.42} cy={1.3} r={AH_MALLET_R} fill={look.mallets[0]} stroke="#2d2843" strokeWidth={0.01} />
      {shot && (
        <path
          d={`M 0.42 1.3 L ${puck[0]} ${puck[1]}`}
          stroke={look.mallets[0]}
          strokeWidth={0.014}
          strokeDasharray="0.04 0.03"
          fill="none"
        />
      )}
      <circle cx={puck[0]} cy={puck[1]} r={AH_PUCK_R} fill={look.puck} />
    </svg>
  );
}

export function AirHockeyRules() {
  return (
    <RulesSections
      goal={<p>{t`Mandare il dischetto nella porta dell'avversario, difendendo la tua.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Si gioca in due, in tempo reale. La tua porta è sempre <b>in basso</b>: muovi la tua manopola col{' '}
              <b>mouse</b> (o il trackpad) oppure <b>trascinandola col dito</b> su telefono e tablet.
            </Trans>
          </p>
          <p>
            <Trans>
              La manopola resta nella <b>tua metà campo</b>: non puoi superare la linea centrale.
            </Trans>
          </p>
          <RulesExample
            caption={t`Più veloce colpisci, più forte parte il dischetto. Usa le sponde per i tiri di rimbalzo.`}
          >
            <MiniTable puck={[0.62, 0.6]} shot />
          </RulesExample>
          <p>
            {t`Il dischetto rimbalza sulle sponde e sulle manopole; la sua velocità massima è la stessa per tutti, così si gioca alla pari su ogni dispositivo.`}
          </p>
          <p>
            {t`Dopo ogni gol il punteggio si aggiorna, il dischetto torna al centro e, dopo un attimo, riparte verso chi ha subito il gol.`}
          </p>
          <h4>{t`Opzioni prima della partita`}</h4>
          <ul>
            <li>
              <Trans>
                <b>Obiettivo</b>: Rapida (5 gol), Classica (7 gol) o Sfida lunga (10 gol).
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Tavolo</b>: Ghiaccio classico, Neon / Sala giochi, Rosso & Blu, Campo da calcio (con un pallone al
                posto del dischetto), Spazio o Acquerello, oppure Casuale (uno a sorpresa a ogni partita).
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Contro il computer</b> scegli anche la difficoltà: Facile, Medio o Difficile.
              </Trans>
            </li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`Vince chi segna per primo il numero di gol scelto.`}</p>
          <p>{t`Le partite online assegnano i punti in classifica. Quelle contro il computer sono solo allenamento.`}</p>
        </>
      }
    />
  );
}
