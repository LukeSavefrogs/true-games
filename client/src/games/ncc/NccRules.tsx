import { plural, t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { NCC_BASE, NCC_CATEGORIES, NCC_POINTS, NCC_REVIEW_SECONDS, NCC_STOP_SECONDS, nccScore } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { CategoryLabel, LetterTile, PointsBadge } from './categories';
import { RoundResults } from './NccTable';
import './ncc.css';

/** Example round with the letter M: one word of each kind of score. */
const EXAMPLE = {
  letter: 'M',
  categories: ['nomi', 'citta', 'animali'] as const,
  answers: [
    { nomi: 'Marco', citta: 'Milano', animali: 'Mucca' },
    { nomi: 'Martina', citta: 'Pisa', animali: 'mucca' },
  ] as const,
};

export function NccRules() {
  const { letter, categories, answers } = EXAMPLE;
  const cells = nccScore(categories, letter, [{ ...answers[0] }, { ...answers[1] }]);
  const round = {
    letter,
    cells,
    points: cells.map((p) => p.reduce((n, c) => n + c.points, 0)) as [number, number],
    stoppedBy: null,
  };
  const { unique, shared } = NCC_POINTS;
  const stopSeconds = NCC_STOP_SECONDS;
  const reviewSeconds = NCC_REVIEW_SECONDS;
  return (
    <RulesSections
      goal={<p>{t`Trovare, prima che scada il tempo, una parola per ogni categoria che inizi con la lettera estratta, e fare più punti dell'avversario.`}</p>}
      play={
        <>
          <p>
            <Trans>
              A ogni round esce a caso una <b>lettera</b> dell'alfabeto italiano (mai la stessa due volte nella stessa
              partita). Tutti e due scrivono nello stesso momento una parola per ogni categoria: quelle
              dell'avversario restano segrete fino alla fine del round.
            </Trans>
          </p>
          <RulesExample caption={t`Con la M: Marco, Milano, Mucca…`}>
            <LetterTile letter="M" />
          </RulesExample>

          <h4>{t`Le categorie`}</h4>
          <p>{t`Prima della partita si scelgono le categorie: le quattro classiche sono attive, le altre si aggiungono.`}</p>
          <ul className="ncc-chips">
            {NCC_CATEGORIES.map((c) => (
              <li key={c} className={NCC_BASE.includes(c) ? '' : 'extra'}>
                <CategoryLabel category={c} />
              </li>
            ))}
          </ul>
          <p className="hint">
            {t`Le parole sono in italiano e al singolare. Per i VIP basta anche il solo cognome; maiuscole, accenti e spazi non contano.`}
          </p>

          <h4>{t`Fine del round`}</h4>
          <p>
            <Trans>
              Il round finisce quando scade il tempo, o prima se tutti e due premono <b>Ho finito</b>. Poi si vedono
              le parole di entrambi con i punti, per {reviewSeconds} secondi o finché tutti e due passano alla
              prossima lettera.
            </Trans>
          </p>

          <h4>{t`Il tasto STOP`}</h4>
          <p>
            {plural(stopSeconds, {
              other:
                'Se è attivo tra le opzioni, chi ha compilato tutte le categorie può premere STOP: consegna le sue parole e all’avversario restano solo # secondi per finire.',
            })}
          </p>

          <h4>{t`Opzioni prima della partita`}</h4>
          <ul>
            <li>
              <Trans>
                <b>Tempo per round</b>: 30, 60 o 90 secondi. Si gioca sempre a tempo.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Numero di round</b>: 3, 5 o 7 lettere.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Categorie</b> e <b>tasto STOP</b>, come sopra.
              </Trans>
            </li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`Ogni parola viene controllata da sola con il dizionario del gioco:`}</p>
          <ul className="ncc-score-list">
            <li>
              <PointsBadge points={unique} /> {t`parola valida, scritta solo da te`}
            </li>
            <li>
              <PointsBadge points={shared} /> {t`parola valida, scritta uguale da tutti e due`}
            </li>
            <li>
              <PointsBadge points={0} /> {t`casella vuota, parola che non inizia con la lettera o che non esiste`}
            </li>
          </ul>
          <RulesExample caption={t`Pisa non inizia con la M; Mucca l'hanno scritta tutti e due.`}>
            <RoundResults round={round} categories={[...categories]} order={[0, 1]} names={[t`Tu`, t`Avversario`]} />
          </RulesExample>
          <p>{t`Dopo l'ultimo round vince chi ha più punti in totale; con gli stessi punti è parità.`}</p>
          <p>{t`Le partite online assegnano i punti in classifica. Quelle contro il computer sono solo allenamento.`}</p>
        </>
      }
    />
  );
}
