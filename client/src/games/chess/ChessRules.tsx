import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { CHESS_QUIET_MOVES, CHESS_REPETITIONS, chessStartBoard, type ChessPiece } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { PieceImg } from './pieces';
import './chess.css';

/**
 * Small static board from rows written top to bottom, the bottom left cell
 * dark as on a real board: pieces as in FEN (uppercase white, lowercase
 * black), `.` empty. `marks` has the same shape: `*` where the piece can
 * go, `o` a piece it can capture, `+` a king in check, `-` a piece just
 * captured (faded).
 */
function MiniBoard({ rows, marks = [] }: { rows: string[]; marks?: string[] }) {
  const cols = rows[0].length;
  return (
    <div className="rules-chess" style={{ ['--cols' as string]: cols }} aria-hidden>
      {rows.flatMap((row, r) =>
        row.split('').map((c, col) => {
          const dark = (rows.length - 1 - r + col) % 2 === 0;
          const mark = marks[r]?.[col] ?? '.';
          const cls = [
            dark ? 'dark' : '',
            mark === '*' ? 'to' : '',
            mark === 'o' ? 'hit' : '',
            mark === '+' ? 'check' : '',
          ];
          return (
            <span key={`${r}-${col}`} className={cls.join(' ')}>
              {c !== '.' && <PieceImg piece={c as ChessPiece} className={mark === '-' ? 'gone' : ''} />}
            </span>
          );
        }),
      )}
    </div>
  );
}

const START = Array.from({ length: 8 }, (_, i) =>
  chessStartBoard()
    .slice((7 - i) * 8, (8 - i) * 8)
    .map((c) => c ?? '.')
    .join(''),
);

