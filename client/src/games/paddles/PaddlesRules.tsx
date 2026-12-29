import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import type { PaddlesPower } from '@veroplay/shared';
import { useEffect, useRef } from 'react';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { lookOf } from './look';
import './paddles.css';

const SIZE = 30;
const LOOK = lookOf('clay');

function PowerIcon({ kind }: { kind: PaddlesPower }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!;
    ctx.setTransform(3, 0, 0, 3, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    LOOK.power(ctx, SIZE, kind);
  }, [kind]);
  return (
    <canvas
      ref={canvas}
      className="rules-pd"
      width={SIZE * 3}
      height={SIZE * 3}
      style={{ width: SIZE, height: SIZE }}
      aria-hidden
    />
  );
}

/** A paddle seen from above, and where it sends the ball. */
function Angles() {
  return (
    <svg className="rules-pd-angles" viewBox="0 0 160 80" aria-hidden>
      {[
        [55, 12, 30],
        [80, 80, 8],
        [105, 148, 30],
      ].map(([from, x, y]) => (
        <path
          key={from}
          d={`M ${from} 58 L ${x} ${y}`}
          stroke="var(--muted)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          fill="none"
        />
      ))}
      {[
        [12, 30],
        [80, 8],
        [148, 30],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="5" fill="#dcf046" stroke="#4a3c0a" strokeOpacity="0.6" />
      ))}
      <rect x="45" y="62" width="70" height="11" rx="5.5" fill={LOOK.colors[0]} stroke="#4a1220" />
    </svg>
  );
}

export function PaddlesRules() {
  return (
    <RulesSections
      goal={<p>{t`Send the ball past your opponent's paddle, and don't let it past yours.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Two players, in real time. Your paddle is always <b>at the bottom</b>: it follows your <b>mouse</b> or
              your <b>finger</b>, or move it with the <b>arrows</b>.
            </Trans>
          </p>
          <RulesExample caption={t`The nearer the ball lands to the end of the paddle, the wider it goes off.`}>
            <Angles />
          </RulesExample>
          <p>{t`At every hit the ball gets a little faster. After a point it starts slow again, towards who lost the point.`}</p>
          <h4>{t`Power-ups`}</h4>
          <p>{t`They appear in the middle of the field. If the ball touches one, it goes to the last player who hit the ball.`}</p>
          <ul className="rules-pd-list">
            <li>
              <PowerIcon kind="wide" /> {t`Your paddle is longer for 10 seconds.`}
            </li>
            <li>
              <PowerIcon kind="narrow" /> {t`Your opponent's paddle is shorter for 10 seconds.`}
            </li>
            <li>
              <PowerIcon kind="fast" /> {t`The ball goes much faster.`}
            </li>
            <li>
              <PowerIcon kind="multi" /> {t`The ball splits in three: each one that goes past a paddle is a point.`}
            </li>
          </ul>
          <h4>{t`Options before the game`}</h4>
          <ul>
            <li>
              <Trans>
                <b>Points to win</b>: 5, 7 or 11.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Field style</b>: clay court, old TV or classic. Only the look changes.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Power-ups</b>: turn them off to play the classic game.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Obstacles</b>: blocks in the middle of the field turn the ball away, and change at every point.
              </Trans>
            </li>
          </ul>
          <p>{t`On the same device, each player moves the paddle on their side: with a finger on their half of the field, or with the mouse or arrows at the bottom and the A and D keys at the top.`}</p>
        </>
      }
      win={
        <>
          <p>{t`The first to reach the chosen number of points wins.`}</p>
          <p>{t`Online games award leaderboard points. Those against the computer are just practice.`}</p>
        </>
      }
    />
  );
}
