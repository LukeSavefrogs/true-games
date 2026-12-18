import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { SNAKE_MAX_FRUITS, SNAKE_POTION_AFTER, SNAKE_SHIELD_MS, SNAKE_WRAP_AFTER } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { FRUIT_ICONS } from './SnakeBoard';
import { Potion } from './SnakeShield';
import './snake.css';

/**
 * Tiny arena from rows of text: H = head, o = body, f = fruit (strawberry),
 * x = crash, . = empty.
 */
function MiniArena({ rows, wraps }: { rows: string[]; wraps?: boolean }) {
  const Fruit = FRUIT_ICONS.strawberry;
  return (
    <div
      className={wraps ? 'rules-snake wraps' : 'rules-snake'}
      style={{ ['--cols' as string]: rows[0].length }}
      aria-hidden
    >
      {rows
        .join('')
        .split('')
        .map((c, i) => (
          <span key={i} className={c === 'H' ? 'head' : c === 'o' ? 'body' : c === 'x' ? 'crash' : ''}>
            {c === 'f' && <Fruit />}
          </span>
        ))}
    </div>
  );
}

export function SnakeRules() {
  const icons = Object.values(FRUIT_ICONS);
  const lastDeadly = SNAKE_WRAP_AFTER - 1;
  const shieldSeconds = SNAKE_SHIELD_MS / 1000;
  return (
    <RulesSections
      goal={<p>{t`Guidare il serpente per mangiare più frutta possibile e battere il proprio record.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Il serpente avanza da solo: tu scegli solo la direzione. Ogni frutto mangiato lo allunga di un pezzo.
              Sull'arena ci sono al massimo {SNAKE_MAX_FRUITS} frutti alla volta, scelti tra ciliegia, mela rossa, mela
              verde, fragola e banana.
            </Trans>
          </p>
          <RulesExample caption={t`Mangiando un frutto il serpente cresce di un pezzo.`}>
            <MiniArena rows={['.....', 'ooHf.', '.....']} />
            <RulesArrow />
            <MiniArena rows={['.....', '.ooH.', '.....']} />
          </RulesExample>
          <p className="rules-snake-fruits" aria-hidden>
            {icons.map((Icon, i) => (
              <Icon key={i} width={28} height={28} />
            ))}
          </p>
          <p>
            <Trans>
              Dal {SNAKE_POTION_AFTER}° frutto in poi, ogni tanto compare una <b>Pozione Scudo</b>. Chi la raccoglie ha
              uno scudo turchese per {shieldSeconds} secondi: il serpente può attraversare il proprio corpo, senza
              accelerare né allungarsi. Accanto alla testa si leggono i secondi rimasti, e negli ultimi 2 lo scudo
              lampeggia. Lo scudo non protegge dai bordi.
            </Trans>
          </p>
          <p className="rules-snake-fruits" aria-hidden>
            <Potion width={32} height={32} />
          </p>
          <p>{t`Prima della partita si sceglie la velocità:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Classica</b>: si parte piano e il serpente accelera a ogni frutto, fino alla velocità di{' '}
                <b>Difficile</b>.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Facile</b>, <b>Medio</b> e <b>Difficile</b>: la velocità resta la stessa per tutta la partita.
              </Trans>
            </li>
          </ul>
          <p>
            <Trans>
              Con <b>Swipe</b> si scorre il dito sull'arena (o si usano le frecce della tastiera), che occupa tutto lo
              schermo; con <b>Tasti</b> compaiono quattro piccole frecce sotto l'arena.
            </Trans>
          </p>
        </>
      }
      win={
        <>
          <p>
            <Trans>
              Fino al {lastDeadly}° frutto mangiato i bordi dell'arena sono letali: la partita finisce quando la testa
              urta un bordo o il corpo del serpente.
            </Trans>
          </p>
          <RulesExample caption={t`La testa sbatte contro il bordo: partita finita.`}>
            <MiniArena rows={['.....', '.ooox', '.....']} />
          </RulesExample>
          <p>
            <Trans>
              Dal {SNAKE_WRAP_AFTER}° frutto mangiato in poi i bordi si possono attraversare: il serpente esce da un
              lato e rientra da quello opposto, con la stessa direzione e la stessa velocità. Da quel momento si perde
              solo se la testa urta il corpo del serpente senza lo scudo. Non compare nessun avviso: il bordo dell'arena
              diventa piano piano tratteggiato.
            </Trans>
          </p>
          <RulesExample caption={t`Dal ${SNAKE_WRAP_AFTER}° frutto la testa esce da destra e rientra da sinistra.`}>
            <MiniArena rows={['.....', '..ooH', '.....']} wraps />
            <RulesArrow />
            <MiniArena rows={['.....', 'H..oo', '.....']} wraps />
          </RulesExample>
          <p>
            <Trans>
              Ogni frutto vale un punto: se ne mangi più del tuo <b>record</b> a quella velocità, il nuovo record resta
              salvato, uno per ogni velocità. Nella pagina Classifica, sotto Record, puoi confrontarlo con quello degli
              altri giocatori. Le partite non danno punti in classifica, ma fanno avanzare le missioni in singolo del
              profilo, che danno punti extra.
            </Trans>
          </p>
        </>
      }
    />
  );
}
