import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { DOMINO_HAND, DOMINO_TARGETS, type DominoTile } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { TileShape, TileSvg } from './DominoTile';
import { bounds, layLine, type Line, type Placed } from './layout';
import './domino.css';

/** A short line of tiles; `spot` marks where the next tile can go. */
function MiniLine({ line, spot }: { line: Line; spot?: Placed }) {
  const tiles = layLine(line, 9);
  const [x, y, w, h] = bounds(spot ? [...tiles, spot] : tiles);
  return (
    <svg
      className="dm-rules-line"
      viewBox={`${x - 0.2} ${y - 0.2} ${w + 0.4} ${h + 0.4}`}
      style={{ width: `${(w + 0.4) * 22}px` }}
      aria-hidden
    >
      {tiles.map((p, i) => (
        <TileShape key={i} {...p} />
      ))}
      {spot && <rect className="dm-spot" x={spot.x + 0.06} y={spot.y + 0.06} width={1.88} height={0.88} rx={0.14} />}
    </svg>
  );
}

const tiles = (...list: [number, number][]): DominoTile[] => list;

export function DominoRules() {
  const [low, high] = Object.values(DOMINO_TARGETS);
  return (
    <div className="domino">
      <RulesSections
        goal={<p>{t`Restare per primi senza tessere in mano, attaccandole una dopo l'altra alla fila sul tavolo.`}</p>}
        play={
          <>
            <p>
              <Trans>
                Si gioca con le 28 tessere, dallo 0-0 al 6-6: ogni tessera ha due metà con da 0 a 6 pallini. Si gioca in
                2 oppure in 4, tutti contro tutti o <b>a coppie</b> (i compagni siedono di fronte). Ognuno riceve{' '}
                {DOMINO_HAND} tessere coperte; in 2 le altre formano il <b>pozzo</b>.
              </Trans>
            </p>
            <RulesExample caption={t`Un doppio (6-6) e due tessere normali.`}>
              <TileSvg tile={[6, 6]} />
              <TileSvg tile={[6, 3]} />
              <TileSvg tile={[2, 5]} />
            </RulesExample>
            <p>{t`Comincia chi ha il doppio più alto, posandolo sul tavolo. Poi, a turno, si attacca una tessera a una delle due estremità libere, con la metà che ha lo stesso numero. I doppi si mettono di traverso.`}</p>
            <RulesExample caption={t`Sul 6-6 si attacca il 6-3: ora le estremità libere sono 6 e 3.`}>
              <MiniLine line={{ center: [6, 6], left: [], right: [] }} />
              <RulesArrow />
              <MiniLine
                line={{ center: [6, 6], left: [], right: tiles([6, 3]) }}
                spot={{ x: 2.5, y: -0.5, vertical: false, values: [3, 0] }}
              />
            </RulesExample>
            <p>{t`Quando la fila arriva al bordo del tavolo gira da sola. Nel tuo turno le tessere che puoi giocare e le estremità dove attaccarle sono evidenziate.`}</p>
            <p>
              <Trans>
                Se non hai tessere da attaccare <b>peschi dal pozzo</b> finché non ne trovi una; se il pozzo è vuoto (o
                si gioca in 4) <b>passi</b> il turno.
              </Trans>
            </p>
            <p>{t`Si può giocare senza limiti di tempo oppure a tempo: se il tempo per la mossa finisce, la tessera si gioca da sola.`}</p>
          </>
        }
        win={
          <>
            <p>
              <Trans>
                La mano finisce quando qualcuno resta senza tessere (<b>Domino!</b>) oppure quando nessuno può più
                giocare (<b>chiusura</b>): allora vince chi ha meno pallini in mano (a coppie, si sommano quelli dei
                compagni).
              </Trans>
            </p>
            <RulesExample caption={t`Chiusura: 1 pallino contro 9, vince chi ha l'1-0 e prende 9 punti.`}>
              <TileSvg tile={[1, 0]} />
              <span className="rules-plus">·</span>
              <TileSvg tile={[4, 5]} />
            </RulesExample>
            <p>{t`Chi vince la mano prende tanti punti quanti i pallini rimasti agli avversari.`}</p>
            <p>
              <Trans>
                In una partita a <b>mano secca</b> vince chi si aggiudica l'unica mano (se la chiusura è pari, è
                pareggio). <b>A punti</b> si giocano più mani finché qualcuno arriva a {low} o a {high} punti.
              </Trans>
            </p>
          </>
        }
      />
    </div>
  );
}
