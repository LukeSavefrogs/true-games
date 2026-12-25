import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import {
  goose,
  GOOSE_BOARDS,
  GOOSE_GOAL,
  GOOSE_OPTIONS,
  GOOSE_SQUARES,
  GOOSE_WELL_TURNS,
  isGoosePenalty,
  type GooseBoardId,
  type GooseKind,
} from '@veroplay/shared';
import { Dices, Undo2 } from 'lucide-react';
import { useState, type ComponentType, type ReactNode, type SVGProps } from 'react';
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
import { GooseBoard } from './GooseBoard';
import { shownBoard } from './shownBoard';
import type { ThemedBoardId } from './boards/layouts';
import { gooseKindText, gooseSpecialText, type ThemedKind } from './names';
import './boards/boards.css';
import { RulesSections } from '../../components/RulesLayout';
import { SelectField } from '../../components/ui/SelectField';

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

const Exact = () => (
  <li>
    <Dices size={26} />
    <span>
      <Trans>
        To finish you need the <b>exact</b> number: extra steps are walked backwards, bouncing off the finish.
      </Trans>
    </span>
  </li>
);

const StayStill = () => (
  <li>
    <Undo2 size={26} />
    <span>{t`Whoever must stay still misses their turn: the dice pass to the next player.`}</span>
  </li>
);

/** Boards where a square or a double makes you roll again. */
const ROLL_AGAIN: ReadonlySet<GooseBoardId> = new Set<GooseBoardId>(['pirates', 'space', 'castle']);

/** The squares of the classic board. */
function ClassicRules() {
  const geese = squaresOf('goose');
  const ladders = Object.entries(GOOSE_SQUARES)
    .flatMap(([n, sq]) => (sq.kind === 'ladder' && sq.to > Number(n) ? [`${n}↔${sq.to}`] : []))
    .join(', ');
  const well = GOOSE_WELL_TURNS;
  return (
    <ul className="rules-tiles">
      <Exact />
      <Tile icon={GooseIcon}>
        <Trans>
          <b>Goose</b> ({geese}): move again by the same number, doubling your roll.
        </Trans>
      </Tile>
      <Tile icon={LadderIcon}>
        <Trans>
          <b>Ladder</b> ({ladders}): at its foot you climb straight to the top, but if you stop at the top you slide
          down.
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
      <StayStill />
    </ul>
  );
}

/** The squares of a themed board, bonuses first, and its special rule. */
function BoardRules({ board }: { board: ThemedBoardId }) {
  const { special, squares } = GOOSE_BOARDS[board];
  const kinds = new Map<ThemedKind, string[]>();
  for (const [n, { kind }] of Object.entries(squares)) {
    const k = kind as ThemedKind;
    kinds.set(k, [...(kinds.get(k) ?? []), n]);
  }
  const sorted = [...kinds].sort(([a], [b]) => Number(isGoosePenalty(a)) - Number(isGoosePenalty(b)));
  const rule = gooseSpecialText(special!);
  const Special = DRAWINGS[special!]!;
  return (
    <>
      <ul className="rules-tiles goose-board-rules">
        <Exact />
        <StayStill />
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
      {ROLL_AGAIN.has(board) && <p>{t`You can roll 3 times per turn at most.`}</p>}
    </>
  );
}

export function GooseRules() {
  const goal = GOOSE_GOAL;
  // They open on the board in use; the others are one choice away.
  const [board, setBoard] = useState<GooseBoardId>(shownBoard);
  return (
    <RulesSections
      goal={
        <>
          <SelectField
            label={tr(GOOSE_OPTIONS[0].label)}
            options={GOOSE_OPTIONS[0].choices!.map((c) => ({ value: c.value, label: tr(c.label) }))}
            value={board}
            onChange={(value) => setBoard(value as GooseBoardId)}
          />
          <div className="goose-preview">
            <GooseBoard state={goose.setup([], { board })} shown={[]} active={null} colorOf={(i) => i} />
          </div>
          <p>
            {board === 'classic'
              ? t`Be the first to reach square ${goal}, at the end of the spiral path.`
              : t`Be the first to reach square ${goal}, at the end of the path.`}
          </p>
        </>
      }
      play={
        <>
          <p>
            {t`2 to 4 players, each with a pawn. In turn you roll the two dice and move forward as many squares as their sum. Some squares have an effect:`}
          </p>
          {board === 'classic' ? <ClassicRules /> : <BoardRules board={board} />}
          <p>
            {board === 'classic'
              ? t`Effects also apply when you land there with a goose or by bouncing.`
              : t`Effects also apply when you land there by moving again or bouncing, but not when another square sends you there.`}
          </p>
        </>
      }
      win={<p>{t`The first to land exactly on square ${goal} wins. There are no points: only finishing counts.`}</p>}
    />
  );
}
