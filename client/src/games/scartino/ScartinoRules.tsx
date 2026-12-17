import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { SCARTINO_HAND, SCARTINO_PENALTY, type ScartinoCard } from '@veroplay/shared';
import type { ReactNode } from 'react';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { CardFace } from './ScartinoCard';
import './scartino.css';

const card = (color: number | null, face: ScartinoCard['face']): ScartinoCard => ({ id: 0, color, face });

function Special({ c, children }: { c: ScartinoCard; children: ReactNode }) {
  return (
    <li>
      <span className="sc-area rules-cards">
        <CardFace card={c} />
      </span>
      <span>{children}</span>
    </li>
  );
}

export function ScartinoRules() {
  const hand = SCARTINO_HAND;
  const penalty = SCARTINO_PENALTY;
  return (
    <RulesSections
      goal={<p>{t`Restare senza carte prima degli altri.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Si gioca da 2 a 6, con {hand} carte a testa. A turno scarti una carta dello stesso <b>colore</b> o dello
              stesso <b>numero o simbolo</b> di quella in cima agli scarti.
            </Trans>
          </p>
          <RulesExample
            className="sc-area"
            caption={t`Sul 5 viola puoi scartare un viola qualsiasi o un 5 di un altro colore.`}
          >
            <CardFace card={card(0, 5)} />
            <RulesArrow />
            <CardFace card={card(0, 2)} />
            <CardFace card={card(2, 5)} />
          </RulesExample>
          <p>{t`Se non puoi scartare peschi una carta: se si può giocare puoi scartarla subito, altrimenti passi.`}</p>
          <p>{t`Le carte speciali:`}</p>
          <ul className="rules-tiles">
            <Special c={card(1, 'salta')}>{t`Salta: il prossimo giocatore perde il turno.`}</Special>
            <Special c={card(2, 'inverti')}>{t`Inverti: cambia il verso del giro (in due, rigiochi tu).`}</Special>
            <Special c={card(3, 'pesca2')}>{t`Pesca 2: il prossimo pesca 2 carte e salta il turno.`}</Special>
            <Special c={card(null, 'cambia')}>{t`Cambia colore: si gioca su tutto e scegli il colore.`}</Special>
            <Special c={card(null, 'cambia4')}>
              {t`Cambia colore + Pesca 4: scegli il colore e il prossimo pesca 4 carte e salta il turno.`}
            </Special>
          </ul>
          <p>
            <Trans>
              Quando ti resta una carta sola devi dire <b>«Scartino!»</b>: se ti dimentichi e un avversario ti scopre,
              peschi {penalty} carte. Prima della partita puoi attivare alcune varianti.
            </Trans>
          </p>
        </>
      }
      win={
        <p>{t`Vince chi scarta per primo la sua ultima carta, che deve essere un numero (a meno che non sia attiva la variante Chiusura speciale).`}</p>
      }
    />
  );
}
