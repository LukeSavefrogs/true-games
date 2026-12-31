import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import {
  BB_BRICK_POINTS,
  BB_DROP_MS,
  BB_LEVELS,
  BB_LEVEL_POINTS,
  BB_LIVES,
  BB_MAX_LIVES,
  BB_MAX_STREAK,
  BB_STEEL,
  type BrickDrop,
} from '@veroplay/shared';
import { useEffect, useRef } from 'react';
import { RulesSections } from '../../components/RulesLayout';
import { drawBrick, drawDrop } from './look';
import './brickbreaker.css';

/** A brick or what it drops, drawn as in the game. */
function Picture({ brick, drop }: { brick?: number; drop?: BrickDrop }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [w, h] = drop ? [30, 16] : [37, 17];
  useEffect(() => {
    const el = canvas.current!;
    const ratio = Math.ceil(window.devicePixelRatio || 1);
    el.width = w * ratio;
    el.height = h * ratio;
    const ctx = el.getContext('2d')!;
    ctx.scale(ratio, ratio);
    if (drop) drawDrop(ctx, w, h, drop);
    else drawBrick(ctx, w, h, brick!);
  }, [brick, drop, w, h]);
  return <canvas ref={canvas} className="rules-bb" style={{ width: w, height: h }} aria-hidden />;
}

export function BrickBreakerRules() {
  const wide = BB_DROP_MS.wide / 1000;
  const slow = BB_DROP_MS.slow / 1000;
  const fire = BB_DROP_MS.fire / 1000;
  const aim = BB_DROP_MS.aim / 1000;
  const narrow = BB_DROP_MS.narrow / 1000;
  const fast = BB_DROP_MS.fast / 1000;
  const lastLevel = BB_LEVELS.length;
  const topPoints = BB_BRICK_POINTS * BB_MAX_STREAK;
  return (
    <RulesSections
      goal={
        <p>{t`Bounce the ball on the paddle to break all the bricks, level after level, and score as many points as you can before you run out of lives.`}</p>
      }
      play={
        <>
          <p>{t`Where the ball lands on the paddle decides where it goes: in the middle it goes straight up, near an end it leaves to that side.`}</p>
          <ul>
            <li>{t`On a phone: drag anywhere on the field to move the paddle, tap to launch the ball.`}</li>
            <li>{t`On a computer: move the paddle with the mouse or the left and right arrows, launch the ball with a click or the space bar, pause with P.`}</li>
          </ul>
          <p>{t`The dots on a brick tell how many hits it takes:`}</p>
          <ul className="rules-bb-list">
            <li>
              <Picture brick={1} /> {t`one hit`}
            </li>
            <li>
              <Picture brick={2} /> {t`two hits`}
            </li>
            <li>
              <Picture brick={3} /> {t`three hits`}
            </li>
            <li>
              <Picture brick={BB_STEEL} /> {t`steel: it never breaks, and you don't need it to clear the level`}
            </li>
          </ul>
          <p>{t`Now and then a broken brick drops a power-up. Catch it with the paddle:`}</p>
          <ul className="rules-bb-list">
            <li>
              <Picture drop="wide" /> {t`longer paddle for ${wide} seconds`}
            </li>
            <li>
              <Picture drop="multi" /> {t`every ball splits into three`}
            </li>
            <li>
              <Picture drop="slow" /> {t`slower balls for ${slow} seconds`}
            </li>
            <li>
              <Picture drop="fire" />{' '}
              {t`fire ball: for ${fire} seconds the balls go through the bricks and break them at once, except steel ones`}
            </li>
            <li>
              <Picture drop="aim" />{' '}
              {t`assisted aim: for ${aim} seconds you see where the ball will land and, with the paddle there, where it will bounce`}
            </li>
            <li>
              <Picture drop="life" /> {t`one more life, up to ${BB_MAX_LIVES}`}
            </li>
          </ul>
          <p>{t`The red boxes are traps: let them fall. They end when you lose a life or clear the level.`}</p>
          <ul className="rules-bb-list">
            <li>
              <Picture drop="narrow" /> {t`shorter paddle for ${narrow} seconds`}
            </li>
            <li>
              <Picture drop="fast" /> {t`faster balls for ${fast} seconds`}
            </li>
            <li>
              <Picture drop="freeze" /> {t`the paddle can't move for a second`}
            </li>
          </ul>
          <p>{t`Power-ups and traps add up: with two longer paddles yours gets even longer, up to two at once. Opposite ones cancel each other out: a shorter paddle takes away a longer one, and fast balls take away slow ones. Fire ball, assisted aim and the frozen paddle last longer instead.`}</p>
          <p>{t`There are ${BB_LEVELS.length} different levels, and the ball gets a little faster at each one. After the last they start again, faster still.`}</p>
          <p>{t`Before starting, choose the difficulty: the harder it is, the faster the ball and the shorter the paddle.`}</p>
        </>
      }
      win={
        <>
          <p>{t`You have ${BB_LIVES} lives. You lose one when the last ball in play falls below the paddle, and the game ends when you have none left.`}</p>
          <ul>
            <li>
              {t`A brick gives ${BB_BRICK_POINTS} points for each hit it takes. Every brick you break before the ball touches the paddle again is worth more, up to ${topPoints} points for each hit.`}
            </li>
            <li>{t`Clearing a level gives ${BB_LEVEL_POINTS} points times the number of the level, up to level ${lastLevel}.`}</li>
          </ul>
          <p>
            <Trans>
              Your highest score is saved as your <b>record</b>, one for each difficulty. On the Leaderboard page, under
              Record, you can compare it with other players'. Games give no leaderboard points, but they advance the
              single-player missions of your profile, which give bonus points.
            </Trans>
          </p>
        </>
      }
    />
  );
}
