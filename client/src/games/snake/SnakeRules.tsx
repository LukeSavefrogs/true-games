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
      goal={<p>{t`Guide the snake to eat as much fruit as you can and beat your own record.`}</p>}
      play={
        <>
          <p>
            <Trans>
              The snake moves on its own: you only choose the direction. Every fruit it eats makes it one piece longer.
              There are at most {SNAKE_MAX_FRUITS} fruits in the arena at a time, among cherry, red apple, green apple,
              strawberry and banana.
            </Trans>
          </p>
          <RulesExample caption={t`Eating a fruit, the snake grows by one piece.`}>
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
              From fruit number {SNAKE_POTION_AFTER} on, a <b>Shield Potion</b> shows up now and then. Taking it gives a
              turquoise shield for {shieldSeconds} seconds: the snake can go through its own body, without getting
              faster or longer. The seconds left show next to the head, and in the last 2 the shield flashes.
            </Trans>
          </p>
          <p className="rules-snake-fruits" aria-hidden>
            <Potion width={32} height={32} />
          </p>
          <p>{t`Before the game you choose the speed:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Classic</b>: it starts slow and the snake speeds up with every fruit, up to the <b>Hard</b> speed.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Easy</b>, <b>Medium</b> and <b>Hard</b>: the speed stays the same for the whole game.
              </Trans>
            </li>
          </ul>
          <p>
            <Trans>
              With <b>Swipe</b> you slide your finger on the arena (or use the arrow keys), which fills the whole
              screen; with <b>Buttons</b> four small arrows appear under the arena.
            </Trans>
          </p>
        </>
      }
      win={
        <>
          <p>
            <Trans>
              Up to the {lastDeadly}th fruit eaten the edges of the arena are deadly: the game ends when the head hits
              an edge or the snake's body.
            </Trans>
          </p>
          <RulesExample caption={t`The head hits the edge: game over.`}>
            <MiniArena rows={['.....', '.ooox', '.....']} />
          </RulesExample>
          <p>
            <Trans>
              From the {SNAKE_WRAP_AFTER}th fruit eaten onwards the snake can go through the edges: it leaves on one
              side and comes back in on the opposite one, with the same direction and the same speed. From then on you
              lose only if the head hits the snake's body without the shield. No notice appears: the edge of the arena
              slowly turns dashed.
            </Trans>
          </p>
          <RulesExample
            caption={t`From the ${SNAKE_WRAP_AFTER}th fruit the head leaves on the right and comes back in on the left.`}
          >
            <MiniArena rows={['.....', '..ooH', '.....']} wraps />
            <RulesArrow />
            <MiniArena rows={['.....', 'H..oo', '.....']} wraps />
          </RulesExample>
          <p>
            <Trans>
              Each fruit is worth one point: if you eat more than your <b>record</b> at that speed, the new record is
              saved, one for each speed. On the Leaderboard page, under Record, you can compare it with other players'.
              Games give no leaderboard points, but they move forward the single-player missions on your profile, which
              give extra points.
            </Trans>
          </p>
        </>
      }
    />
  );
}
