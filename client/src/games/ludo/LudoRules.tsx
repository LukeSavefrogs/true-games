import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { LUDO_TOKENS } from '@veroplay/shared';
import { Dice6, House, RotateCw, Shield, Swords, Undo2 } from 'lucide-react';
import { RulesSections } from '../../components/RulesLayout';

export function LudoRules() {
  const tokens = LUDO_TOKENS;
  return (
    <RulesSections
      goal={<p>{t`Bring all your ${tokens} pawns from the base home, to the centre of the board.`}</p>}
      play={
        <>
          <p>
            {t`Played by 2 to 4, each with a colour. In turn you roll the die and move a pawn clockwise by as many squares as the die shows.`}
          </p>
          <ul className="rules-tiles">
            <li>
              <Dice6 size={26} />
              <span>
                <Trans>
                  You need a <b>6</b> to bring a pawn out of the base.
                </Trans>
              </span>
            </li>
            <li>
              <RotateCw size={26} />
              <span>
                <Trans>
                  With a <b>6</b> you roll again; on the third 6 in a row your turn passes.
                </Trans>
              </span>
            </li>
            <li>
              <Swords size={26} />
              <span>
                <Trans>
                  If you land on an opponent's pawn you <b>capture</b> it: it goes back to its base.
                </Trans>
              </span>
            </li>
            <li>
              <Shield size={26} />
              <span>
                <Trans>
                  The coloured <b>start</b> squares are safe: no captures there.
                </Trans>
              </span>
            </li>
            <li>
              <House size={26} />
              <span>
                <Trans>
                  After a full lap you enter the column of your colour: to get home you need the <b>exact</b> number.
                </Trans>
              </span>
            </li>
            <li>
              <Undo2 size={26} />
              <span>
                <Trans>If no pawn can move, your turn passes (with a 6 you roll again).</Trans>
              </span>
            </li>
          </ul>
        </>
      }
      win={<p>{t`The first to bring all their pawns home wins.`}</p>}
    />
  );
}
