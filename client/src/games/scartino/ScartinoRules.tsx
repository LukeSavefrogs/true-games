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
      goal={<p>{t`Run out of cards before everyone else.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Played by 2 to 6, with {hand} cards each. In turn you discard a card of the same <b>colour</b> or the same{' '}
              <b>number or symbol</b> as the one on top of the discard pile.
            </Trans>
          </p>
          <RulesExample
            className="sc-area"
            caption={t`On the purple 5 you can discard any purple card or a 5 of another colour.`}
          >
            <CardFace card={card(0, 5)} />
            <RulesArrow />
            <CardFace card={card(0, 2)} />
            <CardFace card={card(2, 5)} />
          </RulesExample>
          <p>{t`If you can't discard you draw a card: if it can be played you may discard it right away, otherwise you pass.`}</p>
          <p>{t`The special cards:`}</p>
          <ul className="rules-tiles">
            <Special c={card(1, 'skip')}>{t`Skip: the next player loses their turn.`}</Special>
            <Special
              c={card(2, 'reverse')}
            >{t`Reverse: changes the direction of play (with two, you play again).`}</Special>
            <Special c={card(3, 'draw2')}>{t`Draw 2: the next player draws 2 cards and loses their turn.`}</Special>
            <Special
              c={card(null, 'wild')}
            >{t`Change colour: can be played on anything and you choose the colour.`}</Special>
            <Special c={card(null, 'wild4')}>
              {t`Change colour + Draw 4: you choose the colour and the next player draws 4 cards and loses their turn.`}
            </Special>
          </ul>
          <p>
            <Trans>
              When you have just one card left you must say <b>“Scartino!”</b>: if you forget and an opponent catches
              you, you draw {penalty} cards. Before the game you can turn on some variants.
            </Trans>
          </p>
        </>
      }
      win={
        <p>{t`The first to discard their last card wins: it must be a number (unless the Special finish variant is on).`}</p>
      }
    />
  );
}
