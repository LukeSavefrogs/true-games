import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import {
  GOOSE_BOARDS,
  GOOSE_GOAL,
  GOOSE_SQUARES,
  GOOSE_WELL_TURNS,
  isGoosePenalty,
  type GooseKind,
} from '@veroplay/shared';
import { Dices, Undo2 } from 'lucide-react';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import {
  ArrowIcon,
  BridgeIcon,
  GooseIcon,
  InnIcon,
  LadderIcon,
  MazeIcon,
  PrisonIcon,
  SkullIcon,
  WellIcon,
} from './GooseIcons';
import { tr } from '../../i18n';
import { DRAWINGS } from './boards/art';
import { LAYOUTS, type ThemedBoardId } from './boards/layouts';
import { gooseKindText, gooseSpecialText, type ThemedKind } from './names';
import './boards/boards.css';
import { RulesSections } from '../../components/RulesLayout';

const BackIcon = (props: SVGProps<SVGSVGElement>) => <ArrowIcon back {...props} />;

/** Squares of a kind, e.g. "5, 9, 14". */
const squaresOf = (kind: GooseKind) =>
  Object.entries(GOOSE_SQUARES)
    .filter(([, sq]) => sq.kind === kind)
    .map(([n]) => n)
    .join(', ');

function Tile({ icon: Icon, children }: { icon: ComponentType<SVGProps<SVGSVGElement>>; children: ReactNode }) {
  return (
    <li>
      <Icon width={26} height={26} aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

/** The squares of a themed board, bonuses first, and its special rule. */
function BoardRules({ board }: { board: ThemedBoardId }) {
  const { label, special, squares } = GOOSE_BOARDS[board];
  const kinds = new Map<ThemedKind, string[]>();
  for (const [n, { kind }] of Object.entries(squares)) {
    const k = kind as ThemedKind;
    kinds.set(k, [...(kinds.get(k) ?? []), n]);
  }
  const sorted = [...kinds].sort(([a], [b]) => Number(isGoosePenalty(a)) - Number(isGoosePenalty(b)));
  const rule = gooseSpecialText(special!);
  const Special = DRAWINGS[special!]!;
  return (
    <details>
      <summary>{tr(label)}</summary>
      <ul className="rules-tiles">
        <li className="special">
          <Special width={36} height={36} />
          <span>
            <b>{rule.name}</b>: {rule.rule}
          </span>
        </li>
        {sorted.map(([kind, at]) => {
          const Icon = DRAWINGS[kind]!;
          const text = gooseKindText(kind);
          return (
            <li key={kind} className={isGoosePenalty(kind) ? 'malus' : 'bonus'}>
              <Icon width={34} height={34} />
              <span>
                <b>{text.name}</b> ({at.join(', ')}): {text.rule}
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

export function GooseRules() {
  const goal = GOOSE_GOAL;
  const geese = squaresOf('goose');
  const ladders = Object.entries(GOOSE_SQUARES)
    .flatMap(([n, sq]) => (sq.kind === 'ladder' && sq.to > Number(n) ? [`${n}↔${sq.to}`] : []))
    .join(', ');
  const well = GOOSE_WELL_TURNS;
  return (
    <RulesSections
      goal={<p>{t`Be the first to reach square ${goal}, at the end of the spiral path.`}</p>}
      play={
        <>
          <p>
            {t`2 to 4 players, each with a pawn. In turn you roll the two dice and move forward as many squares as their sum. Some squares have an effect:`}
          </p>
          <ul className="rules-tiles">
            <li>
              <Dices size={26} />
              <span>
                <Trans>
                  To finish you need the <b>exact</b> number: extra steps are walked backwards, bouncing off the finish.
                </Trans>
              </span>
            </li>
            <Tile icon={GooseIcon}>
              <Trans>
                <b>Goose</b> ({geese}): move again by the same number, doubling your roll.
              </Trans>
            </Tile>
            <Tile icon={LadderIcon}>
              <Trans>
                <b>Ladder</b> ({ladders}): at its foot you climb straight to the top, but if you stop at the top you
                slide down.
              </Trans>
            </Tile>
            <Tile icon={BridgeIcon}>
              <Trans>
                <b>Bridge</b>: cross the river and go forward to the square shown.
              </Trans>
            </Tile>
            <Tile icon={ArrowIcon}>
              <Trans>
                <b>Forward</b>: go to the square shown by the arrow.
              </Trans>
            </Tile>
            <Tile icon={BackIcon}>
              <Trans>
                <b>Back</b>: go back to the square shown by the arrow.
              </Trans>
            </Tile>
            <Tile icon={MazeIcon}>
              <Trans>
                <b>Maze</b>: you get lost and go back.
              </Trans>
            </Tile>
            <Tile icon={SkullIcon}>
              <Trans>
                <b>Skeleton</b>: start again from square 1.
              </Trans>
            </Tile>
            <Tile icon={InnIcon}>
              <Trans>
                <b>Inn</b>: miss 1 turn.
              </Trans>
            </Tile>
            <Tile icon={PrisonIcon}>
              <Trans>
                <b>Prison</b>: miss 2 turns.
              </Trans>
            </Tile>
            <Tile icon={WellIcon}>
              <Trans>
                <b>Well</b>: you're stuck until another player falls in and frees you, {well} turns at most.
              </Trans>
            </Tile>
            <li>
              <Undo2 size={26} />
              <span>{t`Whoever must stay still misses their turn: the dice pass to the next player.`}</span>
            </li>
          </ul>
          <p>{t`Effects also apply when you land there with a goose or by bouncing.`}</p>
          <p>
            {t`These are the squares of the classic board. With “Choose a board” you can play on another one, with its own bonuses (green) and penalties (red):`}
          </p>
          <div className="goose-boards-rules">
            {(Object.keys(LAYOUTS) as ThemedBoardId[]).map((board) => (
              <BoardRules key={board} board={board} />
            ))}
          </div>
        </>
      }
      win={<p>{t`The first to land exactly on square ${goal} wins. There are no points: only finishing counts.`}</p>}
    />
  );
}
