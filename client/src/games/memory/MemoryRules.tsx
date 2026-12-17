import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { MEMORY_SIZES, MEMORY_TURN_SECONDS } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { MemoryFace, SeatIcon, useMemoryTheme } from './MemoryCard';
import './memory.css';

/**
 * Row of small cards: a number is a face-up picture of the animals theme,
 * "." a card face down, "a"/"b" a card found by the first/second player.
 */
function MiniCards({ cards }: { cards: (number | '.' | 'a' | 'b')[] }) {
  const drawings = useMemoryTheme('animals');
  return (
    <div className="rules-mem" style={{ ['--cols' as string]: cards.length }} aria-hidden>
      {cards.map((c, i) => (
        <MemoryFace
          key={i}
          picture={typeof c === 'number' ? c : c === '.' ? null : 0}
          drawings={drawings}
          up={c !== '.'}
          taken={c === 'a' ? 0 : c === 'b' ? 1 : null}
          tint={i % 2}
        />
      ))}
    </div>
  );
}

function MiniGrid({ size, label }: { size: keyof typeof MEMORY_SIZES; label: string }) {
  const [cols, rows] = MEMORY_SIZES[size];
  return (
    <span className="rules-mem-size">
      <i style={{ ['--cols' as string]: cols }} aria-hidden>
        {Array.from({ length: cols * rows }, (_, i) => (
          <span key={i} />
        ))}
      </i>
      {label}
    </span>
  );
}

export function MemoryRules() {
  const [short, long] = [MEMORY_TURN_SECONDS.turn15, MEMORY_TURN_SECONDS.turn30];
  return (
    <RulesSections
      goal={<p>{t`Trovare più coppie di carte uguali dell'avversario, ricordando dove sono le figure.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Le carte sono tutte coperte sul tavolo, in una griglia. A turno ogni giocatore <b>scopre due carte</b>:
            </Trans>
          </p>
          <ul>
            <li>
              <Trans>
                se le figure sono <b>uguali</b> hai fatto coppia: le carte vanno nel tuo mazzetto e guadagni un punto;
              </Trans>
            </li>
            <li>{t`se sono diverse restano scoperte per un attimo, poi si ricoprono: cerca di ricordarle!`}</li>
          </ul>
          <RulesExample caption={t`Due cani: coppia! Le carte passano nel tuo mazzetto.`}>
            <MiniCards cards={['.', 0, '.', 0]} />
            <RulesArrow />
            <MiniCards cards={['.', 'a', '.', 'a']} />
          </RulesExample>
          <RulesExample caption={t`Un cane e un gatto: si ricoprono e il turno passa.`}>
            <MiniCards cards={[0, '.', 1, '.']} />
            <RulesArrow />
            <MiniCards cards={['.', '.', '.', '.']} />
          </RulesExample>
          <p>{t`Prima della partita si sceglie la griglia, cioè quanto dura la partita:`}</p>
          <RulesExample
            caption={t`Rapida: 16 carte (8 coppie). Classica: 36 carte (18 coppie). Sfida lunga: 48 carte (24 coppie).`}
          >
            <div className="rules-mem-sizes">
              <MiniGrid size="4x4" label="4×4" />
              <MiniGrid size="6x6" label="6×6" />
              <MiniGrid size="8x6" label="8×6" />
            </div>
          </RulesExample>
          <p>{t`Si sceglie anche il tema delle figure (animali, emoji, bandiere, cibi, sport o monumenti) e come passano i turni:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Classica (turno extra)</b>: chi fa coppia rigioca e continua a scoprire carte finché non sbaglia.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Turni alternati</b>: dopo ogni tentativo il turno passa all'altro, anche se hai fatto coppia. Un
                tentativo a testa.
              </Trans>
            </li>
          </ul>
          <RulesExample
            caption={t`Dopo una coppia: col turno extra rigioca lo stesso giocatore, coi turni alternati tocca all'altro.`}
          >
            <span className="with-icon">
              <SeatIcon seat={0} size={22} /> {t`Coppia!`}
            </span>
            <RulesArrow />
            <span className="with-icon">
              <SeatIcon seat={0} size={22} /> {t`Turno extra`}
            </span>
            <span className="muted">/</span>
            <span className="with-icon">
              <SeatIcon seat={1} size={22} /> {t`Turni alternati`}
            </span>
          </RulesExample>
          <p>{t`Infine il tempo: senza limiti, oppure ${short} o ${long} secondi per turno. Se il tempo finisce, le carte si ricoprono e il turno passa.`}</p>
        </>
      }
      win={
        <>
          <p>{t`La partita finisce quando tutte le coppie sono state trovate: vince chi ne ha di più.`}</p>
          <p>{t`Se i due giocatori hanno lo stesso numero di coppie, è parità.`}</p>
        </>
      }
    />
  );
}
