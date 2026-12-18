import { ph, t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { FARKLE_MODES, FARKLE_TURN_SECONDS } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { FarkleCombos, formatPoints } from './FarkleCombos';
import { DieFace } from '../../components/dice';
import './farkle.css';

const Dice = ({ values, dim = [] }: { values: number[]; dim?: number[] }) => (
  <span className="fk-rules-dice">
    {values.map((v, i) => (
      <span key={i} className={dim.includes(i) ? 'dim' : ''}>
        <DieFace value={v} />
      </span>
    ))}
  </span>
);

export function FarkleRules() {
  const quick = formatPoints(FARKLE_MODES.quick.target);
  const classic = formatPoints(FARKLE_MODES.classic.target);
  const entry = formatPoints(FARKLE_MODES.classic.entry);
  const { turn20, turn40 } = FARKLE_TURN_SECONDS;
  return (
    <div className="fk-rules">
      <RulesSections
        goal={
          <p>{t`Arrivare per primo al traguardo di punti lanciando 6 dadi e mettendo da parte le combinazioni che fanno punti.`}</p>
        }
        play={
          <>
            <p>
              {t`Si gioca da 2 a 4. Nel tuo turno lanci i 6 dadi, poi metti da parte almeno un dado (o una combinazione) che fa punti. A quel punto scegli:`}
            </p>
            <ul>
              <li>
                <Trans>
                  <b>Rilancia</b> i dadi rimasti per aggiungere altri punti, rischiando di perderli;
                </Trans>
              </li>
              <li>
                <Trans>
                  <b>Metti in banca</b> i punti del turno: sono tuoi per sempre e il turno passa.
                </Trans>
              </li>
            </ul>
            <RulesExample caption={t`Metti da parte l'1 e il 5 (150 punti) e rilanci gli altri 4 dadi.`}>
              <Dice values={[1, 3, 5, 2, 6, 4]} dim={[1, 3, 4, 5]} />
            </RulesExample>
            <p>{t`Mentre scegli i dadi, nella tabella si illuminano le combinazioni presenti nel lancio e vedi subito quanti punti valgono quelli selezionati.`}</p>
            <FarkleCombos
              available={['one', 'five', 'three']}
              picked={{ points: 300, parts: [{ combo: 'three', dice: [3, 3, 3], points: 300 }] }}
            />
            <p>{t`Ogni dado messo da parte deve far parte di una combinazione: un 2 o un 3 da solo non vale niente. Le combinazioni contano solo se escono nello stesso lancio.`}</p>
            <h4>{t`Farkle!`}</h4>
            <RulesExample caption={t`Nessun 1, nessun 5 e nessun tris: è Farkle, i punti del turno sono persi.`}>
              <Dice values={[2, 3, 4, 6, 6, 2]} />
            </RulesExample>
            <h4>{t`Hot Dice`}</h4>
            <RulesExample
              caption={t`Se tutti e 6 i dadi hanno fatto punti, li rilanci tutti tenendo i punti accumulati.`}
            >
              <Dice values={[1, 1, 1]} />
              <Dice values={[5, 5, 5]} />
              <RulesArrow />
              <Dice values={[4, 2, 6, 1, 3, 5]} />
            </RulesExample>
            <p>{t`Prima della partita si sceglie la modalità:`}</p>
            <ul>
              <li>
                <Trans>
                  <b>Rapida</b>: traguardo a {quick} punti, si segna fin dal primo turno.
                </Trans>
              </li>
              <li>
                <Trans>
                  <b>Classica</b>: traguardo a {classic} punti; per entrare in gioco devi mettere in banca almeno{' '}
                  {entry} punti in un solo turno.
                </Trans>
              </li>
            </ul>
            <p>{t`Puoi scegliere anche le combinazioni: "Tutte", oppure "Essenziali", senza scala, tre coppie e due tris. Con le essenziali gli Hot Dice sono più rari e due tris valgono la somma dei loro punti.`}</p>
            <p>
              {t`Si sceglie anche il tempo: senza limiti, oppure ${ph({ a: turn20 })} o ${ph({ b: turn40 })} secondi per ogni lancio. Se il tempo finisce, il gioco mette da parte i dadi migliori e li mette in banca da solo (se ancora non puoi entrare in gioco, perdi i punti del turno).`}
            </p>
          </>
        }
        win={
          <>
            <p>{t`Quando un giocatore raggiunge o supera il traguardo, tutti gli altri hanno un ultimo turno per provare a superarlo.`}</p>
            <p>{t`Alla fine vince chi ha più punti in banca. Se in testa ci sono più giocatori a pari punti vincono insieme; se sono tutti pari è parità.`}</p>
          </>
        }
      />
    </div>
  );
}