export function ChessRules() {
  return (
    <RulesSections
      goal={<p>{t`Dare scacco matto al re avversario: attaccarlo in modo che non abbia più scampo.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Si gioca in due su una scacchiera 8×8, con la casella chiara in basso a destra. Ognuno ha <b>16 pezzi</b>:
              un re, una donna, due torri, due alfieri, due cavalli e otto pedoni. Uno ha i <b>bianchi</b>, l'altro i{' '}
              <b>neri</b>; muove per primo il bianco, poi si gioca a turno, una mossa a testa.
            </Trans>
          </p>
          <RulesExample caption={t`La posizione di partenza: la donna sta sulla casella del suo colore.`}>
            <MiniBoard rows={START} />
          </RulesExample>
          <p>
            <Trans>
              Un pezzo non può passare sopra gli altri (tranne il cavallo) e si ferma sulla casella di un pezzo
              avversario per <b>catturarlo</b>: il pezzo catturato esce dalla scacchiera.
            </Trans>
          </p>
          <ul>
            <li>
              <Trans>
                <b>Re</b>: una casella in qualsiasi direzione.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Donna</b>: quante caselle vuole, in orizzontale, in verticale e in diagonale.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Torre</b>: quante caselle vuole, in orizzontale e in verticale.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Alfiere</b>: quante caselle vuole, in diagonale (resta sempre sullo stesso colore).
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Cavallo</b>: a «L», due caselle in una direzione e una di lato; è l'unico che salta gli altri pezzi.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Pedone</b>: una casella in avanti (due alla sua prima mossa), ma cattura in diagonale in avanti.
              </Trans>
            </li>
          </ul>
          <RulesExample caption={t`Re, torre e alfiere: dove possono andare.`}>
            <MiniBoard
              rows={['.....', '.....', '..K..', '.....', '.....']}
              marks={['.....', '.***.', '.*.*.', '.***.', '.....']}
            />
            <MiniBoard
              rows={['.....', '.....', '..R..', '.....', '.....']}
              marks={['..*..', '..*..', '**.**', '..*..', '..*..']}
            />
            <MiniBoard
              rows={['.....', '.....', '..B..', '.....', '.....']}
              marks={['*...*', '.*.*.', '.....', '.*.*.', '*...*']}
            />
          </RulesExample>
          <RulesExample caption={t`Cavallo e pedone: il pedone avanza dritto ma cattura in diagonale.`}>
            <MiniBoard
              rows={['.....', '.....', '..N..', '.....', '.....']}
              marks={['.*.*.', '*...*', '.....', '*...*', '.*.*.']}
            />
            <MiniBoard
              rows={['.....', '.n...', '.....', '..P..', '.....']}
              marks={['.....', '.o...', '..*..', '.....', '.....']}
            />
          </RulesExample>
          <p>
            <Trans>
              Quando il re è attaccato è <b>sotto scacco</b> e va subito salvato: spostandolo, catturando chi lo attacca
              o mettendo un pezzo in mezzo. Non si può mai fare una mossa che lascia il proprio re sotto scacco.
            </Trans>
          </p>
          <RulesExample caption={t`Scacco: la torre attacca il re nero, che deve spostarsi.`}>
            <MiniBoard
              rows={['..k..', '.....', '.....', '.....', '..R..']}
              marks={['..+..', '.....', '.....', '.....', '.....']}
            />
          </RulesExample>
          <p>{t`Ci sono tre mosse speciali:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Arrocco</b>: il re si sposta di due caselle verso una torre e la torre lo scavalca. Si può fare solo
                se re e torre non si sono mai mossi, se tra loro non ci sono pezzi e se il re non è sotto scacco, né
                passa o arriva su una casella attaccata. Per arroccare si tocca il re e poi la casella dove arriva.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Presa en passant</b>: se un pedone avanza di due caselle e finisce accanto a un pedone avversario,
                quello può catturarlo come se fosse avanzato di una sola, ma solo alla mossa subito dopo.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Promozione</b>: un pedone che arriva sull'ultima riga diventa, a scelta, donna, torre, alfiere o
                cavallo.
              </Trans>
            </li>
          </ul>
          <RulesExample caption={t`Arrocco corto: il re va di due caselle, la torre lo scavalca.`}>
            <MiniBoard rows={['....', 'K..R']} marks={['....', '..*.']} />
            <RulesArrow />
            <MiniBoard rows={['....', '.RK.']} />
          </RulesExample>
          <RulesExample caption={t`En passant: il pedone nero avanza di due, il bianco lo cattura passando dietro.`}>
            <MiniBoard rows={['.p.', '...', 'P..']} marks={['...', '...', '.*.']} />
            <RulesArrow />
            <MiniBoard rows={['...', '...', 'Pp.']} marks={['...', '.*.', '.o.']} />
            <RulesArrow />
            <MiniBoard rows={['...', '.P.', '.p.']} marks={['...', '...', '.-.']} />
          </RulesExample>
          <p>{t`Prima della partita si sceglie:`}</p>
          <ul>
            <li>
              <Trans>
                il <b>tempo</b>: senza limiti, oppure alcuni minuti a testa (Bullet 1 minuto, Blitz 3 o 5, Rapid 10 o
                15). Il tuo orologio scorre solo nel tuo turno e chi resta senza tempo perde;
              </Trans>
            </li>
            <li>
              <Trans>
                il <b>suggerimento delle mosse</b>: se è attivo, toccando un pezzo si vedono le caselle dove può andare
                (un pallino, o un cerchio sui pezzi che può catturare).
              </Trans>
            </li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`Vince chi dà scacco matto: il re avversario è sotto scacco e non c'è nessuna mossa per salvarlo.`}</p>
          <RulesExample caption={t`Scacco matto: la torre attacca il re, che non ha caselle libere.`}>
            <MiniBoard rows={['R....k', '....pp', '......']} marks={['.....+', '......', '......']} />
          </RulesExample>
          <p>{t`Si vince anche se l'avversario abbandona («Abbandona») o finisce il tempo.`}</p>
          <p>{t`La partita finisce in patta (pareggio):`}</p>
          <ul>
            <li>{t`per stallo: chi deve muovere non è sotto scacco ma non ha mosse possibili;`}</li>
            <li>{t`se nessuno ha più pezzi per dare scacco matto (per esempio re contro re, o re e cavallo contro re);`}</li>
            <li>{t`se la stessa posizione si ripete ${CHESS_REPETITIONS} volte;`}</li>
            <li>{t`dopo ${CHESS_QUIET_MOVES} mosse a testa senza catture né pedoni mossi;`}</li>
            <li>{t`se finisce il tempo ma l'avversario non ha più pezzi per dare scacco matto;`}</li>
            <li>{t`per accordo: nel tuo turno puoi proporla con «Proponi la patta» e l'altro la accetta o la rifiuta (muovere vale come rifiuto).`}</li>
          </ul>
          <p>{t`Contro il computer la partita è un allenamento: non assegna punti né progressi.`}</p>
        </>
      }
    />
  );
}
