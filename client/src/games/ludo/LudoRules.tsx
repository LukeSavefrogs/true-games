import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { LUDO_TOKENS } from '@veroplay/shared';
import { Dice6, House, RotateCw, Shield, Swords, Undo2 } from 'lucide-react';
import { RulesSections } from '../../components/RulesLayout';

export function LudoRules() {
  const tokens = LUDO_TOKENS;
  return (
    <RulesSections
      goal={<p>{t`Portare tutte le tue ${tokens} pedine dalla base fino a casa, al centro del tabellone.`}</p>}
      play={
        <>
          <p>
            {t`Si gioca da 2 a 4, ognuno con un colore. A turno tiri il dado e muovi una pedina di tanti passi quanti indica il dado, in senso orario.`}
          </p>
          <ul className="rules-tiles">
            <li>
              <Dice6 size={26} />
              <span>
                <Trans>
                  Serve un <b>6</b> per far uscire una pedina dalla base.
                </Trans>
              </span>
            </li>
            <li>
              <RotateCw size={26} />
              <span>
                <Trans>
                  Con un <b>6</b> tiri di nuovo; al terzo 6 di fila il turno passa.
                </Trans>
              </span>
            </li>
            <li>
              <Swords size={26} />
              <span>
                <Trans>
                  Se finisci su una pedina avversaria la <b>mangi</b>: torna nella sua base.
                </Trans>
              </span>
            </li>
            <li>
              <Shield size={26} />
              <span>
                <Trans>
                  Le caselle di <b>partenza</b> colorate sono sicure: lì non si mangia.
                </Trans>
              </span>
            </li>
            <li>
              <House size={26} />
              <span>
                <Trans>
                  Dopo il giro entri nella colonna del tuo colore: per arrivare a casa serve il numero <b>esatto</b>.
                </Trans>
              </span>
            </li>
            <li>
              <Undo2 size={26} />
              <span>
                <Trans>Se nessuna pedina può muoversi, il turno passa (con un 6 tiri ancora).</Trans>
              </span>
            </li>
          </ul>
        </>
      }
      win={<p>{t`Vince chi porta a casa per primo tutte le sue pedine.`}</p>}
    />
  );
}
