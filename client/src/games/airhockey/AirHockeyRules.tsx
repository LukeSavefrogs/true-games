import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { AH_GOAL_W, AH_H, AH_MALLET_R, AH_PUCK_R, AH_W } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { LOOKS } from './AirHockeyBoard';
import './airhockey.css';

/** The table seen from above, with the mallets and the puck. */
function MiniTable({ puck, shot = false }: { puck: [number, number]; shot?: boolean }) {
  const look = LOOKS.ice;
  const g0 = (AH_W - AH_GOAL_W) / 2;
  return (
    <svg className="ah-rules-table" viewBox={`-0.05 -0.05 ${AH_W + 0.1} ${AH_H + 0.1}`} aria-hidden>
      <rect x={-0.03} y={-0.03} width={AH_W + 0.06} height={AH_H + 0.06} rx={0.08} fill="#c79a6b" />
      <rect width={AH_W} height={AH_H} fill={look.halves[0]} />
      <line x1={0} x2={AH_W} y1={AH_H / 2} y2={AH_H / 2} stroke={look.centre} strokeWidth={0.012} />
      <circle cx={AH_W / 2} cy={AH_H / 2} r={0.14} fill="none" stroke={look.centre} strokeWidth={0.012} />
      <rect x={g0} y={-0.02} width={AH_GOAL_W} height={0.03} fill="#2d2843" />
      <rect x={g0} y={AH_H - 0.01} width={AH_GOAL_W} height={0.03} fill="#2d2843" />
      <circle cx={0.5} cy={0.25} r={AH_MALLET_R} fill={look.mallets[1]} stroke="#2d2843" strokeWidth={0.01} />
      <circle cx={0.42} cy={1.3} r={AH_MALLET_R} fill={look.mallets[0]} stroke="#2d2843" strokeWidth={0.01} />
      {shot && (
        <path
          d={`M 0.42 1.3 L ${puck[0]} ${puck[1]}`}
          stroke={look.mallets[0]}
          strokeWidth={0.014}
          strokeDasharray="0.04 0.03"
          fill="none"
        />
      )}
      <circle cx={puck[0]} cy={puck[1]} r={AH_PUCK_R} fill={look.puck} />
    </svg>
  );
}

export function AirHockeyRules() {
  return (
    <RulesSections
      goal={<p>{t`Send the puck into your opponent's goal while defending your own.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Two players, in real time. Your goal is always <b>at the bottom</b>: move your mallet with the{' '}
              <b>mouse</b> (or trackpad) or by <b>dragging it with your finger</b> on phones and tablets.
            </Trans>
          </p>
          <p>
            <Trans>
              The mallet stays in <b>your half</b>: you can't cross the centre line.
            </Trans>
          </p>
          <RulesExample caption={t`The faster you hit, the harder the puck flies. Use the rails for bank shots.`}>
            <MiniTable puck={[0.62, 0.6]} shot />
          </RulesExample>
          <p>
            {t`The puck bounces off the rails and the mallets; its top speed is the same for everyone, so play is fair on every device.`}
          </p>
          <p>
            {t`After each goal the score updates, the puck goes back to the centre and, after a moment, heads towards whoever conceded.`}
          </p>
          <h4>{t`Options before the game`}</h4>
          <ul>
            <li>
              <Trans>
                <b>Target</b>: Quick (5 goals), Classic (7 goals) or Long match (10 goals).
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Table</b>: Classic ice, Neon / Arcade, Red &amp; Blue, Football pitch (with a ball instead of the
                puck), Space or Watercolor, or Random (a surprise one every game).
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Against the computer</b> you also choose the difficulty: Easy, Medium or Hard.
              </Trans>
            </li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`The first to score the chosen number of goals wins.`}</p>
          <p>{t`Online games award leaderboard points. Those against the computer are just practice.`}</p>
        </>
      }
    />
  );
}
