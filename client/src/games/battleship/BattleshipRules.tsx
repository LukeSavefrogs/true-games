import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { BATTLESHIP_FLEET, BATTLESHIP_MAPS, BATTLESHIP_PLACE_SECONDS } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import './battleship.css';

/** Small static sea from rows written top to bottom: # = land, s = ship, x = hit, o = miss. */
function MiniSea({ rows }: { rows: readonly string[] }) {
  const cls: Record<string, string> = { '#': 'land', s: 'ship', x: 'ship hit', o: 'miss' };
  return (
    <div className="rules-bs" style={{ ['--cols' as string]: rows[0].length }} aria-hidden>
      {rows
        .join('')
        .split('')
        .map((c, i) => (
          <span key={i} className={cls[c] ?? ''} />
        ))}
    </div>
  );
}

export function BattleshipRules() {
  const fleet = BATTLESHIP_FLEET.join(', ');
  const placeSeconds = BATTLESHIP_PLACE_SECONDS;
  return (
    <RulesSections
      goal={<p>{t`Sink all your opponent's ships before they sink yours.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Each player has a sea of <b>10×10</b> cells, with columns A to J and rows 1 to 10, and a fleet of five
              ships, {fleet} cells long.
            </Trans>
          </p>
          <p>
            <Trans>
              Before the battle everyone <b>deploys their fleet</b> in secret: pick a ship and tap the cell for its bow,
              or <b>drag it</b> onto the sea (also to move it). The <b>Horizontal</b>/<b>Vertical</b> button or a{' '}
              <b>double tap</b> on the ship rotates it. Ships can't stick out of the grid or overlap. In a hurry? Use{' '}
              <b>Random placement</b>.
            </Trans>
          </p>
          <p>
            <Trans>
              With a keyboard: the <b>arrows</b> move the ship you are on by one cell, <b>R</b> rotates it.
            </Trans>
          </p>
          <RulesExample caption={t`A deployed fleet: ships lie horizontally or vertically.`}>
            <MiniSea
              rows={[
                'ssss......',
                '..........',
                '.......s..',
                '.s.....s..',
                '.s.....s..',
                '.s........',
                '.s...sss..',
                '.s........',
                '..........',
                '...ss.....',
              ]}
            />
          </RulesExample>
          <p>
            <Trans>
              Besides the <b>open sea</b> there are maps with <b>islands</b>: you can't place ships or fire on land. The
              map is chosen before the game, or left to chance.
            </Trans>
          </p>
          <RulesExample caption={t`Two maps with islands: the land (in yellow) is the same for both players.`}>
            <MiniSea rows={BATTLESHIP_MAPS.island} />
            <MiniSea rows={BATTLESHIP_MAPS.atoll} />
          </RulesExample>
          <p>
            <Trans>
              Then, taking turns, you fire by tapping a cell of the enemy sea: if there's a ship it's a <b>hit</b> (✕),
              otherwise it's a <b>miss</b> (•). When every cell of a ship is hit, the ship is <b>sunk</b>.
            </Trans>
          </p>
          <RulesExample caption={t`Hit, hit... and sunk!`}>
            <MiniSea rows={['....', '.xs.', '..o.']} />
            <RulesArrow />
            <MiniSea rows={['....', '.xx.', '..o.']} />
          </RulesExample>
          <p>{t`Before the game you also choose the rules:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Extra shot on a hit</b> (on by default): whoever hits a ship fires again, until they miss. When it's
                off, players fire one shot each.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Hide the remaining ships</b>: usually you see which enemy ships are still afloat; with this rule you
                only see how many, and when a ship sinks you don't know which one.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Time</b>: no limit, or a few seconds per shot. If time runs out, the shot goes to a random cell;
                deploying the fleet also has {placeSeconds} seconds, then the ships are placed at random.
              </Trans>
            </li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`The first to sink all five enemy ships wins.`}</p>
          <p>{t`Online, winning earns leaderboard points; games against the computer are just practice.`}</p>
        </>
      }
    />
  );
}
